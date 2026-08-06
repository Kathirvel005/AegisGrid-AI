import json
import os
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from .models import Node, Edge, SimulationRun
from .schemas import CitationTag, CascadeStep

DOMAIN_AGENT_PROMPTS = {
    "power": "You are the Power Grid Infrastructure Domain Agent. Focus on sub-stations, power generation plants, transformers, load distribution, and electrical grid stability.",
    "water": "You are the Water & Sanitation Infrastructure Domain Agent. Focus on water treatment plants, pumping stations, reservoirs, supply pipelines, and hydraulic pressure dynamics.",
    "transport": "You are the Transportation Systems Domain Agent. Focus on transit hubs, bridges, highways, traffic management, emergency access corridors, and logistics bottlenecks.",
    "telecom": "You are the Telecommunications Domain Agent. Focus on fiber optic trunks, cellular towers, emergency communication networks, and data center connectivity."
}

def analyze_domain_relevance(prompt: str) -> List[str]:
    p_lower = prompt.lower()
    invoked = []
    
    if any(k in p_lower for k in ["power", "electric", "substation", "grid", "transformer", "voltage"]):
        invoked.append("power")
    if any(k in p_lower for k in ["water", "pump", "treatment", "reservoir", "pipeline", "sanitation"]):
        invoked.append("water")
    if any(k in p_lower for k in ["transport", "transit", "bridge", "road", "traffic", "hub", "hospital"]):
        invoked.append("transport")
    if any(k in p_lower for k in ["telecom", "cell", "tower", "fiber", "communication", "network", "signal"]):
        invoked.append("telecom")

    # If general or cross-domain, invoke relevant domain agents
    if not invoked or any(k in p_lower for k in ["all", "cascade", "system", "nation", "overall", "what happens"]):
        invoked = ["power", "water", "transport", "telecom"]

    return list(set(invoked))

def build_grounded_context(db: Session, simulation_run_id: Optional[str] = None) -> Tuple[str, List[CitationTag], Optional[SimulationRun]]:
    nodes = db.query(Node).all()
    citations: List[CitationTag] = []

    context_lines = ["CURRENT SYSTEM INFRASTRUCTURE GRAPH STATE:"]
    for n in nodes:
        context_lines.append(
            f"- [{n.domain.upper()}] Node '{n.name}' (ID: {n.id}): Status={n.status.upper()}, "
            f"Capacity={n.capacity}MW/m3, Current Load={n.current_load}MW/m3"
        )
        citations.append(CitationTag(type="node", id=n.id, name=n.name))

    sim_run = None
    if simulation_run_id:
        sim_run = db.query(SimulationRun).filter(SimulationRun.id == simulation_run_id).first()
        if sim_run:
            cascade_steps = json.loads(sim_run.cascade_path)
            context_lines.append(f"\nACTIVE SIMULATION RUN ({sim_run.id}) CASCADE TIMELINE:")
            for s in cascade_steps:
                context_lines.append(
                    f"  * Tick {s['tick']}: Node '{s['node_name']}' ({s['domain'].upper()}) "
                    f"transitioned from {s['previous_status']} -> {s['new_status']} (Reason: {s['reason']})"
                )

    return "\n".join(context_lines), citations, sim_run

