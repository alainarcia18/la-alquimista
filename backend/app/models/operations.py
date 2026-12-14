import uuid
from datetime import date, time
from sqlalchemy import (
    Boolean, Date, ForeignKey, Integer, String, Text, Time,
    UniqueConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base
from app.models.base import UUIDMixin, TimestampMixin


class TableArea(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "table_areas"
    __table_args__ = (
        UniqueConstraint("branch_id", "name", name="uq_table_area_branch_name"),
    )

    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # ej: Salón Principal, Terraza

    tables: Mapped[list["DiningTable"]] = relationship(
        back_populates="area", cascade="all, delete-orphan"
    )


class DiningTable(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "dining_tables"
    __table_args__ = (
        UniqueConstraint("branch_id", "table_number", name="uq_dining_table_branch_num"),
        Index("idx_dining_tables_branch_status", "branch_id", "status"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    area_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("table_areas.id", ondelete="SET NULL"), nullable=True
    )
    table_number: Mapped[str] = mapped_column(String(20), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    # available | occupied | reserved | out_of_service
    status: Mapped[str] = mapped_column(String(30), default="available", nullable=False)

    area: Mapped["TableArea | None"] = relationship(back_populates="tables")


class Customer(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "customers"
    __table_args__ = (
        Index("idx_customers_org_email", "organization_id", "email"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str | None] = mapped_column(String(150), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    is_guest: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    addresses: Mapped[list["CustomerAddress"]] = relationship(
        back_populates="customer", cascade="all, delete-orphan"
    )


class CustomerAddress(UUIDMixin, Base):
    __tablename__ = "customer_addresses"

    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False
    )
    label: Mapped[str] = mapped_column(String(50), default="Casa", nullable=False)
    address_line: Mapped[str] = mapped_column(String(255), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    customer: Mapped["Customer"] = relationship(back_populates="addresses")


class KitchenStation(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "kitchen_stations"
    __table_args__ = (
        UniqueConstraint("branch_id", "name", name="uq_kitchen_station_branch_name"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # ej: Parrilla, Cocina Fría, Bar
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Reservation(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "reservations"
    __table_args__ = (
        Index("idx_reservations_branch_date", "branch_id", "reservation_date", "reservation_time"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    branch_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False
    )
    dining_table_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("dining_tables.id", ondelete="SET NULL"), nullable=True
    )
    customer_name: Mapped[str] = mapped_column(String(150), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(150), nullable=True)
    customer_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    reservation_date: Mapped[date] = mapped_column(Date, nullable=False)
    reservation_time: Mapped[time] = mapped_column(Time, nullable=False)
    party_size: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    # pending | confirmed | cancelled | completed | no_show
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)