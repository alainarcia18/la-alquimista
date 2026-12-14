import uuid
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class BranchCreate(BaseModel):
    name: str
    slug: str
    address: str | None = None
    phone: str | None = None


class BranchUpdate(BaseModel):
    name: str | None = None
    address: str | None = None
    phone: str | None = None


class BranchStatusUpdate(BaseModel):
    is_active: bool


class BranchOut(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    slug: str
    address: str | None
    phone: str | None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)