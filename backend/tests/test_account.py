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


def _request(forwarded=None, host="10.0.0.9"):
    from starlette.requests import Request
    headers = [(b"x-forwarded-for", forwarded.encode())] if forwarded is not None else []
    return Request({"type": "http", "headers": headers, "client": (host, 1234)})


@pytest.mark.parametrize("hops,forwarded,expected", [
    (1, "203.0.113.7", "203.0.113.7"),                 # what the proxy saw
    (1, "1.2.3.4, 203.0.113.7", "203.0.113.7"),        # a made-up left entry is ignored
    (2, "1.2.3.4, 203.0.113.7, 10.1.1.1", "203.0.113.7"),
    (1, None, "10.0.0.9"),                             # no proxy: the socket address
    (0, "1.2.3.4", "10.0.0.9"),                        # header not trusted at all
    (3, "203.0.113.7", "203.0.113.7"),                 # fewer entries than hops
])
def test_client_ip_trusts_only_entries_added_by_our_proxies(monkeypatch, hops, forwarded, expected):
    settings = type("S", (), {"trusted_proxy_hops": hops})()
    monkeypatch.setattr("app.core.config.get_settings", lambda: settings)
    assert ratelimit.client_ip(_request(forwarded)) == expected


def test_a_caller_cannot_dodge_a_rate_limit_by_changing_x_forwarded_for(client, monkeypatch):
    from app.api.routes import programs
    monkeypatch.setattr(programs.certificate_service, "verify", lambda code: {"code": code})
    monkeypatch.setattr(programs, "certificate_lookups", ratelimit.RateLimiter(limit=2, window_seconds=60))
    codes = [client.get(f"/api/v1/certificates/verify/BLECA-{i}",
                        headers={"X-Forwarded-For": f"198.51.100.{i}, 203.0.113.7"}).status_code for i in range(3)]
    assert codes == [200, 200, 429]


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


def test_oversized_request_bodies_are_refused_before_the_route_runs(client):
    from app.core import bodylimit
    sign_in()
    big = "x" * (bodylimit.DEFAULT_LIMIT + 10)
    r = client.post("/api/v1/client-errors", content=big, headers={"Content-Type": "application/json"})
    assert r.status_code == 413 and r.json()["detail"] == "This request is too large."

    def chunks():  # no Content-Length: the bytes are counted as they arrive
        for _ in range(3):
            yield b"x" * (bodylimit.DEFAULT_LIMIT // 2)
    r = client.post("/api/v1/client-errors", content=chunks(), headers={"Content-Type": "application/json"})
    assert r.status_code == 413
    # ordinary bodies are untouched
    assert client.post("/api/v1/client-errors", json={"message": "ok"}).status_code in (204, 429)


def test_material_uploads_get_room_for_a_full_size_pdf():
    from app.core import bodylimit
    from app.services.course_management_rules import MAX_PDF_BYTES
    assert bodylimit.limit_for("/api/v1/admin/courses/abc/materials") > MAX_PDF_BYTES
    assert bodylimit.limit_for("/api/v1/admin/courses/abc/lessons") == bodylimit.DEFAULT_LIMIT
