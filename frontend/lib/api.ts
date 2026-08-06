const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface NodeData {
  id: string;
  name: string;
  domain: "power" | "water" | "transport" | "telecom";
  lat: number;
  lng: number;
  capacity: number;
  current_load: number;
  status: "nominal" | "degraded" | "critical" | "offline";
  metadata_json: string;
  risk_score: number;
}

export interface EdgeData {
  id: string;
  source_node_id: string;
  target_node_id: string;
  dependency_type: "hard" | "soft";
  weight: number;
}

export interface GraphData {
  nodes: NodeData[];
  edges: EdgeData[];
  system_status: "nominal" | "degraded" | "critical";
  total_nodes: number;
  critical_node_count: number;
  degraded_node_count: number;
  nominal_node_count: number;
}

export interface CascadeStep {
  node_id: string;
  node_name: string;
  domain: string;
  tick: number;
  previous_status: string;
  new_status: string;
  reason: string;
}

export interface SimulationRun {
  id: string;
  triggered_by_user?: string;
  initial_failure_node_id: string;
  scenario_params: Record<string, any>;
  cascade_path: CascadeStep[];
  affected_nodes_count: number;
  affected_domains: string[];
  created_at: string;
}

export interface CitationTag {
  type: "node" | "domain";
  id: string;
  name: string;
}

export interface ActionPlanItem {
  id: string;
  title: string;
  target_node: string;
  action: string;
  duration_est: string;
}

export interface CopilotResponse {
  id: string;
  prompt: string;
  response: string;
  voice_summary?: string;
  agents_invoked: string[];
  citations: CitationTag[];
  recommendations: string[];
  action_plan?: ActionPlanItem[];
  created_at: string;
}

export interface IncidentReport {
  simulation_run_id: string;
  initial_failure_node: NodeData;
  scenario: string;
  total_ticks: number;
  total_failed_nodes: number;
  affected_domains: string[];
  timeline: CascadeStep[];
  executive_summary: string;
  recommendations: string[];
  created_at: string;
}

export interface TelemetryMetrics {
  power: {
    grid_frequency_hz: number;
    total_load_mw: number;
    total_capacity_mw: number;
    voltage_stability_idx: number;
  };
  water: {
    main_pressure_psi: number;
    flow_rate_kl_s: number;
    reservoir_level_pct: number;
  };
  telecom: {
    core_latency_ms: number;
    throughput_tbps: number;
    packet_drop_rate_pct: number;
  };
  transport: {
    corridor_congestion_pct: number;
    avg_transit_speed_kmh: number;
    emergency_corridor_delay_min: number;
  };
}

export interface TelemetryAlert {
  id: string;
  timestamp: string;
  node_id: string;
  node_name: string;
  domain: string;
  severity: "info" | "warning" | "critical";
  message: string;
}

export interface TelemetryTick {
  type: "TELEMETRY_TICK";
  tick: number;
  timestamp: string;
  system_status: "nominal" | "degraded" | "critical";
  metrics: TelemetryMetrics;
  node_updates: Array<{
    id: string;
    name: string;
    domain: string;
    status: "nominal" | "degraded" | "critical" | "offline";
    live_load: number;
    capacity: number;
    load_percent: number;
  }>;
  alerts: TelemetryAlert[];
}

export interface CounterfactualResult {
  initial_node: string;
  scenario: Record<string, any>;
  unmitigated: {
    cascade_path: CascadeStep[];
    total_failed_nodes: number;
    affected_domains: string[];
    estimated_economic_loss_usd: number;
    population_affected: number;
  };
  mitigated: {
    cascade_path: CascadeStep[];
    total_failed_nodes: number;
    affected_domains: string[];
    estimated_economic_loss_usd: number;
    population_affected: number;
  };
  delta: {
    nodes_saved: number;
    economic_savings_usd: number;
    population_protected: number;
    containment_efficiency_pct: number;
  };
}

export interface MonteCarloResult {
  iterations_tested: number;
  mean_nodes_compromised: number;
  p50_nodes_compromised: number;
  p95_worst_case_nodes: number;
  systemic_cascade_probability_pct: number;
  cascade_distribution_histogram: Record<string, number>;
  top_vulnerable_nodes: Array<{
    node_id: string;
    node_name: string;
    domain: string;
    failure_rate_pct: number;
  }>;
}

// Local Auth state helper
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

export function getAuthUser() {
  if (typeof window === "undefined") return null;
  const userJson = localStorage.getItem("auth_user");
  if (!userJson) return null;
  try {
    return JSON.parse(userJson);
  } catch {
    return null;
  }
}

async function fetchAPI(endpoint: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API Error (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function loginUser(username: string, password: string) {
  const formData = new URLSearchParams();
  formData.append("username", username);
  formData.append("password", password);

  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString(),
  });

  if (!res.ok) {
    throw new Error("Invalid username or password");
  }

  const data = await res.json();
  if (typeof window !== "undefined") {
    localStorage.setItem("access_token", data.access_token);
    localStorage.setItem("refresh_token", data.refresh_token);
    localStorage.setItem("auth_user", JSON.stringify(data.user));
  }
  return data;
}

export async function fetchGraph(domain?: string): Promise<GraphData> {
  const query = domain && domain !== "all" ? `?domain=${domain}` : "";
  return fetchAPI(`/graph${query}`);
}

export async function triggerSimulation(
  initialFailureNodeId: string,
  scenarioParams: Record<string, any>
): Promise<SimulationRun> {
  return fetchAPI("/simulate", {
    method: "POST",
    body: JSON.stringify({
      initial_failure_node_id: initialFailureNodeId,
      scenario_params: scenarioParams,
    }),
  });
}

export async function fetchSimulationHistory(): Promise<SimulationRun[]> {
  return fetchAPI("/simulate/history");
}

export async function fetchSimulationRun(id: string): Promise<SimulationRun> {
  return fetchAPI(`/simulate/${id}`);
}

export async function fetchCounterfactualSimulation(
  initialFailureNodeId: string,
  scenarioParams?: Record<string, any>
): Promise<CounterfactualResult> {
  return fetchAPI("/simulate/counterfactual", {
    method: "POST",
    body: JSON.stringify({
      initial_failure_node_id: initialFailureNodeId,
      scenario_params: scenarioParams || {},
    }),
  });
}

export async function fetchMonteCarloAnalysis(iterations: number = 40): Promise<MonteCarloResult> {
  return fetchAPI(`/simulate/monte-carlo?iterations=${iterations}`);
}

export async function queryCopilot(
  prompt: string,
  simulationRunId?: string,
  persona: string = "all"
): Promise<CopilotResponse> {
  return fetchAPI("/copilot/query", {
    method: "POST",
    body: JSON.stringify({
      prompt,
      simulation_run_id: simulationRunId,
      persona,
    }),
  });
}

export async function fetchIncidentReport(simulationRunId: string): Promise<IncidentReport> {
  return fetchAPI(`/reports/${simulationRunId}`);
}

export async function autoMitigateGraph() {
  return fetchAPI("/simulate/mitigate-all", { method: "POST" });
}

export function getWebSocketURL(): string {
  const wsBase = API_BASE_URL.replace(/^http/, "ws");
  return `${wsBase}/ws/telemetry`;
}

