"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { 
  Zap, Droplet, Radio, Navigation, AlertTriangle, ShieldCheck, 
  Activity, ArrowUpRight, Play, RefreshCw, Radio as BroadcastIcon,
  ShieldAlert, Cpu
} from "lucide-react";
import { fetchGraph, fetchSimulationHistory, GraphData, NodeData, SimulationRun } from "@/lib/api";
import { useTelemetryWS } from "@/lib/useTelemetryWS";
import { DashboardCharts } from "@/components/DashboardCharts";
import { sound } from "@/lib/audio";

export default function DashboardPage() {
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [history, setHistory] = useState<SimulationRun[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Live WebSocket Telemetry stream
  const { isConnected, metrics, nodeUpdates, recentAlerts, systemStatus } = useTelemetryWS(true);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const g = await fetchGraph();
      setGraphData(g);
      const h = await fetchSimulationHistory();
      setHistory(h);
    } catch (err: any) {
      console.error(err);
      setError("Failed to connect to Mission Control Backend. Please verify FastAPI is running at http://127.0.0.1:8000");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const nodes = useMemo(() => {
    if (!graphData) return [];
    return graphData.nodes.map((n) => {
      const live = nodeUpdates[n.id];
      if (live) {
        return {
          ...n,
          status: live.status,
          current_load: live.live_load,
        };
      }
      return n;
    });
  }, [graphData, nodeUpdates]);

  const criticalCount = nodes.filter((n) => n.status === "critical" || n.status === "offline").length;
  const degradedCount = nodes.filter((n) => n.status === "degraded").length;
  const nominalCount = nodes.filter((n) => n.status === "nominal").length;

  const topRiskNodes = [...nodes].sort((a, b) => b.risk_score - a.risk_score).slice(0, 3);

  const getDomainIcon = (domain: string) => {
    switch (domain) {
      case "power": return Zap;
      case "water": return Droplet;
      case "telecom": return Radio;
      case "transport": return Navigation;
      default: return Activity;
    }
  };

  const domainStats = ["power", "water", "telecom", "transport"].map((d) => {
    const domainNodes = nodes.filter((n) => n.domain === d);
    const critical = domainNodes.filter((n) => n.status === "critical" || n.status === "offline").length;
    const degraded = domainNodes.filter((n) => n.status === "degraded").length;
    const nominal = domainNodes.filter((n) => n.status === "nominal").length;
    return {
      domain: d,
      total: domainNodes.length,
      critical,
      degraded,
      nominal,
      nodes: domainNodes
    };
  });

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center min-h-[500px]">
        <RefreshCw className="w-8 h-8 text-signal-cyan animate-spin mb-4" />
        <p className="font-mono-display text-sm text-slate-400">SYNCHRONIZING GRAPH TELEMETRY...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-panel border border-critical-red/50 p-6 rounded text-center my-8 max-w-xl mx-auto">
        <AlertTriangle className="w-10 h-10 text-critical-red mx-auto mb-3" />
        <h3 className="font-mono-display text-lg text-white font-bold mb-2">BACKEND CONNECTION DISRUPTED</h3>
        <p className="text-sm text-slate-300 mb-4">{error}</p>
        <button
          onClick={loadData}
          className="px-4 py-2 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-opacity-90"
        >
          RETRY TELEMETRY LINK
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-grid pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <p className="eyebrow-label text-slate-400">EXECUTIVE OVERVIEW</p>
            <span className={`px-2 py-0.5 rounded text-[0.65rem] font-mono-display font-bold ${
              isConnected ? "bg-signal-cyan/10 border border-signal-cyan text-signal-cyan" : "bg-void border border-grid text-slate-500"
            }`}>
              {isConnected ? "● LIVE SCADA STREAM" : "OFFLINE"}
            </span>
          </div>
          <h2 className="font-mono-display text-xl font-bold text-white tracking-wide">
            NATIONAL INFRASTRUCTURE COMMAND CENTER
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playClick();
              loadData();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-void border border-grid hover:border-slate-500 text-xs font-mono-display rounded text-slate-300 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            REFRESH GRAPH
          </button>
          <Link
            href="/simulation"
            className="flex items-center gap-1.5 px-4 py-1.5 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition shadow-[0_0_15px_rgba(62,214,208,0.2)]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            LAUNCH SIMULATION
          </Link>
        </div>
      </div>

      {/* Aggregate Health Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-panel border border-grid p-4 rounded">
          <p className="eyebrow-label text-slate-400">TOTAL MONITORED NODES</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-display text-3xl font-bold text-white">{nodes.length}</span>
            <span className="text-xs font-mono-display text-signal-cyan font-bold">100% ONLINE</span>
          </div>
        </div>

        <div className="bg-panel border border-grid p-4 rounded">
          <p className="eyebrow-label text-slate-400">NOMINAL STATUS</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-display text-3xl font-bold text-signal-cyan">
              {nominalCount}
            </span>
            <ShieldCheck className="w-5 h-5 text-signal-cyan" />
          </div>
        </div>

        <div className="bg-panel border border-grid p-4 rounded">
          <p className="eyebrow-label text-slate-400">DEGRADED NODES</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-display text-3xl font-bold text-alert-amber">
              {degradedCount}
            </span>
            <Activity className="w-5 h-5 text-alert-amber" />
          </div>
        </div>

        <div className="bg-panel border border-grid p-4 rounded">
          <p className="eyebrow-label text-slate-400">CRITICAL / OFFLINE</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="font-mono-display text-3xl font-bold text-critical-red">
              {criticalCount}
            </span>
            <AlertTriangle className="w-5 h-5 text-critical-red" />
          </div>
        </div>
      </div>

      {/* Telemetry Charts, Waveforms & Resilience Matrix */}
      <DashboardCharts 
        nodes={nodes} 
        metrics={metrics}
        alerts={recentAlerts}
      />

      {/* 4 Domain Cards Grid */}
      <div>
        <p className="eyebrow-label text-slate-400 mb-3">INFRASTRUCTURE SECTORS</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {domainStats.map((stat) => {
            const Icon = getDomainIcon(stat.domain);
            return (
              <div key={stat.domain} className="bg-panel border border-grid p-4 rounded flex flex-col justify-between hover:border-slate-600 transition">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded bg-void border border-grid text-signal-cyan">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h4 className="font-mono-display text-sm font-bold text-white uppercase">{stat.domain}</h4>
                    </div>
                    <span className="font-mono-display text-xs text-slate-400">{stat.total} NODES</span>
                  </div>

                  {/* Status ratio bar */}
                  <div className="h-2 w-full bg-void rounded-full overflow-hidden flex mb-3">
                    <div style={{ width: `${(stat.nominal / stat.total) * 100}%` }} className="bg-signal-cyan h-full" />
                    <div style={{ width: `${(stat.degraded / stat.total) * 100}%` }} className="bg-alert-amber h-full" />
                    <div style={{ width: `${(stat.critical / stat.total) * 100}%` }} className="bg-critical-red h-full" />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono-display text-slate-400">
                    <span className="text-signal-cyan">{stat.nominal} Nominal</span>
                    {stat.degraded > 0 && <span className="text-alert-amber">{stat.degraded} Degraded</span>}
                    {stat.critical > 0 && <span className="text-critical-red">{stat.critical} Critical</span>}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-grid flex items-center justify-between">
                  <Link
                    href={`/map?domain=${stat.domain}`}
                    className="text-xs font-mono-display text-signal-cyan hover:underline flex items-center gap-1"
                  >
                    <span>VIEW MAP SECTOR</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Column Section: Top Risk Nodes & Recent Simulations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 3 Single Points of Failure */}
        <div className="bg-panel border border-grid p-5 rounded">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="eyebrow-label text-slate-400">NETWORKX CENTRALITY ANALYSIS</p>
              <h3 className="font-mono-display text-base font-bold text-white">TOP SINGLE POINTS OF FAILURE</h3>
            </div>
            <span className="px-2 py-0.5 bg-critical-red/10 border border-critical-red/30 text-critical-red text-[0.65rem] font-mono-display rounded">
              HIGH RISK TARGETS
            </span>
          </div>

          <div className="space-y-3">
            {topRiskNodes.map((n, i) => (
              <div key={n.id} className="bg-void p-3.5 rounded border border-grid flex items-center justify-between hover:border-slate-600 transition">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded bg-panel border border-grid flex items-center justify-center font-mono-display text-xs text-signal-cyan font-bold">
                    0{i + 1}
                  </div>
                  <div>
                    <h5 className="font-mono-display text-sm font-bold text-white">{n.name}</h5>
                    <p className="text-xs text-slate-400 uppercase font-mono-display">
                      {n.domain} | Capacity: {n.capacity} MW/m³
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono-display text-sm font-bold text-alert-amber">
                    {n.risk_score} <span className="text-[0.65rem] text-slate-500 font-normal">/ 10</span>
                  </div>
                  <p className="eyebrow-label text-[0.6rem] text-slate-500">RISK INDEX</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Simulation History */}
        <div className="bg-panel border border-grid p-5 rounded">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="eyebrow-label text-slate-400">INCIDENT HISTORY</p>
              <h3 className="font-mono-display text-base font-bold text-white">RECENT SIMULATION RUNS</h3>
            </div>
            <Link
              href="/simulation"
              className="text-xs font-mono-display text-signal-cyan hover:underline flex items-center gap-1"
            >
              <span>RUN NEW</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>

          {history.length === 0 ? (
            <div className="bg-void p-6 rounded border border-grid text-center">
              <p className="font-mono-display text-xs text-slate-400">NO SIMULATION RUNS RECORDED YET</p>
              <Link
                href="/simulation"
                className="mt-3 inline-block px-3 py-1.5 bg-signal-cyan text-void text-xs font-mono-display font-bold rounded"
              >
                TEST CASCADING FAILURE
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {history.slice(0, 3).map((sim) => (
                <div key={sim.id} className="bg-void p-3.5 rounded border border-grid flex items-center justify-between hover:border-slate-600 transition">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono-display text-xs text-signal-cyan font-bold">{sim.id}</span>
                      <span className="px-1.5 py-0.5 bg-panel border border-grid text-[0.65rem] font-mono-display text-slate-300">
                        {sim.scenario_params.weather || "Crisis Scenario"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Trigger Node: <span className="text-white font-mono-display">{sim.initial_failure_node_id}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right font-mono-display text-xs">
                      <span className="text-critical-red font-bold">{sim.affected_nodes_count} Nodes</span>
                      <p className="text-[0.65rem] text-slate-500">{sim.affected_domains.length} Sectors</p>
                    </div>
                    <Link
                      href={`/simulation?run_id=${sim.id}`}
                      className="p-2 bg-panel border border-grid hover:border-signal-cyan text-signal-cyan rounded transition"
                      title="Replay Simulation"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
