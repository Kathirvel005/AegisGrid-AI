from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Node, Edge, User
from ..schemas import NodeCreate, NodePatch, NodeResponse, EdgeCreate, EdgeResponse, GraphResponse
from ..auth import get_current_user, require_role, check_domain_access
from ..simulation import calculate_node_risk_scores

router = APIRouter(prefix="/graph", tags=["Graph"])

@router.get("", response_model=GraphResponse)
def get_graph(
    domain: Optional[str] = Query(None, description="Filter nodes by domain"),
    db: Session = Depends(get_db)
):
    nodes_query = db.query(Node)
    if domain and domain.lower() != "all":
        nodes_query = nodes_query.filter(Node.domain == domain.lower())
    
    nodes = nodes_query.all()
    edges = db.query(Edge).all()

    # Filter edges to only include nodes present in the response
    node_ids = {n.id for n in nodes}
    filtered_edges = [e for e in edges if e.source_node_id in node_ids and e.target_node_id in node_ids]

    # Calculate NetworkX risk scores
    risk_scores = calculate_node_risk_scores(nodes, filtered_edges)

    node_responses = []
    critical_cnt = 0
    degraded_cnt = 0
    nominal_cnt = 0

    for n in nodes:
        if n.status == "critical" or n.status == "offline":
            critical_cnt += 1
        elif n.status == "degraded":
            degraded_cnt += 1
        else:
            nominal_cnt += 1

        n_dict = {
            "id": n.id,
            "name": n.name,
            "domain": n.domain,
            "lat": n.lat,
            "lng": n.lng,
            "capacity": n.capacity,
            "current_load": n.current_load,
            "status": n.status,
            "metadata_json": n.metadata_json or "{}",
            "risk_score": risk_scores.get(n.id, 5.0)
        }
        node_responses.append(NodeResponse(**n_dict))

    total = len(nodes)
    if critical_cnt > 0:
        system_status = "critical"
    elif degraded_cnt > 0:
        system_status = "degraded"
    else:
        system_status = "nominal"

    return GraphResponse(
        nodes=node_responses,
        edges=[EdgeResponse.from_orm(e) for e in filtered_edges],
        system_status=system_status,
        total_nodes=total,
        critical_node_count=critical_cnt,
        degraded_node_count=degraded_cnt,
        nominal_node_count=nominal_cnt
    )

@router.post("/node", response_model=NodeResponse)
def create_node(
    node_in: NodeCreate,
    current_user: User = Depends(require_role(["admin", "agency_operator"])),
    db: Session = Depends(get_db)
):
    check_domain_access(current_user, node_in.domain)

    existing = db.query(Node).filter(Node.id == node_in.id).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Node with id '{node_in.id}' already exists.")

    new_node = Node(**node_in.dict())
    db.add(new_node)
    db.commit()
    db.refresh(new_node)

    return NodeResponse(
        id=new_node.id,
        name=new_node.name,
        domain=new_node.domain,
        lat=new_node.lat,
        lng=new_node.lng,
        capacity=new_node.capacity,
        current_load=new_node.current_load,
        status=new_node.status,
        metadata_json=new_node.metadata_json or "{}",
        risk_score=5.0
    )

@router.patch("/node/{node_id}", response_model=NodeResponse)
def update_node(
    node_id: str,
    node_patch: NodePatch,
    current_user: User = Depends(require_role(["admin", "agency_operator"])),
    db: Session = Depends(get_db)
):
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=44, detail="Node not found")

    check_domain_access(current_user, node.domain)

    patch_data = node_patch.dict(exclude_unset=True)
    for field, val in patch_data.items():
        setattr(node, field, val)

    db.commit()
    db.refresh(node)

    return NodeResponse(
        id=node.id,
        name=node.name,
        domain=node.domain,
        lat=node.lat,
        lng=node.lng,
        capacity=node.capacity,
        current_load=node.current_load,
        status=node.status,
        metadata_json=node.metadata_json or "{}",
        risk_score=5.0
    )

@router.delete("/node/{node_id}")
def delete_node(
    node_id: str,
    current_user: User = Depends(require_role(["admin", "agency_operator"])),
    db: Session = Depends(get_db)
):
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    check_domain_access(current_user, node.domain)

    db.delete(node)
    db.commit()
    return {"detail": f"Node {node_id} deleted successfully."}

@router.post("/mitigate")
def auto_mitigate_system(
    db: Session = Depends(get_db)
):
    """
    Applies AI multi-agent mitigation: resets all critical and degraded nodes back to nominal status.
    """
    nodes = db.query(Node).all()
    restored_count = 0
    for n in nodes:
        if n.status != "nominal":
            n.status = "nominal"
            n.current_load = n.capacity * 0.6
            restored_count += 1
    
    db.commit()
    return {
        "status": "success",
        "restored_nodes": restored_count,
        "message": f"Successfully mitigated {restored_count} compromised infrastructure nodes."
    }
