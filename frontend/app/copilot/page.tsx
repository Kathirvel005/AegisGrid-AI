"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { 
  Bot, Send, User, Tag, CornerDownRight, RefreshCw, CheckCircle2, 
  Volume2, VolumeX, Zap, Droplet, Radio, Navigation, Globe,
  Play, CheckCircle, Clock, ShieldCheck, Sparkles
} from "lucide-react";
import { 
  queryCopilot, autoMitigateGraph, CopilotResponse, CitationTag, 
  ActionPlanItem 
} from "@/lib/api";
import { sound } from "@/lib/audio";

interface Message {
  id: string;
  sender: "user" | "copilot";
  text: string;
  voiceSummary?: string;
  timestamp: string;
  citations?: CitationTag[];
  recommendations?: string[];
  actionPlan?: ActionPlanItem[];
  agentsInvoked?: string[];
}

function CopilotChatContent() {
  const searchParams = useSearchParams();
  const simIdParam = searchParams.get("sim_id");

  const [inputPrompt, setInputPrompt] = useState<string>("");
  const [selectedPersona, setSelectedPersona] = useState<string>("all");
  const [voiceAutoPlay, setVoiceAutoPlay] = useState<boolean>(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [executedActions, setExecutedActions] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const personas = [
    { id: "all", label: "National Command General", icon: Globe, color: "text-signal-cyan" },
    { id: "power", label: "Energy Grid Strategist", icon: Zap, color: "text-signal-cyan" },
    { id: "water", label: "Hydraulic Utility Engineer", icon: Droplet, color: "text-sky-400" },
    { id: "telecom", label: "Core Fiber Dispatcher", icon: Radio, color: "text-purple-400" },
    { id: "transport", label: "Transit Corridor Chief", icon: Navigation, color: "text-alert-amber" },
  ];

  useEffect(() => {
    const welcomeMsg: Message = {
      id: "welcome-1",
      sender: "copilot",
      text: simIdParam
        ? `🚨 **Context Synchronized**: Simulation Run \`${simIdParam}\` loaded into multi-agent working memory. Ask me any cross-domain question about cascading vulnerability, asset criticality, or incident containment protocols.`
        : "Welcome to **Mission Control Multi-Agent Copilot**. Grounded directly in live SCADA telemetry and dependency topologies across power, water, transport, and telecom infrastructure. How can our specialists assist your command center?",
      voiceSummary: "Mission Control Copilot online. Telemetry and simulation context synchronized.",
      timestamp: new Date().toLocaleTimeString(),
      citations: simIdParam ? [{ type: "node", id: simIdParam, name: `Sim ${simIdParam}` }] : [],
      recommendations: [
        "What happens to emergency fire reservoirs if Water Pump Station Delta loses power?",
        "How do fiber routing failures impact automated transit signaling?",
        "Synthesize a step-by-step mitigation plan to isolate substation alpha."
      ]
    };
    setMessages([welcomeMsg]);
  }, [simIdParam]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (promptToSend?: string) => {
    const text = promptToSend || inputPrompt;
    if (!text.trim() || isLoading) return;

    sound.playClick();
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: text,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!promptToSend) setInputPrompt("");
    setIsLoading(true);

    try {
      const res: CopilotResponse = await queryCopilot(
        text, 
        simIdParam || undefined,
        selectedPersona
      );
      
      const copilotMsg: Message = {
        id: res.id,
        sender: "copilot",
        text: res.response,
        voiceSummary: res.voice_summary,
        timestamp: new Date(res.created_at).toLocaleTimeString(),
        citations: res.citations,
        recommendations: res.recommendations,
        actionPlan: res.action_plan,
        agentsInvoked: res.agents_invoked
      };

      setMessages((prev) => [...prev, copilotMsg]);

      if (voiceAutoPlay && res.voice_summary) {
        sound.speak(res.voice_summary);
      }
    } catch (err) {
      console.error(err);
      const errorMsg: Message = {
        id: `err-${Date.now()}`,
        sender: "copilot",
        text: "Error communicating with AI Copilot multi-agent orchestrator. Please ensure backend services are online.",
        timestamp: new Date().toLocaleTimeString()
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteAction = (actionId: string) => {
    sound.playSuccess();
    setExecutedActions((prev) => ({ ...prev, [actionId]: true }));
  };

  const handleExecuteAllMitigations = async () => {
    sound.playSuccess();
    try {
      const res = await autoMitigateGraph();
      sound.speak("Automated mitigation protocol engaged across all sectors.");
      alert(`✅ MISSION CONTROL: ${res.message}`);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="h-[calc(100vh-6.5rem)] flex flex-col bg-panel border border-grid rounded overflow-hidden">
      {/* Tactical Top Control Bar */}
      <div className="p-3 bg-panel border-b border-grid flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded bg-void border border-signal-cyan text-signal-cyan">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-mono-display text-sm font-bold text-white tracking-wider flex items-center gap-2">
              MULTI-AGENT INFRASTRUCTURE COPILOT
              <span className="px-2 py-0.5 rounded bg-signal-cyan/10 border border-signal-cyan text-signal-cyan text-[0.65rem]">
                GROUNDED AI
              </span>
            </h2>
            <p className="eyebrow-label text-[0.65rem] text-slate-400">
              {simIdParam ? `CONTEXT: SIMULATION RUN ${simIdParam}` : "CONTEXT: LIVE SCADA TOPOLOGY"}
            </p>
          </div>
        </div>

        {/* Persona Selector & Voice Toggle */}
        <div className="flex items-center gap-2">
          {/* Persona Pills */}
          <div className="flex items-center bg-void p-0.5 rounded border border-grid">
            {personas.map((p) => {
              const Icon = p.icon;
              const isSelected = selectedPersona === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    sound.playClick();
                    setSelectedPersona(p.id);
                  }}
                  title={p.label}
                  className={`flex items-center gap-1 px-2.5 py-1 font-mono-display text-[0.7rem] rounded transition ${
                    isSelected
                      ? "bg-signal-cyan text-void font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden md:inline">{p.label.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>

          {/* Voice Auto-play Toggle */}
          <button
            onClick={() => {
              sound.playClick();
              setVoiceAutoPlay(!voiceAutoPlay);
              if (voiceAutoPlay) sound.stopSpeech();
            }}
            title="Toggle Voice Speech Audio"
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono-display text-xs transition ${
              voiceAutoPlay 
                ? "bg-signal-cyan/20 border-signal-cyan text-signal-cyan" 
                : "bg-void border-grid text-slate-500"
            }`}
          >
            {voiceAutoPlay ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{voiceAutoPlay ? "VOICE ON" : "VOICE OFF"}</span>
          </button>
        </div>
      </div>

      {/* Main Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-void bg-grid-pattern">
        {messages.map((msg) => {
          const isCopilot = msg.sender === "copilot";
          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isCopilot ? "justify-start" : "justify-end"}`}
            >
              {isCopilot && (
                <div className="w-8 h-8 rounded bg-panel border border-signal-cyan flex items-center justify-center text-signal-cyan shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-2xl rounded border p-4 ${
                isCopilot 
                  ? "bg-panel border-grid text-slate-200" 
                  : "bg-signal-cyan/10 border-signal-cyan/40 text-white"
              }`}>
                <div className="flex items-center justify-between text-[0.65rem] font-mono-display text-slate-400 border-b border-grid pb-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-signal-cyan">
                      {isCopilot ? "MISSION CONTROL SPECIALIST" : "COMMAND OPERATOR"}
                    </span>
                    {msg.agentsInvoked && msg.agentsInvoked.length > 0 && (
                      <span className="text-slate-500">
                        via [{msg.agentsInvoked.join(", ")}]
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Read Aloud Voice Button */}
                    {isCopilot && msg.voiceSummary && (
                      <button
                        onClick={() => sound.speak(msg.voiceSummary || msg.text)}
                        title="Voice Audio Briefing"
                        className="p-1 hover:bg-void rounded text-signal-cyan hover:text-white transition flex items-center gap-1 text-[0.65rem]"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>LISTEN</span>
                      </button>
                    )}
                    <span>{msg.timestamp}</span>
                  </div>
                </div>

                <div className="text-sm space-y-2 whitespace-pre-line leading-relaxed font-sans">
                  {msg.text}
                </div>

                {/* Grounded Graph Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-grid">
                    <p className="eyebrow-label text-[0.6rem] text-slate-400 mb-1.5 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-signal-cyan" />
                      GROUNDED GRAPH TELEMETRY CITATIONS:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((c, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-void border border-grid text-signal-cyan font-mono-display text-[0.65rem]"
                        >
                          [{c.type.toUpperCase()}: {c.name}]
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interactive Action Plan Cards */}
                {msg.actionPlan && msg.actionPlan.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-grid">
                    <div className="flex items-center justify-between mb-2">
                      <p className="eyebrow-label text-[0.65rem] text-signal-cyan flex items-center gap-1 font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-signal-cyan" />
                        SYNTHESIZED ACTION PROTOCOL:
                      </p>
                      <button
                        onClick={handleExecuteAllMitigations}
                        className="px-2.5 py-1 bg-signal-cyan text-void font-mono-display text-[0.65rem] font-bold rounded hover:bg-cyan-300 transition"
                      >
                        ENGAGE ALL MITIGATIONS
                      </button>
                    </div>

                    <div className="space-y-2">
                      {msg.actionPlan.map((act) => {
                        const isDone = executedActions[act.id];
                        return (
                          <div
                            key={act.id}
                            className={`bg-void p-2.5 rounded border transition flex items-center justify-between text-xs font-mono-display ${
                              isDone ? "border-signal-cyan/60 bg-signal-cyan/5" : "border-grid"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className={`w-5 h-5 rounded flex items-center justify-center ${
                                isDone ? "bg-signal-cyan text-void" : "bg-panel border border-grid text-slate-400"
                              }`}>
                                {isDone ? <CheckCircle className="w-3.5 h-3.5" /> : <Clock className="w-3 h-3" />}
                              </div>
                              <div>
                                <p className="font-bold text-white">{act.title}</p>
                                <p className="text-[0.65rem] text-slate-400">{act.action} (Target: {act.target_node})</p>
                              </div>
                            </div>

                            <button
                              onClick={() => handleExecuteAction(act.id)}
                              disabled={isDone}
                              className={`px-2 py-1 rounded text-[0.65rem] font-mono-display font-bold transition ${
                                isDone 
                                  ? "bg-void text-signal-cyan border border-signal-cyan/30 cursor-default"
                                  : "bg-signal-cyan text-void hover:bg-cyan-300"
                              }`}
                            >
                              {isDone ? "EXECUTED" : "EXECUTE"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                {msg.recommendations && msg.recommendations.length > 0 && !msg.actionPlan && (
                  <div className="mt-3 pt-3 border-t border-grid bg-void/50 p-2.5 rounded border border-grid/50">
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="eyebrow-label text-[0.6rem] text-alert-amber flex items-center gap-1">
                        <CornerDownRight className="w-3 h-3" />
                        RECOMMENDED MITIGATION ACTIONS:
                      </p>
                      <button
                        onClick={handleExecuteAllMitigations}
                        className="px-2 py-1 bg-signal-cyan text-void font-mono-display text-[0.65rem] font-bold rounded hover:bg-cyan-300 transition"
                      >
                        AUTO-MITIGATE
                      </button>
                    </div>
                    <ul className="space-y-1">
                      {msg.recommendations.map((rec, idx) => (
                        <li key={idx} className="text-xs text-slate-300 font-mono-display flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-signal-cyan shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {!isCopilot && (
                <div className="w-8 h-8 rounded bg-signal-cyan/20 border border-signal-cyan flex items-center justify-center text-signal-cyan shrink-0">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded bg-panel border border-signal-cyan flex items-center justify-center text-signal-cyan animate-pulse">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-panel border border-grid p-4 rounded text-xs font-mono-display text-signal-cyan flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              SYNTHESIZING CROSS-DOMAIN AGENT REASONING & MITIGATION PROTOCOL...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Tactical Prompts */}
      <div className="px-4 py-2 bg-void border-t border-grid flex items-center gap-2 overflow-x-auto text-[0.7rem] font-mono-display">
        <span className="text-slate-500 shrink-0">TACTICAL PROMPTS:</span>
        <button
          onClick={() => handleSendMessage("What happens to emergency fire reservoirs if Water Pump Station Delta loses power?")}
          className="px-2.5 py-0.5 rounded bg-panel border border-grid hover:border-signal-cyan text-slate-300 whitespace-nowrap"
        >
          💧 Water Pump Delta Power Impact
        </button>
        <button
          onClick={() => handleSendMessage("Synthesize an automated load-shedding plan for Northern Substation Alpha")}
          className="px-2.5 py-0.5 rounded bg-panel border border-grid hover:border-signal-cyan text-slate-300 whitespace-nowrap"
        >
          ⚡ Load Shedding Plan
        </button>
        <button
          onClick={() => handleSendMessage("Which critical bottlenecks across all domains have SPOF risk score > 8?")}
          className="px-2.5 py-0.5 rounded bg-panel border border-grid hover:border-signal-cyan text-slate-300 whitespace-nowrap"
        >
          🛡️ SPOF Risk Analysis
        </button>
      </div>

      {/* Input Form */}
      <div className="p-3 bg-panel border-t border-grid">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            placeholder="Ask Copilot (e.g., 'What happens to hospitals if Substation North fails during flood?')..."
            className="flex-1 bg-void border border-grid text-white font-mono-display text-xs p-3 rounded focus:border-signal-cyan outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || !inputPrompt.trim()}
            className="px-5 py-3 bg-signal-cyan text-void font-mono-display text-xs font-bold rounded hover:bg-cyan-300 transition flex items-center gap-1.5 disabled:opacity-50"
          >
            <span>SEND</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function CopilotPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center font-mono-display text-xs text-signal-cyan">INITIALIZING COPILOT CONTEXT...</div>}>
      <CopilotChatContent />
    </Suspense>
  );
}
