# NEXORA — Plataforma SaaS de Gestión de Restaurantes

Plataforma integral multi-sucursal (*multi-tenant*) para la gestión operativa de restaurantes. Integra panel administrativo, menú digital, toma de pedidos, portal público de clientes y pantalla de cocina (KDS) sincronizados en tiempo real mediante **Redis Pub/Sub** y **WebSockets**.

---

## Arquitectura y Stack Tecnológico

| Capa | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React, TypeScript, Tailwind CSS, Zustand | Panel Administrativo, KDS de Cocina y Portal Público |
| **Backend** | FastAPI (Python 3.12), SQLAlchemy 2.0 Async, Pydantic v2 | API REST, WebSockets y lógica de negocio |
| **Base de Datos** | PostgreSQL 16 + Alembic | Persistencia relacional multi-tenant (32 tablas) y migraciones |
| **Tiempo Real** | Redis 7 (Pub/Sub) + WebSockets | Sincronización instantánea de pedidos y estados KDS |
| **Seguridad** | JWT (Access + Refresh con rotación), Argon2id, RBAC | Autenticación y control de permisos por organización/sucursal |
| **Infraestructura** | Docker & Docker Compose | Contenerización reproducible de servicios |
| **Pruebas** | Pytest + HTTPX | Pruebas unitarias de seguridad y pruebas de integración API |

### Patrones de Diseño Aplicados
* **Multi-Tenancy lógico:** Aislamiento estricto por `organization_id` y `branch_id` en consultas y encabezados (`X-Organization-ID`, `X-Branch-ID`).
* **Snapshots Inmutables:** Los ítems de pedido guardan `product_name_snapshot` y `unit_price_snapshot` para preservar la integridad histórica financiera.
* **Transactional Outbox:** Cada evento crítico (`order.created`, `order.preparing`, `order.ready`, `order.delivered`) se persiste en `outbox_events` dentro de la misma transacción de base de datos.
* **Máquina de Estados de Pedidos:** Validación estricta de transiciones (`pending → preparing → ready → delivered | cancelled`).

---

## Estructura del Proyecto

```text
NEXORA/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Routers: auth, branches, menu, orders, public
│   │   ├── core/            # Configuración, seguridad (Argon2/JWT) y RBAC
│   │   ├── database/        # Sesión asíncrona y script seed.py
│   │   ├── models/          # 32 modelos SQLAlchemy (orgs, auth, menu, ops, orders, system)
│   │   ├── schemas/         # Validación de entrada/salida con Pydantic v2
│   │   ├── services/        # Lógica de autenticación y rotación de tokens
│   │   ├── websocket/       # ConnectionManager con Redis Pub/Sub
│   │   └── main.py          # Punto de entrada FastAPI y lifespan
│   ├── migrations/          # Migraciones versionadas de Alembic
│   ├── tests/               # Suite de pruebas automatizadas (Pytest)
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx             # Portal Público de Clientes (Menú + Carrito)
│       │   ├── login/page.tsx       # Inicio de sesión JWT
│       │   ├── kds/page.tsx         # Pantalla de Cocina (KDS) en tiempo real
│       │   └── admin/               # Dashboard, Sucursales, Menú y Pedidos
│       ├── hooks/                   # useRealtimeEvents (WebSocket con reconexión)
│       ├── services/                # Cliente Axios con auto-refresh JWT
│       └── stores/                  # Estado global con Zustand (auth, branch, cart)
├── infra/docker/                    # Dockerfiles
└── docker-compose.yml