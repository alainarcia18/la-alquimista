import uuid
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database.session import get_db
from app.models.menu import Category, Product
from app.models.operations import Customer
from app.models.orders import Order, OrderItem, OrderStatusHistory
from app.models.organization import Branch, BranchSetting
from app.models.system import OutboxEvent
from app.schemas.branch import BranchOut
from app.schemas.menu import CategoryOut, ProductOut
from app.schemas.order import OrderItemCreate, OrderOut
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/public", tags=["Portal Público de Clientes"])


class PublicOrderCreate(BaseModel):
    branch_id: uuid.UUID
    customer_name: str = Field(min_length=2)
    customer_phone: str = Field(min_length=5)
    order_type: str = "takeaway"  # dine_in | takeaway | delivery
    notes: str | None = None
    items: list[OrderItemCreate] = Field(min_length=1)


def _serialize_product(p: Product) -> ProductOut:
    primary_img = next((img.url for img in p.images if img.is_primary), None)
    if not primary_img and p.images:
        primary_img = p.images[0].url
    return ProductOut(
        id=p.id,
        organization_id=p.organization_id,
        category_id=p.category_id,
        category_name=p.category.name if p.category else None,
        name=p.name,
        description=p.description,
        base_price=p.base_price,
        prep_time_minutes=p.prep_time_minutes,
        is_active=p.is_active,
        is_featured=p.is_featured,
        image_url=primary_img,
        created_at=p.created_at,
    )


@router.get("/branches", response_model=list[BranchOut])
async def public_list_branches(db: AsyncSession = Depends(get_db)):
    stmt = select(Branch).where(Branch.is_active.is_(True)).order_by(Branch.created_at.asc())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/categories", response_model=list[CategoryOut])
async def public_list_categories(db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.sort_order.asc(), Category.name.asc())
    )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/products", response_model=list[ProductOut])
async def public_list_products(
    category_id: uuid.UUID | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Product)
        .where(Product.is_active.is_(True))
        .options(selectinload(Product.category), selectinload(Product.images))
        .order_by(Product.is_featured.desc(), Product.created_at.desc())
    )
    if category_id:
        stmt = stmt.where(Product.category_id == category_id)
    if search:
        stmt = stmt.where(Product.name.ilike(f"%{search.strip()}%"))

    result = await db.execute(stmt)
    return [_serialize_product(p) for p in result.scalars().all()]


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def public_create_order(
    data: PublicOrderCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    branch_res = await db.execute(
        select(Branch).where(Branch.id == data.branch_id, Branch.is_active.is_(True))
    )
    branch = branch_res.scalar_one_or_none()
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sucursal no disponible")

    org_id = branch.organization_id

    settings_res = await db.execute(select(BranchSetting).where(BranchSetting.branch_id == branch.id))
    b_settings = settings_res.scalar_one_or_none()
    tax_rate = Decimal(str(b_settings.tax_rate)) / Decimal("100") if b_settings else Decimal("0.07")

    # Registrar cliente invitado
    customer = Customer(
        organization_id=org_id,
        full_name=data.customer_name.strip(),
        phone=data.customer_phone.strip(),
        is_guest=True,
    )
    db.add(customer)
    await db.flush()

    order_items: list[OrderItem] = []
    subtotal = Decimal("0.00")

    for item_in in data.items:
        prod_res = await db.execute(
            select(Product).where(
                Product.id == item_in.product_id,
                Product.organization_id == org_id,
                Product.is_active.is_(True),
            )
        )
        product = prod_res.scalar_one_or_none()
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Uno de los productos ya no está disponible",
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
    order_number = f"WEB-{datetime.now(timezone.utc).strftime('%H%M%S')}-{str(uuid.uuid4())[:4].upper()}"

    full_notes = f"Cliente: {data.customer_name.strip()} ({data.customer_phone.strip()})"
    if data.notes:
        full_notes += f" | {data.notes.strip()}"

    order = Order(
        organization_id=org_id,
        branch_id=branch.id,
        customer_id=customer.id,
        order_number=order_number,
        order_type=data.order_type,
        status="pending",
        subtotal=subtotal,
        tax_amount=tax_amount,
        service_charge=Decimal("0.00"),
        total=total,
        notes=full_notes,
        items=order_items,
    )
    db.add(order)
    await db.flush()

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            from_status=None,
            to_status="pending",
            notes="Pedido realizado desde el portal público",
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