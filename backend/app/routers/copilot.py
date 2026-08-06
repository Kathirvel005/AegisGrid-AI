import uuid
import json
import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AgentQuery, User
from ..schemas import CopilotQueryRequest, CopilotQueryResponse
from ..auth import get_current_user
from ..copilot import query_copilot_multi_agent

router = APIRouter(prefix="/copilot", tags=["Copilot"])

@router.post("/query", response_model=CopilotQueryResponse)
def copilot_query(
    req: CopilotQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    result = query_copilot_multi_agent(
        db=db,
        prompt=req.prompt,
        simulation_run_id=req.simulation_run_id,
        persona=req.persona or "all"
    )

    query_id = f"q-{uuid.uuid4().hex[:8]}"
    agent_record = AgentQuery(
        id=query_id,
        user_id=current_user.id,
        prompt=req.prompt,
        response=result["response"],
        agents_invoked=json.dumps(result["agents_invoked"]),
        simulation_run_id=req.simulation_run_id
    )

    db.add(agent_record)
    db.commit()

    return CopilotQueryResponse(
        id=query_id,
        prompt=req.prompt,
        response=result["response"],
        voice_summary=result.get("voice_summary"),
        agents_invoked=result["agents_invoked"],
        citations=result["citations"],
        recommendations=result["recommendations"],
        action_plan=result.get("action_plan", []),
        created_at=agent_record.created_at or datetime.datetime.utcnow()
    )
