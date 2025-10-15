import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from "react";
import { OnlineEntry } from "../types";
import { useUser } from './UserContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { WebSocketClient } from '../services/WebSocketClient';
import { useWebSocket } from './WebSocketContext';

interface PresenceContextType {
  onlineUsers: Map<string, OnlineEntry>;
}

const PresenceContext = createContext<PresenceContextType | undefined>(undefined);

export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const [onlineUsers, setOnlineUsers] = useState<Map<string, OnlineEntry>>(new Map());
  const { user } = useUser();
  const { ws } = useWebSocket();
  const { location, accuracy } = useGeolocation();
  const lastSentLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  const client = useMemo(() => WebSocketClient.getInstance(), []);

  const sendUpdateLocation = useCallback(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !location || !user?.uid) return;

    const last = lastSentLocationRef.current;
    const moved = !last || (Math.sqrt((location.lat - last.lat) ** 2 + (location.lng - last.lng) ** 2) * 111000) >= 200;
    if (!moved) return;

    client.updateLocation(user.uid, { lat: location.lat, lng: location.lng }, accuracy ?? 0);
    lastSentLocationRef.current = { lat: location.lat, lng: location.lng };
  }, [ws, location, accuracy, user, client]);

  useEffect(() => {
    sendUpdateLocation();
  }, [sendUpdateLocation]);

  useEffect(() => {
    const handleOnline = (data: { uid: string; lat: number; lng: number; device?: string; accuracy?: number }) => {
      setOnlineUsers((prev) => {
        const copy = new Map(prev);
        copy.set(data.uid, { lat: data.lat, lng: data.lng, device: data.device, accuracy: data.accuracy });
        return copy;
      });
    };
    const handleOffline = (data: { uid: string }) => {
      setOnlineUsers((prev) => {
        const copy = new Map(prev);
        copy.delete(data.uid);
        return copy;
      });
    };

    const unsubscribeOnline = client.on('online', handleOnline);
    const unsubscribeOffline = client.on('offline', handleOffline);

    return () => {
      unsubscribeOnline();
      unsubscribeOffline();
    };
  }, [client]);

  const value = useMemo(() => ({ onlineUsers }), [onlineUsers]);

  return (
    <PresenceContext.Provider value={value}>
      {children}
    </PresenceContext.Provider>
  );
}

export const usePresence = () => {
  const context = useContext(PresenceContext);
  if (!context) throw new Error("usePresence must be used within a PresenceProvider");
  return context;
};