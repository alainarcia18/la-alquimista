import uuid
from datetime import time
from sqlalchemy import (
    Boolean, ForeignKey, Integer, String, Time,
    UniqueConstraint, Index, Numeric
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.base import UUIDMixin, TimestampMixin


class Organization(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    tax_id: Mapped[str | None] = mapped_column(String(50), nullable=True)
    email: Mapped[str | None] = mapped_column(String(150), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    plan: Mapped[str] = mapped_column(String(50), default="professional", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    branches: Mapped[list["Branch"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )


class Branch(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "branches"
    __table_args__ = (
        UniqueConstraint("id", "organization_id", name="uq_branch_id_org"),
        UniqueConstraint("organization_id", "slug", name="uq_branch_org_slug"),
        Index("idx_branches_org_active", "organization_id", "is_active"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    organization: Mapped["Organization"] = relationship(back_populates="branches")
    hours: Mapped[list["BranchHour"]] = relationship(
        back_populates="branch", cascade="all, delete-orphan"
    )
    settings: Mapped["BranchSetting | None"] = relationship(
        back_populates="branch", uselist=False, cascade="all, delete-orphan"
    )


class BranchHour(UUIDMixin, Base):
    __tablename__ = "branch_hours"
    __table_args__ = (
        UniqueConstraint("branch_id", "day_of_week", name="uq_branch_day"),
    )

    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0=Lunes .. 6=Domingo
    open_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    close_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    is_closed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    branch: Mapped["Branch"] = relationship(back_populates="hours")


class BranchSetting(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "branch_settings"

    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    tax_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=7.00, nullable=False)
    service_charge_rate: Mapped[float] = mapped_column(Numeric(5, 2), default=0.00, nullable=False)
    allow_guest_orders: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    allow_delivery: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    allow_reservations: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD", nullable=False)

    branch: Mapped["Branch"] = relationship(back_populates="settings")