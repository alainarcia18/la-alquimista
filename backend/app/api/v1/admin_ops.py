import uuid
from datetime import date, time
from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import require_permission
from app.core.security import hash_password
from app.database.session import get_db
from app.models.auth import Role, User, UserMembership
from app.models.operations import DiningTable, Reservation
from app.models.organization import Branch

router = APIRouter(tags=["Operaciones Administrativas"])


def _resolve_org_id(user: User, x_organization_id: uuid.UUID | None) -> uuid.UUID:
    if x_organization_id:
        return x_organization_id
    for m in user.memberships:
        if m.is_active:
            return m.organization_id
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Organización no especificada")


# --- ESQUEMAS ---

class EmployeeCreate(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    phone: str | None = None
    password: str = "Empleado123!"
    role_name: str  # branch_admin | waiter | kitchen
    branch_id: uuid.UUID | None = None


class StatusToggle(BaseModel):
    is_active: bool


class TableStatusUpdate(BaseModel):
    status: str  # available | occupied | reserved | out_of_service


class ReservationCreate(BaseModel):
    branch_id: uuid.UUID
    customer_name: str
    customer_phone: str
    reservation_date: date
    reservation_time: time
    party_size: int = 2
    notes: str | None = None


class ReservationStatusUpdate(BaseModel):
    status: str  # pending | confirmed | cancelled | completed


# --- EMPLEADOS ---

@router.get("/users")
async def list_employees(
    branch_id: uuid.UUID | None = None,
    current_user: User = Depends(require_permission("users:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)

    branches_res = await db.execute(select(Branch).where(Branch.organization_id == org_id))
    branch_names = {b.id: b.name for b in branches_res.scalars().all()}

    stmt = (
        select(UserMembership)
        .where(UserMembership.organization_id == org_id)
        .options(selectinload(UserMembership.user), selectinload(UserMembership.role))
    )
    if branch_id:
        stmt = stmt.where(UserMembership.branch_id == branch_id)

    memberships = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(m.user.id),
            "first_name": m.user.first_name,
            "last_name": m.user.last_name,
            "email": m.user.email,
            "phone": m.user.phone,
            "role_name": m.role.name,
            "branch_id": str(m.branch_id) if m.branch_id else None,
            "branch_name": branch_names.get(m.branch_id, "Todas las sucursales") if m.branch_id else "Todas las sucursales",
            "is_active": m.user.is_active,
        }
        for m in memberships
    ]


@router.post("/users", status_code=status.HTTP_201_CREATED)
async def create_employee(
    data: EmployeeCreate,
    current_user: User = Depends(require_permission("users:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)

    exists = await db.execute(select(User).where(User.email == data.email.lower()))
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo ya está registrado")

    role_res = await db.execute(select(Role).where(Role.name == data.role_name))
    role = role_res.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rol no encontrado")

    user = User(
        first_name=data.first_name.strip(),
        last_name=data.last_name.strip(),
        email=data.email.lower(),
        phone=data.phone,
        password_hash=hash_password(data.password),
        is_superadmin=False,
    )
    db.add(user)
    await db.flush()

    db.add(
        UserMembership(
            user_id=user.id,
            organization_id=org_id,
            branch_id=data.branch_id,
            role_id=role.id,
        )
    )
    await db.commit()
    return {"id": str(user.id), "email": user.email, "role_name": role.name}


@router.patch("/users/{user_id}/status")
async def toggle_employee_status(
    user_id: uuid.UUID,
    data: StatusToggle,
    current_user: User = Depends(require_permission("users:manage")),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(User).where(User.id == user_id))
    user = res.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Empleado no encontrado")
    user.is_active = data.is_active
    await db.commit()
    return {"id": str(user.id), "is_active": user.is_active}


# --- MESAS ---

@router.get("/tables")
async def list_tables(
    branch_id: uuid.UUID | None = None,
    current_user: User = Depends(require_permission("tables:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(DiningTable)
        .where(DiningTable.organization_id == org_id)
        .order_by(DiningTable.table_number.asc())
    )
    if branch_id:
        stmt = stmt.where(DiningTable.branch_id == branch_id)

    tables = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(t.id),
            "branch_id": str(t.branch_id),
            "table_number": t.table_number,
            "capacity": t.capacity,
            "status": t.status,
        }
        for t in tables
    ]


@router.patch("/tables/{table_id}/status")
async def update_table_status(
    table_id: uuid.UUID,
    data: TableStatusUpdate,
    current_user: User = Depends(require_permission("tables:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    res = await db.execute(
        select(DiningTable).where(DiningTable.id == table_id, DiningTable.organization_id == org_id)
    )
    table = res.scalar_one_or_none()
    if not table:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mesa no encontrada")

    table.status = data.status
    await db.commit()
    return {"id": str(table.id), "status": table.status}


# --- RESERVACIONES ---

@router.get("/reservations")
async def list_reservations(
    branch_id: uuid.UUID | None = None,
    current_user: User = Depends(require_permission("reservations:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Reservation)
        .where(Reservation.organization_id == org_id)
        .order_by(Reservation.reservation_date.desc(), Reservation.reservation_time.desc())
    )
    if branch_id:
        stmt = stmt.where(Reservation.branch_id == branch_id)

    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(r.id),
            "branch_id": str(r.branch_id),
            "customer_name": r.customer_name,
            "customer_phone": r.customer_phone,
            "reservation_date": str(r.reservation_date),
            "reservation_time": str(r.reservation_time)[:5],
            "party_size": r.party_size,
            "notes": r.notes,
            "status": r.status,
        }
        for r in rows
    ]


@router.post("/reservations", status_code=status.HTTP_201_CREATED)
async def create_reservation(
    data: ReservationCreate,
    current_user: User = Depends(require_permission("reservations:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    res_obj = Reservation(
        organization_id=org_id,
        branch_id=data.branch_id,
        customer_name=data.customer_name.strip(),
        customer_phone=data.customer_phone.strip(),
        reservation_date=data.reservation_date,
        reservation_time=data.reservation_time,
        party_size=data.party_size,
        notes=data.notes,
        status="confirmed",
    )
    db.add(res_obj)
    await db.commit()
    return {"id": str(res_obj.id), "status": res_obj.status}


@router.patch("/reservations/{reservation_id}/status")
async def update_reservation_status(
    reservation_id: uuid.UUID,
    data: ReservationStatusUpdate,
    current_user: User = Depends(require_permission("reservations:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    res = await db.execute(
        select(Reservation).where(Reservation.id == reservation_id, Reservation.organization_id == org_id)
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reserva no encontrada")
    row.status = data.status
    await db.commit()
    return {"id": str(row.id), "status": row.status}