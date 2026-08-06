"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, MapPin, Zap, Bot, FileText, ChevronRight } from "lucide-react";

export const Sidebar: React.FC = () => {
  const pathname = usePathname();

  const navItems = [
    { name: "DASHBOARD", href: "/dashboard", icon: LayoutGrid },
    { name: "TWIN MAP", href: "/map", icon: MapPin },
    { name: "SIMULATOR", href: "/simulation", icon: Zap },
    { name: "COPILOT", href: "/copilot", icon: Bot },
    { name: "REPORTS", href: "/reports", icon: FileText },
  ];

  return (
    <aside className="w-60 bg-panel border-r border-grid flex flex-col justify-between h-[calc(100vh-3.5rem)] sticky top-14">
      <div className="p-3 space-y-1">
        <div className="px-3 py-2">
          <p className="eyebrow-label text-[0.65rem] text-slate-500">MISSION NAVIGATION</p>
        </div>
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href === "/dashboard" && pathname === "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-3 py-2.5 rounded transition-all duration-150 group font-mono-display text-xs tracking-wider ${
                isActive
                  ? "bg-signal-cyan/10 text-signal-cyan border border-signal-cyan/40 font-bold"
                  : "text-slate-400 hover:bg-void hover:text-white border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? "text-signal-cyan" : "text-slate-400 group-hover:text-white"}`} />
                <span>{item.name}</span>
              </div>
              <ChevronRight className={`w-3.5 h-3.5 opacity-0 transition-opacity ${isActive ? "opacity-100 text-signal-cyan" : "group-hover:opacity-60"}`} />
            </Link>
          );
        })}
      </div>

      {/* Footer telemetry indicator */}
      <div className="p-3 border-t border-grid bg-void/50">
        <div className="bg-void p-2.5 rounded border border-grid">
          <div className="flex items-center justify-between text-[0.65rem] font-mono-display text-slate-400 mb-1">
            <span>GRAPH MONITORING</span>
            <span className="text-signal-cyan font-bold">ONLINE</span>
          </div>
          <div className="w-full bg-grid-line h-1 rounded-full overflow-hidden">
            <div className="bg-signal-cyan h-full w-[85%] animate-pulse" />
          </div>
        </div>
      </div>
    </aside>
  );
};
