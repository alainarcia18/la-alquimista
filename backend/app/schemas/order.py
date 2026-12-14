import uuid
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class OrderItemCreate(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(ge=1, default=1)
    notes: str | None = None


class OrderCreate(BaseModel):
    branch_id: uuid.UUID
    order_type: str = "dine_in"  # dine_in | takeaway | delivery
    dining_table_id: uuid.UUID | None = None
    notes: str | None = None
    items: list[OrderItemCreate] = Field(min_length=1)


class OrderStatusUpdate(BaseModel):
    status: str  # pending | preparing | ready | delivered | cancelled
    notes: str | None = None


class OrderItemOut(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID | None
    product_name_snapshot: str
    unit_price_snapshot: Decimal
    quantity: int
    line_total: Decimal
    notes: str | None

    model_config = ConfigDict(from_attributes=True)


class OrderOut(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    branch_id: uuid.UUID
    order_number: str
    order_type: str
    status: str
    subtotal: Decimal
    tax_amount: Decimal
    service_charge: Decimal
    total: Decimal
    notes: str | None
    created_at: datetime
    items: list[OrderItemOut] = []

    model_config = ConfigDict(from_attributes=True)