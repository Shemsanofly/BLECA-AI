import pytest
from fastapi.testclient import TestClient

from app.api.routes import account
from app.core import ratelimit
from app.core.observability import init_error_reporting
from app.core.security import CurrentUser, get_current_user
from app.main import app


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def sign_in(roles=("learner",)):
    user = CurrentUser(id="11111111-1111-4111-8111-111111111111", email="a@example.org", roles=frozenset(roles))
    app.dependency_overrides[get_current_user] = lambda: user
    return user


def test_rate_limiter_allows_up_to_the_limit_within_the_window():
    now = [0.0]
    limiter = ratelimit.RateLimiter(limit=2, window_seconds=60, clock=lambda: now[0])
    assert limiter.allow("a") and limiter.allow("a") and not limiter.allow("a")
    assert limiter.allow("b")            # other callers are counted separately
    now[0] = 61
    assert limiter.allow("a")            # the window has passed


def test_scrub_removes_emails_tokens_and_query_strings():
    raw = "Failed for amina@example.org at /tutor?c=123 token eyJhbGciOi.eyJzdWIiOiIx.c2lnbmF0dXJl"
    assert account.scrub(raw) == "Failed for [email] at /tutor token [token]"


def test_api_responses_carry_security_headers_and_a_request_id(client):
    r = client.get("/health")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert len(r.headers["X-Request-ID"]) == 16
    assert client.get("/health", headers={"X-Request-ID": "abc"}).headers["X-Request-ID"] == "abc"


def test_client_errors_are_scrubbed_reported_and_rate_limited(client, monkeypatch):
    sent = []
    monkeypatch.setattr(account, "report", lambda message, context: sent.append((message, context)))
    monkeypatch.setattr(account, "client_error_reports", ratelimit.RateLimiter(limit=2, window_seconds=60))
    body = {"message": "TypeError for amina@example.org", "path": "/results?x=1", "stack": "at a (b.js:1)"}
    assert client.post("/api/v1/client-errors", json=body).status_code == 204
    assert sent[0][0] == "Frontend error: TypeError for [email]" and sent[0][1]["path"] == "/results"
    client.post("/api/v1/client-errors", json=body)
    assert client.post("/api/v1/client-errors", json=body).status_code == 429
    assert client.post("/api/v1/client-errors", json={"message": "x" * 2000}).status_code == 422


def test_certificate_lookups_are_rate_limited(client, monkeypatch):
    from app.api.routes import programs
    monkeypatch.setattr(programs.certificate_service, "verify", lambda code: {"code": code})
    monkeypatch.setattr(programs, "certificate_lookups", ratelimit.RateLimiter(limit=3, window_seconds=60))
    codes = [client.get(f"/api/v1/certificates/verify/BLECA-{i}").status_code for i in range(4)]
    assert codes == [200, 200, 200, 429]


def test_export_downloads_a_file_and_is_rate_limited(client, monkeypatch):
    sign_in()
    monkeypatch.setattr(account.privacy_service, "export", lambda uid: {"profile": {"id": uid}})
    monkeypatch.setattr(account, "data_exports", ratelimit.RateLimiter(limit=1, window_seconds=3600))
    r = client.get("/api/v1/me/export")
    assert r.status_code == 200 and r.json()["profile"]["id"].startswith("1111")
    assert r.headers["Content-Disposition"].startswith('attachment; filename="bleca-my-data-')
    assert r.headers["Cache-Control"] == "no-store"
    assert client.get("/api/v1/me/export").status_code == 429


def test_account_deletion_needs_the_confirmation_word(client, monkeypatch):
    user = sign_in()
    deleted = []
    monkeypatch.setattr(account.privacy_service, "delete_account", lambda uid, roles: deleted.append(uid))
    assert client.request("DELETE", "/api/v1/me", json={"confirm": "yes"}).status_code == 422
    assert deleted == []
    assert client.request("DELETE", "/api/v1/me", json={"confirm": "DELETE"}).status_code == 204
    assert deleted == [user.id]


def test_error_reporting_is_off_without_a_dsn():
    assert init_error_reporting(None, "test", 0.0) is False
