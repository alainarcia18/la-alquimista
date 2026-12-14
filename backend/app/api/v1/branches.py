import uuid
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import require_permission
from app.database.session import get_db
from app.models.auth import User
from app.models.organization import Branch, BranchSetting
from app.schemas.branch import BranchCreate, BranchOut, BranchStatusUpdate, BranchUpdate

router = APIRouter(prefix="/branches", tags=["Sucursales"])


def _resolve_org_id(user: User, x_organization_id: uuid.UUID | None) -> uuid.UUID:
    if x_organization_id:
        return x_organization_id
    for m in user.memberships:
        if m.is_active:
            return m.organization_id
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Organización no especificada")


@router.get("", response_model=list[BranchOut])
async def list_branches(
    current_user: User = Depends(require_permission("branches:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = select(Branch).where(Branch.organization_id == org_id).order_by(Branch.created_at.asc())

    # Si el usuario está restringido a sucursales específicas, filtrar solo las suyas
    if not current_user.is_superadmin:
        org_memberships = [m for m in current_user.memberships if m.is_active and m.organization_id == org_id]
        has_org_wide = any(m.branch_id is None for m in org_memberships)
        if not has_org_wide:
            allowed_branch_ids = [m.branch_id for m in org_memberships if m.branch_id is not None]
            stmt = stmt.where(Branch.id.in_(allowed_branch_ids))

    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=BranchOut, status_code=status.HTTP_201_CREATED)
async def create_branch(
    data: BranchCreate,
    current_user: User = Depends(require_permission("branches:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    clean_slug = data.slug.strip().lower().replace(" ", "-")

    exists = await db.execute(
        select(Branch).where(Branch.organization_id == org_id, Branch.slug == clean_slug)
    )
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya existe una sucursal con ese slug")

    branch = Branch(
        organization_id=org_id,
        name=data.name.strip(),
        slug=clean_slug,
        address=data.address,
        phone=data.phone,
    )
    db.add(branch)
    await db.flush()
    db.add(BranchSetting(branch_id=branch.id))
    await db.commit()
    await db.refresh(branch)
    return branch


@router.put("/{branch_id}", response_model=BranchOut)
async def update_branch(
    branch_id: uuid.UUID,
    data: BranchUpdate,
    current_user: User = Depends(require_permission("branches:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    result = await db.execute(
        select(Branch).where(Branch.id == branch_id, Branch.organization_id == org_id)
    )
    branch = result.scalar_one_or_none()
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sucursal no encontrada")

    if data.name is not None:
        branch.name = data.name.strip()
    if data.address is not None:
        branch.address = data.address
    if data.phone is not None:
        branch.phone = data.phone

    await db.commit()
    await db.refresh(branch)
    return branch


@router.patch("/{branch_id}/status", response_model=BranchOut)
async def toggle_branch_status(
    branch_id: uuid.UUID,
    data: BranchStatusUpdate,
    current_user: User = Depends(require_permission("branches:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    result = await db.execute(
        select(Branch).where(Branch.id == branch_id, Branch.organization_id == org_id)
    )
    branch = result.scalar_one_or_none()
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sucursal no encontrada")

    branch.is_active = data.is_active
    await db.commit()
    await db.refresh(branch)
    return branch