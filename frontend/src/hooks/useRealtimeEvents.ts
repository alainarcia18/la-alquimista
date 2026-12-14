import { useEffect, useRef, useState } from "react";

export function useRealtimeEvents(
  branchId: string | null | undefined,
  onEvent: () => void
) {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!branchId) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let isUnmounted = false;

    const connect = () => {
      if (isUnmounted) return;
      const wsBase =
        process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/api/v1";
      ws = new WebSocket(`${wsBase}/ws/kitchen/${branchId}`);

      ws.onopen = () => {
        setConnected(true);
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      };

      ws.onmessage = () => {
        onEventRef.current();
      };

      ws.onclose = () => {
        setConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (!isUnmounted) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      ws?.close();
    };
  }, [branchId]);

  return { connected };
}