import uuid
from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class CategoryCreate(BaseModel):
    name: str
    description: str | None = None
    sort_order: int = 0


class CategoryOut(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    description: str | None
    sort_order: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    category_id: uuid.UUID
    name: str
    description: str | None = None
    base_price: Decimal
    prep_time_minutes: int = 15
    is_featured: bool = False
    image_url: str | None = None


class ProductUpdate(BaseModel):
    category_id: uuid.UUID | None = None
    name: str | None = None
    description: str | None = None
    base_price: Decimal | None = None
    prep_time_minutes: int | None = None
    is_active: bool | None = None
    is_featured: bool | None = None
    image_url: str | None = None


class ProductOut(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    category_id: uuid.UUID
    category_name: str | None = None
    name: str
    description: str | None
    base_price: Decimal
    prep_time_minutes: int
    is_active: bool
    is_featured: bool
    image_url: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)