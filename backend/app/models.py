import datetime
from sqlalchemy import Column, String, Float, Integer, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="viewer")  # admin, agency_operator, viewer
    domain = Column(String, default="all")   # power, water, transport, telecom, all
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Node(Base):
    __tablename__ = "nodes"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    domain = Column(String, nullable=False, index=True) # power, water, transport, telecom
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    capacity = Column(Float, default=100.0)
    current_load = Column(Float, default=50.0)
    status = Column(String, default="nominal") # nominal, degraded, critical, offline
    metadata_json = Column(Text, default="{}")

    # Relationships
    outgoing_edges = relationship("Edge", foreign_keys="Edge.source_node_id", back_populates="source_node", cascade="all, delete-orphan")
    incoming_edges = relationship("Edge", foreign_keys="Edge.target_node_id", back_populates="target_node", cascade="all, delete-orphan")

class Edge(Base):
    __tablename__ = "edges"

    id = Column(String, primary_key=True, index=True)
    source_node_id = Column(String, ForeignKey("nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    target_node_id = Column(String, ForeignKey("nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    dependency_type = Column(String, default="hard") # hard, soft
    weight = Column(Float, default=1.0) # Used in cascade probability/severity

    source_node = relationship("Node", foreign_keys=[source_node_id], back_populates="outgoing_edges")
    target_node = relationship("Node", foreign_keys=[target_node_id], back_populates="incoming_edges")

class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(String, primary_key=True, index=True)
    triggered_by_user = Column(String, nullable=True)
    initial_failure_node_id = Column(String, ForeignKey("nodes.id"), nullable=False)
    scenario_params = Column(Text, default="{}") # JSON string
    cascade_path = Column(Text, default="[]")   # JSON list of {node_id, tick, new_status}
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    initial_failure_node = relationship("Node")

class AgentQuery(Base):
    __tablename__ = "agent_queries"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, nullable=True)
    prompt = Column(Text, nullable=False)
    response = Column(Text, nullable=False)
    agents_invoked = Column(Text, default="[]") # JSON list of agent names
    simulation_run_id = Column(String, ForeignKey("simulation_runs.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
