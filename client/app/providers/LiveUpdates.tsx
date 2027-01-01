import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRevalidator } from "react-router";
import { useLikedTracks } from "./LikedTracksProvider";

// Keeps pages in sync with listens, now-playing changes and likes pushed by the Kebab socket.
export function LiveUpdates() {
  const queryClient = useQueryClient();
  const revalidator = useRevalidator();
  const { refresh: refreshLiked } = useLikedTracks();
  const revalidatorRef = useRef(revalidator);
  const refreshLikedRef = useRef(refreshLiked);

  revalidatorRef.current = revalidator;
  refreshLikedRef.current = refreshLiked;

  useEffect(() => {
    let socket: WebSocket | null = null;
    let heartbeat: number | null = null;
    let reconnectTimer: number | null = null;
    let refreshTimer: number | null = null;
    let connectedOnce = false;
    let stopped = false;

    const clearHeartbeat = () => {
      if (heartbeat !== null) {
        window.clearInterval(heartbeat);
        heartbeat = null;
      }
    };

    const refreshPage = () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        queryClient.invalidateQueries();
        revalidatorRef.current.revalidate();
      }, 150);
    };

    const connect = () => {
      if (stopped) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      try {
        socket = new WebSocket(
          `${proto}//${window.location.host}/apis/web/v1/socket`,
        );
      } catch {
        reconnectTimer = window.setTimeout(connect, 5000);
        return;
      }

      socket.onmessage = (event) => {
        let msg: { op?: number; t?: string; d?: { type?: string; heartbeat_interval?: number } };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg.op === 1) {
          clearHeartbeat();
          const interval = Math.max(
            5000,
            Number(msg.d?.heartbeat_interval) || 30000,
          );
          heartbeat = window.setInterval(() => {
            if (socket?.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ op: 3 }));
            }
          }, interval);
          return;
        }
        if (msg.op !== 0) return;

        if (msg.t === "INIT_STATE") {
          if (connectedOnce) {
            refreshPage();
            refreshLikedRef.current();
          } else {
            connectedOnce = true;
          }
          return;
        }
        if (msg.t === "PRESENCE_UPDATE") {
          if (msg.d?.type === "like") {
            refreshLikedRef.current();
          }
          refreshPage();
        }
      };

      socket.onclose = () => {
        clearHeartbeat();
        socket = null;
        if (!stopped) {
          reconnectTimer = window.setTimeout(connect, 5000);
        }
      };

      socket.onerror = () => {
        try {
          socket?.close();
        } catch {}
      };
    };

    connect();
    return () => {
      stopped = true;
      clearHeartbeat();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      try {
        socket?.close();
      } catch {}
    };
  }, [queryClient]);

  return null;
}
