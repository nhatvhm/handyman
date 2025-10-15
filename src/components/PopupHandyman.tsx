import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Button, Box, Tooltip } from '@mui/material';
import { useUser } from '../context/UserContext';

interface JwtPayload {
  iss: string;
  sub: string;
  exp: number;
  iat: number;
}

interface Handyman {
  id: string;
  uid: string;
  username: string;
}

interface Props {
  handyman: Handyman;
  isOnline?: boolean;
}

const PopupHandyman: React.FC<Props> = ({ handyman, isOnline = false }) => {
  const navigate = useNavigate();
  const { signIn, user } = useUser(); // Get signIn from UserContext
  const API_BASE_URL = process.env.REACT_APP_BACKEND_URL; 

  // =========================
  // HANDLE CHAT FUNCTION
  // =========================
  const handleChat = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('Cannot find token in localStorage');
        
        await signIn();
        return;
      }
      console.log('Creating channel ...');

      const createRes = await fetch(`${API_BASE_URL}/api/channels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({ handymanId: handyman.uid }),
      });

      if (!createRes.ok) {
        throw new Error(`Error when create channel: ${createRes.status} ${createRes.statusText}`);
      }

      const createContentType = createRes.headers.get('Content-Type');
      if (!createContentType || !createContentType.includes('application/json')) {
        throw new Error('Response channel is not JSON');
      }

      let  channel = await createRes.json();
      // 2. Negative to ChatNative
      if (channel.ID) {
        //console.log('Chat with handyman:', channel.HandymanUid);
        //console.log('Channel ID:', channel.ID);
        navigate(`/chat/${channel.HandymanUid}`); // Negative to /chat/:handymanId
      } else {
        throw new Error('Missing channel ID');
      }
    } catch (err) {
      console.error('Error when open chat:', err);
    }
  };

  const hasPaymentScope = user?.scopes?.includes("payments");
  const borderColor = isOnline ? 'rgba(149, 214, 105, 0.8)' : 'rgba(218, 220, 223, 0.8)';

  return (
    <Box sx={{ width: 200, p: 2, textAlign: 'center' }}>
      <div
        dangerouslySetInnerHTML={{
          __html: `
            <svg width="64" height="64" viewBox="0 0 32 32">
              <circle cx="16" cy="16" r="16" fill="#007bff" stroke="${borderColor}" stroke-width="1" stroke-opacity="0.8"/>
              <text x="16" y="22" font-size="28" font-family="Roboto" fill="white" text-anchor="middle">π</text>
            </svg>
          `,
        }}
        style={{ width: 64, height: 64, margin: '0 auto 8px' }}
      />
      <Typography variant="h6" gutterBottom>
        {handyman.username}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
        <Button
          variant="contained"
          fullWidth
          onClick={handleChat}
          sx={{
            backgroundColor: isOnline
              ? 'rgba(149, 214, 105, 0.8)'
              : 'rgba(218, 220, 223, 0.8)',
            color: isOnline ? '#1b5e20' : '#555',
            fontWeight: 600,
            '&:hover': {
              backgroundColor: isOnline
                ? 'rgba(149, 214, 105, 1.0)'
                : 'rgba(200, 202, 205, 1.0)',
            },
          }}
        >
          Chat
        </Button>
        <Button
          variant="contained"
          color="primary"
          fullWidth
          onClick={() => navigate(`/booking/${handyman.id}`)}
          disabled={!hasPaymentScope}
        >
          Booking
        </Button>
      </Box>
    </Box>
  );
};

export default PopupHandyman;