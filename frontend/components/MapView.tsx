"use client";

import React, { useEffect, useState, useMemo } from "react";
import { 
  Zap, Droplet, Radio, Navigation, AlertTriangle, ShieldCheck, 
  X, Play, Activity, Layers, Filter, Search, RotateCcw,
  Radar as RadarIcon, Sliders, ShieldAlert, Cpu
} from "lucide-react";
import { fetchGraph, GraphData, NodeData, EdgeData } from "@/lib/api";
import { useTelemetryWS } from "@/lib/useTelemetryWS";
import { sound } from "@/lib/audio";
import Link from "next/link";

export const MapView: React.FC = () => {
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null);
  const [radarActive, setRadarActive] = useState<boolean>(true);
  const [particlesActive, setParticlesActive] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  // Real-time WebSocket hook
  const { nodeUpdates, isConnected, injectFailure, restoreSystem } = useTelemetryWS(true);

  const loadData = async (domain?: string) => {
    setLoading(true);
    try {
      const g = await fetchGraph(domain);
      setGraphData(g);
      if (selectedNode) {
        const updated = g.nodes.find((n) => n.id === selectedNode.id);
        if (updated) setSelectedNode(updated);
      }
    } catch (err) {
      console.error("Failed to load map graph data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedDomain);
  }, [selectedDomain]);

  // Merge live WebSocket node loads and statuses into current view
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

  const edges = graphData?.edges || [];

  const nodeMap = useMemo(() => {
    const map = new Map<string, NodeData>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  // Filtered nodes
  const filteredNodes = useMemo(() => {
    return nodes.filter((n) => {
      if (selectedDomain !== "all" && n.domain !== selectedDomain) return false;
      if (selectedStatusFilter !== "all" && n.status !== selectedStatusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return n.name.toLowerCase().includes(q) || n.id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [nodes, selectedDomain, selectedStatusFilter, searchQuery]);

  const getDomainColor = (domain: string) => {
    switch (domain) {
      case "power": return "#3ED6D0";   // Signal Cyan
      case "water": return "#38BDF8";   // Sky Blue
      case "telecom": return "#C084FC"; // Purple
      case "transport": return "#F5A623"; // Amber
      default: return "#94A3B8";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "critical":
      case "offline": return "#E8483A";
      case "degraded": return "#F5A623";
      default: return "#3ED6D0";
    }
  };

  const handleInjectFailure = (nodeId: string) => {
    sound.playAlarm();
    injectFailure(nodeId);
    // Locally reflect
    if (graphData) {
      setGraphData({
        ...graphData,
        nodes: graphData.nodes.map((n) => n.id === nodeId ? { ...n, status: "critical" } : n)
      });
    }
  };

  const handleRestoreSystem = () => {
    sound.playSuccess();
    restoreSystem();
    loadData(selectedDomain);
  };

  return (
    <div className="h-[calc(100vh-6.5rem)] flex flex-col rounded border border-grid overflow-hidden bg-panel relative select-none">
      {/* Tactical Top Control Bar */}
      <div className="p-2.5 bg-panel border-b border-grid flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center flex-wrap gap-2">
          {/* Live WS Status Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-void border border-grid rounded font-mono-display text-xs text-white">
            <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-signal-cyan animate-pulse" : "bg-critical-red"}`} />
            <span className="font-bold">{isConnected ? "LIVE TELEMETRY FEED" : "OFFLINE"}</span>
          </div>

          {/* Domain Filter Tabs */}
          <div className="flex items-center bg-void p-0.5 rounded border border-grid">
            {["all", "power", "water", "transport", "telecom"].map((d) => (
              <button
                key={d}
                onClick={() => {
                  sound.playClick();
                  setSelectedDomain(d);
                }}
                className={`px-2.5 py-1 font-mono-display text-[0.7rem] uppercase rounded transition ${
                  selectedDomain === d
                    ? "bg-signal-cyan text-void font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="bg-void border border-grid text-slate-300 text-xs font-mono-display rounded px-2.5 py-1 focus:outline-none focus:border-signal-cyan"
          >
            <option value="all">ALL STATUSES</option>
            <option value="nominal">NOMINAL ONLY</option>
            <option value="degraded">DEGRADED ONLY</option>
            <option value="critical">CRITICAL ONLY</option>
          </select>
        </div>

        {/* Search & Action Buttons */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter node by name / ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-void border border-grid rounded pl-8 pr-3 py-1 font-mono-display text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-signal-cyan w-48 lg:w-56"
            />
          </div>

          {/* Toggle Radar & Particle Effects */}
          <button
            onClick={() => {
              sound.playClick();
              setRadarActive(!radarActive);
            }}
            title="Toggle Radar Sweep"
            className={`p-1.5 rounded border font-mono-display text-xs transition ${
              radarActive ? "bg-signal-cyan/20 border-signal-cyan text-signal-cyan" : "bg-void border-grid text-slate-500"
            }`}
          >
            <RadarIcon className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setParticlesActive(!particlesActive);
            }}
            title="Toggle Flow Particles"
            className={`p-1.5 rounded border font-mono-display text-xs transition ${
              particlesActive ? "bg-signal-cyan/20 border-signal-cyan text-signal-cyan" : "bg-void border-grid text-slate-500"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
          </button>

          {/* Restore System Button */}
          <button
            onClick={handleRestoreSystem}
            className="flex items-center gap-1.5 px-3 py-1 bg-signal-cyan/10 border border-signal-cyan/40 hover:bg-signal-cyan/20 text-signal-cyan font-mono-display text-xs rounded transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESTORE ALL</span>
          </button>
        </div>
      </div>

      {/* Main Tactical Map Canvas Area */}
      <div className="flex-1 relative bg-void bg-grid-pattern overflow-hidden flex items-center justify-center">
        {loading && (
          <div className="absolute inset-0 bg-void/80 z-20 flex items-center justify-center font-mono-display text-xs text-signal-cyan">
            SYNCHRONIZING GIS DIGITAL TWIN...
          </div>
        )}

        {/* Radar Scanner Sweep Overlay */}
        {radarActive && (
          <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
            {/* Concentric radar rings */}
            <div className="w-[500px] h-[500px] rounded-full border border-signal-cyan/10" />
            <div className="w-[300px] h-[300px] rounded-full border border-signal-cyan/15 absolute" />
            <div className="w-[150px] h-[150px] rounded-full border border-signal-cyan/20 absolute" />
            {/* Rotating radar beam */}
            <div
              className="absolute w-[500px] h-[500px] rounded-full"
              style={{
                background: "conic-gradient(from 0deg at 50% 50%, rgba(62, 214, 208, 0.15) 0deg, transparent 60deg, transparent 360deg)",
                animation: "spin 6s linear infinite"
              }}
            />
          </div>
        )}

        {/* SVG Custom Interactive Graph Canvas */}
        <div className="w-full h-full p-6 flex items-center justify-center relative z-10">
          <svg className="w-full h-full max-w-5xl max-h-[620px] overflow-visible">
            <defs>
              <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <filter id="glow-red" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <filter id="glow-amber" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Edge Connecting Lines with Animated Particle Flows */}
            {edges.map((edge) => {
              const srcNode = nodeMap.get(edge.source_node_id);
              const tgtNode = nodeMap.get(edge.target_node_id);
              if (!srcNode || !tgtNode) return null;

              // Convert lat/lng to SVG percentage coords
              const x1 = ((srcNode.lng - (-122.44)) / 0.07) * 100;
              const y1 = ((37.81 - srcNode.lat) / 0.07) * 100;
              const x2 = ((tgtNode.lng - (-122.44)) / 0.07) * 100;
              const y2 = ((37.81 - tgtNode.lat) / 0.07) * 100;

              const isHard = edge.dependency_type === "hard";
              const isSrcCritical = srcNode.status === "critical" || srcNode.status === "offline";
              const isTgtCritical = tgtNode.status === "critical" || tgtNode.status === "offline";
              const isCompromised = isSrcCritical || isTgtCritical;

              const edgeColor = isCompromised 
                ? "#E8483A" 
                : getDomainColor(srcNode.domain);

              return (
                <g key={edge.id} className="group">
                  {/* Base Edge Line */}
                  <line
                    x1={`${x1}%`}
                    y1={`${y1}%`}
                    x2={`${x2}%`}
                    y2={`${y2}%`}
                    stroke={edgeColor}
                    strokeWidth={isHard ? "2" : "1.5"}
                    strokeDasharray={isHard ? "none" : "4 4"}
                    opacity={isCompromised ? 0.9 : 0.4}
                  />

                  {/* Flow Particle Animation along active line */}
                  {particlesActive && !isCompromised && (
                    <circle r="2.5" fill={edgeColor} opacity="0.8">
                      <animate
                        attributeName="cx"
                        from={`${x1}%`}
                        to={`${x2}%`}
                        dur={`${2.5 / Math.max(0.4, edge.weight)}s`}
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="cy"
                        from={`${y1}%`}
                        to={`${y2}%`}
                        dur={`${2.5 / Math.max(0.4, edge.weight)}s`}
                        repeatCount="indefinite"
                      />
                    </circle>
                  )}

                  {/* Critical Warning Spark for Failed Line */}
                  {isCompromised && (
                    <circle
                      cx={`${(x1 + x2) / 2}%`}
                      cy={`${(y1 + y2) / 2}%`}
                      r="4"
                      fill="#E8483A"
                      className="animate-ping"
                    />
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {filteredNodes.map((node) => {
              const cx = ((node.lng - (-122.44)) / 0.07) * 100;
              const cy = ((37.81 - node.lat) / 0.07) * 100;
              const isSelected = selectedNode?.id === node.id;
              const statusColor = getStatusColor(node.status);
              const isCritical = node.status === "critical" || node.status === "offline";
              const isDegraded = node.status === "degraded";

              return (
                <g
                  key={node.id}
                  onClick={() => {
                    sound.playClick();
                    setSelectedNode(node);
                  }}
                  className="cursor-pointer group"
                >
                  {/* Outer pulse ring if selected, critical, or degraded */}
                  {(isSelected || isCritical || isDegraded) && (
                    <circle
                      cx={`${cx}%`}
                      cy={`${cy}%`}
                      r={isCritical ? "18" : isDegraded ? "14" : "12"}
                      fill="none"
                      stroke={statusColor}
                      strokeWidth="1.5"
                      opacity="0.6"
                      className={isCritical ? "animate-ping" : isDegraded ? "animate-pulse" : ""}
                    />
                  )}

                  {/* Main Node Hexagon / Circle Point */}
                  <circle
                    cx={`${cx}%`}
                    cy={`${cy}%`}
                    r={isSelected ? "10" : "8"}
                    fill="#131922"
                    stroke={statusColor}
                    strokeWidth={isSelected ? "3" : "2"}
                    filter={isCritical ? "url(#glow-red)" : isDegraded ? "url(#glow-amber)" : "url(#glow-cyan)"}
                    className="transition-all duration-300 group-hover:r-10"
                  />

                  {/* Inner Status Core */}
                  <circle
                    cx={`${cx}%`}
                    cy={`${cy}%`}
                    r="4"
                    fill={statusColor}
                  />

                  {/* Node Name Label */}
                  <text
                    x={`${cx}%`}
                    y={`${cy + 3.2}%`}
                    textAnchor="middle"
                    fill={isSelected ? "#3ED6D0" : "#E2E8F0"}
                    fontSize="10"
                    fontFamily="monospace"
                    className="pointer-events-none font-bold select-none group-hover:fill-signal-cyan transition-colors"
                  >
                    {node.name}
                  </text>

                  {/* Sub-label showing live load */}
                  <text
                    x={`${cx}%`}
                    y={`${cy + 4.8}%`}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="8"
                    fontFamily="monospace"
                    className="pointer-events-none select-none opacity-80"
                  >
                    {node.current_load} MW
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Floating Node Detail Side Panel Drawer */}
        {selectedNode && (
          <div className="absolute right-4 top-4 bottom-4 w-88 bg-panel/95 backdrop-blur-md border border-grid p-5 rounded-lg shadow-2xl z-30 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-grid pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getStatusColor(selectedNode.status) }} />
                  <span className="eyebrow-label text-slate-400 uppercase">{selectedNode.domain} INFRASTRUCTURE</span>
                </div>
                <button
                  onClick={() => setSelectedNode(null)}
                  className="p-1 hover:bg-void rounded text-slate-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h3 className="font-mono-display text-base font-bold text-white mb-1">
                  {selectedNode.name}
                </h3>
                <p className="font-mono-display text-xs text-signal-cyan">ID: {selectedNode.id}</p>
              </div>

              {/* Status Badge */}
              <div className="flex items-center justify-between bg-void p-3 rounded border border-grid">
                <div>
                  <p className="eyebrow-label text-[0.65rem] text-slate-400 mb-1">HEALTH STATUS</p>
                  <span
                    className="inline-block px-2.5 py-0.5 rounded font-mono-display text-xs font-bold uppercase"
                    style={{
                      backgroundColor: `${getStatusColor(selectedNode.status)}20`,
                      color: getStatusColor(selectedNode.status),
                      border: `1px solid ${getStatusColor(selectedNode.status)}50`
                    }}
                  >
                    {selectedNode.status}
                  </span>
                </div>
                <div className="text-right">
                  <p className="eyebrow-label text-[0.65rem] text-slate-400 mb-1">SPOF RISK</p>
                  <p className="font-mono-display text-sm text-alert-amber font-bold">{selectedNode.risk_score} / 10</p>
                </div>
              </div>

              {/* Capacity vs Load Meter */}
              <div className="bg-void p-3 rounded border border-grid">
                <div className="flex items-center justify-between text-xs font-mono-display mb-1.5">
                  <span className="text-slate-400">REAL-TIME LOAD</span>
                  <span className="text-white font-bold">{selectedNode.current_load} / {selectedNode.capacity} MW/m³</span>
                </div>
                <div className="w-full bg-grid-line h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-signal-cyan transition-all duration-300"
                    style={{ width: `${Math.min(100, (selectedNode.current_load / selectedNode.capacity) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[0.65rem] font-mono-display text-slate-500 mt-1">
                  <span>0%</span>
                  <span>{Math.round((selectedNode.current_load / selectedNode.capacity) * 100)}% Utilized</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Coordinates & Technical Specs */}
              <div className="bg-void/50 p-3 rounded border border-grid space-y-1.5 text-xs font-mono-display text-slate-400">
                <p className="text-[0.65rem] text-slate-500 uppercase tracking-wider mb-1">GEOSPATIAL SCADA TELEMETRY</p>
                <div className="flex justify-between">
                  <span>LATITUDE:</span>
                  <span className="text-white">{selectedNode.lat}° N</span>
                </div>
                <div className="flex justify-between">
                  <span>LONGITUDE:</span>
                  <span className="text-white">{selectedNode.lng}° W</span>
                </div>
              </div>

              {/* Interactive Live Failure Injection Button */}
              <div className="space-y-2 pt-2">
                <p className="eyebrow-label text-[0.65rem] text-slate-400">CRISIS INJECTION STUDIO</p>
                <button
                  onClick={() => handleInjectFailure(selectedNode.id)}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-critical-red/20 border border-critical-red/50 hover:bg-critical-red text-critical-red hover:text-white font-mono-display text-xs font-bold rounded transition"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  INJECT FAILURE AT THIS NODE
                </button>
              </div>
            </div>

            {/* CTA Simulator Link */}
            <div className="pt-4 border-t border-grid">
              <Link
                href={`/simulation?trigger_node=${selectedNode.id}`}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition shadow-[0_0_15px_rgba(62,214,208,0.3)]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                LAUNCH CASCADING SIMULATOR
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
