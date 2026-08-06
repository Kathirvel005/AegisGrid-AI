"use client";

import React, { useState, useEffect } from "react";
import { NodeData, TelemetryMetrics, TelemetryAlert } from "@/lib/api";
import { Activity, Zap, Droplet, Radio, Navigation, AlertTriangle, ShieldCheck, Gauge } from "lucide-react";

interface DashboardChartsProps {
  nodes: NodeData[];
  metrics?: TelemetryMetrics | null;
  alerts?: TelemetryAlert[];
}

export const DashboardCharts: React.FC<DashboardChartsProps> = ({ 
  nodes, 
  metrics,
  alerts = [] 
}) => {
  const domains = ["power", "water", "telecom", "transport"];

  // Real-time waveform history buffers
  const [freqHistory, setFreqHistory] = useState<number[]>([50.01, 49.99, 50.02, 50.00, 49.98, 50.01, 50.03, 50.00]);
  const [psiHistory, setPsiHistory] = useState<number[]>([84.2, 85.1, 84.8, 83.9, 85.4, 84.7, 85.0, 84.6]);
  const [latHistory, setLatHistory] = useState<number[]>([11.2, 12.0, 10.8, 11.5, 13.1, 11.9, 10.5, 11.4]);

  useEffect(() => {
    if (metrics) {
      setFreqHistory((prev) => [...prev.slice(1), metrics.power.grid_frequency_hz]);
      setPsiHistory((prev) => [...prev.slice(1), metrics.water.main_pressure_psi]);
      setLatHistory((prev) => [...prev.slice(1), metrics.telecom.core_latency_ms]);
    }
  }, [metrics]);

  const domainData = domains.map((d) => {
    const domainNodes = nodes.filter((n) => n.domain === d);
    const totalCapacity = domainNodes.reduce((acc, curr) => acc + curr.capacity, 0);
    const totalLoad = domainNodes.reduce((acc, curr) => acc + curr.current_load, 0);
    const avgRisk = domainNodes.length > 0
      ? (domainNodes.reduce((acc, curr) => acc + curr.risk_score, 0) / domainNodes.length).toFixed(1)
      : "0.0";
    const healthPercent = domainNodes.length > 0
      ? Math.round((domainNodes.filter((n) => n.status === "nominal").length / domainNodes.length) * 100)
      : 100;

    return {
      domain: d,
      nodesCount: domainNodes.length,
      capacity: totalCapacity,
      load: Math.round(totalLoad),
      avgRisk,
      healthPercent,
    };
  });

  // Render SVG Sparkline
  const renderSparkline = (data: number[], minVal: number, maxVal: number, strokeColor: string) => {
    const points = data.map((val, idx) => {
      const x = (idx / (data.length - 1)) * 100;
      const normalized = Math.max(0, Math.min(1, (val - minVal) / (maxVal - minVal || 1)));
      const y = 100 - (normalized * 80 + 10);
      return `${x},${y}`;
    }).join(" ");

    return (
      <svg className="w-full h-10 overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* 4 Real-time SCADA Live Telemetry Waveform Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Power Frequency Waveform */}
        <div className="bg-panel border border-grid p-4 rounded flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
              <span className="flex items-center gap-1.5 text-signal-cyan font-bold">
                <Zap className="w-3.5 h-3.5" />
                GRID FREQUENCY
              </span>
              <span className="text-[0.65rem] px-1.5 py-0.5 rounded bg-signal-cyan/10 border border-signal-cyan text-signal-cyan">
                SCADA 1
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono-display text-2xl font-bold text-white">
                {metrics?.power.grid_frequency_hz ? metrics.power.grid_frequency_hz.toFixed(3) : "50.002"}
              </span>
              <span className="text-xs font-mono-display text-slate-400">Hz</span>
            </div>
          </div>
          <div className="mt-3">
            {renderSparkline(freqHistory, 49.92, 50.08, "#3ED6D0")}
          </div>
          <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-2">NOMINAL BAND: 49.95 - 50.05 Hz</p>
        </div>

        {/* Water Pressure Waveform */}
        <div className="bg-panel border border-grid p-4 rounded flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
              <span className="flex items-center gap-1.5 text-sky-400 font-bold">
                <Droplet className="w-3.5 h-3.5" />
                TRUNK PRESSURE
              </span>
              <span className="text-[0.65rem] px-1.5 py-0.5 rounded bg-sky-400/10 border border-sky-400 text-sky-400">
                SCADA 2
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono-display text-2xl font-bold text-white">
                {metrics?.water.main_pressure_psi ? metrics.water.main_pressure_psi.toFixed(1) : "84.5"}
              </span>
              <span className="text-xs font-mono-display text-slate-400">PSI</span>
            </div>
          </div>
          <div className="mt-3">
            {renderSparkline(psiHistory, 75.0, 95.0, "#38BDF8")}
          </div>
          <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-2">RESERVOIR LEVEL: {metrics?.water.reservoir_level_pct || 87.4}%</p>
        </div>

        {/* Telecom Fiber Latency Waveform */}
        <div className="bg-panel border border-grid p-4 rounded flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
              <span className="flex items-center gap-1.5 text-purple-400 font-bold">
                <Radio className="w-3.5 h-3.5" />
                CORE FIBER LATENCY
              </span>
              <span className="text-[0.65rem] px-1.5 py-0.5 rounded bg-purple-400/10 border border-purple-400 text-purple-400">
                SCADA 3
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono-display text-2xl font-bold text-white">
                {metrics?.telecom.core_latency_ms ? metrics.telecom.core_latency_ms.toFixed(1) : "11.2"}
              </span>
              <span className="text-xs font-mono-display text-slate-400">ms</span>
            </div>
          </div>
          <div className="mt-3">
            {renderSparkline(latHistory, 6.0, 20.0, "#C084FC")}
          </div>
          <p className="eyebrow-label text-[0.6rem] text-slate-500 mt-2">THROUGHPUT: {metrics?.telecom.throughput_tbps || 14.8} Tbps</p>
        </div>

        {/* Transport Congestion Gauge */}
        <div className="bg-panel border border-grid p-4 rounded flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-mono-display text-slate-400 mb-1">
              <span className="flex items-center gap-1.5 text-alert-amber font-bold">
                <Navigation className="w-3.5 h-3.5" />
                TRANSIT CONGESTION
              </span>
              <span className="text-[0.65rem] px-1.5 py-0.5 rounded bg-alert-amber/10 border border-alert-amber text-alert-amber">
                SCADA 4
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-mono-display text-2xl font-bold text-white">
                {metrics?.transport.corridor_congestion_pct ? metrics.transport.corridor_congestion_pct.toFixed(1) : "54.0"}
              </span>
              <span className="text-xs font-mono-display text-slate-400">%</span>
            </div>
          </div>
          
          <div className="w-full bg-void h-3 rounded-full overflow-hidden border border-grid mt-4">
            <div
              className="h-full bg-alert-amber transition-all duration-500"
              style={{ width: `${metrics?.transport.corridor_congestion_pct || 54}%` }}
            />
          </div>

          <div className="flex justify-between text-[0.65rem] font-mono-display text-slate-400 mt-2">
            <span>AVG: {metrics?.transport.avg_transit_speed_kmh || 46.4} km/h</span>
            <span>DELAY: {metrics?.transport.emergency_corridor_delay_min || 0.6}m</span>
          </div>
        </div>
      </div>

      {/* Sector Load Capacity & Resilience Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Sector Load vs Capacity Telemetry */}
        <div className="bg-panel border border-grid p-5 rounded">
          <div className="flex items-center justify-between mb-4 border-b border-grid pb-3">
            <div>
              <p className="eyebrow-label text-slate-400">TELEMETRY ANALYTICS</p>
              <h3 className="font-mono-display text-sm font-bold text-white tracking-wider">
                SECTOR LOAD VS TOTAL CAPACITY
              </h3>
            </div>
            <Zap className="w-4 h-4 text-signal-cyan" />
          </div>

          <div className="space-y-4 font-mono-display text-xs">
            {domainData.map((d) => {
              const loadPercent = Math.min(100, Math.round((d.load / Math.max(1, d.capacity)) * 100));
              return (
                <div key={d.domain} className="space-y-1.5">
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="uppercase font-bold text-white">{d.domain} SECTOR</span>
                    <span className="text-slate-400">
                      <strong className="text-signal-cyan">{d.load}</strong> / {d.capacity} MW/m³ ({loadPercent}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-void rounded-full overflow-hidden flex border border-grid">
                    <div
                      className="h-full bg-signal-cyan transition-all duration-500"
                      style={{ width: `${loadPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Sector Health & Resilience Score Matrix */}
        <div className="bg-panel border border-grid p-5 rounded">
          <div className="flex items-center justify-between mb-4 border-b border-grid pb-3">
            <div>
              <p className="eyebrow-label text-slate-400">RESILIENCE MATRIX</p>
              <h3 className="font-mono-display text-sm font-bold text-white tracking-wider">
                SECTOR HEALTH & AVERAGE RISK INDEX
              </h3>
            </div>
            <Activity className="w-4 h-4 text-alert-amber" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {domainData.map((d) => (
              <div key={d.domain} className="bg-void p-3.5 rounded border border-grid flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-display text-xs font-bold text-white uppercase">{d.domain}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[0.65rem] font-mono-display ${
                    d.healthPercent === 100
                      ? "bg-signal-cyan/10 border border-signal-cyan text-signal-cyan"
                      : "bg-critical-red/10 border border-critical-red text-critical-red"
                  }`}>
                    {d.healthPercent}% NOMINAL
                  </span>
                </div>

                <div className="flex items-baseline justify-between mt-2">
                  <div>
                    <p className="eyebrow-label text-[0.6rem] text-slate-500">AVG RISK</p>
                    <p className="font-mono-display text-base font-bold text-alert-amber">{d.avgRisk} / 10</p>
                  </div>
                  <div className="text-right">
                    <p className="eyebrow-label text-[0.6rem] text-slate-500">NODES</p>
                    <p className="font-mono-display text-sm text-slate-300">{d.nodesCount}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live SCADA Anomaly Alert Ticker Feed */}
      {alerts && alerts.length > 0 && (
        <div className="bg-panel border border-grid p-4 rounded">
          <div className="flex items-center justify-between mb-3 border-b border-grid pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-alert-amber animate-ping" />
              <span className="eyebrow-label text-slate-400">REAL-TIME SCADA ANOMALY STREAM</span>
            </div>
            <span className="text-xs font-mono-display text-slate-500">{alerts.length} ALERTS BUFFERED</span>
          </div>

          <div className="space-y-2 max-h-36 overflow-y-auto">
            {alerts.slice(0, 4).map((alt) => (
              <div key={alt.id} className="bg-void p-2.5 rounded border border-grid flex items-center justify-between text-xs font-mono-display">
                <div className="flex items-center gap-2.5">
                  <span className="px-1.5 py-0.5 rounded bg-alert-amber/10 border border-alert-amber/40 text-alert-amber text-[0.65rem] uppercase">
                    {alt.domain}
                  </span>
                  <span className="text-slate-200">{alt.message}</span>
                </div>
                <span className="text-[0.65rem] text-slate-500">{new Date(alt.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
