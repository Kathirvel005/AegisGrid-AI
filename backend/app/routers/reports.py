from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import IncidentReport
from ..copilot import generate_incident_report_text

router = APIRouter(prefix="/reports", tags=["Reports"])

@router.get("/{simulation_run_id}", response_model=IncidentReport)
def get_incident_report(
    simulation_run_id: str,
    db: Session = Depends(get_db)
):
    try:
        report_data = generate_incident_report_text(db, simulation_run_id)
        return IncidentReport(**report_data)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
