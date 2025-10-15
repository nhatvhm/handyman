import React from 'react';
import { UserProvider } from './context/UserContext';
import { WebSocketProvider } from './context/WebSocketContext';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './i18n';
import './App.css';
import './types';
import './lib/leaflet-radar-scan.js'
import './lib/leaflet-radar-scan.css'

const container = document.getElementById('root')!;
const root = createRoot(container);

root.render(
  <BrowserRouter>
    <UserProvider>
      <WebSocketProvider>
          <App />
      </WebSocketProvider>
    </UserProvider>
  </BrowserRouter>
);