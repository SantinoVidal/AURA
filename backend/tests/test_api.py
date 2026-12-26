from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)
def test_health():
    assert client.get("/health").json()["status"] == "ok"
def test_translation():
    payload={"company_name":"Northwind","industry":"Retail",
      "challenge":"Sales are rising but gross margin has declined in recent quarters.",
      "desired_outcome":"Understand the drivers and identify actions to improve margin."}
    r=client.post("/api/v1/translation",json=payload)
    assert r.status_code==200
    assert r.json()["approval_required"] is True
    assert len(r.json()["requirements"]) >= 1
