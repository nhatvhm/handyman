import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { Message } from "../types";
import { toast } from 'react-toastify';
import { WebSocketClient } from '../services/WebSocketClient';

interface WebSocketContextType {
  ws: WebSocket | null;
  loading: boolean;
  sendMessage: (channelId: string, content: string, toUID: string) => void;
  joinChannel: (channelId: string) => void;
  /**
   * Subscribe to messages for a specific channelId.
   * Returns unsubscribe function.
   */
  subscribeToChannelMessages: (channelId: string, listener: (msg: Message) => void) => () => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const client = useMemo(() => WebSocketClient.getInstance(), []);
  const token = localStorage.getItem("token");

  useEffect(() => {
    
    client.setToken(token);
    setLoading(true);

    const onOpen = () => {
      // The client instance keeps private ws; expose it by reading client['ws']
      // (we do this here because WebSocketClient doesn't have a getter)
      try {
        setWs((client as any).ws ?? null);
      } catch {
        setWs(null);
      }
      setLoading(false);
    };
    const onClose = () => {
      setWs(null);
      setLoading(false);
    };
    const onError = () => {
      setWs(null);
      setLoading(false);
    };

    const unsubOpen = client.on('open', onOpen);
    const unsubClose = client.on('close', onClose);
    const unsubErr = client.on('error', onError);

    // try to set ws if already open
    try {
      setWs((client as any).ws ?? null);
      setLoading(false);
    } catch {}

    return () => {
      unsubOpen();
      unsubClose();
      unsubErr();
    };
  }, [client]);

  const sendMessage = useCallback((channelId: string, content: string, toUID: string) => {
    client.sendMessage(channelId, content, toUID);
  }, [client]);

  const joinChannel = useCallback((channelId: string) => {
    if (!ws) {
      toast.error('Chat service not connected');
      return;
    }
    client.joinChannel(channelId);
  }, [client, ws]);

  const subscribeToChannelMessages = useCallback((channelId: string, listener: (msg: Message) => void) => {
    // Wrap the listener so we can filter by channelId
    const wrapped = (msg: any) => {
      try {
        // msg is already a Message shape from WebSocketClient
        if (!msg || !msg.channelId) return;
        // ensure same channel (both strings)
        if (String(msg.channelId) === String(channelId)) {
          listener(msg as Message);
        }
      } catch (e) {
        // ignore
      }
    };
    const unsub = client.on('message', wrapped);
    return unsub;
  }, [client]);

  const value = useMemo(() => ({
    ws,
    loading,
    sendMessage,
    joinChannel,
    subscribeToChannelMessages
  }), [ws, loading, sendMessage, joinChannel, subscribeToChannelMessages]);

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export const useWebSocket = () => {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error("useWebSocket must be used within a WebSocketProvider");
  return ctx;
};
