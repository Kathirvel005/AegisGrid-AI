"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { getWebSocketURL, TelemetryTick, TelemetryAlert } from "./api";

export interface TelemetryState {
  isConnected: boolean;
  tick: number;
  timestamp: string | null;
  systemStatus: "nominal" | "degraded" | "critical";
  metrics: TelemetryTick["metrics"] | null;
  nodeUpdates: Record<string, TelemetryTick["node_updates"][0]>;
  recentAlerts: TelemetryAlert[];
}

export function useTelemetryWS(autoConnect: boolean = true) {
  const [state, setState] = useState<TelemetryState>({
    isConnected: false,
    tick: 0,
    timestamp: null,
    systemStatus: "nominal",
    metrics: null,
    nodeUpdates: {},
    recentAlerts: [],
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  const connect = useCallback(() => {
    if (typeof window === "undefined" || !autoConnect) return;

    try {
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const url = getWebSocketURL();
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isMountedRef.current) return;
        setState((prev) => ({ ...prev, isConnected: true }));
        console.log("[WS] Telemetry connected");
      };

      ws.onmessage = (event) => {
        if (!isMountedRef.current) return;
        try {
          const data = JSON.parse(event.data);
          if (data.type === "TELEMETRY_TICK") {
            const tickData = data as TelemetryTick;
            const nodeMap: Record<string, TelemetryTick["node_updates"][0]> = {};
            tickData.node_updates.forEach((nu) => {
              nodeMap[nu.id] = nu;
            });

            setState((prev) => {
              const mergedAlerts = tickData.alerts && tickData.alerts.length > 0
                ? [...tickData.alerts, ...prev.recentAlerts].slice(0, 15)
                : prev.recentAlerts;

              return {
                ...prev,
                tick: tickData.tick,
                timestamp: tickData.timestamp,
                systemStatus: tickData.system_status,
                metrics: tickData.metrics,
                nodeUpdates: nodeMap,
                recentAlerts: mergedAlerts,
              };
            });
          }
        } catch (err) {
          console.warn("[WS] Error parsing message:", err);
        }
      };

      ws.onclose = () => {
        if (!isMountedRef.current) return;
        setState((prev) => ({ ...prev, isConnected: false }));
        // Try reconnecting after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current && autoConnect) {
            connect();
          }
        }, 3000);
      };

      ws.onerror = (e) => {
        console.warn("[WS] Telemetry error:", e);
      };
    } catch (e) {
      console.warn("[WS] Connection init error:", e);
    }
  }, [autoConnect]);

  const injectFailure = useCallback((nodeId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "INJECT_FAILURE", node_id: nodeId }));
    }
  }, []);

  const restoreSystem = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "MITIGATE_ALL" }));
    }
  }, []);

  const setStreamInterval = useCallback((intervalSec: number) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "SET_RATE", interval: intervalSec }));
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (autoConnect) {
      connect();
    }
    return () => {
      isMountedRef.current = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [autoConnect, connect]);

  return {
    ...state,
    injectFailure,
    restoreSystem,
    setStreamInterval,
    reconnect: connect,
  };
}
