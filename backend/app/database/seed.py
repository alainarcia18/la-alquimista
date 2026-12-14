import asyncio
from decimal import Decimal
from sqlalchemy import select

from app.core.security import hash_password
from app.database.session import AsyncSessionLocal
from app.models.auth import Permission, Role, RolePermission, User, UserMembership
from app.models.menu import Category, Product, ProductImage
from app.models.operations import DiningTable, TableArea
from app.models.organization import Branch, BranchSetting, Organization

PERMISSIONS_DATA = [
    ("organizations:manage", "organizations", "Administrar organizaciones"),
    ("branches:read", "branches", "Ver sucursales"),
    ("branches:manage", "branches", "Crear y editar sucursales"),
    ("users:read", "users", "Ver empleados"),
    ("users:manage", "users", "Administrar empleados y roles"),
    ("menu:read", "menu", "Ver menú y productos"),
    ("menu:manage", "menu", "Administrar categorías, productos y precios"),
    ("tables:read", "tables", "Ver mapa de mesas"),
    ("tables:manage", "tables", "Administrar mesas"),
    ("orders:read", "orders", "Ver pedidos"),
    ("orders:create", "orders", "Crear pedidos"),
    ("orders:update", "orders", "Modificar pedidos"),
    ("kitchen:view", "kitchen", "Ver pantalla KDS"),
    ("kitchen:update", "kitchen", "Actualizar estado en cocina"),
    ("reservations:manage", "reservations", "Administrar reservaciones"),
    ("payments:manage", "payments", "Registrar y consultar pagos"),
    ("reports:view", "reports", "Ver reportes y dashboard"),
]

ROLES_PERMISSIONS = {
    "restaurant_admin": [p[0] for p in PERMISSIONS_DATA if p[0] != "organizations:manage"],
    "branch_admin": [
        "branches:read", "users:read", "users:manage", "menu:read", "menu:manage",
        "tables:read", "tables:manage", "orders:read", "orders:create", "orders:update",
        "kitchen:view", "reservations:manage", "payments:manage", "reports:view",
    ],
    "waiter": ["menu:read", "tables:read", "orders:read", "orders:create", "orders:update"],
    "kitchen": ["kitchen:view", "kitchen:update", "orders:read"],
}

CATEGORIES_SEED = [
    ("Entradas", "Entradas frescas y ensaladas para abrir el apetito", 1),
    ("Platos Fuertes", "Cortes premium, mariscos y especialidades de la casa", 2),
    ("Pizzas", "Pizzas artesanales al horno de piedra", 3),
    ("Pastas", "Pastas italianas preparadas al momento", 4),
    ("Bebidas", "Bebidas refrescantes, jugos naturales y mocktails", 5),
    ("Postres", "Dulces artesanales para cerrar con broche de oro", 6),
]

