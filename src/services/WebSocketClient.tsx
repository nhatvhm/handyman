import { Message } from "../types";

type Listener = (data: any) => void;

export class WebSocketClient {
  private static instance: WebSocketClient | null = null;
  private ws: WebSocket | null = null;
  private API_BASE_URL: string = process.env.REACT_APP_BACKEND_URL || "http://localhost:8088";
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private messageQueue: any[] = [];
  private listeners: { [key: string]: Listener[] } = {
    message: [],
    online: [],
    offline: [],
    open: [],
    close: [],
    error: [],
    pong: [],
  };
  private pingIntervalId: number | null = null;

  private constructor() {}

  public static getInstance(): WebSocketClient {
    if (!WebSocketClient.instance) {
      WebSocketClient.instance = new WebSocketClient();
    }
    return WebSocketClient.instance;
  }

  public setToken(token: string | null) {
    // If token unchanged, do nothing
    if (this.token === token) {
      console.debug('[WebSocketClient] setToken called but token unchanged, skipping.');
      return;
    }

    this.token = token;
    if (token) {
      this.connect();
    } else {
      this.disconnect();
    }
  }

  private connect() {
    if (!this.token) {
      console.warn('[WebSocketClient] No token, skipping connection');
      return;
    }

    if (this.ws) {
      console.log('[WebSocketClient] Closing existing WS');
      try {
        this.ws.close(1000, "Token changed, reconnecting");
      } catch (e) {}
      this.ws = null;
    }

    const wsUrl = this.API_BASE_URL.replace(/^http(s?)/, 'ws$1') + `/api/ws?token=${encodeURIComponent(this.token)}`;
    console.log('[WebSocketClient] Connecting WS:', wsUrl);

    try {
      this.ws = new WebSocket(wsUrl);
    } catch (err) {
      console.error('[WebSocketClient] WebSocket ctor failed', err);
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      console.log('[WebSocketClient] ✅ WS open');
      this.reconnectAttempts = 0;
      this.startPingLoop();
      this.listeners.open.forEach((listener) => listener(null));
      this.processQueue();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        // Presence
        if (msg.op === "online" && msg.uid) {
          this.listeners.online.forEach((listener) =>
            listener({ uid: msg.uid, lat: msg.lat ?? 0, lng: msg.lng ?? 0, device: msg.device, accuracy: msg.accuracy })
          );
          return;
        }
        if (msg.op === "offline" && msg.uid) {
          this.listeners.offline.forEach((listener) => listener({ uid: msg.uid }));
          return;
        }
        // Pong reply to our application ping
        if (msg.op === "pong") {
          // optionally notify listeners
          this.listeners.pong.forEach((l) => l(msg));
          // nothing else to do
          return;
        }
        // Incoming chat message
        if (msg && msg.message) {
          const createdAt = msg.createdAt || new Date().toString();
          const parsedDate = new Date(this.normalizeDate(createdAt));
          const incoming: Message = {
            id: String(msg.id),
            channelId: String(msg.channel_id),
            fromUID: msg.from_uid,
            toUID: msg.to_uid ?? undefined,
            content: msg.message,
            type: msg.type ?? 'text',
            mediaUrl: msg.media_url ?? undefined,
            createdAt: parsedDate.toISOString(),
            unread: msg.unread,
          };
          this.listeners.message.forEach((listener) => listener(incoming));
          return;
        }

        // Unknown / other events - ignore or deliver to message listeners as fallback
      } catch (err) {
        console.warn('[WebSocketClient] Invalid WS message:', event.data, err);
      }
    };

    this.ws.onerror = (event) => {
      console.error('[WebSocketClient] ❌ WS error:', event);
      this.listeners.error.forEach((listener) => listener(event));
    };

