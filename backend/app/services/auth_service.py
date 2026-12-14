from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
    verify_password,
)
from app.models.auth import RefreshToken, User


class AuthService:
    @staticmethod
    async def login(db: AsyncSession, email: str, password: str) -> dict[str, str]:
        result = await db.execute(select(User).where(User.email == email.lower()))
        user = result.scalar_one_or_none()

        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales incorrectas",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cuenta desactivada",
            )

        access_token = create_access_token(
            subject=str(user.id),
            extra_claims={"is_superadmin": user.is_superadmin},
        )
        raw_refresh = generate_refresh_token()
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        db.add(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_refresh_token(raw_refresh),
                expires_at=expires_at,
            )
        )
        await db.commit()

        return {
            "access_token": access_token,
            "refresh_token": raw_refresh,
            "token_type": "bearer",
        }

    @staticmethod
    async def refresh(db: AsyncSession, raw_refresh_token: str) -> dict[str, str]:
        token_hash = hash_refresh_token(raw_refresh_token)
        result = await db.execute(
            select(RefreshToken).where(
                RefreshToken.token_hash == token_hash,
                RefreshToken.revoked.is_(False),
            )
        )
        stored = result.scalar_one_or_none()

        if not stored or stored.expires_at < datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token inválido o expirado",
            )

        # Rotación segura: revocar el anterior y emitir uno nuevo
        stored.revoked = True
        new_raw_refresh = generate_refresh_token()
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        user_res = await db.execute(select(User).where(User.id == stored.user_id, User.is_active.is_(True)))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario inactivo")

        db.add(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_refresh_token(new_raw_refresh),
                expires_at=expires_at,
            )
        )
        await db.commit()

        access_token = create_access_token(
            subject=str(user.id),
            extra_claims={"is_superadmin": user.is_superadmin},
        )
        return {
            "access_token": access_token,
            "refresh_token": new_raw_refresh,
            "token_type": "bearer",
        }

    @staticmethod
    async def logout(db: AsyncSession, raw_refresh_token: str) -> None:
        token_hash = hash_refresh_token(raw_refresh_token)
        result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
        stored = result.scalar_one_or_none()
        if stored:
            stored.revoked = True
            await db.commit()