PRODUCTS_SEED = [
    # (category_name, name, desc, price, prep_min, is_featured, image_url)
    ("Platos Fuertes", "Hamburguesa Clásica", "Carne angus 200g, queso cheddar fundido, lechuga fresca, tomate y salsa NEXORA.", "12.99", 15, True, "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80"),
    ("Pizzas", "Pizza Artesanal", "Masa madre fermentada 48h, mozzarella fior di latte, albahaca fresca y salsa pomodoro.", "15.99", 18, True, "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80"),
    ("Pastas", "Pasta Alfredo", "Fettuccine al dente bañado en cremosa salsa de mantequilla, ajo y queso parmesano.", "14.99", 15, True, "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600&q=80"),
    ("Entradas", "Ensalada César", "Lechuga romana crujiente, pechuga a la parrilla, crutones artesanales y aderezo César.", "11.99", 10, True, "https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=600&q=80"),
    ("Platos Fuertes", "Filete a la Parrilla", "Corte ribeye sellado a la parrilla con mantequilla de romero y espárragos asados.", "18.99", 22, False, "https://images.unsplash.com/photo-1544025162-d76694265947?w=600&q=80"),
    ("Platos Fuertes", "Salmón al Limón", "Filete de salmón noruego dorado con salsa de limón, hierbas finas y vegetales.", "17.99", 18, False, "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&q=80"),
    ("Pastas", "Risotto de Hongos", "Arroz arborio cremoso con hongos portobello salteados, vino blanco y parmesano.", "16.99", 20, False, "https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=600&q=80"),
    ("Platos Fuertes", "Pollo a la BBQ", "Pechuga y muslos glaseados en salsa BBQ ahumada de la casa con papas rústicas.", "15.99", 20, False, "https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=600&q=80"),
    ("Pizzas", "Pizza Pepperoni", "Clásica pizza artesanal con doble pepperoni crujiente y queso mozzarella derretido.", "14.50", 16, False, "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600&q=80"),
    ("Pastas", "Lasaña Boloñesa", "Capas de pasta fresca, ragú de carne cocido a fuego lento, bechamel y queso gratinado.", "15.50", 20, False, "https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=600&q=80"),
    ("Entradas", "Bruschetta Italiana", "Pan ciabatta tostado con tomates cherry marinados, ajo, albahaca y aceite de oliva.", "8.99", 8, False, "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=600&q=80"),
    ("Bebidas", "Limonada de Frutos Rojos", "Refrescante limonada natural infusionada con fresas, moras y hojas de menta.", "4.99", 5, False, "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&q=80"),
    ("Bebidas", "Mojito Virgen de Maracuyá", "Jugo natural de maracuyá, hierbabuena fresca, limón y agua con gas.", "5.50", 5, False, "https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=600&q=80"),
    ("Postres", "Tiramisú Clásico", "Bizcochos soletilla bañados en espresso, crema de mascarpone y cacao puro.", "7.99", 5, False, "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&q=80"),
    ("Postres", "Volcán de Chocolate", "Bizcocho tibio de chocolate amargo con centro fundido y bola de helado de vainilla.", "8.50", 10, False, "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=600&q=80"),
]

EMPLOYEES_SEED = [
    ("Carlos", "Mendoza", "carlos.mendoza@nexora.com", "+507 6123-4501", "branch_admin", "centro"),
    ("Sofía", "Ramírez", "sofia.ramirez@nexora.com", "+507 6123-4502", "waiter", "centro"),
    ("Diego", "Castillo", "diego.castillo@nexora.com", "+507 6123-4503", "kitchen", "centro"),
    ("Valeria", "Torres", "valeria.torres@nexora.com", "+507 6123-4504", "branch_admin", "norte"),
    ("Mateo", "Gómez", "mateo.gomez@nexora.com", "+507 6123-4505", "waiter", "norte"),
    ("Lucía", "Vargas", "lucia.vargas@nexora.com", "+507 6123-4506", "kitchen", "sur"),
]


