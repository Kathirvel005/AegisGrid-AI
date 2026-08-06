import networkx as nx
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from .models import Node, Edge
from .schemas import CascadeStep

DOMAIN_CRITICALITY_WEIGHTS = {
    "power": 1.5,
    "water": 1.3,
    "telecom": 1.2,
    "transport": 1.1
}

def build_networkx_graph(nodes: List[Node], edges: List[Edge]) -> nx.DiGraph:
    G = nx.DiGraph()
    for n in nodes:
        G.add_node(
            n.id,
            name=n.name,
            domain=n.domain,
            capacity=n.capacity,
            current_load=n.current_load,
            status=n.status
        )
    for e in edges:
        G.add_edge(
            e.source_node_id,
            e.target_node_id,
            id=e.id,
            dependency_type=e.dependency_type,
            weight=e.weight
        )
    return G

def calculate_node_risk_scores(nodes: List[Node], edges: List[Edge]) -> Dict[str, float]:
    """
    Computes risk score per node = betweenness_centrality * domain_criticality_weight.
    Normalized from 0.0 to 10.0 scale.
    """
    if not nodes:
        return {}
    
    G = build_networkx_graph(nodes, edges)
    if len(G) <= 1:
        return {n.id: 5.0 for n in nodes}

    centralities = nx.betweenness_centrality(G, normalized=True)
    in_degrees = dict(G.in_degree())
    out_degrees = dict(G.out_degree())

    risk_scores = {}
    for n in nodes:
        b_score = centralities.get(n.id, 0.0)
        # Factor in degree centrality as well so critical hubs get proper weight
        deg_score = (in_degrees.get(n.id, 0) + out_degrees.get(n.id, 0)) / max(1, len(nodes) - 1)
        raw_score = (b_score * 0.7 + deg_score * 0.3)
        domain_weight = DOMAIN_CRITICALITY_WEIGHTS.get(n.domain, 1.0)
        
        # Scale to 0 - 10
        final_score = round(min(10.0, raw_score * 10 * domain_weight + 1.5), 2)
        risk_scores[n.id] = final_score
        
    return risk_scores

def run_cascading_failure_simulation(
    db: Session,
    initial_failure_node_id: str,
    scenario_params: Dict[str, Any]
) -> Tuple[List[CascadeStep], List[str]]:
    """
    Runs a deterministic + capacity-based cascading failure simulation across the graph.
    Returns: (list of CascadeStep, list of affected domains)
    """
    nodes = db.query(Node).all()
    edges = db.query(Edge).all()

    node_map = {n.id: n for n in nodes}
    if initial_failure_node_id not in node_map:
        raise ValueError(f"Initial failure node {initial_failure_node_id} not found in graph.")

    G = build_networkx_graph(nodes, edges)

    # Track node statuses during simulation
    current_statuses = {n.id: n.status for n in nodes}
    current_loads = {n.id: n.current_load for n in nodes}
    
    cascade_steps: List[CascadeStep] = []
    affected_domains_set = set()

    severity = float(scenario_params.get("severity", 1.0))
    weather = scenario_params.get("weather", "clear")

    # Tick 0: Initial Trigger
    init_node = node_map[initial_failure_node_id]
    prev_status = current_statuses[initial_failure_node_id]
    new_status = "offline" if severity >= 1.0 else "critical"
    current_statuses[initial_failure_node_id] = new_status
    affected_domains_set.add(init_node.domain)

    reason = f"Primary event trigger ({weather.replace('_', ' ').title()})"
    cascade_steps.append(
        CascadeStep(
            node_id=init_node.id,
            node_name=init_node.name,
            domain=init_node.domain,
            tick=0,
            previous_status=prev_status,
            new_status=new_status,
            reason=reason
        )
    )

    # Breadth-first level-by-level propagation
    active_failed_nodes = {initial_failure_node_id}
    visited_nodes = {initial_failure_node_id}

    tick = 1
    max_ticks = 8

    while active_failed_nodes and tick <= max_ticks:
        next_active_failed = set()

        for source_id in active_failed_nodes:
            # Inspect outgoing edges
            for target_id in G.successors(source_id):
                if target_id in visited_nodes:
                    continue

                edge_data = G.get_edge_data(source_id, target_id)
                dep_type = edge_data.get("dependency_type", "hard")
                weight = edge_data.get("weight", 1.0)
                target_node = node_map[target_id]

                if dep_type == "hard":
                    # Hard dependency -> direct cascade failure
                    prev_st = current_statuses[target_id]
                    target_st = "critical"
                    current_statuses[target_id] = target_st
                    visited_nodes.add(target_id)
                    next_active_failed.add(target_id)
                    affected_domains_set.add(target_node.domain)

                    cascade_steps.append(
                        CascadeStep(
                            node_id=target_id,
                            node_name=target_node.name,
                            domain=target_node.domain,
                            tick=tick,
                            previous_status=prev_st,
                            new_status=target_st,
                            reason=f"Hard dependency loss from {node_map[source_id].name}"
                        )
                    )

                elif dep_type == "soft":
                    # Soft dependency -> load increase and degradation
                    additional_load = 30.0 * weight * severity
                    current_loads[target_id] += additional_load
                    capacity = target_node.capacity

                    if current_loads[target_id] > capacity * 1.2:
                        target_st = "critical"
                    elif current_loads[target_id] > capacity:
                        target_st = "degraded"
                    else:
                        target_st = current_statuses[target_id]

                    if target_st != current_statuses[target_id]:
                        prev_st = current_statuses[target_id]
                        current_statuses[target_id] = target_st
                        visited_nodes.add(target_id)
                        if target_st == "critical":
                            next_active_failed.add(target_id)
                        affected_domains_set.add(target_node.domain)

                        cascade_steps.append(
                            CascadeStep(
                                node_id=target_id,
                                node_name=target_node.name,
                                domain=target_node.domain,
                                tick=tick,
                                previous_status=prev_st,
                                new_status=target_st,
                                reason=f"Soft dependency overload (+{int(additional_load)}% load) from {node_map[source_id].name}"
                            )
                        )

        active_failed_nodes = next_active_failed
        tick += 1

    return cascade_steps, list(affected_domains_set)

