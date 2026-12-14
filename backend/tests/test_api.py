import httpx
import pytest

BASE_URL = "http://localhost:8000/api/v1"


@pytest.fixture(scope="module")
def auth_headers():
    res = httpx.post(
        f"{BASE_URL}/auth/login",
        json={"email": "admin@nexora.com", "password": "Admin123!"},
    )
    assert res.status_code == 200
    data = res.json()
    token = data["access_token"]

    me = httpx.get(
        f"{BASE_URL}/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    org_id = me.json()["memberships"][0]["organization_id"]

    return {
        "Authorization": f"Bearer {token}",
        "X-Organization-ID": org_id,
    }


def test_health_check():
    res = httpx.get(f"{BASE_URL}/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["database"] == "ok"
    assert body["redis"] == "ok"


def test_login_invalid_credentials():
    res = httpx.post(
        f"{BASE_URL}/auth/login",
        json={"email": "admin@nexora.com", "password": "ClaveIncorrecta"},
    )
    assert res.status_code == 401


def test_protected_endpoint_requires_token():
    res = httpx.get(f"{BASE_URL}/branches")
    assert res.status_code == 403


def test_list_branches_authenticated(auth_headers):
    res = httpx.get(f"{BASE_URL}/branches", headers=auth_headers)
    assert res.status_code == 200
    branches = res.json()
    assert isinstance(branches, list)
    assert len(branches) >= 1


def test_public_portal_endpoints():
    branches = httpx.get(f"{BASE_URL}/public/branches")
    categories = httpx.get(f"{BASE_URL}/public/categories")
    products = httpx.get(f"{BASE_URL}/public/products")

    assert branches.status_code == 200
    assert categories.status_code == 200
    assert products.status_code == 200
    assert len(branches.json()) >= 1


def test_order_lifecycle_and_invalid_transition(auth_headers):
    branches = httpx.get(f"{BASE_URL}/branches", headers=auth_headers).json()
    products = httpx.get(f"{BASE_URL}/products", headers=auth_headers).json()

    if not products:
        pytest.skip("No hay productos creados para probar el flujo de pedidos.")

    branch_id = branches[0]["id"]
    product_id = products[0]["id"]

    # 1. Crear pedido
    create_res = httpx.post(
        f"{BASE_URL}/orders",
        headers=auth_headers,
        json={
            "branch_id": branch_id,
            "order_type": "dine_in",
            "notes": "Pedido de prueba automatizada Pytest",
            "items": [{"product_id": product_id, "quantity": 2}],
        },
    )
    assert create_res.status_code == 201
    order = create_res.json()
    order_id = order["id"]
    assert order["status"] == "pending"

    # 2. Transición inválida (pending -> delivered directamente debe fallar con 400)
    bad_transition = httpx.patch(
        f"{BASE_URL}/kitchen/orders/{order_id}/status",
        headers=auth_headers,
        json={"status": "delivered"},
    )
    assert bad_transition.status_code == 400

    # 3. Transiciones válidas: pending -> preparing -> ready -> delivered
    for next_status in ["preparing", "ready", "delivered"]:
        step = httpx.patch(
            f"{BASE_URL}/kitchen/orders/{order_id}/status",
            headers=auth_headers,
            json={"status": next_status},
        )
        assert step.status_code == 200
        assert step.json()["status"] == next_status