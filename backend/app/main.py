import asyncio
import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base, SessionLocal
from .seed import seed_database
from .models import User, Node
from .routers import auth, graph, simulate, copilot, reports
from .websocket_manager import ws_manager

# Ensure DB tables are created
Base.metadata.create_all(bind=engine)

# Auto-seed database if no users exist
db = SessionLocal()
try:
    if db.query(User).count() == 0:
        print("Empty database detected on startup. Auto-seeding initial graph...")
        seed_database()
finally:
    db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start background telemetry generator loop
    telemetry_task = asyncio.create_task(ws_manager.start_telemetry_loop())
    yield
    # Shutdown
    ws_manager.is_running_stream = False
    telemetry_task.cancel()

app = FastAPI(
    title="AI Digital Nation Twin — Backend API",
    description="Live digital twin platform predicting cross-domain cascading failures across power, water, transport, and telecom infrastructure.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for Next.js frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router)
app.include_router(graph.router)
app.include_router(simulate.router)
app.include_router(copilot.router)
app.include_router(reports.router)

# Real-time WebSocket Telemetry & Control Feed
@app.websocket("/ws/telemetry")
async def websocket_telemetry_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            data_text = await websocket.receive_text()
            try:
                msg = json.loads(data_text)
                msg_type = msg.get("type")

                if msg_type == "PING":
                    await websocket.send_json({"type": "PONG", "timestamp": msg.get("timestamp")})

                elif msg_type == "INJECT_FAILURE":
                    node_id = msg.get("node_id")
                    if node_id:
                        db_session = SessionLocal()
                        try:
                            node = db_session.query(Node).filter(Node.id == node_id).first()
                            if node:
                                node.status = "critical"
                                node.current_load = node.capacity * 1.3
                                db_session.commit()
                                await ws_manager.broadcast({
                                    "type": "ALERT",
                                    "message": f"🚨 EMERGENCY INJECTION: Node '{node.name}' forced to CRITICAL status!",
                                    "node_id": node.id,
                                    "status": "critical"
                                })
                        finally:
                            db_session.close()

                elif msg_type == "MITIGATE_ALL":
                    db_session = SessionLocal()
                    try:
                        all_nodes = db_session.query(Node).all()
                        for n in all_nodes:
                            n.status = "nominal"
                            n.current_load = n.capacity * 0.6
                        db_session.commit()
                        await ws_manager.broadcast({
                            "type": "ALERT",
                            "message": "🛡️ SYSTEM RESTORED: All infrastructure sectors mitigated to nominal status.",
                            "status": "nominal"
                        })
                    finally:
                        db_session.close()

                elif msg_type == "SET_RATE":
                    interval = float(msg.get("interval", 1.5))
                    ws_manager.tick_interval = max(0.5, min(10.0, interval))

            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        print(f"[WebSocket] Endpoint exception: {e}")
        ws_manager.disconnect(websocket)

@app.get("/")
def root():
    return {
        "system": "AI Digital Nation Twin Mission Control API",
        "status": "nominal",
        "websocket": "/ws/telemetry",
        "docs": "/docs",
        "version": "1.0.0"
    }