    this.ws.onclose = (event) => {
      console.debug('[WebSocketClient] 🔌 WS closed, code:', event.code, 'reason:', event.reason);
      this.clearPingLoop();
      this.ws = null;
      this.listeners.close.forEach((listener) => listener(event));
      if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts += 1;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
        console.log(`Reconnecting in ${delay}ms, attempt ${this.reconnectAttempts}`);
        setTimeout(() => this.connect(), delay);
      }
    };
  }

  private scheduleReconnect() {
    this.reconnectAttempts += 1;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 10000);
    console.log(`[WebSocketClient] schedule reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
    setTimeout(() => this.connect(), delay);
  }

  private startPingLoop() {
    // send application-level JSON ping every 25s
    try {
      this.clearPingLoop();
      this.pingIntervalId = window.setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          try {
            this.send({ op: "ping" });
            // note: send() will queue if necessary
          } catch (e) {
            console.warn('[WebSocketClient] ping send failed', e);
          }
        }
      }, 25000);
      console.debug('[WebSocketClient] ping loop started');
    } catch (e) {
      console.warn('[WebSocketClient] startPingLoop err', e);
    }
  }

  private clearPingLoop() {
    if (this.pingIntervalId !== null) {
      try {
        clearInterval(this.pingIntervalId);
      } catch (e) {}
      this.pingIntervalId = null;
      console.debug('[WebSocketClient] ping loop cleared');
    }
  }

  private normalizeDate(input: string): string {
    if (!input || typeof input !== "string") {
      return new Date().toISOString();
    }
    if (/^\d{2}:\d{2}/.test(input)) {
      const today = new Date().toISOString().split("T")[0];
      input = `${today} ${input}`;
    }
    const replaced = input
      .replace(" ", "T")
      .replace(/ \+(\d{2})\s?(\d{2})?/, (_m, h) => `+${h}:00`);
    const parsed = new Date(replaced);
    return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
  }

  private processQueue() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      console.debug('[WebSocketClient] processQueue: ', message);
      try {
        this.ws.send(JSON.stringify(message));
      } catch (e) {
        console.warn('[WebSocketClient] Failed to send queued message:', e);
        this.messageQueue.unshift(message); // Re-queue if failed
        break;
      }
    }
  }

  public send(data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(data));
      } catch (e) {
        console.warn('[WebSocketClient] Failed to send, queuing:', e);
        this.messageQueue.push(data);
      }
    } else {
      console.warn('[WebSocketClient] WS not open, queuing message');
      this.messageQueue.push(data);
    }
  }

  public disconnect() {
    this.clearPingLoop();
    if (this.ws) {
      try {
        this.ws.close(1000, 'User logged out or client disconnect');
      } catch (e) {}
      this.ws = null;
    }
    this.messageQueue = [];
    this.reconnectAttempts = 0;
  }

  public on(event: 'message' | 'online' | 'offline' | 'open' | 'close' | 'error' | 'pong', listener: Listener) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(listener);
    return () => {
      this.listeners[event] = this.listeners[event].filter((l) => l !== listener);
    };
  }

  public joinChannel(channelId: string) {
    this.send({ op: 'join', channel_id: Number(channelId) });
    const stored = new Set(JSON.parse(sessionStorage.getItem("joinedChannels") || "[]"));
    stored.add(channelId);
    sessionStorage.setItem("joinedChannels", JSON.stringify([...stored]));
  }

  public sendMessage(channelId: string, content: string, toUID: string) {
    const data = {
      op: "send",
      message: content,
      type: "text",
      channel_id: Number(channelId),
      to_uid: toUID,
      client_msg_id: `cmsg-${Date.now()}`,
    };
    this.send(data);
  }

  public updateLocation(uid: string, coords: { lat: number; lng: number }, accuracy: number) {
    const payload = {
      op: "update_location",
      uid,
      coords,
      device: navigator.userAgent || "web",
      accuracy: accuracy ?? 0,
    };
    this.send(payload);
  }

  public logout(uid: string) {
    this.send({ op: "logout", uid });
    this.disconnect();
  }
}
