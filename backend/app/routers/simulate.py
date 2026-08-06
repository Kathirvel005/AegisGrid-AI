import json
import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import SimulationRun, User, Node
from ..schemas import SimulationRequest, SimulationRunResponse, CascadeStep, CounterfactualRequest
from ..auth import get_current_user
from ..simulation import run_cascading_failure_simulation

router = APIRouter(prefix="/simulate", tags=["Simulation"])

@router.post("", response_model=SimulationRunResponse)
def trigger_simulation(
    sim_req: SimulationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        cascade_steps, affected_domains = run_cascading_failure_simulation(
            db=db,
            initial_failure_node_id=sim_req.initial_failure_node_id,
            scenario_params=sim_req.scenario_params or {}
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    sim_id = f"sim-{uuid.uuid4().hex[:8]}"
    
    sim_run = SimulationRun(
        id=sim_id,
        triggered_by_user=current_user.username,
        initial_failure_node_id=sim_req.initial_failure_node_id,
        scenario_params=json.dumps(sim_req.scenario_params or {}),
        cascade_path=json.dumps([s.dict() for s in cascade_steps])
    )

    db.add(sim_run)
    db.commit()
    db.refresh(sim_run)

    return SimulationRunResponse(
        id=sim_run.id,
        triggered_by_user=sim_run.triggered_by_user,
        initial_failure_node_id=sim_run.initial_failure_node_id,
        scenario_params=json.loads(sim_run.scenario_params),
        cascade_path=cascade_steps,
        affected_nodes_count=len(cascade_steps),
        affected_domains=affected_domains,
        created_at=sim_run.created_at
    )

@router.get("/history", response_model=List[SimulationRunResponse])
def list_simulation_history(
    limit: int = 10,
    db: Session = Depends(get_db)
):
    runs = db.query(SimulationRun).order_by(SimulationRun.created_at.desc()).limit(limit).all()
    res = []
    for r in runs:
        cascade_list = [CascadeStep(**step) for step in json.loads(r.cascade_path)]
        domains = list(set([s.domain for s in cascade_list]))
        res.append(
            SimulationRunResponse(
                id=r.id,
                triggered_by_user=r.triggered_by_user,
                initial_failure_node_id=r.initial_failure_node_id,
                scenario_params=json.loads(r.scenario_params),
                cascade_path=cascade_list,
                affected_nodes_count=len(cascade_list),
                affected_domains=domains,
                created_at=r.created_at
            )
        )
    return res

@router.post("/counterfactual")
def trigger_counterfactual_simulation(
    req: CounterfactualRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        from ..simulation import run_counterfactual_simulation
        res = run_counterfactual_simulation(
            db=db,
            initial_failure_node_id=req.initial_failure_node_id,
            scenario_params=req.scenario_params or {}
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/monte-carlo")
def trigger_monte_carlo_analysis(
    iterations: int = 40,
    db: Session = Depends(get_db)
):
    try:
        from ..simulation import run_monte_carlo_resilience_analysis
        res = run_monte_carlo_resilience_analysis(db=db, iterations=min(100, max(10, iterations)))
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/mitigate-all")
def mitigate_all_nodes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    nodes = db.query(Node).all()
    for n in nodes:
        n.status = "nominal"
        n.current_load = n.capacity * 0.6
    db.commit()
    return {"status": "success", "message": "All nodes restored to nominal operation"}

@router.get("/{sim_id}", response_model=SimulationRunResponse)
def get_simulation_run(
    sim_id: str,
    db: Session = Depends(get_db)
):
    r = db.query(SimulationRun).filter(SimulationRun.id == sim_id).first()
    if not r:
        raise HTTPException(status_code=404, detail=f"Simulation run '{sim_id}' not found.")
    
    cascade_list = [CascadeStep(**step) for step in json.loads(r.cascade_path)]
    domains = list(set([s.domain for s in cascade_list]))
    return SimulationRunResponse(
        id=r.id,
        triggered_by_user=r.triggered_by_user,
        initial_failure_node_id=r.initial_failure_node_id,
        scenario_params=json.loads(r.scenario_params),
        cascade_path=cascade_list,
        affected_nodes_count=len(cascade_list),
        affected_domains=domains,
        created_at=r.created_at
    )
