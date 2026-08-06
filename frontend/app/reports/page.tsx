"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { 
  Printer, Shield, AlertTriangle, 
  CheckCircle2, RefreshCw 
} from "lucide-react";
import { 
  fetchSimulationHistory, fetchIncidentReport, 
  SimulationRun, IncidentReport 
} from "@/lib/api";
import confetti from "canvas-confetti";

function ReportsContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("sim_id");

  const [history, setHistory] = useState<SimulationRun[]>([]);
  const [selectedSimId, setSelectedSimId] = useState<string>("");
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchSimulationHistory().then((runs) => {
      setHistory(runs);
      if (simIdParam && runs.some((r) => r.id === simIdParam)) {
        setSelectedSimId(simIdParam);
      } else if (runs.length > 0) {
        setSelectedSimId(runs[0].id);
      } else {
        setLoading(false);
      }
    });
  }, [simIdParam]);

  useEffect(() => {
    if (!selectedSimId) return;
    setLoading(true);
    fetchIncidentReport(selectedSimId)
      .then((rep) => {
        setReport(rep);
      })
      .catch((err) => console.error("Report error", err))
      .finally(() => setLoading(false));
  }, [selectedSimId]);

  const handlePrintExport = () => {
    try {
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
    } catch {}
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-grid pb-4 print:hidden">
        <div>
          <p className="eyebrow-label text-slate-400">EXECUTIVE INCIDENT ASSESSMENT</p>
          <h2 className="font-mono-display text-xl font-bold text-white tracking-wide">
            INFRASTRUCTURE RESILIENCE REPORT
          </h2>
        </div>

        {report && (
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrintExport}
              className="flex items-center gap-2 px-4 py-2 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition shadow-[0_0_15px_rgba(62,214,208,0.3)]"
            >
              <Printer className="w-4 h-4" />
              <span>EXPORT PDF / PRINT REPORT</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-panel border border-grid p-4 rounded flex items-center gap-4 print:hidden">
        <label className="eyebrow-label text-slate-400 whitespace-nowrap">SELECT INCIDENT RUN:</label>
        <select
          value={selectedSimId}
          onChange={(e) => setSelectedSimId(e.target.value)}
          className="flex-1 bg-void border border-grid text-white font-mono-display text-xs p-2.5 rounded focus:border-signal-cyan outline-none"
        >
          {history.map((r) => (
            <option key={r.id} value={r.id} className="bg-panel text-white">
              Incident ID: {r.id} — Trigger: {r.initial_failure_node_id} ({r.affected_nodes_count} Nodes Failed)
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="bg-panel border border-grid p-12 rounded text-center">
          <RefreshCw className="w-8 h-8 text-signal-cyan animate-spin mx-auto mb-3" />
          <p className="font-mono-display text-xs text-slate-400">GENERATING EXECUTIVE INCIDENT SUMMARY...</p>
        </div>
      ) : !report ? (
        <div className="bg-panel border border-grid p-12 rounded text-center">
          <AlertTriangle className="w-10 h-10 text-alert-amber mx-auto mb-3" />
          <p className="font-mono-display text-sm text-slate-300">NO INCIDENT REPORT AVAILABLE</p>
          <p className="text-xs text-slate-400 mt-1">Run a simulation on the Simulator Page to generate an assessment.</p>
        </div>
      ) : (
        <div className="bg-panel border border-grid p-6 md:p-8 rounded space-y-6 text-slate-200 print:bg-white print:text-black print:p-0">
          <div className="border-b border-grid pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-6 h-6 text-signal-cyan" />
                <span className="font-mono-display text-sm font-bold text-white tracking-widest uppercase">
                  NATIONAL INFRASTRUCTURE RESILIENCE AGENCY
                </span>
              </div>
              <h1 className="font-mono-display text-2xl font-bold text-white">
                CASCADING INCIDENT ANALYSIS REPORT
              </h1>
            </div>

            <div className="bg-void p-3 rounded border border-grid text-right font-mono-display text-xs space-y-1">
              <p className="text-signal-cyan font-bold">REPORT ID: {report.simulation_run_id}</p>
              <p className="text-slate-400">DATE: {new Date(report.created_at).toLocaleDateString()}</p>
              <p className="text-slate-400">CLASSIFICATION: RESTRICTED</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-void p-4 rounded border border-grid">
              <p className="eyebrow-label text-slate-400">PRIMARY ORIGIN</p>
              <p className="font-mono-display text-sm font-bold text-white mt-1">
                {report.initial_failure_node?.name || report.simulation_run_id}
              </p>
            </div>
            <div className="bg-void p-4 rounded border border-grid">
              <p className="eyebrow-label text-slate-400">SCENARIO</p>
              <p className="font-mono-display text-sm font-bold text-signal-cyan mt-1 uppercase">
                {report.scenario}
              </p>
            </div>
            <div className="bg-void p-4 rounded border border-grid">
              <p className="eyebrow-label text-slate-400">TOTAL COMPROMISED</p>
              <p className="font-mono-display text-sm font-bold text-critical-red mt-1">
                {report.total_failed_nodes} NODES
              </p>
            </div>
            <div className="bg-void p-4 rounded border border-grid">
              <p className="eyebrow-label text-slate-400">PROPAGATION TICKS</p>
              <p className="font-mono-display text-sm font-bold text-alert-amber mt-1">
                {report.total_ticks} TICKS
              </p>
            </div>
          </div>

          <div className="bg-void p-5 rounded border border-grid">
            <h3 className="eyebrow-label text-signal-cyan mb-2">EXECUTIVE SUMMARY</h3>
            <p className="text-sm font-sans whitespace-pre-line leading-relaxed text-slate-200">
              {report.executive_summary}
            </p>
          </div>

          <div>
            <h3 className="eyebrow-label text-slate-400 mb-3">INCIDENT CASCADE TIMELINE</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-display text-xs">
                <thead>
                  <tr className="border-b border-grid text-slate-400 bg-void">
                    <th className="py-2.5 px-3">TICK</th>
                    <th className="py-2.5 px-3">NODE ID</th>
                    <th className="py-2.5 px-3">NAME</th>
                    <th className="py-2.5 px-3">DOMAIN</th>
                    <th className="py-2.5 px-3">NEW STATUS</th>
                    <th className="py-2.5 px-3">FAILURE CAUSE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-grid">
                  {report.timeline.map((step, idx) => (
                    <tr key={idx} className="hover:bg-void/50">
                      <td className="py-2.5 px-3 text-signal-cyan font-bold">T+{step.tick}</td>
                      <td className="py-2.5 px-3 text-slate-400">{step.node_id}</td>
                      <td className="py-2.5 px-3 font-bold text-white">{step.node_name}</td>
                      <td className="py-2.5 px-3 uppercase">{step.domain}</td>
                      <td className="py-2.5 px-3 text-critical-red font-bold uppercase">{step.new_status}</td>
                      <td className="py-2.5 px-3 text-slate-300">{step.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-void p-5 rounded border border-grid">
            <h3 className="eyebrow-label text-alert-amber mb-3">AI COPILOT MITIGATION RECOMMENDATIONS</h3>
            <ul className="space-y-2">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm font-sans text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-signal-cyan shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center font-mono-display text-xs text-signal-cyan">GENERATING REPORT CONTENT...</div>}>
      <ReportsContent />
    </Suspense>
  );
}
