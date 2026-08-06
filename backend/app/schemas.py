from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import datetime

# --- Auth Schemas ---
class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None
    domain: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    domain: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Graph Schemas ---
class NodeCreate(BaseModel):
    id: str
    name: str
    domain: str # power, water, transport, telecom
    lat: float
    lng: float
    capacity: float = 100.0
    current_load: float = 50.0
    status: str = "nominal" # nominal, degraded, critical, offline
    metadata_json: Optional[str] = "{}"

class NodePatch(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    capacity: Optional[float] = None
    current_load: Optional[float] = None
    status: Optional[str] = None
    metadata_json: Optional[str] = None

class NodeResponse(BaseModel):
    id: str
    name: str
    domain: str
    lat: float
    lng: float
    capacity: float
    current_load: float
    status: str
    metadata_json: str
    risk_score: Optional[float] = None

    class Config:
        from_attributes = True

class EdgeCreate(BaseModel):
    id: str
    source_node_id: str
    target_node_id: str
    dependency_type: str = "hard" # hard, soft
    weight: float = 1.0

class EdgeResponse(BaseModel):
    id: str
    source_node_id: str
    target_node_id: str
    dependency_type: str
    weight: float

    class Config:
        from_attributes = True

class GraphResponse(BaseModel):
    nodes: List[NodeResponse]
    edges: List[EdgeResponse]
    system_status: str # nominal, degraded, critical
    total_nodes: int
    critical_node_count: int
    degraded_node_count: int
    nominal_node_count: int

# --- Simulation Schemas ---
class ScenarioParams(BaseModel):
    weather: Optional[str] = "clear" # e.g. monsoon_flood, cyberattack, heatwave
    severity: Optional[float] = 1.0

class SimulationRequest(BaseModel):
    initial_failure_node_id: str
    scenario_params: Optional[Dict[str, Any]] = Field(default_factory=dict)

class CascadeStep(BaseModel):
    node_id: str
    node_name: str
    domain: str
    tick: int
    previous_status: str
    new_status: str
    reason: str

class SimulationRunResponse(BaseModel):
    id: str
    triggered_by_user: Optional[str] = None
    initial_failure_node_id: str
    scenario_params: Dict[str, Any]
    cascade_path: List[CascadeStep]
    affected_nodes_count: int
    affected_domains: List[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Copilot & Agent Schemas ---
class CitationTag(BaseModel):
    type: str # node or domain
    id: str
    name: str

class CopilotQueryRequest(BaseModel):
    prompt: str
    simulation_run_id: Optional[str] = None
    persona: Optional[str] = "all" # all, power, water, transport, telecom

class CopilotQueryResponse(BaseModel):
    id: str
    prompt: str
    response: str
    voice_summary: Optional[str] = None
    agents_invoked: List[str]
    citations: List[CitationTag]
    recommendations: List[str]
    action_plan: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    created_at: datetime.datetime

# --- Advanced Simulation Schemas ---
class CounterfactualRequest(BaseModel):
    initial_failure_node_id: str
    scenario_params: Optional[Dict[str, Any]] = Field(default_factory=dict)

# --- Report Schemas ---
class IncidentReport(BaseModel):
    simulation_run_id: str
    initial_failure_node: NodeResponse
    scenario: str
    total_ticks: int
    total_failed_nodes: int
    affected_domains: List[str]
    timeline: List[CascadeStep]
    executive_summary: str
    recommendations: List[str]
    created_at: datetime.datetime
