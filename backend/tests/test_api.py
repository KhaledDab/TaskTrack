import pytest
from google.genai import types

from app.errors import AIUnavailableError
from app.models.enums import Area
from tests.fakes import parsed


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_task_crud_flow(client):
    created = client.post(
        "/tasks",
        json={"title": "Prepare lesson", "area": "tutoring", "due_at": "2026-12-11T14:00:00+02:00"},
    )
    assert created.status_code == 201
    task = created.json()
    assert task["status"] == "todo"
    assert task["priority"] == "medium"
    assert task["due_at"] == "2026-12-11T12:00:00Z"

    task_id = task["id"]
    assert client.get(f"/tasks/{task_id}").json()["title"] == "Prepare lesson"

    done = client.patch(f"/tasks/{task_id}", json={"status": "done"}).json()
    assert done["status"] == "done"
    assert done["completed_at"] is not None

    assert client.get("/tasks", params={"status": "todo"}).json() == []
    assert len(client.get("/tasks", params={"area": "tutoring"}).json()) == 1

    assert client.delete(f"/tasks/{task_id}").status_code == 204
    assert client.get(f"/tasks/{task_id}").status_code == 404


def test_create_task_validation(client):
    assert client.post("/tasks", json={"title": "", "area": "study"}).status_code == 422
    assert client.post("/tasks", json={"title": "x", "area": "gym"}).status_code == 422
    naive = {"title": "x", "area": "study", "due_at": "2026-12-11T14:00:00"}
    assert client.post("/tasks", json=naive).status_code == 422


def test_estimated_minutes_defaults_and_can_be_edited(client):
    task = client.post("/tasks", json={"title": "Read chapter", "area": "study"}).json()
    assert task["estimated_minutes"] == 30

    task_id = task["id"]
    patched = client.patch(f"/tasks/{task_id}", json={"estimated_minutes": 90})
    assert patched.json()["estimated_minutes"] == 90

    created = client.post("/tasks", json={"title": "x", "area": "study", "estimated_minutes": 120})
    assert created.json()["estimated_minutes"] == 120


@pytest.mark.parametrize("minutes", [0, -5, 1441, 2.5, "soon"])
def test_estimated_minutes_out_of_range_is_422(client, minutes):
    body = {"title": "x", "area": "study", "estimated_minutes": minutes}
    assert client.post("/tasks", json=body).status_code == 422
    task_id = client.post("/tasks", json={"title": "x", "area": "study"}).json()["id"]
    response = client.patch(f"/tasks/{task_id}", json={"estimated_minutes": minutes})
    assert response.status_code == 422


def test_create_task_with_unknown_project_is_422(client):
    response = client.post("/tasks", json={"title": "x", "area": "study", "project_id": 5})
    assert response.status_code == 422
    assert "Project 5" in response.json()["detail"]


def test_missing_task_is_404(client):
    assert client.patch("/tasks/99", json={"title": "x"}).status_code == 404
    assert client.delete("/tasks/99").status_code == 404


def test_project_crud_flow(client):
    project = client.post("/projects", json={"name": "Life OS", "area": "projects"}).json()
    client.post("/tasks", json={"title": "a", "area": "projects", "project_id": project["id"]})

    listed = client.get("/projects").json()
    assert [(p["name"], p["open_task_count"]) for p in listed] == [("Life OS", 1)]

    renamed = client.patch(f"/projects/{project['id']}", json={"archived": True}).json()
    assert renamed["archived"] is True
    assert client.get("/projects").json() == []
    assert len(client.get("/projects", params={"include_archived": True}).json()) == 1

    assert client.delete(f"/projects/{project['id']}").status_code == 204
    assert client.get("/tasks").json()[0]["project_id"] is None
    assert client.delete(f"/projects/{project['id']}").status_code == 404


def test_parse_returns_draft_without_saving(client, fake_models):
    project = client.post("/projects", json={"name": "Life OS", "area": "projects"}).json()
    fake_models.output = parsed(
        title="לתקן באג",
        area=Area.work,
        priority="high",
        due_date="2026-12-08",
        due_time="09:00",
        estimated_minutes=45,
        project_name="life os",
    )

    response = client.post("/tasks/parse", json={"text": "לתקן באג ב-Life OS מחר ב-9"})
    assert response.status_code == 200
    assert response.json() == {
        "title": "לתקן באג",
        "area": "projects",
        "priority": "high",
        "due_at": "2026-12-08T07:00:00Z",
        "estimated_minutes": 45,
        "project_id": project["id"],
    }
    assert "2026-12-07 21:30 (Monday)" in fake_models.last_contents
    assert client.get("/tasks").json() == []


def test_parse_ignores_archived_projects(client, fake_models):
    project = client.post("/projects", json={"name": "Old", "area": "projects"}).json()
    client.patch(f"/projects/{project['id']}", json={"archived": True})
    fake_models.output = parsed(project_name="Old")

    assert client.post("/tasks/parse", json={"text": "old thing"}).json()["project_id"] is None
    assert "(none)" in fake_models.last_contents


def test_parse_validation_and_ai_errors(client, fake_models):
    assert client.post("/tasks/parse", json={"text": ""}).status_code == 422

    fake_models.finish_reason = types.FinishReason.SAFETY
    assert client.post("/tasks/parse", json={"text": "x"}).status_code == 422

    fake_models.finish_reason = types.FinishReason.STOP
    fake_models.error = AIUnavailableError("down")
    response = client.post("/tasks/parse", json={"text": "x"})
    assert response.status_code == 503
    assert response.json() == {"detail": "down"}


def test_parse_without_api_key_is_503(client, monkeypatch):
    from app.ai import task_parser
    from app.main import app

    del app.dependency_overrides[task_parser.get_task_parser]
    task_parser.get_task_parser.cache_clear()
    monkeypatch.setattr(task_parser.settings, "gemini_api_key", None)

    response = client.post("/tasks/parse", json={"text": "x"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]