async def run_seed() -> None:
    async with AsyncSessionLocal() as db:
        # 1. Permisos
        perm_map: dict[str, Permission] = {}
        for code, module, desc in PERMISSIONS_DATA:
            res = await db.execute(select(Permission).where(Permission.code == code))
            perm = res.scalar_one_or_none()
            if not perm:
                perm = Permission(code=code, module=module, description=desc)
                db.add(perm)
                await db.flush()
            perm_map[code] = perm

        # 2. Roles
        role_map: dict[str, Role] = {}
        for role_name, perms in ROLES_PERMISSIONS.items():
            res = await db.execute(select(Role).where(Role.name == role_name))
            role = res.scalar_one_or_none()
            if not role:
                role = Role(name=role_name, description=f"Rol {role_name}")
                db.add(role)
                await db.flush()
                for code in perms:
                    db.add(RolePermission(role_id=role.id, permission_id=perm_map[code].id))
            role_map[role_name] = role

        # 3. Organización y sucursales
        res = await db.execute(select(Organization).where(Organization.slug == "nexora-restaurant"))
        org = res.scalar_one_or_none()
        if not org:
            org = Organization(name="Restaurante NEXORA", slug="nexora-restaurant", email="contacto@nexora.com")
            db.add(org)
            await db.flush()

        branch_map: dict[str, Branch] = {}
        for name, slug, addr in [
            ("Restaurante Centro", "centro", "Av. Principal 123"),
            ("Restaurante Norte", "norte", "Av. Norte 456"),
            ("Restaurante Sur", "sur", "Av. Sur 789"),
        ]:
            b_res = await db.execute(select(Branch).where(Branch.organization_id == org.id, Branch.slug == slug))
            branch = b_res.scalar_one_or_none()
            if not branch:
                branch = Branch(organization_id=org.id, name=name, slug=slug, address=addr)
                db.add(branch)
                await db.flush()
                db.add(BranchSetting(branch_id=branch.id))
            branch_map[slug] = branch

            # Mesas iniciales por sucursal
            area_res = await db.execute(select(TableArea).where(TableArea.branch_id == branch.id, TableArea.name == "Salón Principal"))
            area = area_res.scalar_one_or_none()
            if not area:
                area = TableArea(branch_id=branch.id, name="Salón Principal")
                db.add(area)
                await db.flush()
                for num, cap in [("M-01", 2), ("M-02", 4), ("M-03", 4), ("M-04", 6), ("M-05", 2), ("M-06", 8)]:
                    db.add(DiningTable(
                        organization_id=org.id,
                        branch_id=branch.id,
                        area_id=area.id,
                        table_number=num,
                        capacity=cap,
                        status="available",
                    ))

        # 4. Superadmin y Admin
        res = await db.execute(select(User).where(User.email == "superadmin@nexora.com"))
        if not res.scalar_one_or_none():
            db.add(User(
                first_name="Super", last_name="Admin", email="superadmin@nexora.com",
                password_hash=hash_password("Admin123!"), is_superadmin=True,
            ))

        res = await db.execute(select(User).where(User.email == "admin@nexora.com"))
        if not res.scalar_one_or_none():
            admin_user = User(
                first_name="Administrador", last_name="NEXORA", email="admin@nexora.com",
                password_hash=hash_password("Admin123!"), is_superadmin=False,
            )
            db.add(admin_user)
            await db.flush()
            db.add(UserMembership(
                user_id=admin_user.id, organization_id=org.id, branch_id=None, role_id=role_map["restaurant_admin"].id
            ))

        # 5. Empleados de ejemplo
        for fname, lname, email, phone, r_name, b_slug in EMPLOYEES_SEED:
            u_res = await db.execute(select(User).where(User.email == email))
            if not u_res.scalar_one_or_none():
                emp = User(
                    first_name=fname, last_name=lname, email=email, phone=phone,
                    password_hash=hash_password("Empleado123!"), is_superadmin=False,
                )
                db.add(emp)
                await db.flush()
                db.add(UserMembership(
                    user_id=emp.id,
                    organization_id=org.id,
                    branch_id=branch_map[b_slug].id,
                    role_id=role_map[r_name].id,
                ))

        # 6. Categorías y Productos con imágenes
        cat_map: dict[str, Category] = {}
        for cname, cdesc, sort_order in CATEGORIES_SEED:
            c_res = await db.execute(select(Category).where(Category.organization_id == org.id, Category.name == cname))
            cat = c_res.scalar_one_or_none()
            if not cat:
                cat = Category(organization_id=org.id, name=cname, description=cdesc, sort_order=sort_order)
                db.add(cat)
                await db.flush()
            cat_map[cname] = cat

        for cname, pname, pdesc, price, prep, featured, img_url in PRODUCTS_SEED:
            p_res = await db.execute(select(Product).where(Product.organization_id == org.id, Product.name == pname))
            if not p_res.scalar_one_or_none():
                prod = Product(
                    organization_id=org.id,
                    category_id=cat_map[cname].id,
                    name=pname,
                    description=pdesc,
                    base_price=Decimal(price),
                    prep_time_minutes=prep,
                    is_featured=featured,
                )
                db.add(prod)
                await db.flush()
                db.add(ProductImage(product_id=prod.id, url=img_url, is_primary=True))

        await db.commit()
        print("✅ Seed completo (Menú, Mesas y Empleados) cargado exitosamente.")


if __name__ == "__main__":
    asyncio.run(run_seed())