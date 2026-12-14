import uuid
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import require_permission
from app.database.session import get_db
from app.models.auth import User
from app.models.menu import Category, Product, ProductImage
from app.schemas.menu import (
    CategoryCreate,
    CategoryOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
)

router = APIRouter(tags=["Menú Digital"])


def _resolve_org_id(user: User, x_organization_id: uuid.UUID | None) -> uuid.UUID:
    if x_organization_id:
        return x_organization_id
    for m in user.memberships:
        if m.is_active:
            return m.organization_id
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Organización no especificada")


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


# --- CATEGORÍAS ---

@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(
    current_user: User = Depends(require_permission("menu:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Category)
        .where(Category.organization_id == org_id)
        .order_by(Category.sort_order.asc(), Category.name.asc())
    )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    data: CategoryCreate,
    current_user: User = Depends(require_permission("menu:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    exists = await db.execute(
        select(Category).where(Category.organization_id == org_id, Category.name == data.name.strip())
    )
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="La categoría ya existe")

    cat = Category(
        organization_id=org_id,
        name=data.name.strip(),
        description=data.description,
        sort_order=data.sort_order,
    )
    db.add(cat)
    await db.commit()
    await db.refresh(cat)
    return cat


# --- PRODUCTOS ---

@router.get("/products", response_model=list[ProductOut])
async def list_products(
    category_id: uuid.UUID | None = None,
    current_user: User = Depends(require_permission("menu:read")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Product)
        .where(Product.organization_id == org_id)
        .options(selectinload(Product.category), selectinload(Product.images))
        .order_by(Product.created_at.desc())
    )
    if category_id:
        stmt = stmt.where(Product.category_id == category_id)

    result = await db.execute(stmt)
    products = result.scalars().all()
    return [_serialize_product(p) for p in products]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
async def create_product(
    data: ProductCreate,
    current_user: User = Depends(require_permission("menu:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)

    cat_res = await db.execute(
        select(Category).where(Category.id == data.category_id, Category.organization_id == org_id)
    )
    if not cat_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Categoría no encontrada")

    product = Product(
        organization_id=org_id,
        category_id=data.category_id,
        name=data.name.strip(),
        description=data.description,
        base_price=data.base_price,
        prep_time_minutes=data.prep_time_minutes,
        is_featured=data.is_featured,
    )
    db.add(product)
    await db.flush()

    if data.image_url:
        db.add(ProductImage(product_id=product.id, url=data.image_url.strip(), is_primary=True))

    await db.commit()

    stmt = (
        select(Product)
        .where(Product.id == product.id)
        .options(selectinload(Product.category), selectinload(Product.images))
    )
    saved = (await db.execute(stmt)).scalar_one()
    return _serialize_product(saved)


@router.put("/products/{product_id}", response_model=ProductOut)
async def update_product(
    product_id: uuid.UUID,
    data: ProductUpdate,
    current_user: User = Depends(require_permission("menu:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    stmt = (
        select(Product)
        .where(Product.id == product_id, Product.organization_id == org_id)
        .options(selectinload(Product.category), selectinload(Product.images))
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Producto no encontrado")

    if data.category_id is not None:
        product.category_id = data.category_id
    if data.name is not None:
        product.name = data.name.strip()
    if data.description is not None:
        product.description = data.description
    if data.base_price is not None:
        product.base_price = data.base_price
    if data.prep_time_minutes is not None:
        product.prep_time_minutes = data.prep_time_minutes
    if data.is_active is not None:
        product.is_active = data.is_active
    if data.is_featured is not None:
        product.is_featured = data.is_featured

    if data.image_url is not None:
        for img in product.images:
            img.is_primary = False
        if data.image_url.strip():
            db.add(ProductImage(product_id=product.id, url=data.image_url.strip(), is_primary=True))

    await db.commit()

    refreshed = (await db.execute(stmt)).scalar_one()
    return _serialize_product(refreshed)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: uuid.UUID,
    current_user: User = Depends(require_permission("menu:manage")),
    x_organization_id: uuid.UUID | None = Header(default=None, alias="X-Organization-ID"),
    db: AsyncSession = Depends(get_db),
):
    org_id = _resolve_org_id(current_user, x_organization_id)
    result = await db.execute(
        select(Product).where(Product.id == product_id, Product.organization_id == org_id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Producto no encontrado")

    await db.delete(product)
    await db.commit()