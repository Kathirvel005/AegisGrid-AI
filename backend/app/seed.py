import json
import uuid
from sqlalchemy.orm import Session
from .database import Base, engine, SessionLocal
from .models import User, Node, Edge
from .auth import get_password_hash

def seed_database(db: Session = None):
    if db is None:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        should_close = True
    else:
        should_close = False

    try:
        print("Seeding Users...")
        users = [
            User(
                id="usr-admin",
                username="admin",
                hashed_password=get_password_hash("admin123"),
                role="admin",
                domain="all"
            ),
            User(
                id="usr-power",
                username="power_operator",
                hashed_password=get_password_hash("power123"),
                role="agency_operator",
                domain="power"
            ),
            User(
                id="usr-water",
                username="water_operator",
                hashed_password=get_password_hash("water123"),
                role="agency_operator",
                domain="water"
            ),
            User(
                id="usr-viewer",
                username="viewer",
                hashed_password=get_password_hash("viewer123"),
                role="viewer",
                domain="all"
            )
        ]
        db.add_all(users)

        print("Seeding Nodes across 4 domains...")
        # Coordinates focused around coastal metropolitan region (San Francisco Bay area coords for realistic map display)
        nodes_data = [
            # --- POWER DOMAIN (5 nodes) ---
            {
                "id": "pow-node-01",
                "name": "Bay Thermal Power Plant",
                "domain": "power",
                "lat": 37.785, "lng": -122.395,
                "capacity": 500.0, "current_load": 320.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "generation_plant", "voltage_kv": 500})
            },
            {
                "id": "pow-node-02",
                "name": "Northern Substation Alpha",
                "domain": "power",
                "lat": 37.795, "lng": -122.410,
                "capacity": 250.0, "current_load": 190.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "substation", "transformer_rating": "250MVA"})
            },
            {
                "id": "pow-node-03",
                "name": "Central Substation Beta",
                "domain": "power",
                "lat": 37.772, "lng": -122.420,
                "capacity": 300.0, "current_load": 240.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "substation", "transformer_rating": "300MVA"})
            },
            {
                "id": "pow-node-04",
                "name": "Southern Substation Gamma",
                "domain": "power",
                "lat": 37.755, "lng": -122.405,
                "capacity": 200.0, "current_load": 150.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "substation", "transformer_rating": "200MVA"})
            },
            {
                "id": "pow-node-05",
                "name": "Harbor Solar Energy Array",
                "domain": "power",
                "lat": 37.768, "lng": -122.385,
                "capacity": 120.0, "current_load": 80.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "renewable_solar", "inverter_status": "synced"})
            },

            # --- WATER DOMAIN (5 nodes) ---
            {
                "id": "wat-node-01",
                "name": "Central Water Treatment Plant",
                "domain": "water",
                "lat": 37.790, "lng": -122.425,
                "capacity": 180.0, "current_load": 140.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "treatment_facility", "filtration": "reverse_osmosis"})
            },
            {
                "id": "wat-node-02",
                "name": "North Reservoir Pump Station",
                "domain": "water",
                "lat": 37.798, "lng": -122.415,
                "capacity": 120.0, "current_load": 95.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "pump_station", "pumps_active": 4})
            },
            {
                "id": "wat-node-03",
                "name": "High Pressure booster Hub",
                "domain": "water",
                "lat": 37.765, "lng": -122.430,
                "capacity": 100.0, "current_load": 75.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "booster_station", "psi_level": 85})
            },
            {
                "id": "wat-node-04",
                "name": "Metropolitan Desalination Facility",
                "domain": "water",
                "lat": 37.750, "lng": -122.390,
                "capacity": 150.0, "current_load": 110.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "desalination", "salinity_ppm": 280})
            },
            {
                "id": "wat-node-05",
                "name": "Emergency Fire Reservoir Hub",
                "domain": "water",
                "lat": 37.778, "lng": -122.408,
                "capacity": 90.0, "current_load": 40.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "emergency_reserve", "capacity_m3": 50000})
            },

            # --- TELECOM DOMAIN (5 nodes) ---
            {
                "id": "tel-node-01",
                "name": "Metro Core Fiber Exchange",
                "domain": "telecom",
                "lat": 37.788, "lng": -122.402,
                "capacity": 1000.0, "current_load": 720.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "datacenter_exchange", "throughput_tbps": 40})
            },
            {
                "id": "tel-node-02",
                "name": "Cellular Tower Relay 9 (North)",
                "domain": "telecom",
                "lat": 37.802, "lng": -122.418,
                "capacity": 100.0, "current_load": 65.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "5g_cell_tower", "band": "mmWave"})
            },
            {
                "id": "tel-node-03",
                "name": "Emergency Services Microwave Relay",
                "domain": "telecom",
                "lat": 37.775, "lng": -122.415,
                "capacity": 80.0, "current_load": 45.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "emergency_microwave", "encryption": "AES256"})
            },
            {
                "id": "tel-node-04",
                "name": "Southern Fiber Junction Station",
                "domain": "telecom",
                "lat": 37.748, "lng": -122.412,
                "capacity": 250.0, "current_load": 180.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "fiber_junction", "cables": 128})
            },
            {
                "id": "tel-node-05",
                "name": "Satellite Uplink Command Hub",
                "domain": "telecom",
                "lat": 37.760, "lng": -122.380,
                "capacity": 150.0, "current_load": 90.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "sat_uplink", "dish_count": 6})
            },

            # --- TRANSPORT DOMAIN (5 nodes) ---
            {
                "id": "tra-node-01",
                "name": "Central Railway Transit Hub",
                "domain": "transport",
                "lat": 37.780, "lng": -122.400,
                "capacity": 400.0, "current_load": 310.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "rail_station", "daily_passengers": 85000})
            },
            {
                "id": "tra-node-02",
                "name": "City General Hospital Medical Hub",
                "domain": "transport",
                "lat": 37.770, "lng": -122.428,
                "capacity": 200.0, "current_load": 175.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "hospital_trauma_center", "beds": 650})
            },
            {
                "id": "tra-node-03",
                "name": "Harbor Cargo Logistics Terminal",
                "domain": "transport",
                "lat": 37.758, "lng": -122.388,
                "capacity": 350.0, "current_load": 260.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "port_terminal", "cranes_active": 12})
            },
            {
                "id": "tra-node-04",
                "name": "North Bay Toll Bridge Corridor",
                "domain": "transport",
                "lat": 37.808, "lng": -122.410,
                "capacity": 300.0, "current_load": 270.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "bridge_corridor", "lanes": 8})
            },
            {
                "id": "tra-node-05",
                "name": "Emergency Operations Dispatch Center",
                "domain": "transport",
                "lat": 37.776, "lng": -122.418,
                "capacity": 150.0, "current_load": 90.0, "status": "nominal",
                "metadata_json": json.dumps({"type": "command_center", "dispatchers": 45})
            }
        ]

        nodes = [Node(**data) for data in nodes_data]
        db.add_all(nodes)

        print("Seeding Interconnected Edges (Cross-domain dependencies)...")
        edges_data = [
            # Power Generation -> Power Substation dependencies
            {"id": "edg-01", "source_node_id": "pow-node-01", "target_node_id": "pow-node-02", "dependency_type": "hard", "weight": 1.0},
            {"id": "edg-02", "source_node_id": "pow-node-01", "target_node_id": "pow-node-03", "dependency_type": "hard", "weight": 1.0},
            {"id": "edg-03", "source_node_id": "pow-node-01", "target_node_id": "pow-node-04", "dependency_type": "hard", "weight": 1.0},
            {"id": "edg-04", "source_node_id": "pow-node-05", "target_node_id": "pow-node-04", "dependency_type": "soft", "weight": 0.6},

            # POWER -> WATER cross-domain dependencies (hard = pump stops if substation fails)
            {"id": "edg-05", "source_node_id": "pow-node-02", "target_node_id": "wat-node-02", "dependency_type": "hard", "weight": 1.0}, # Substation North -> Reservoir Pump
            {"id": "edg-06", "source_node_id": "pow-node-03", "target_node_id": "wat-node-01", "dependency_type": "hard", "weight": 1.0}, # Substation Central -> Treatment Plant
            {"id": "edg-07", "source_node_id": "pow-node-04", "target_node_id": "wat-node-04", "dependency_type": "hard", "weight": 1.0}, # Substation South -> Desalination

            # POWER -> TELECOM cross-domain dependencies
            {"id": "edg-08", "source_node_id": "pow-node-02", "target_node_id": "tel-node-02", "dependency_type": "hard", "weight": 1.0}, # Substation North -> Tower Relay 9
            {"id": "edg-09", "source_node_id": "pow-node-03", "target_node_id": "tel-node-01", "dependency_type": "hard", "weight": 1.0}, # Substation Central -> Core Fiber Exchange
            {"id": "edg-10", "source_node_id": "pow-node-03", "target_node_id": "tel-node-03", "dependency_type": "hard", "weight": 1.0}, # Substation Central -> Microwave Relay

            # POWER -> TRANSPORT cross-domain dependencies
            {"id": "edg-11", "source_node_id": "pow-node-03", "target_node_id": "tra-node-02", "dependency_type": "hard", "weight": 1.0}, # Substation Central -> City Hospital Medical Hub
            {"id": "edg-12", "source_node_id": "pow-node-03", "target_node_id": "tra-node-01", "dependency_type": "hard", "weight": 1.0}, # Substation Central -> Central Transit Station
            {"id": "edg-13", "source_node_id": "pow-node-04", "target_node_id": "tra-node-03", "dependency_type": "soft", "weight": 0.8}, # Substation South -> Port Logistics

            # WATER -> TRANSPORT dependencies
            {"id": "edg-14", "source_node_id": "wat-node-02", "target_node_id": "wat-node-05", "dependency_type": "hard", "weight": 1.0}, # Pump -> Fire Reservoir
            {"id": "edg-15", "source_node_id": "wat-node-01", "target_node_id": "tra-node-02", "dependency_type": "soft", "weight": 0.7}, # Treatment -> Hospital water supply

            # TELECOM -> TRANSPORT & CONTROL dependencies
            {"id": "edg-16", "source_node_id": "tel-node-01", "target_node_id": "tra-node-05", "dependency_type": "hard", "weight": 1.0}, # Fiber Exchange -> Emergency Dispatch
            {"id": "edg-17", "source_node_id": "tel-node-03", "target_node_id": "tra-node-05", "dependency_type": "soft", "weight": 0.9}, # Microwave Relay -> Emergency Dispatch
            {"id": "edg-18", "source_node_id": "tel-node-02", "target_node_id": "tra-node-04", "dependency_type": "soft", "weight": 0.7}, # Cell Relay 9 -> Bridge Toll Corridor
            {"id": "edg-19", "source_node_id": "tel-node-01", "target_node_id": "tra-node-01", "dependency_type": "soft", "weight": 0.8}, # Fiber Exchange -> Rail Signaling

            # WATER -> POWER feedback edge (Soft)
            {"id": "edg-20", "source_node_id": "wat-node-01", "target_node_id": "pow-node-01", "dependency_type": "soft", "weight": 0.5}  # Water plant cooling -> Thermal power plant
        ]

        edges = [Edge(**data) for data in edges_data]
        db.add_all(edges)

        db.commit()
        print("Database successfully seeded with 20 nodes, 20 edges, and 4 user accounts!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        if should_close:
            db.close()

if __name__ == "__main__":
    seed_database()
