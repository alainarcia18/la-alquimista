import uuid
from typing import Callable

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.auth import Role, RolePermission, User, UserMembership

bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
        if payload.get("type") != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado")

    stmt = (
        select(User)
        .where(User.id == user_id, User.is_active.is_(True))
        .options(
            selectinload(User.memberships)
            .selectinload(UserMembership.role)
            .selectinload(Role.permissions)
            .selectinload(RolePermission.permission)
        )
    )
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no encontrado o inactivo")
    return user


def require_permission(permission_code: str) -> Callable:
    async def _checker(
        current_user: User = Depends(get_current_user),
        x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
        x_branch_id: uuid.UUID | None = Header(default=None, alias="X-Branch-ID"),
    ) -> User:
        if current_user.is_superadmin:
            return current_user

        for m in current_user.memberships:
            if not m.is_active:
                continue
            if x_organization_id and m.organization_id != x_organization_id:
                continue
            # Si m.branch_id es None, el usuario (ej. restaurant_admin) tiene acceso a todas las sucursales de su org
            if x_branch_id and m.branch_id is not None and m.branch_id != x_branch_id:
                continue

            role_perms = {rp.permission.code for rp in m.role.permissions}
            if permission_code in role_perms:
                return current_user

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permiso denegado: se requiere '{permission_code}' para esta organización/sucursal",
        )

    return _checker