import uuid
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, Header, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import require_permission
from app.database.session import get_db
from app.models.auth import User
from app.models.menu import Product
from app.models.orders import Order, OrderItem, OrderStatusHistory
from app.models.organization import Branch, BranchSetting
from app.models.system import OutboxEvent
from app.schemas.order import OrderCreate, OrderOut, OrderStatusUpdate
from app.websocket.manager import ws_manager

router = APIRouter(tags=["Pedidos y Cocina (KDS)"])

VALID_TRANSITIONS = {
    "pending": {"preparing", "cancelled"},
    "preparing": {"ready", "cancelled"},
    "ready": {"delivered", "cancelled"},
    "delivered": set(),
    "cancelled": set(),
}


def _resolve_org_id(user: User, x_organization_id: uuid.UUID | None) -> uuid.UUID:
    if x_organization_id:
        return x_organization_id
    for m in user.memberships:
        if m.is_active:
            return m.organization_id
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Organización no especificada")


@router.get("/orders", response_model=list[OrderOut])
async def list_orders(
    branch_id: uuid.UUID | None = None,
    status_filter: str | None = None,
    current_user: User = Depends(require_permission("orders:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Order)
        .where(Order.organization_id == org_id)
        .options(selectinload(Order.items))
        .order_by(Order.created_at.desc())
        .limit(100)
    )
    if branch_id:
        stmt = stmt.where(Order.branch_id == branch_id)
    if status_filter:
        stmt = stmt.where(Order.status == status_filter)

    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/kitchen/orders", response_model=list[OrderOut])
async def list_kitchen_orders(
    branch_id: uuid.UUID,
    current_user: User = Depends(require_permission("kitchen:view")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Order)
        .where(
            Order.organization_id == org_id,
            Order.branch_id == branch_id,
            Order.status.in_(["pending", "preparing", "ready"]),
        )
        .options(selectinload(Order.items))
        .order_by(Order.created_at.asc())
    )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    data: OrderCreate,
    request: Request,
    current_user: User = Depends(require_permission("orders:create")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)

    # Verificar que la sucursal pertenezca a la organización
    branch_res = await db.execute(
        select(Branch).where(Branch.id == data.branch_id, Branch.organization_id == org_id)
    )
    branch = branch_res.scalar_one_or_none()
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sucursal no encontrada")

    # Obtener tasa de impuesto de la sucursal
    settings_res = await db.execute(select(BranchSetting).where(BranchSetting.branch_id == branch.id))
    b_settings = settings_res.scalar_one_or_none()
    tax_rate = Decimal(str(b_settings.tax_rate)) / Decimal("100") if b_settings else Decimal("0.07")

    # Validar productos y calcular totales con snapshots inmutables
    order_items: list[OrderItem] = []
    subtotal = Decimal("0.00")

    for item_in in data.items:
        prod_res = await db.execute(
            select(Product).where(Product.id == item_in.product_id, Product.organization_id == org_id)
        )
        product = prod_res.scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Producto {item_in.product_id} no encontrado",
            )
        line_total = (product.base_price * item_in.quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        order_items.append(
            OrderItem(
                product_id=product.id,
                product_name_snapshot=product.name,
                unit_price_snapshot=product.base_price,
                quantity=item_in.quantity,
                line_total=line_total,
                notes=item_in.notes,
            )
        )

    tax_amount = (subtotal * tax_rate).quantize(Decimal("0.01"))
    total = (subtotal + tax_amount).quantize(Decimal("0.01"))
    order_number = f"ORD-{datetime.now(timezone.utc).strftime('%H%M%S')}-{str(uuid.uuid4())[:4].upper()}"

    order = Order(
        organization_id=org_id,
        branch_id=branch.id,
        waiter_id=current_user.id,
        dining_table_id=data.dining_table_id,
        order_number=order_number,
        order_type=data.order_type,
        status="pending",
        subtotal=subtotal,
        tax_amount=tax_amount,
        service_charge=Decimal("0.00"),
        total=total,
        notes=data.notes,
        items=order_items,
    )
    db.add(order)
    await db.flush()

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            changed_by_user_id=current_user.id,
            from_status=None,
            to_status="pending",
            notes="Pedido creado",
        )
    )
    db.add(
        OutboxEvent(
            organization_id=org_id,
            branch_id=branch.id,
            event_type="order.created",
            payload={"order_id": str(order.id), "order_number": order.order_number, "status": "pending"},
        )
    )
    await db.commit()

    stmt = select(Order).where(Order.id == order.id).options(selectinload(Order.items))
    saved_order = (await db.execute(stmt)).scalar_one()
    serialized = OrderOut.model_validate(saved_order).model_dump(mode="json")

    redis_client = getattr(request.app.state, "redis", None)
    await ws_manager.publish_event(redis_client, str(branch.id), "order.created", serialized)
    return saved_order


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
@router.patch("/kitchen/orders/{order_id}/status", response_model=OrderOut)
async def update_order_status(
    order_id: uuid.UUID,
    data: OrderStatusUpdate,
    request: Request,
    current_user: User = Depends(require_permission("kitchen:update")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Order)
        .where(Order.id == order_id, Order.organization_id == org_id)
        .options(selectinload(Order.items))
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pedido no encontrado")

    allowed = VALID_TRANSITIONS.get(order.status, set())
    if data.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transición inválida de '{order.status}' a '{data.status}'",
        )

    old_status = order.status
    order.status = data.status

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            changed_by_user_id=current_user.id,
            from_status=old_status,
            to_status=data.status,
            notes=data.notes,
        )
    )
    db.add(
        OutboxEvent(
            organization_id=org_id,
            branch_id=order.branch_id,
            event_type=f"order.{data.status}",
            payload={"order_id": str(order.id), "from": old_status, "to": data.status},
        )
    )
    await db.commit()

    refreshed = (await db.execute(stmt)).scalar_one()
    serialized = OrderOut.model_validate(refreshed).model_dump(mode="json")

    redis_client = getattr(request.app.state, "redis", None)
    await ws_manager.publish_event(redis_client, str(order.branch_id), f"order.{data.status}", serialized)
    return refreshed


@router.websocket("/ws/kitchen/{branch_id}")
async def kitchen_websocket(websocket: WebSocket, branch_id: str):
    await ws_manager.connect(branch_id, websocket)
    try:
        while True:
            # Mantiene la conexión abierta recibiendo pings del cliente
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(branch_id, websocket)