from app.errors import AIUnavailableError
from tests.fakes import shift, shifts


def test_shift_crud_flow(client):
    created = client.post(
        "/shifts",
        json={
            "starts_at": "2026-12-08T08:00:00+02:00",
            "ends_at": "2026-12-08T16:00:00+02:00",
            "note": "Café",
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["starts_at"] == "2026-12-08T06:00:00Z"
    assert body["note"] == "Café"

    shift_id = body["id"]
    assert client.get(f"/shifts/{shift_id}").json()["ends_at"] == "2026-12-08T14:00:00Z"

    patched = client.patch(f"/shifts/{shift_id}", json={"ends_at": "2026-12-08T18:00:00+02:00"})
    assert patched.json()["ends_at"] == "2026-12-08T16:00:00Z"

    assert client.delete(f"/shifts/{shift_id}").status_code == 204
    assert client.get(f"/shifts/{shift_id}").status_code == 404


def test_list_filters_by_range(client):
    for day in ("08", "10"):
        client.post(
            "/shifts",
            json={"starts_at": f"2026-12-{day}T06:00:00Z", "ends_at": f"2026-12-{day}T14:00:00Z"},
        )
    everything = client.get("/shifts").json()
    assert [s["starts_at"][:10] for s in everything] == ["2026-12-08", "2026-12-10"]

    later = client.get("/shifts", params={"start": "2026-12-09T00:00:00+02:00"}).json()
    assert [s["starts_at"][:10] for s in later] == ["2026-12-10"]
    assert client.get("/shifts", params={"start": "2026-12-09T00:00:00"}).status_code == 422


def test_create_validation(client):
    ends_first = {"starts_at": "2026-12-08T16:00:00Z", "ends_at": "2026-12-08T08:00:00Z"}
    response = client.post("/shifts", json=ends_first)
    assert response.status_code == 422
    assert response.json() == {"detail": "A shift must end after it starts"}

    naive = {"starts_at": "2026-12-08T08:00:00", "ends_at": "2026-12-08T16:00:00"}
    assert client.post("/shifts", json=naive).status_code == 422
    long_note = {**ends_first, "ends_at": "2026-12-08T20:00:00Z", "note": "x" * 201}
    assert client.post("/shifts", json=long_note).status_code == 422


def test_parse_returns_drafts_without_saving(client, fake_shift_models):
    fake_shift_models.output = shifts(
        shift(date="2026-12-08", start_time="22:00", end_time="06:00", note="בר")
    )
    response = client.post("/shifts/parse", json={"text": "משמרת לילה מחר בבר"})
    assert response.status_code == 200
    assert response.json() == [
        {"starts_at": "2026-12-08T20:00:00Z", "ends_at": "2026-12-09T04:00:00Z", "note": "בר"}
    ]
    assert "2026-12-07 21:30 (Monday)" in fake_shift_models.last_contents
    assert client.get("/shifts").json() == []


def test_parse_errors(client, fake_shift_models):
    assert client.post("/shifts/parse", json={"text": ""}).status_code == 422

    response = client.post("/shifts/parse", json={"text": "buy milk"})
    assert response.status_code == 422
    assert "No shift found" in response.json()["detail"]

    fake_shift_models.error = AIUnavailableError("down")
    assert client.post("/shifts/parse", json={"text": "x"}).status_code == 503


def test_parse_without_api_key_is_503(client, monkeypatch):
    from app.ai import shift_parser
    from app.main import app

    del app.dependency_overrides[shift_parser.get_shift_parser]
    shift_parser.get_shift_parser.cache_clear()
    monkeypatch.setattr(shift_parser.settings, "gemini_api_key", None)

    response = client.post("/shifts/parse", json={"text": "shift tomorrow 8-16"})
    assert response.status_code == 503
    assert response.json() == {"detail": "GEMINI_API_KEY is not set"}
