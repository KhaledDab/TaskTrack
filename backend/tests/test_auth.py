import pytest
from fastapi.routing import APIRoute

from app.api.deps import get_api_token, require_token
from app.config import Settings, check_auth_config, docs_options
from app.main import app

TOKEN = "s3cret-token-0123456789"
PUBLIC_PATHS = {"/health"}


@pytest.fixture
def auth_on(client):
    app.dependency_overrides[get_api_token] = lambda: TOKEN
    return client


def test_no_token_configured_allows_requests(client):
    assert client.get("/tasks").status_code == 200


def test_every_api_route_requires_the_token():
    """Guards against a new router being registered without require_token."""
    unprotected = [
        route.path
        for route in app.routes
        if isinstance(route, APIRoute)
        and route.path not in PUBLIC_PATHS
        and require_token not in {dep.call for dep in route.dependant.dependencies}
    ]
    assert unprotected == []


@pytest.mark.parametrize("path", ["/tasks", "/projects", "/tasks/1"])
def test_missing_token_is_rejected(auth_on, path):
    response = auth_on.get(path)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": "Missing or invalid API token"}


def test_wrong_token_is_rejected(auth_on):
    response = auth_on.get("/tasks", headers={"Authorization": "Bearer nope"})
    assert response.status_code == 401


def test_wrong_scheme_is_rejected(auth_on):
    response = auth_on.get("/tasks", headers={"Authorization": f"Basic {TOKEN}"})
    assert response.status_code == 401


def test_correct_token_is_accepted(auth_on):
    headers = {"Authorization": f"Bearer {TOKEN}"}
    assert auth_on.get("/tasks", headers=headers).status_code == 200
    created = auth_on.post("/projects", json={"name": "Thesis", "area": "study"}, headers=headers)
    assert created.status_code == 201


def test_health_needs_no_token(auth_on):
    assert auth_on.get("/health").status_code == 200


def test_parse_endpoint_needs_token(auth_on):
    assert auth_on.post("/tasks/parse", json={"text": "call mom"}).status_code == 401


@pytest.mark.parametrize("api_token", [None, "", " " * 32, "short"])
def test_require_auth_without_strong_token_fails_fast(api_token):
    with pytest.raises(RuntimeError, match="API_TOKEN"):
        check_auth_config(Settings(_env_file=None, require_auth=True, api_token=api_token))


@pytest.mark.parametrize(
    ("require_auth", "api_token"), [(True, TOKEN), (False, None), (False, TOKEN)]
)
def test_valid_auth_configs_pass(require_auth, api_token):
    check_auth_config(Settings(_env_file=None, require_auth=require_auth, api_token=api_token))


def test_docs_hidden_when_auth_required():
    hidden = docs_options(Settings(_env_file=None, require_auth=True, api_token=TOKEN))
    assert hidden == {"docs_url": None, "redoc_url": None, "openapi_url": None}
    assert docs_options(Settings(_env_file=None)) == {}
