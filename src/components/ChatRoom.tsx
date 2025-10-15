import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress, List, ListItem, ListItemText, Divider, useTheme, useMediaQuery, IconButton } from "@mui/material";
import ChatNative from "./ChatNative";
import { Message } from "../types";
import { useTranslation } from "react-i18next";
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

interface Channel {
  id: string;
  handymanId?: string;
  peerId?: string;
  userName: string;
  lastMessage?: string;
}

export default function ChatRoom() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [showChat, setShowChat] = useState(false); // Initialize to false for both mobile and desktop
  const { t } = useTranslation();
  const myUID = localStorage.getItem("uid");

  const API_BASE_URL = process.env.REACT_APP_BACKEND_URL;

  useEffect(() => {
    const fetchChannels = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/list-channels`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) throw new Error(`Get channels failed: ${res.status}`);

        const data = await res.json();
        const channelsArray = data.channels ?? [];
        const chList: Channel[] = channelsArray.map((ch: any) => {
          const isHandyman = myUID === ch.handymanId;
          const peerId = isHandyman ? ch.customerId : ch.handymanId;
          const peerName = isHandyman ? ch.customerName : ch.handymanName;
          return {
            id: String(ch.id),
            handymanId: ch.handymanId,
            peerId,
            userName: peerName,
            lastMessage: ch.lastMessage ?? "",
          };
        });

        console.debug("[ChatRoom] Channels data:", data);

        setChannels(chList);
      } catch (err) {
        console.error("[ChatRoom] fetchChannels error:", err);
        setChannels([]);
      } finally {
        setLoading(false);
      }
    };

    fetchChannels();
  }, [API_BASE_URL]); // Removed activeChannelId from dependencies to avoid re-fetching

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (channels.length === 0) {
    return (
      <Box p={2} sx={{ backgroundColor: theme.palette.background.default, height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Typography>{t("chat.noChannels") || "No channels found"}</Typography>
      </Box>
    );
  }

  const handleChannelSelect = (id: string) => {
    console.debug("[ChatRoom] Selected channel:", id);
    setActiveChannelId(id);
    setShowChat(true); // Show chat on both mobile and desktop
  };

  const handleBackToChannels = () => {
    setShowChat(false);
    setActiveChannelId(null); // Reset active channel
  };

  return (
    <Box display="flex" height="100vh" width="100vw" sx={{ backgroundColor: theme.palette.background.default }}>
      {/* Sidebar channel list */}
      <Box
        width={isMobile ? "100%" : "300px"} // Fixed width for desktop
        sx={{
          backgroundColor: theme.palette.grey[50],
          borderRight: isMobile ? "none" : `1px solid ${theme.palette.divider}`,
          overflowY: "auto",
          display: isMobile && showChat ? "none" : "block", // Hide sidebar on mobile when chat is shown
        }}
      >
        <Typography variant="h6" p={2} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, fontWeight: "bold" }}>
          {t("chat.channels") || "Channels"}
        </Typography>
        <List sx={{ py: 0 }}>
          {channels.map((ch) => (
            <React.Fragment key={ch.id}>
              <ListItem
                button
                selected={activeChannelId === ch.id}
                onClick={() => handleChannelSelect(ch.id)}
                sx={{
                  "&.Mui-selected": {
                    backgroundColor: theme.palette.primary.main,
                    color: theme.palette.primary.contrastText,
                    "& .MuiListItemText-primary": { color: theme.palette.primary.contrastText },
                    "& .MuiListItemText-secondary": { color: theme.palette.primary.contrastText },
                  },
                  "&:hover": { backgroundColor: theme.palette.action.hover },
                }}
              >
                <ListItemText
                  primary={ch.userName || `Channel ${ch.id}`}
                  secondary={ch.lastMessage || ""}
                  primaryTypographyProps={{ fontWeight: activeChannelId === ch.id ? "bold" : "normal", noWrap: true }}
                  secondaryTypographyProps={{ noWrap: true }}
                />
              </ListItem>
              <Divider />
            </React.Fragment>
          ))}
        </List>
      </Box>

      {/* Chat window */}
      <Box
        flex={1}
        sx={{
          display: isMobile && !showChat ? "none" : "flex", // Hide chat on mobile when sidebar is shown
          flexDirection: "column",
          backgroundColor: theme.palette.background.paper,
        }}
      >
        {isMobile && showChat && (
          <Box sx={{ p: 1, backgroundColor: theme.palette.grey[100], display: "flex", alignItems: "center" }}>
            <IconButton onClick={handleBackToChannels} sx={{ color: theme.palette.text.primary }}>
              <ArrowBackIcon />
            </IconButton>
            <Typography variant="h6" sx={{ ml: 1, fontWeight: "bold" }}>
              {channels.find((c) => c.id === activeChannelId)?.userName || `Channel ${activeChannelId}`}
            </Typography>
          </Box>
        )}
        {activeChannelId ? (
          <ChatNative
            channelId={activeChannelId}
            handymanId={channels.find((c) => c.id === activeChannelId)?.peerId}
            fullScreen={isMobile} // Pass fullScreen=true for mobile
          />
        ) : (
          <Box
            p={2}
            display="flex"
            flexDirection="column"
            justifyContent="center"
            alignItems="center"
            flex={1}
            sx={{ backgroundColor: theme.palette.background.paper }}
          >
            <Typography variant="h6" color="textSecondary">
              {t("chat.selectChannel") || "Select a channel to start chatting"}
            </Typography>
            <Box
              component="img"
              src="/logo192.png" // Replace with your logo path
              alt="App Logo"
              sx={{
                width: isMobile ? "100px" : "150px", // Smaller logo on mobile, larger on desktop
                height: "auto",
                mb: 2, // Margin-bottom to space logo from text
              }}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}