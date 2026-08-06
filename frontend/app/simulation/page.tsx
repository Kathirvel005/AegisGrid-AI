"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { 
  Play, Pause, RotateCcw, Bot, FileText, Split, BarChart3, 
  ShieldCheck, ShieldAlert, DollarSign, Users, CheckCircle, Flame,
  Cpu, ArrowRight, Zap
} from "lucide-react";
import { 
  fetchGraph, triggerSimulation, fetchSimulationRun, 
  fetchCounterfactualSimulation, fetchMonteCarloAnalysis,
  GraphData, SimulationRun, CounterfactualResult, MonteCarloResult 
} from "@/lib/api";
import { sound } from "@/lib/audio";

function SimulationContent() {
  const searchParams = useSearchParams();
  const initialTriggerParam = searchParams.get("trigger_node");
  const initialRunIdParam = searchParams.get("run_id");

  const [activeTab, setActiveTab] = useState<"cascade" | "counterfactual" | "monte_carlo">("cascade");
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [selectedTriggerNodeId, setSelectedTriggerNodeId] = useState<string>("");
  const [scenarioType, setScenarioType] = useState<string>("monsoon_flood");
  const [severity, setSeverity] = useState<number>(1.2);
  
  // Standard cascade simulation state
  const [activeSimulation, setActiveSimulation] = useState<SimulationRun | null>(null);
  const [currentTick, setCurrentTick] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Counterfactual state
  const [counterfactualData, setCounterfactualData] = useState<CounterfactualResult | null>(null);
  const [isCounterfactualLoading, setIsCounterfactualLoading] = useState<boolean>(false);

  // Monte Carlo state
  const [monteCarloData, setMonteCarloData] = useState<MonteCarloResult | null>(null);
  const [monteCarloIterations, setMonteCarloIterations] = useState<number>(40);
  const [isMonteCarloLoading, setIsMonteCarloLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchGraph().then((g) => {
      setGraphData(g);
      if (initialTriggerParam && g.nodes.some((n) => n.id === initialTriggerParam)) {
        setSelectedTriggerNodeId(initialTriggerParam);
      } else if (g.nodes.length > 0) {
        setSelectedTriggerNodeId(g.nodes[0].id);
      }
    });

    if (initialRunIdParam) {
      fetchSimulationRun(initialRunIdParam).then((run) => {
        setActiveSimulation(run);
        setSelectedTriggerNodeId(run.initial_failure_node_id);
      });
    }
  }, [initialTriggerParam, initialRunIdParam]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && activeSimulation) {
      const maxTicks = Math.max(...activeSimulation.cascade_path.map((s) => s.tick), 0);
      if (currentTick < maxTicks) {
        timer = setTimeout(() => {
          sound.playTickStep(currentTick + 1);
          setCurrentTick((prev) => prev + 1);
        }, 1100);
      } else {
        setIsPlaying(false);
      }
    }
    return () => clearTimeout(timer);
  }, [isPlaying, currentTick, activeSimulation]);

  const handleRunSimulation = async () => {
    if (!selectedTriggerNodeId) return;
    sound.playAlarm();
    setIsSimulating(true);
    setIsPlaying(false);
    try {
      const simRun = await triggerSimulation(selectedTriggerNodeId, {
        weather: scenarioType,
        severity: severity
      });
      setActiveSimulation(simRun);
      setCurrentTick(0);
      setIsPlaying(true);
    } catch (err) {
      console.error("Simulation error", err);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleRunCounterfactual = async () => {
    if (!selectedTriggerNodeId) return;
    sound.playClick();
    setIsCounterfactualLoading(true);
    try {
      const res = await fetchCounterfactualSimulation(selectedTriggerNodeId, {
        weather: scenarioType,
        severity: severity,
      });
      setCounterfactualData(res);
      sound.playSuccess();
    } catch (err) {
      console.error("Counterfactual error", err);
    } finally {
      setIsCounterfactualLoading(false);
    }
  };

  const handleRunMonteCarlo = async () => {
    sound.playClick();
    setIsMonteCarloLoading(true);
    try {
      const res = await fetchMonteCarloAnalysis(monteCarloIterations);
      setMonteCarloData(res);
      sound.playSuccess();
    } catch (err) {
      console.error("Monte Carlo error", err);
    } finally {
      setIsMonteCarloLoading(false);
    }
  };

  const maxTicks = activeSimulation 
    ? Math.max(...activeSimulation.cascade_path.map((s) => s.tick), 0)
    : 0;

  const getNodeTickStatus = (nodeId: string): { status: string; isNewFailure: boolean } => {
    if (!activeSimulation) return { status: "nominal", isNewFailure: false };
    
    const nodeSteps = activeSimulation.cascade_path.filter(
      (s) => s.node_id === nodeId && s.tick <= currentTick
    );

    if (nodeSteps.length === 0) return { status: "nominal", isNewFailure: false };
    
    const latestStep = nodeSteps[nodeSteps.length - 1];
    const isNew = latestStep.tick === currentTick;
    return { status: latestStep.new_status, isNewFailure: isNew };
  };

  const nodes = graphData?.nodes || [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-grid pb-4">
        <div>
          <p className="eyebrow-label text-slate-400">NETWORKX & SCADA PROPAGATION ENGINE</p>
          <h2 className="font-mono-display text-xl font-bold text-white tracking-wide">
            CASCADING FAILURE & RESILIENCE SIMULATOR
          </h2>
        </div>

        {/* Mode Navigation Tabs */}
        <div className="flex items-center bg-void p-1 rounded border border-grid">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab("cascade");
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-display text-xs uppercase rounded transition ${
              activeTab === "cascade"
                ? "bg-signal-cyan text-void font-bold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Cascade Replay</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab("counterfactual");
              if (!counterfactualData) handleRunCounterfactual();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-display text-xs uppercase rounded transition ${
              activeTab === "counterfactual"
                ? "bg-signal-cyan text-void font-bold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Split className="w-3.5 h-3.5" />
            <span>What-If Counterfactual</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab("monte_carlo");
              if (!monteCarloData) handleRunMonteCarlo();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 font-mono-display text-xs uppercase rounded transition ${
              activeTab === "monte_carlo"
                ? "bg-signal-cyan text-void font-bold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Monte Carlo (N={monteCarloIterations})</span>
          </button>
        </div>
      </div>

      {/* Scenario Controls Bar */}
      <div className="bg-panel border border-grid p-5 rounded grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="eyebrow-label text-slate-400 block mb-1">INITIAL FAILURE ORIGIN</label>
          <select
            value={selectedTriggerNodeId}
            onChange={(e) => setSelectedTriggerNodeId(e.target.value)}
            className="w-full bg-void border border-grid text-white font-mono-display text-xs p-2.5 rounded focus:border-signal-cyan outline-none"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id} className="bg-panel text-white">
                [{n.domain.toUpperCase()}] {n.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="eyebrow-label text-slate-400 block mb-1">CRISIS SCENARIO PRESET</label>
          <select
            value={scenarioType}
            onChange={(e) => setScenarioType(e.target.value)}
            className="w-full bg-void border border-grid text-white font-mono-display text-xs p-2.5 rounded focus:border-signal-cyan outline-none"
          >
            <option value="monsoon_flood">Monsoon Coastal Flooding</option>
            <option value="cyberattack">Cyberattack on Fiber Core</option>
            <option value="peak_grid_strain">Peak Summer Heatwave Load Surge</option>
            <option value="earthquake_shock">Substation Transformer Explosion</option>
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="eyebrow-label text-slate-400">CRISIS SEVERITY</label>
            <span className="font-mono-display text-xs text-signal-cyan font-bold">{severity}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={severity}
            onChange={(e) => setSeverity(parseFloat(e.target.value))}
            className="w-full accent-signal-cyan cursor-pointer"
          />
        </div>

        <div>
          {activeTab === "cascade" && (
            <button
              onClick={handleRunSimulation}
              disabled={isSimulating}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-critical-red text-white font-mono-display text-xs font-bold rounded hover:bg-red-600 transition shadow-[0_0_15px_rgba(232,72,58,0.4)] disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              {isSimulating ? "RUNNING CASCADE..." : "EXECUTE CASCADE SIMULATION"}
            </button>
          )}

          {activeTab === "counterfactual" && (
            <button
              onClick={handleRunCounterfactual}
              disabled={isCounterfactualLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition shadow-[0_0_15px_rgba(62,214,208,0.3)] disabled:opacity-50"
            >
              <Split className="w-4 h-4" />
              {isCounterfactualLoading ? "CALCULATING DELTAS..." : "COMPUTE WHAT-IF DELTA"}
            </button>
          )}

          {activeTab === "monte_carlo" && (
            <button
              onClick={handleRunMonteCarlo}
              disabled={isMonteCarloLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition shadow-[0_0_15px_rgba(62,214,208,0.3)] disabled:opacity-50"
            >
              <BarChart3 className="w-4 h-4" />
              {isMonteCarloLoading ? "RUNNING ITERATIONS..." : `RUN ${monteCarloIterations} ITERATIONS`}
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: Standard Cascading Replay View */}
      {activeTab === "cascade" && (
        <div className="space-y-6">
          <div className="bg-panel border border-grid p-6 rounded relative min-h-[380px] flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-grid pb-3 mb-4">
              <div className="flex items-center gap-3">
                <span className="eyebrow-label text-slate-400">PROPAGATION VISUALIZER</span>
                {activeSimulation && (
                  <span className="px-2 py-0.5 bg-void border border-grid font-mono-display text-xs text-signal-cyan">
                    SIM ID: {activeSimulation.id}
                  </span>
                )}
              </div>

              {activeSimulation && (
                <div className="flex items-center gap-3 bg-void px-3 py-1.5 rounded border border-grid">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-1 text-signal-cyan hover:text-white transition"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>
                  <button
                    onClick={() => { setCurrentTick(0); setIsPlaying(false); }}
                    className="p-1 text-slate-400 hover:text-white transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <div className="h-4 w-[1px] bg-grid-line" />
                  <div className="font-mono-display text-xs text-slate-300">
                    TICK <span className="text-signal-cyan font-bold">{currentTick}</span> / {maxTicks}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 py-2">
              {nodes.map((n) => {
                const { status, isNewFailure } = getNodeTickStatus(n.id);
                const isCritical = status === "critical" || status === "offline";
                const isDegraded = status === "degraded";

                let cardBg = "bg-void border-grid text-slate-300";
                let pulseClass = "";

                if (isCritical) {
                  cardBg = "bg-critical-red/10 border-critical-red text-critical-red";
                  pulseClass = isNewFailure ? "animate-pulse-red" : "";
                } else if (isDegraded) {
                  cardBg = "bg-alert-amber/10 border-alert-amber text-alert-amber";
                  pulseClass = isNewFailure ? "animate-pulse-amber" : "";
                }

                return (
                  <div
                    key={n.id}
                    className={`p-3 rounded border transition-all duration-300 ${cardBg} ${pulseClass}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="eyebrow-label text-[0.6rem] text-slate-400">{n.domain}</span>
                      <span className={`w-2 h-2 rounded-full ${isCritical ? "bg-critical-red" : isDegraded ? "bg-alert-amber" : "bg-signal-cyan"}`} />
                    </div>
                    <h5 className="font-mono-display text-xs font-bold truncate">{n.name}</h5>
                    <div className="mt-2 flex items-center justify-between text-[0.65rem] font-mono-display opacity-80">
                      <span>{status.toUpperCase()}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeSimulation && (
              <div className="mt-4 pt-4 border-t border-grid">
                <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-2">
                  <span>CASCADE TIMELINE REPLAY</span>
                  <span>TICK {currentTick} OF {maxTicks}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={maxTicks}
                  value={currentTick}
                  onChange={(e) => { setCurrentTick(parseInt(e.target.value)); setIsPlaying(false); }}
                  className="w-full accent-signal-cyan cursor-pointer"
                />
              </div>
            )}
          </div>

          {activeSimulation && (
            <div className="bg-panel border border-grid p-5 rounded">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-mono-display text-sm font-bold text-white tracking-wider">
                  STEP-BY-STEP CASCADE PROPAGATION LOG
                </h3>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/copilot?sim_id=${activeSimulation.id}`}
                    className="flex items-center gap-1.5 px-3 py-1 bg-void border border-grid hover:border-signal-cyan text-signal-cyan font-mono-display text-xs rounded transition"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    COPILOT ANALYSIS
                  </Link>
                  <Link
                    href={`/reports?sim_id=${activeSimulation.id}`}
                    className="flex items-center gap-1.5 px-3 py-1 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    EXPORT REPORT
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-display text-xs">
                  <thead>
                    <tr className="border-b border-grid text-slate-400">
                      <th className="py-2.5 px-3">TICK</th>
                      <th className="py-2.5 px-3">NODE ID</th>
                      <th className="py-2.5 px-3">NAME</th>
                      <th className="py-2.5 px-3">DOMAIN</th>
                      <th className="py-2.5 px-3">TRANSITION</th>
                      <th className="py-2.5 px-3">REASON / PROPAGATION PATH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-grid">
                    {activeSimulation.cascade_path.map((step, idx) => {
                      const isCurrent = step.tick === currentTick;
                      return (
                        <tr
                          key={idx}
                          className={`hover:bg-void transition ${isCurrent ? "bg-signal-cyan/10" : ""}`}
                        >
                          <td className="py-2.5 px-3 font-bold text-signal-cyan">T+{step.tick}</td>
                          <td className="py-2.5 px-3 text-slate-400">{step.node_id}</td>
                          <td className="py-2.5 px-3 font-bold text-white">{step.node_name}</td>
                          <td className="py-2.5 px-3 uppercase text-slate-300">{step.domain}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-slate-400">{step.previous_status}</span>
                            <span className="mx-1 text-slate-500">→</span>
                            <span className="font-bold text-critical-red uppercase">{step.new_status}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">{step.reason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Counterfactual What-If Studio */}
      {activeTab === "counterfactual" && (
        <div className="space-y-6">
          {counterfactualData ? (
            <div>
              {/* Savings Highlights Metric Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-panel border border-signal-cyan/40 p-4 rounded bg-signal-cyan/5">
                  <div className="flex items-center justify-between text-xs font-mono-display text-signal-cyan mb-1">
                    <span>CONTAINMENT EFFICIENCY</span>
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="font-mono-display text-3xl font-bold text-white">
                    {counterfactualData.delta.containment_efficiency_pct}%
                  </span>
                  <p className="eyebrow-label text-[0.6rem] text-slate-400 mt-1">AUTOMATED INTERVENTION SUCCESS</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
                    <span>NODES SAVED</span>
                    <CheckCircle className="w-4 h-4 text-signal-cyan" />
                  </div>
                  <span className="font-mono-display text-3xl font-bold text-signal-cyan">
                    +{counterfactualData.delta.nodes_saved}
                  </span>
                  <p className="eyebrow-label text-[0.6rem] text-slate-400 mt-1">PREVENTED FROM CASCADING CRASH</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
                    <span>FINANCIAL LOSS AVOIDED</span>
                    <DollarSign className="w-4 h-4 text-alert-amber" />
                  </div>
                  <span className="font-mono-display text-3xl font-bold text-alert-amber">
                    ${(counterfactualData.delta.economic_savings_usd / 1000000).toFixed(1)}M
                  </span>
                  <p className="eyebrow-label text-[0.6rem] text-slate-400 mt-1">ESTIMATED ASSET LOSS MITIGATED</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
                    <span>POPULATION PROTECTED</span>
                    <Users className="w-4 h-4 text-sky-400" />
                  </div>
                  <span className="font-mono-display text-3xl font-bold text-sky-400">
                    +{counterfactualData.delta.population_protected.toLocaleString()}
                  </span>
                  <p className="eyebrow-label text-[0.6rem] text-slate-400 mt-1">CITIZENS PRESERVED FROM OUTAGES</p>
                </div>
              </div>

              {/* Side-by-Side Comparison Columns */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Column 1: Unmitigated Crisis */}
                <div className="bg-panel border border-critical-red/40 p-5 rounded space-y-4">
                  <div className="flex items-center justify-between border-b border-critical-red/30 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-critical-red animate-pulse" />
                      <h3 className="font-mono-display text-base font-bold text-white">SCENARIO A: UNMITIGATED CASCADE</h3>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-critical-red/20 text-critical-red font-mono-display text-xs font-bold">
                      DO NOTHING
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs font-mono-display">
                    <div className="bg-void p-3 rounded border border-grid">
                      <p className="text-slate-400 mb-1">TOTAL FAILED NODES</p>
                      <p className="text-xl font-bold text-critical-red">{counterfactualData.unmitigated.total_failed_nodes}</p>
                    </div>
                    <div className="bg-void p-3 rounded border border-grid">
                      <p className="text-slate-400 mb-1">TOTAL DAMAGE COST</p>
                      <p className="text-xl font-bold text-critical-red">
                        ${(counterfactualData.unmitigated.estimated_economic_loss_usd / 1000000).toFixed(1)}M
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow-label text-slate-400 mb-2">AFFECTED SECTORS</p>
                    <div className="flex flex-wrap gap-2">
                      {counterfactualData.unmitigated.affected_domains.map((d) => (
                        <span key={d} className="px-2 py-1 bg-void border border-critical-red/40 text-critical-red font-mono-display text-xs uppercase rounded">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow-label text-slate-400 mb-2">CASCADE TIMELINE PATH</p>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {counterfactualData.unmitigated.cascade_path.map((step, idx) => (
                        <div key={idx} className="bg-void p-2 rounded border border-grid text-xs font-mono-display flex justify-between">
                          <span className="text-critical-red font-bold">T+{step.tick} {step.node_name}</span>
                          <span className="text-slate-400">{step.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Column 2: Mitigated AI-Intervened Crisis */}
                <div className="bg-panel border border-signal-cyan/40 p-5 rounded space-y-4">
                  <div className="flex items-center justify-between border-b border-signal-cyan/30 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-signal-cyan animate-pulse" />
                      <h3 className="font-mono-display text-base font-bold text-white">SCENARIO B: ISOLATION & LOAD SHEDDING</h3>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-signal-cyan/20 text-signal-cyan font-mono-display text-xs font-bold">
                      AUTOMATED DEFENSE
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs font-mono-display">
                    <div className="bg-void p-3 rounded border border-grid">
                      <p className="text-slate-400 mb-1">TOTAL FAILED NODES</p>
                      <p className="text-xl font-bold text-signal-cyan">{counterfactualData.mitigated.total_failed_nodes}</p>
                    </div>
                    <div className="bg-void p-3 rounded border border-grid">
                      <p className="text-slate-400 mb-1">TOTAL DAMAGE COST</p>
                      <p className="text-xl font-bold text-signal-cyan">
                        ${(counterfactualData.mitigated.estimated_economic_loss_usd / 1000000).toFixed(1)}M
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow-label text-slate-400 mb-2">CONTAINED SECTORS</p>
                    <div className="flex flex-wrap gap-2">
                      {counterfactualData.mitigated.affected_domains.map((d) => (
                        <span key={d} className="px-2 py-1 bg-void border border-signal-cyan/40 text-signal-cyan font-mono-display text-xs uppercase rounded">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="eyebrow-label text-slate-400 mb-2">CONTAINED TIMELINE PATH</p>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {counterfactualData.mitigated.cascade_path.map((step, idx) => (
                        <div key={idx} className="bg-void p-2 rounded border border-grid text-xs font-mono-display flex justify-between">
                          <span className="text-signal-cyan font-bold">T+{step.tick} {step.node_name}</span>
                          <span className="text-slate-400">{step.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-panel border border-grid p-12 text-center rounded">
              <Split className="w-12 h-12 text-signal-cyan mx-auto mb-3" />
              <h3 className="font-mono-display text-base font-bold text-white mb-2">READY FOR COUNTERFACTUAL WHAT-IF ANALYSIS</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
                Select an origin node above and click Compute What-If Delta to generate a comparative analysis between unmitigated collapse and automated containment.
              </p>
              <button
                onClick={handleRunCounterfactual}
                className="px-4 py-2 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded"
              >
                EXECUTE WHAT-IF SIMULATION
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Monte Carlo Systemic Resilience Engine */}
      {activeTab === "monte_carlo" && (
        <div className="space-y-6">
          {monteCarloData ? (
            <div>
              {/* Statistical Metrics Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-panel border border-grid p-4 rounded">
                  <p className="eyebrow-label text-slate-400">SYSTEMIC CASCADE PROBABILITY</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="font-mono-display text-3xl font-bold text-critical-red">
                      {monteCarloData.systemic_cascade_probability_pct}%
                    </span>
                    <Flame className="w-5 h-5 text-critical-red" />
                  </div>
                  <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-1">P(FAILED NODES &gt; 4)</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <p className="eyebrow-label text-slate-400">MEAN NODES COMPROMISED</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="font-mono-display text-3xl font-bold text-alert-amber">
                      {monteCarloData.mean_nodes_compromised}
                    </span>
                    <span className="text-xs font-mono-display text-slate-400">E[X]</span>
                  </div>
                  <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-1">EXPECTED VALUE</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <p className="eyebrow-label text-slate-400">P95 WORST-CASE IMPACT</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="font-mono-display text-3xl font-bold text-white">
                      {monteCarloData.p95_worst_case_nodes} Nodes
                    </span>
                    <ShieldAlert className="w-5 h-5 text-critical-red" />
                  </div>
                  <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-1">95TH PERCENTILE BOUND</p>
                </div>

                <div className="bg-panel border border-grid p-4 rounded">
                  <p className="eyebrow-label text-slate-400">ITERATIONS COMPLETED</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="font-mono-display text-3xl font-bold text-signal-cyan">
                      {monteCarloData.iterations_tested}
                    </span>
                    <Cpu className="w-5 h-5 text-signal-cyan" />
                  </div>
                  <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-1">STOCHASTIC SAMPLING</p>
                </div>
              </div>

              {/* Two Column Layout: Histogram Distribution & Top Vulnerable Nodes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Histogram */}
                <div className="bg-panel border border-grid p-5 rounded">
                  <div className="flex items-center justify-between mb-4 border-b border-grid pb-3">
                    <div>
                      <p className="eyebrow-label text-slate-400">PROBABILITY DENSITY</p>
                      <h3 className="font-mono-display text-sm font-bold text-white">
                        CASCADE SEVERITY HISTOGRAM
                      </h3>
                    </div>
                    <BarChart3 className="w-4 h-4 text-signal-cyan" />
                  </div>

                  <div className="space-y-3 font-mono-display text-xs">
                    {Object.entries(monteCarloData.cascade_distribution_histogram).map(([bucket, count]) => {
                      const pct = Math.round((count / monteCarloData.iterations_tested) * 100);
                      return (
                        <div key={bucket} className="space-y-1">
                          <div className="flex justify-between text-slate-300">
                            <span>{bucket} Nodes Failed</span>
                            <span className="text-signal-cyan font-bold">{count} runs ({pct}%)</span>
                          </div>
                          <div className="h-3 w-full bg-void rounded overflow-hidden border border-grid">
                            <div
                              className="h-full bg-signal-cyan transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Critical Vulnerable Nodes */}
                <div className="bg-panel border border-grid p-5 rounded">
                  <div className="flex items-center justify-between mb-4 border-b border-grid pb-3">
                    <div>
                      <p className="eyebrow-label text-slate-400">CRITICAL BOTTLENECKS</p>
                      <h3 className="font-mono-display text-sm font-bold text-white">
                        TOP MOST VULNERABLE ASSETS
                      </h3>
                    </div>
                    <ShieldAlert className="w-4 h-4 text-critical-red" />
                  </div>

                  <div className="space-y-3">
                    {monteCarloData.top_vulnerable_nodes.map((node, i) => (
                      <div key={node.node_id} className="bg-void p-3.5 rounded border border-grid flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-6 h-6 rounded bg-panel border border-grid flex items-center justify-center font-mono-display text-xs text-signal-cyan font-bold">
                            0{i + 1}
                          </div>
                          <div>
                            <h5 className="font-mono-display text-sm font-bold text-white">{node.node_name}</h5>
                            <p className="text-xs text-slate-400 uppercase font-mono-display">
                              {node.domain} | ID: {node.node_id}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-mono-display text-sm font-bold text-critical-red">
                            {node.failure_rate_pct}%
                          </div>
                          <p className="eyebrow-label text-[0.6rem] text-slate-500">FAILURE PROBABILITY</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-panel border border-grid p-12 text-center rounded">
              <BarChart3 className="w-12 h-12 text-signal-cyan mx-auto mb-3" />
              <h3 className="font-mono-display text-base font-bold text-white mb-2">MONTE CARLO RESILIENCE ENGINE</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
                Execute randomized multi-point failure iterations to compute statistical systemic risk and identify latent bottlenecks.
              </p>
              <button
                onClick={handleRunMonteCarlo}
                className="px-4 py-2 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded"
              >
                RUN 40 MONTE CARLO ITERATIONS
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SimulationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center font-mono-display text-xs text-signal-cyan">INITIALIZING SIMULATION ENGINE...</div>}>
      <SimulationContent />
    </Suspense>
  );
}