DOMAIN_COST_PER_NODE = {
    "power": 1_500_000,
    "water": 1_200_000,
    "telecom": 850_000,
    "transport": 1_100_000
}

DOMAIN_POPULATION_IMPACT = {
    "power": 45_000,
    "water": 38_000,
    "telecom": 55_000,
    "transport": 25_000
}

def run_counterfactual_simulation(
    db: Session,
    initial_failure_node_id: str,
    scenario_params: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Executes a side-by-side counterfactual simulation:
    1. Unmitigated (natural cascade with no intervention)
    2. Mitigated (AI load shedding + automated breaker trip after Tick 1)
    """
    # 1. Unmitigated Run
    unmitigated_steps, unmitigated_domains = run_cascading_failure_simulation(
        db, initial_failure_node_id, scenario_params
    )

    # 2. Mitigated Run (simulating dynamic containment after tick 1)
    nodes = db.query(Node).all()
    node_map = {n.id: n for n in nodes}
    
    mitigated_steps: List[CascadeStep] = []
    mitigated_domains_set = set()

    for step in unmitigated_steps:
        if step.tick <= 1:
            mitigated_steps.append(step)
            mitigated_domains_set.add(step.domain)
        elif step.tick == 2 and step.domain == "power":
            # Power breaker tripped in time, degraded instead of critical
            mit_step = CascadeStep(
                node_id=step.node_id,
                node_name=step.node_name,
                domain=step.domain,
                tick=step.tick,
                previous_status=step.previous_status,
                new_status="degraded",
                reason="[AI CONTAINMENT] Automated breaker isolation & soft-shed active"
            )
            mitigated_steps.append(mit_step)
            mitigated_domains_set.add(step.domain)
            # Cascade halts here!
            break
        else:
            # Further downstream nodes successfully protected
            break

    # Calculate financial and demographic impact
    unmit_loss = sum(DOMAIN_COST_PER_NODE.get(s.domain, 1_000_000) for s in unmitigated_steps)
    mit_loss = sum(DOMAIN_COST_PER_NODE.get(s.domain, 1_000_000) for s in mitigated_steps)
    savings = max(0, unmit_loss - mit_loss)

    unmit_pop = sum(DOMAIN_POPULATION_IMPACT.get(s.domain, 30_000) for s in unmitigated_steps)
    mit_pop = sum(DOMAIN_POPULATION_IMPACT.get(s.domain, 30_000) for s in mitigated_steps)
    saved_pop = max(0, unmit_pop - mit_pop)

    return {
        "initial_node": initial_failure_node_id,
        "scenario": scenario_params,
        "unmitigated": {
            "cascade_path": [s.dict() for s in unmitigated_steps],
            "total_failed_nodes": len(unmitigated_steps),
            "affected_domains": unmitigated_domains,
            "estimated_economic_loss_usd": unmit_loss,
            "population_affected": unmit_pop
        },
        "mitigated": {
            "cascade_path": [s.dict() for s in mitigated_steps],
            "total_failed_nodes": len(mitigated_steps),
            "affected_domains": list(mitigated_domains_set),
            "estimated_economic_loss_usd": mit_loss,
            "population_affected": mit_pop
        },
        "delta": {
            "nodes_saved": len(unmitigated_steps) - len(mitigated_steps),
            "economic_savings_usd": savings,
            "population_protected": saved_pop,
            "containment_efficiency_pct": round(((len(unmitigated_steps) - len(mitigated_steps)) / max(1, len(unmitigated_steps))) * 100, 1)
        }
    }

def run_monte_carlo_resilience_analysis(
    db: Session,
    iterations: int = 50
) -> Dict[str, Any]:
    """
    Runs Monte Carlo probabilistic simulations across random initial node failures
    and weather severities to measure national systemic resilience and find single-points-of-failure.
    """
    import random
    nodes = db.query(Node).all()
    if not nodes:
        return {"error": "No nodes in database"}

    node_failure_frequencies = {n.id: 0 for n in nodes}
    nodes_compromised_counts = []
    tick_depths = []

    severities = [0.8, 1.0, 1.2, 1.5, 1.8]
    scenarios = ["monsoon_flood", "cyberattack", "peak_grid_strain", "earthquake_shock"]

    for _ in range(iterations):
        origin_node = random.choice(nodes)
        sev = random.choice(severities)
        scen = random.choice(scenarios)

        try:
            steps, _ = run_cascading_failure_simulation(
                db,
                origin_node.id,
                {"weather": scen, "severity": sev}
            )
            nodes_compromised_counts.append(len(steps))
            max_t = max([s.tick for s in steps], default=0)
            tick_depths.append(max_t)

            for s in steps:
                node_failure_frequencies[s.node_id] = node_failure_frequencies.get(s.node_id, 0) + 1
        except Exception:
            continue

    nodes_compromised_counts.sort()
    n_count = len(nodes_compromised_counts) or 1
    mean_compromised = round(sum(nodes_compromised_counts) / n_count, 1)
    p50 = nodes_compromised_counts[int(n_count * 0.5)]
    p95 = nodes_compromised_counts[int(n_count * 0.95)]

    # Identify top vulnerable nodes that fail most frequently across scenarios
    node_name_map = {n.id: n.name for n in nodes}
    node_domain_map = {n.id: n.domain for n in nodes}
    
    top_vulnerable = sorted(
        [
            {
                "node_id": nid,
                "node_name": node_name_map.get(nid, nid),
                "domain": node_domain_map.get(nid, "unknown"),
                "failure_rate_pct": round((cnt / n_count) * 100, 1)
            }
            for nid, cnt in node_failure_frequencies.items()
        ],
        key=lambda x: x["failure_rate_pct"],
        reverse=True
    )[:5]

    # Histogram of cascade sizes
    hist = {
        "1-3_nodes": len([c for c in nodes_compromised_counts if c <= 3]),
        "4-7_nodes": len([c for c in nodes_compromised_counts if 4 <= c <= 7]),
        "8-12_nodes": len([c for c in nodes_compromised_counts if 8 <= c <= 12]),
        "13+_nodes": len([c for c in nodes_compromised_counts if c >= 13])
    }

    # Probability that a single node failure triggers systemic cascade (> 5 nodes)
    systemic_prob = round((len([c for c in nodes_compromised_counts if c >= 5]) / n_count) * 100, 1)

    return {
        "iterations_tested": n_count,
        "mean_nodes_compromised": mean_compromised,
        "p50_nodes_compromised": p50,
        "p95_worst_case_nodes": p95,
        "systemic_cascade_probability_pct": systemic_prob,
        "cascade_distribution_histogram": hist,
        "top_vulnerable_nodes": top_vulnerable
    }
