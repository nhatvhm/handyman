import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Header from './components/Header';
import Nav from './components/Nav';
import { useUser } from './context/UserContext';
import { ToastContainer, toast } from 'react-toastify';
import { _window } from './types';
import 'react-toastify/dist/ReactToastify.css';
import Home from './components/Home';
import MapHandymans from './components/MapHandymans';
import ChatRoom from './components/ChatRoom';
import BookingForm from './components/BookingForm';
import RoleSelection from './components/RoleSelection';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import ChatIcon from '@mui/icons-material/Chat';
import Box from '@mui/material/Box';
import HomeIcon from '@mui/icons-material/Home';
import MapIcon from '@mui/icons-material/Map';
import { useLocation } from 'react-router-dom';
import UserProfessions from './components/UserProfessions';
import ProfilePage from './components/ProfilePage';
import { WebSocketProvider } from './context/WebSocketContext';
import ChatNative from './components/ChatNative';
import { PresenceProvider } from './context/PresenceContext';

function App() {
  const [navOpen, setNavOpen] = useState(false);
  const { user, signIn } = useUser();
  const [value, setValue] = useState(1);
  const [piSdkReady, setPiSdkReady] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [initialNavigationDone, setInitialNavigationDone] = useState(false);

  const toggleNav = () => {
    setNavOpen((prev) => !prev);
  };

  function ProtectedHandyman({ children }: { children: JSX.Element }) {
    const { user } = useUser();
    if (user?.role !== 'HANDYMAN') {
      return <Navigate to="/" />;
    }
    return children;
  }

  function ProtectedChat({ children }: { children: JSX.Element }) {
    const { user } = useUser();
    if (!user) {
      return <Navigate to="/" />;
    }
    return children;
  }

  const closeNav = (key?: string) => {
    setNavOpen(false);
    if (key) {
      if (key === 'home') {
        navigate('/');
      } else if (key === 'map') {
        navigate('/map');
      } else if (key === 'logout') {
        navigate('/');
      } else {
        navigate(`/${key}`);
      }
    }
  };

  useEffect(() => {
    if (initialNavigationDone) return;

    if (user?.role === 'HANDYMAN') {
      if (user.professions && user.professions.length > 0) {
        navigate('/');
        setInitialNavigationDone(true);
      } else {
        navigate('/user-professions');
        setInitialNavigationDone(true);
      }
    } else if (user?.role === 'CUSTOMER') {
      navigate('/');
      setInitialNavigationDone(true);
    } else if (user?.role === null || user?.role === undefined) {
      navigate('/role-selection');
      setInitialNavigationDone(true);
    }
  }, [user, navigate, initialNavigationDone]);

  useEffect(() => {
    if (location.pathname.startsWith('/map')) {
      setValue(0);
    } else if (location.pathname === '/') {
      setValue(1);
    } else if (location.pathname.startsWith('/chat')) {
      setValue(2);
    }
  }, [location.pathname]);

  useEffect(() => {
    const initPiSDK = async () => {
      try {
        if (typeof _window.Pi === 'undefined') {
          throw new Error('Pi SDK not loaded. Ensure you are using Pi Browser or CDN is accessible.');
        }
  
        await _window.Pi.init({
          version: '2.0',
          sandbox: _window.__ENV?.sandbox === 'true', // Enable sandbox if testnet
        });
  
        console.log("[Pi SDK] Initialized successfully");
        setPiSdkReady(true);
  
      } catch (err) {
        console.error("[Pi SDK] Init failed, but FE will continue:", err);
        setPiSdkReady(false);
      }
    };
    initPiSDK();

    const handleMessage = (event: MessageEvent) => {
      let message: any;
      try {
        if (typeof event.data === 'string') {
          try {
            message = JSON.parse(event.data);
          } catch {
            console.warn("Message string is not valid JSON:", event.data);
            return;
          }
        } else {
          message = event.data;
        }

        if (message?.type === '@pi:app:sdk:decide_callback_retrial') {
          const targetStatus = message.payload?.targetStatus;
          console.log('Target status:', targetStatus);
        }
      } catch (err) {
        console.error('Failed to handle message:', err, event.data);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleLogin = async () => {
    await signIn();
  };

  const AppContent = (
    <div className="app-container" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header onMenuClick={toggleNav} onSignIn={handleLogin} />
      <Nav open={navOpen} onClose={closeNav} />
      <Box className="main-content" sx={{ flex: 1, display: 'flex', flexDirection: 'column', pb: '42px' }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/map/:job?" element={<Box sx={{ flex: 1 }}><PresenceProvider><MapHandymans /></PresenceProvider></Box>} />
          <Route path="/booking/:handymanId" element={
            
            <BookingForm piSdkReady={piSdkReady} />
          } />
          <Route path="/role-selection" element={<RoleSelection />} />
          <Route path="/user/:uid" element={<ProfilePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/chat/:handymanId" element={<ProtectedChat><ChatNative fullScreen={true} /></ProtectedChat>} />
          <Route path="/chat" element={<ProtectedChat><ChatRoom /></ProtectedChat>} />
          <Route
            path="/user-professions"
            element={<ProtectedHandyman><UserProfessions /></ProtectedHandyman>}
          />
        </Routes>
      </Box>
      <Box sx={{ width: '100%' }}>
        <BottomNavigation
          value={value}
          onChange={(event, newValue) => {
            setValue(newValue);
            if (newValue === 0) navigate('/map');
            if (newValue === 1) navigate('/');
            if (newValue === 2 && user) navigate('/chat');
          }}
          showLabels
          sx={{
            position: 'fixed',
            bottom: 0,
            width: '100%',
            boxShadow: '0 -2px 5px rgba(0,0,0,0.1)',
            zIndex: 1100,
          }}
        >
          <BottomNavigationAction label="Map" icon={<MapIcon />} />
          <BottomNavigationAction label="Home" icon={<HomeIcon />} />
          <BottomNavigationAction
            label="Chat"
            icon={<ChatIcon />}
            disabled={!user}
          />
        </BottomNavigation>
      </Box>
      <ToastContainer position="top-right" autoClose={4000} />
    </div>
  );

  return AppContent;
}

export default App;