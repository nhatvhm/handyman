import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { Box, Typography, TextField, Button, CircularProgress, useTheme, useMediaQuery } from "@mui/material";
import SendIcon from '@mui/icons-material/Send';
import { Message } from "../types";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { toast } from 'react-toastify';
import { useWebSocket } from "../context/WebSocketContext";

interface Props {
  channelId?: string;
  handymanId?: string;
  messages?: Message[]; // optional, for backwards compatibility
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>; // optional parent callback
  fullScreen?: boolean;
}

export default function ChatNative({
  channelId: propChannelId,
  handymanId: propHandymanId,
  messages: propMessages,
  setMessages: propSetMessages,
  fullScreen = false,
}: Props) {
  const params = useParams<{ handymanId?: string; channelId?: string }>();
  const resolvedHandymanId = propHandymanId ?? params.handymanId ?? undefined;
  const routeChannelId = params.channelId ?? undefined;

  const [internalChannelId, setInternalChannelId] = useState<string | undefined>(
    propChannelId ?? routeChannelId ?? undefined
  );
  const [internalMessages, setInternalMessages] = useState<Message[]>(propMessages ?? []);
  const [channelInfo, setChannelInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { t } = useTranslation();
  const myUID = localStorage.getItem("uid") || "";
  const API_BASE_URL = process.env.REACT_APP_BACKEND_URL;
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const { ws, sendMessage, joinChannel, subscribeToChannelMessages, loading: wsLoading } = useWebSocket();

  // Keep channel id in sync with prop
  useEffect(() => {
    if (propChannelId && propChannelId !== internalChannelId) {
      setInternalChannelId(propChannelId);
    }
  }, [propChannelId, internalChannelId]);

  // Resolve or create channel if only handymanId is provided
  useEffect(() => {
    if (internalChannelId) return;
    if (!resolvedHandymanId) return;

    const fetchChannel = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        console.warn("[ChatNative] missing token, abort fetchChannel");
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/channels/handyman/${resolvedHandymanId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        let ch;
        if (res.status === 404) {
          const createRes = await fetch(`${API_BASE_URL}/api/channels`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ handymanId: resolvedHandymanId }),
          });
          if (!createRes.ok) {
            throw new Error(`create channel failed: ${createRes.status}`);
          }
          ch = await createRes.json();
        } else {
          if (!res.ok) {
            throw new Error(`get channel failed: ${res.status}`);
          }
          ch = await res.json();
        }

        const idVal = ch?.id ?? ch?.ID ?? ch?.channelId ?? ch?.ChannelId;
        if (!idVal) {
          console.error("[ChatNative] unexpected channel object:", ch);
          throw new Error("invalid channel result from server");
        }

        setChannelInfo(ch);
        setInternalChannelId(String(idVal));
        console.debug("[ChatNative] resolved channel id:", idVal, "channel:", ch);
      } catch (err) {
        console.error("[ChatNative] fetchChannel error:", err);
      } finally {
        console.debug("[ChatNative] setLoading false");
        setLoading(false);
      }
    };

    fetchChannel();
  }, [internalChannelId, resolvedHandymanId, API_BASE_URL]);

  // Fetch conversation history when channel changes
  useEffect(() => {
    if (!internalChannelId) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    let cancelled = false;
    const fetchConversations = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/channels/${internalChannelId}/conversations`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) {
          console.warn("[ChatNative] fetchMessages not ok:", res.status);
          return;
        }
        const payload = await res.json();

        let msgs: Message[] = [];
        if (Array.isArray(payload)) {
          msgs = payload;
        } else if (payload.messages) {
          msgs = payload.messages.map((m: any) => ({
            id: String(m.ID ?? m.id ?? ""),
            channelId: String(m.ChannelID ?? m.channelId ?? ""),
            fromUID: m.FromUid ?? m.fromUID ?? "",
            type: m.Type ?? m.type ?? "",
            content: m.Message ?? m.message ?? "",
            createdAt: m.CreatedAt ?? m.createdAt ?? new Date().toISOString(),
            unread: m.unread,
          }));
          if (!channelInfo && payload.channel) setChannelInfo(payload.channel);
        } else if (payload.conversations) {
          msgs = payload.conversations;
        } else {
          msgs = payload.messages ?? [];
        }

        if (!cancelled) {
          setInternalMessages(msgs);
          if (propSetMessages) propSetMessages(msgs);
          console.debug("[ChatNative] Fetched messages for channel:", internalChannelId, msgs);
        }
      } catch (err) {
        console.error("[ChatNative] fetchMessages error:", err);
      }
    };

    fetchConversations();
    return () => { cancelled = true; };
  }, [internalChannelId, API_BASE_URL, channelInfo, propSetMessages]);

  // Join channel on WS when ready
  useEffect(() => {
    if (internalChannelId && ws && ws.readyState === WebSocket.OPEN) {
      console.debug("[ChatNative] Joining channel via WebSocket:", internalChannelId);
      joinChannel(internalChannelId);
    }
  }, [internalChannelId, ws, joinChannel]);

  // Subscribe to realtime messages for this channel only
  useEffect(() => {
    if (!internalChannelId) return;
    const unsub = subscribeToChannelMessages(internalChannelId, (m: Message) => {
      setInternalMessages((prev) => {
        if (prev.some(pm => pm.id === m.id)) return prev;
        return [...prev, m];
      });
      if (propSetMessages) {
        propSetMessages((prev: Message[]) => {
          if (prev.some(pm => pm.id === m.id)) return prev;
          return [...prev, m];
        });
      }
    });
    return () => unsub();
  }, [internalChannelId, subscribeToChannelMessages, propSetMessages]);

  const sendMessageHandler = useCallback(() => {
    if (!input.trim() || !internalChannelId || !resolvedHandymanId) return;

    // Optimistic local message
    const localMsg: Message = {
      id: `cmsg-${Date.now()}`,
      channelId: String(internalChannelId),
      fromUID: myUID,
      toUID: resolvedHandymanId,
      type: 'text',
      content: input,
      createdAt: new Date().toISOString(),
      unread: true,
    };

    // append locally immediately
    setInternalMessages((prev) => [...prev, localMsg]);
    if (propSetMessages) propSetMessages((prev) => [...prev, localMsg]);

    // Send via context/client — let client queue if not connected
    try {
      sendMessage(internalChannelId, input, resolvedHandymanId);
      // If ws not open, show an info that message is queued
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        toast.info("Message queued — will be sent when connection restores");
      }
    } catch (err) {
      console.error('[ChatNative] sendMessage error:', err);
      toast.error("Failed to queue message");
    }

    setInput("");
  }, [input, internalChannelId, resolvedHandymanId, ws, sendMessage, myUID, propSetMessages]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [propMessages?.length, internalMessages.length]);

  if (!internalChannelId || loading || wsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100%" 
        sx={{
          backgroundColor: "transparent", // Set background to transparent
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  const renderMessages = propMessages ?? internalMessages;

  return (
    <Box
      display="flex"
      flexDirection="column"
      height="100%"
      width="100vw"
      sx={{
        backgroundColor: theme.palette.background.default,
      }}
    >
      {/* Messages area */}
      <Box
        ref={scrollContainerRef}
        sx={{
          flex: 1,
          overflowY: 'auto',
          p: 2,
          pb: isMobile ? '160px' : 2,
          backgroundColor: theme.palette.background.default,
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
        className="chat-bubbles"
      >
        {renderMessages.length === 0 ? (
          <Box display="flex" justifyContent="center" alignItems="center" flex={1} color="textSecondary">
            <Typography variant="body1">{t("chat.startConversation")}</Typography>
          </Box>
        ) : (
          renderMessages.map((m, idx) => (
            <Box
              key={m.id || idx} // Use id as key for better performance
              className={`bubble ${m.fromUID === myUID ? "me" : "other"}`}
              mb={1}
              maxWidth="70%"
              sx={{
                marginLeft: m.fromUID === myUID ? "auto" : 0,
                marginRight: m.fromUID === myUID ? 0 : "auto",
                alignSelf: m.fromUID === myUID ? "flex-end" : "flex-start",
                "&.me": {
                  backgroundColor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                  borderRadius: "18px 18px 4px 18px",
                },
                "&.other": {
                  backgroundColor: theme.palette.grey[100],
                  color: theme.palette.text.primary,
                  borderRadius: "18px 18px 18px 4px",
                },
                p: 2,
                boxShadow: theme.shadows[1],
              }}
            >
              <Typography variant="body1" sx={{ wordBreak: "break-word" }}>{m.content}</Typography>
              <Typography
                variant="caption"
                color={m.fromUID === myUID ? "primary.contrastText" : "textSecondary"}
                sx={{ opacity: 0.8, fontSize: "0.75rem" }}
              >
                {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Typography>
            </Box>
          ))
        )}
        <div ref={bottomRef} />
      </Box>

      {/* Input at bottom */}
      <Box
        sx={{
          p: 2,
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: "center",
          gap: 1,
          backgroundColor: theme.palette.background.paper,
          borderTop: `1px solid ${theme.palette.divider}`,
          boxShadow: theme.shadows[3],
          position: isMobile ? "fixed" : "sticky",
          bottom: isMobile ? 0 : "auto",
          left: 0,
          right: 0,
          zIndex: 1000, // High zIndex to stay above footer
          pb: isMobile && fullScreen ? "56px" : 2, // Add padding-bottom on mobile to account for footer
        }}
      >
        <TextField
          fullWidth
          placeholder={t("chat.enterMessage") || "Enter your message..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessageHandler()}
          multiline
          maxRows={isMobile ? 4 : 1}
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: theme.shape.borderRadius,
              backgroundColor: theme.palette.background.default,
            },
          }}
        />
        <Button
          variant="contained"
          onClick={sendMessageHandler}
          disabled={!input.trim()}
          endIcon={<SendIcon />}
          sx={{
            flexShrink: 0,
            width: isMobile ? "100%" : "auto",
            borderRadius: theme.shape.borderRadius,
            textTransform: "none",
            fontWeight: "bold",
            boxShadow: theme.shadows[2],
            "&:hover": { boxShadow: theme.shadows[4] },
          }}
        >
          {t("chat.send") || "Send"}
        </Button>
      </Box>
    </Box>
  );
}
