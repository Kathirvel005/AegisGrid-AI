import asyncio
import datetime
import json
import random
from typing import List, Dict, Any, Set
from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from .database import SessionLocal
from .models import Node, Edge

class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self.is_running_stream: bool = False
        self.tick_interval: float = 1.5  # Seconds per telemetry tick
        self.stream_task: asyncio.Task = None

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)
        print(f"[WebSocket] Client connected. Total active: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)
        print(f"[WebSocket] Client disconnected. Total active: {len(self.active_connections)}")

    async def broadcast(self, message: Dict[str, Any]):
        if not self.active_connections:
            return
        dead_connections = set()
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"[WebSocket] Error broadcasting to client: {e}")
                dead_connections.add(connection)
        for dead in dead_connections:
            self.disconnect(dead)

    async def start_telemetry_loop(self):
        if self.is_running_stream:
            return
        self.is_running_stream = True
        print("[WebSocket] Starting background SCADA telemetry broadcast loop...")
        
        # State tracking for continuous waveform realism
        base_freq = 50.00
        base_psi = 84.5
        base_latency = 11.2
        base_traffic = 54.0

        tick_counter = 0

        while self.is_running_stream:
            try:
                await asyncio.sleep(self.tick_interval)
                tick_counter += 1

                # Generate small natural oscillations
                freq = round(base_freq + random.uniform(-0.04, 0.04), 3)
                psi = round(max(40.0, base_psi + random.uniform(-1.5, 1.5)), 1)
                latency = round(max(5.0, base_latency + random.uniform(-1.2, 1.8)), 1)
                traffic = round(min(100.0, max(10.0, base_traffic + random.uniform(-2.0, 2.5))), 1)

                # Query database nodes for live state
                db: Session = SessionLocal()
                node_updates = []
                system_status = "nominal"
                crit_count = 0
                deg_count = 0

                try:
                    nodes = db.query(Node).all()
                    for n in nodes:
                        # Slight live load fluctuation for realism
                        jitter = random.uniform(-1.5, 1.5)
                        simulated_live_load = round(max(5.0, min(n.capacity * 1.3, n.current_load + jitter)), 1)
                        
                        if n.status in ["critical", "offline"]:
                            crit_count += 1
                        elif n.status == "degraded":
                            deg_count += 1

                        node_updates.append({
                            "id": n.id,
                            "name": n.name,
                            "domain": n.domain,
                            "status": n.status,
                            "live_load": simulated_live_load,
                            "capacity": n.capacity,
                            "load_percent": round((simulated_live_load / max(1.0, n.capacity)) * 100, 1)
                        })
                finally:
                    db.close()

                if crit_count > 0:
                    system_status = "critical"
                elif deg_count > 0:
                    system_status = "degraded"

                # Generate occasional synthetic SCADA anomaly alerts
                alerts = []
                if random.random() < 0.15:
                    sample_nodes = [n for n in node_updates if n["status"] == "nominal"]
                    if sample_nodes:
                        target = random.choice(sample_nodes)
                        anomaly_types = [
                            f"Micro-voltage oscillation (±1.4%) recorded at {target['name']}",
                            f"Flow pressure harmonic fluctuation on feeder to {target['name']}",
                            f"Fiber telemetry heartbeat latency spike (+3.2ms) at {target['name']}",
                            f"Transient load adjustment detected on {target['name']} link"
                        ]
                        alerts.append({
                            "id": f"alt-{tick_counter}",
                            "timestamp": datetime.datetime.utcnow().isoformat(),
                            "node_id": target["id"],
                            "node_name": target["name"],
                            "domain": target["domain"],
                            "severity": "info",
                            "message": random.choice(anomaly_types)
                        })

                payload = {
                    "type": "TELEMETRY_TICK",
                    "tick": tick_counter,
                    "timestamp": datetime.datetime.utcnow().isoformat(),
                    "system_status": system_status,
                    "metrics": {
                        "power": {
                            "grid_frequency_hz": freq,
                            "total_load_mw": sum(n["live_load"] for n in node_updates if n["domain"] == "power"),
                            "total_capacity_mw": sum(n["capacity"] for n in node_updates if n["domain"] == "power"),
                            "voltage_stability_idx": round(0.98 + random.uniform(-0.02, 0.02), 3)
                        },
                        "water": {
                            "main_pressure_psi": psi,
                            "flow_rate_kl_s": round(42.5 + random.uniform(-2.0, 2.0), 1),
                            "reservoir_level_pct": round(87.4 + random.uniform(-0.5, 0.5), 1)
                        },
                        "telecom": {
                            "core_latency_ms": latency,
                            "throughput_tbps": round(14.8 + random.uniform(-0.4, 0.6), 2),
                            "packet_drop_rate_pct": round(max(0.01, random.uniform(0.02, 0.08)), 3)
                        },
                        "transport": {
                            "corridor_congestion_pct": traffic,
                            "avg_transit_speed_kmh": round(max(20.0, 68.0 - (traffic * 0.4)), 1),
                            "emergency_corridor_delay_min": round(max(0.0, (traffic - 50.0) * 0.15), 1)
                        }
                    },
                    "node_updates": node_updates,
                    "alerts": alerts
                }

                await self.broadcast(payload)

            except Exception as ex:
                print(f"[WebSocket] Telemetry loop error: {ex}")
                await asyncio.sleep(2)

ws_manager = ConnectionManager()
