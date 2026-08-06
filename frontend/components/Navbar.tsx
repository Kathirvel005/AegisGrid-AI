"use client";

import React, { useState, useEffect } from "react";
import { Shield, Zap, AlertTriangle, CheckCircle, UserCheck, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { loginUser } from "@/lib/api";
import { sound } from "@/lib/audio";
import { useTelemetryWS } from "@/lib/useTelemetryWS";

interface NavbarProps {
  systemStatus?: "nominal" | "degraded" | "critical";
  activeRole?: string;
  onRoleChange?: (role: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  systemStatus: propSystemStatus = "nominal",
  activeRole = "admin",
  onRoleChange
}) => {
  const { systemStatus: wsSystemStatus, isConnected } = useTelemetryWS(true);
  const systemStatus = wsSystemStatus || propSystemStatus;

  const [timeStr, setTimeStr] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<string>(activeRole);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toISOString().replace("T", " ").substring(0, 19) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleRoleSelect = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    sound.playClick();
    const role = e.target.value;
    setSelectedRole(role);
    setIsLoggingIn(true);
    try {
      if (role === "admin") {
        await loginUser("admin", "admin123");
      } else if (role === "power_operator") {
        await loginUser("power_operator", "power123");
      } else if (role === "water_operator") {
        await loginUser("water_operator", "water123");
      } else {
        await loginUser("viewer", "viewer123");
      }
      if (onRoleChange) onRoleChange(role);
    } catch (err) {
      console.error("Auth role switch error", err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const toggleSound = () => {
    const muted = sound.toggleMuted();
    setIsMuted(muted);
    if (!muted) sound.playClick();
  };

  const getStatusBadge = () => {
    if (systemStatus === "critical") {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 rounded border border-critical-red bg-critical-red/10 text-critical-red font-mono-display text-xs font-bold animate-pulse-red">
          <AlertTriangle className="w-3.5 h-3.5" />
          SYSTEM CRITICAL
        </span>
      );
    }
    if (systemStatus === "degraded") {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 rounded border border-alert-amber bg-alert-amber/10 text-alert-amber font-mono-display text-xs font-bold animate-pulse-amber">
          <Zap className="w-3.5 h-3.5" />
          SYSTEM DEGRADED
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-3 py-1 rounded border border-signal-cyan bg-signal-cyan/10 text-signal-cyan font-mono-display text-xs font-bold">
        <CheckCircle className="w-3.5 h-3.5" />
        SYSTEM NOMINAL
      </span>
    );
  };

  return (
    <header className="h-14 bg-panel border-b border-grid px-4 flex items-center justify-between sticky top-0 z-40">
      {/* Brand & System Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-signal-cyan/20 border border-signal-cyan flex items-center justify-center text-signal-cyan">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-mono-display text-sm font-bold text-white tracking-wider">
              NATION TWIN <span className="text-signal-cyan">v1.0</span>
            </h1>
            <p className="eyebrow-label text-[0.65rem] leading-none text-slate-400">
              MISSION CONTROL INSTRUMENTATION
            </p>
          </div>
        </div>

        <div className="h-6 w-[1px] bg-grid-line mx-2" />

        {getStatusBadge()}
      </div>

      {/* Clock, Audio Feedback Toggle & RBAC Role Selector */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSound}
          className="p-1.5 bg-void border border-grid hover:border-slate-500 rounded text-slate-400 hover:text-signal-cyan transition"
          title={isMuted ? "Unmute Tactical Sound FX" : "Mute Sound FX"}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-signal-cyan" />}
        </button>

        <div className="hidden md:flex items-center gap-2 font-mono-display text-xs text-slate-400 bg-void px-3 py-1 rounded border border-grid">
          <span className="w-2 h-2 rounded-full bg-signal-cyan animate-pulse-cyan" />
          <span>{timeStr || "SYSTEM TIME"}</span>
        </div>

        <div className="flex items-center gap-2 bg-void px-2.5 py-1 rounded border border-grid">
          <UserCheck className="w-3.5 h-3.5 text-signal-cyan" />
          <span className="eyebrow-label text-[0.65rem] text-slate-400">ROLE:</span>
          <select
            value={selectedRole}
            onChange={handleRoleSelect}
            className="bg-transparent text-xs font-mono-display text-white border-none focus:ring-0 outline-none cursor-pointer"
          >
            <option value="admin" className="bg-panel text-white">Admin (Full Control)</option>
            <option value="power_operator" className="bg-panel text-white">Power Agency Op</option>
            <option value="water_operator" className="bg-panel text-white">Water Agency Op</option>
            <option value="viewer" className="bg-panel text-white">Viewer (Read Only)</option>
          </select>
          {isLoggingIn && <RefreshCw className="w-3 h-3 text-signal-cyan animate-spin" />}
        </div>
      </div>
    </header>
  );
};
