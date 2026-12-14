import pytest
import jwt

from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)


def test_argon2_password_hashing():
    plain = "NexoraSecure2026!"
    hashed = hash_password(plain)

    assert hashed != plain
    assert hashed.startswith("$argon2")
    assert verify_password(plain, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False


def test_jwt_access_token_creation_and_decoding():
    token = create_access_token(
        subject="user-123",
        extra_claims={"is_superadmin": False},
    )
    payload = decode_access_token(token)

    assert payload["sub"] == "user-123"
    assert payload["type"] == "access"
    assert payload["is_superadmin"] is False
    assert "exp" in payload


def test_jwt_invalid_token_raises():
    with pytest.raises(jwt.PyJWTError):
        decode_access_token("token.invalido.aqui")


def test_refresh_token_generation_and_hash():
    raw_1 = generate_refresh_token()
    raw_2 = generate_refresh_token()

    assert raw_1 != raw_2
    assert len(raw_1) >= 40
    assert hash_refresh_token(raw_1) == hash_refresh_token(raw_1)
    assert hash_refresh_token(raw_1) != hash_refresh_token(raw_2)