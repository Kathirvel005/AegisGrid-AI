"use client";

import React from "react";
import { MapView } from "@/components/MapView";

export default function MapPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow-label text-slate-400">GEOSPATIAL DIGITAL TWIN</p>
          <h2 className="font-mono-display text-xl font-bold text-white tracking-wide">
            CRITICAL INFRASTRUCTURE TOPOLOGY MAP
          </h2>
        </div>
      </div>
      <MapView />
    </div>
  );
}
