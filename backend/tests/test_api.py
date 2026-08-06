import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base, get_db
from app.main import app
from app.seed import seed_database

SQLALCHEMY_DATABASE_URL = "sqlite:///./test_twin.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    # Seed data
    db = TestingSessionLocal()
    seed_database(db=db)
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)

client = TestClient(app)

def get_auth_header(username="admin", password="admin123"):
    response = client.post("/auth/login", data={"username": username, "password": password})
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

def test_root_endpoint():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["status"] == "nominal"

def test_login_and_auth():
    res = client.post("/auth/login", data={"username": "admin", "password": "admin123"})
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["user"]["role"] == "admin"

def test_get_graph_and_risk_scores():
    headers = get_auth_header()
    res = client.get("/graph", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total_nodes"] >= 20
    assert len(data["nodes"]) >= 20
    assert len(data["edges"]) >= 20
    assert "risk_score" in data["nodes"][0]

def test_rbac_enforcement():
    # Viewer should be forbidden from creating nodes
    viewer_headers = get_auth_header("viewer", "viewer123")
    res = client.post("/graph/node", json={
        "id": "pow-test",
        "name": "Test Node",
        "domain": "power",
        "lat": 37.77,
        "lng": -122.41
    }, headers=viewer_headers)
    assert res.status_code == 403

def test_simulation_cascade():
    headers = get_auth_header()
    sim_res = client.post("/simulate", json={
        "initial_failure_node_id": "pow-node-02", # Substation North
        "scenario_params": {"weather": "monsoon_flood", "severity": 1.2}
    }, headers=headers)
    assert sim_res.status_code == 200
    sim_data = sim_res.json()
    assert len(sim_data["cascade_path"]) >= 2
    assert sim_data["cascade_path"][0]["node_id"] == "pow-node-02"
    assert sim_data["cascade_path"][0]["tick"] == 0

def test_copilot_grounded_query():
    headers = get_auth_header()
    res = client.post("/copilot/query", json={
        "prompt": "What happens if Power Substation North fails during a flood?"
    }, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "response" in data
    assert len(data["citations"]) > 0