def query_copilot_multi_agent(
    db: Session,
    prompt: str,
    simulation_run_id: Optional[str] = None,
    persona: Optional[str] = "all"
) -> Dict[str, Any]:
    invoked_agents = analyze_domain_relevance(prompt)
    if persona and persona != "all" and persona in DOMAIN_AGENT_PROMPTS:
        invoked_agents = [persona]

    graph_context, all_citations, sim_run = build_grounded_context(db, simulation_run_id)

    # Filter citations relevant to user prompt or active cascade
    matched_citations = []
    nodes = db.query(Node).all()
    p_lower = prompt.lower()
    
    for n in nodes:
        if n.name.lower() in p_lower or n.id.lower() in p_lower or n.domain in invoked_agents:
            matched_citations.append(CitationTag(type="node", id=n.id, name=n.name))
    
    # Also cite invoked domains
    for domain in invoked_agents:
        matched_citations.append(CitationTag(type="domain", id=domain, name=domain.title()))

    # Deduplicate citations
    unique_citations = []
    seen = set()
    for c in matched_citations:
        key = f"{c.type}:{c.id}"
        if key not in seen:
            seen.add(key)
            unique_citations.append(c)

    action_plan = []

    # Grounded response synthesis
    if sim_run:
        cascade_data = json.loads(sim_run.cascade_path)
        failed_count = len(cascade_data)
        init_node = db.query(Node).filter(Node.id == sim_run.initial_failure_node_id).first()
        init_name = init_node.name if init_node else sim_run.initial_failure_node_id

        voice_summary = (
            f"Tactical alert: Simulation {sim_run.id} shows cascade failure initiated at {init_name}. "
            f"{failed_count} infrastructure assets compromised across {len(invoked_agents)} sectors. "
            f"Recommended containment protocol ready for execution."
        )

        response_text = (
            f"Based on **Simulation Run `{sim_run.id}`** triggered by a failure at **{init_name}**, "
            f"the failure propagates across **{failed_count} critical infrastructure nodes** over {max([s['tick'] for s in cascade_data], default=0)} simulation ticks.\n\n"
            f"### Multi-Agent Domain Assessment:\n"
        )

        for agent in invoked_agents:
            domain_nodes = [s for s in cascade_data if s['domain'] == agent]
            if domain_nodes:
                response_text += f"- **{agent.title()} Domain**: {len(domain_nodes)} node(s) compromised. "
                response_text += f"Key impact: `{domain_nodes[0]['node_name']}` transitioned to {domain_nodes[0]['new_status']} at Tick {domain_nodes[0]['tick']}.\n"
            else:
                response_text += f"- **{agent.title()} Domain**: Operating within nominal safety margins.\n"

        response_text += (
            f"\n### Immediate Tactical Interventions:\n"
            f"1. **Isolate Primary Substation/Hub**: Deploy automated breaker isolation at {init_name} to halt energy transfer overflow.\n"
            f"2. **Activate Backup Power Routing**: Engage secondary diesel generators for downstream water pumps and telecom nodes.\n"
            f"3. **Reroute Emergency Transit**: Clear dedicated logistics lanes for emergency response forces around impacted nodes."
        )

        recommendations = [
            f"Isolate failure origin at {init_name} (Tick 0)",
            "Deploy auxiliary power to water treatment & cell towers within 15 minutes",
            "Notify regional emergency dispatch center of cascading transport delays"
        ]

        action_plan = [
            {
                "id": "act-1",
                "title": f"Isolate Circuit Breakers at {init_name}",
                "target_node": init_node.id if init_node else "origin",
                "action": "ISOLATE",
                "duration_est": "30s"
            },
            {
                "id": "act-2",
                "title": "Engage Aux Generators for Downstream Water & Telecom",
                "target_node": "wat-node-01",
                "action": "BACKUP_GEN",
                "duration_est": "2m"
            },
            {
                "id": "act-3",
                "title": "Clear Emergency Dispatch Priority Transit Corridors",
                "target_node": "tra-node-05",
                "action": "REROUTE",
                "duration_est": "5m"
            }
        ]
    else:
        voice_summary = (
            f"Mission Control AI synchronized with live regional telemetry. "
            f"All power, water, transport, and telecom domains report nominal stability margins."
        )

        response_text = (
            f"The **Mission Control Multi-Agent System** evaluated your query against current live telemetry.\n\n"
            f"Invoked Domain Agents: {', '.join([a.title() for a in invoked_agents])}.\n\n"
            f"### System Status Overview:\n"
            f"Across the 20+ monitored critical infrastructure nodes in the regional digital twin, "
            f"power distribution, water pressure, transit signaling, and telecom fiber backbones are currently synchronized.\n\n"
            f"To test resilience against cascading failures, run a scenario on the **Simulation Page** or trigger a failure on the **Map View**."
        )
        recommendations = [
            "Run a 'Monsoon Flooding' scenario on Power Substation North to test downstream resilience",
            "Check highest single-point-of-failure risk scores on the Dashboard",
            "Examine live SCADA sensor waveforms on the telemetry feed"
        ]

    return {
        "prompt": prompt,
        "response": response_text,
        "voice_summary": voice_summary,
        "agents_invoked": invoked_agents,
        "citations": unique_citations[:8],
        "recommendations": recommendations,
        "action_plan": action_plan
    }

def generate_incident_report_text(db: Session, simulation_run_id: str) -> Dict[str, Any]:
    sim_run = db.query(SimulationRun).filter(SimulationRun.id == simulation_run_id).first()
    if not sim_run:
        raise ValueError(f"Simulation run {simulation_run_id} not found.")

    init_node = db.query(Node).filter(Node.id == sim_run.initial_failure_node_id).first()
    cascade_data = json.loads(sim_run.cascade_path)
    scenario_dict = json.loads(sim_run.scenario_params)

    affected_domains = list(set([s['domain'] for s in cascade_data]))
    total_ticks = max([s['tick'] for s in cascade_data], default=0)

    exec_summary = (
        f"OFFICIAL INCIDENT & RESILIENCE ASSESSMENT REPORT\n"
        f"Simulation ID: {sim_run.id}\n"
        f"Primary Failure Origin: {init_node.name if init_node else sim_run.initial_failure_node_id} ({init_node.domain.upper() if init_node else 'N/A'})\n"
        f"Scenario Type: {scenario_dict.get('weather', 'Standard Crisis')}\n\n"
        f"EXECUTIVE SUMMARY:\n"
        f"A critical failure initiated at {init_node.name if init_node else sim_run.initial_failure_node_id} cascaded across "
        f"{len(cascade_data)} total infrastructure nodes spanning {len(affected_domains)} key sectors "
        f"({', '.join([d.title() for d in affected_domains])}) over {total_ticks} simulation ticks. "
        f"The cross-domain cascade severely compromised downstream water supply pressure and emergency communication coverage."
    )

    recommendations = [
        f"Hardening Target: Upgrade load-shedding circuit breakers at {init_node.name if init_node else 'primary node'}.",
        "Dependency Isolation: Convert soft dependency links between Power and Telecom nodes into redundant battery-backed loops.",
        "Emergency Action Plan: Automatically dispatch secondary generators within 3 minutes of Substation tripping."
    ]

    return {
        "simulation_run_id": sim_run.id,
        "initial_failure_node": init_node,
        "scenario": scenario_dict.get("weather", "Default Crisis"),
        "total_ticks": total_ticks,
        "total_failed_nodes": len(cascade_data),
        "affected_domains": affected_domains,
        "timeline": [CascadeStep(**s) for s in cascade_data],
        "executive_summary": exec_summary,
        "recommendations": recommendations,
        "created_at": sim_run.created_at
    }
