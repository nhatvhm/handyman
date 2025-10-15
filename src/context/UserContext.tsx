import React, { createContext, Dispatch, SetStateAction, useContext, useEffect, useState } from 'react';
import apiClient from '../services/ApiClient';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { _window, User, AuthResult, Payment } from '../types';
import { useGeolocation } from '../hooks/useGeolocation';
import { useNavigate } from 'react-router-dom';
import { WebSocketClient } from '../services/WebSocketClient';

type PaymentCallback = (payment: any) => Promise<void>;

type UserContextType = {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
  updateUserRadius: (radius: number) => void; 
  signOut: () => Promise<void>;
  signIn: () => Promise<void>;
  authenticateForPayment: () => Promise<void>;
  currentPayment: Payment | null;
  setCurrentPayment: Dispatch<SetStateAction<Payment | null>>; // Use Dispatch for consistency
  onIncompletePaymentFound: PaymentCallback;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [currentPayment, setCurrentPayment] = useState<Payment | null>(null);
  const { location, error: geoError } = useGeolocation(); // Use geolocation hook
  const navigate = useNavigate();
  const MOVEMENT_THRESHOLD_METERS = 100;//100 m
  const client = WebSocketClient.getInstance();

  // updateUserRadius with explicit type for prev to avoid TS inference issue
  const updateUserRadius = (radius: number) => {
    setUser((prev: User | null) => prev ? { ...prev, searchRadius: radius } : prev);
  };

  useEffect(() => {
    if (!user || !location) return;

    const lastLocation = user.location;
    const distanceMoved = lastLocation
      ? Math.sqrt(
          Math.pow(location.lat - lastLocation.lat, 2) +
          Math.pow(location.lng - lastLocation.lng, 2)
        ) * 111000 // convert deg → meters
      : Infinity;

    if (distanceMoved < MOVEMENT_THRESHOLD_METERS) return;

    console.log('[UserProvider] 📍 Updating user location to backend:', location);

    setUser((prev) => prev ? { ...prev, location } : prev);

    apiClient.post('/api/user/update', {
        uid: user.uid,
        location: {
          lat: location.lat,
          lng: location.lng,
        },
      },
      { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
    )
    .then(() => console.log('[UserProvider] ✅ Location updated successfully'))
    .catch((err) => console.warn('[UserProvider] ⚠️ Failed to update location:', err));
  }, [user, location]);

  const onIncompletePaymentFound = async (payment: any) => {
    console.log('Incomplete payment found:', payment);
    try {
      const response = await apiClient.post('/api/payments/incomplete', {
        paymentId: payment.identifier,
        txid: payment.transaction?.txid,
        raw: payment,
      }, 
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      setCurrentPayment(response.data.payment || response.data);
      console.log('Handled incomplete payment:', response.data);
    } catch (err) {
      console.error('Error handling incomplete payment:', err);
      toast.error('Failed to handle incomplete payment');
    }
  };

  const signOut = async () => {
    const token = localStorage.getItem("token");
    const uid = localStorage.getItem("uid");
    try {
      await apiClient.get('/api/user/signout', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (e) {
      console.error('signOut error', e);
    }

    if (uid) {
      client.logout(uid);
    }

    if (token) {
      localStorage.removeItem("token");
    }
    if (uid) {
      localStorage.removeItem("uid");
    }    
    setUser(null);
  };

  const signIn = async () => {
    if (!_window.Pi) {
      throw new Error('Pi SDK not available. Please use Pi Browser.');
    }
    const scopes = ['username'];
    const authResult: AuthResult = await _window.Pi.authenticate(scopes);
  
    const response = await apiClient.post('/user/signin', {
      accessToken: authResult.accessToken,
    });
  
    const newUser: User = {
      uid: response.data.user.uid,
      username: response.data.user.username,
      app_id: response.data.user.app_id,
      location: location || null,
      professions: response.data.user.professions || null,
      role: response.data.user.role || null,
      searchRadius: null,
      scopes: scopes || null,
    };

    // Set token:
    //console.log('[DEBUG] token:', response.data.token);
    localStorage.setItem("token", response.data.token);
    localStorage.setItem("uid", newUser.uid);
    
    client.setToken(response.data.token); // Update WebSocket token
    
    setUser(newUser); 
    toast.success(t('loginSuccess'));
  
    // Redirect based on role
    const validRoles = ['CUSTOMER', 'HANDYMAN'];
    if (newUser.role && validRoles.includes(newUser.role)) {
      navigate('/');
    } else {
      navigate('/role-selection');
    }
  };

  const authenticateForPayment = async () => {
    if (!_window.Pi) {
      throw new Error('Pi SDK not available. Please use Pi Browser.');
    }
    const scopes = ['username', 'payments', 'wallet_address']; 
    try {
      const authResult: AuthResult = await _window.Pi.authenticate(scopes, onIncompletePaymentFound);
      
      // Send accessToken to Backend to update token
      const response = await apiClient.post('/user/signin', {
        accessToken: authResult.accessToken,
      });

      // Update token and user (if backend return more info such as wallet_address)
      localStorage.setItem("token", response.data.token);
      client.setToken(response.data.token); // Update WebSocket token
      setUser((prev) =>
        prev
          ? { ...prev, ...response.data.user, username: response.data.user.username, scopes: scopes ?? prev.username }
          : { ...response.data.user, scopes: scopes }
      );

      toast.success(t('paymentScopesGranted'));
    } catch (error) {
      console.error('Error authenticating for payment:', error);
      toast.error(t('paymentScopesDenied'));
    }
  };

  return (
    <UserContext.Provider value={{ user, setUser, updateUserRadius, signOut, signIn, authenticateForPayment, currentPayment, setCurrentPayment, onIncompletePaymentFound }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be inside UserProvider");
  return ctx;
};