import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import apiClient from '../services/ApiClient';
import { useParams } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import PopupHandyman from './PopupHandyman';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useTranslation } from 'react-i18next';
import { usePresence } from '../context/PresenceContext'
import RadarOverlay from './RadarOverlay';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const userIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

interface Handyman {
  id: string;
  uid: string;
  username: string;
  location: { lat: number; lng: number };
  professions: string[];
  rating: number;
  distance_km: number;
}

const MapHandymans: React.FC = () => {
  const { job } = useParams<{ job: string }>();
  const { t } = useTranslation();
  const { user } = useUser();
  const [handymans, setHandymans] = useState<Handyman[]>([]);
  const [loading, setLoading] = useState(true);
  const { onlineUsers } = usePresence();

  const center = user?.location || { lat: 10.7769, lng: 106.7009 };

  const filteredHandymans = useMemo(() => {
    if (!job || job === 'all') return handymans;
    return handymans.filter(h => h.professions.includes(job));
  }, [handymans, job]);

  useEffect(() => {
    const fetchHandymans = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("token");
        const endpoint = token ? '/api/user/handymans' : '/guest/handymans';

        const params: any = {
          job: job || 'all',
          lat: center.lat,
          lng: center.lng,
          limit: 1000,
          offset: 0,
        };

        if (user?.searchRadius && user.searchRadius > 0) {
          params.radius = user.searchRadius;
        }

        const response = await apiClient.get(endpoint, { 
          params, 
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        const mappedData = (response.data || []).map((h: any) => ({
          ...h,
          id: h.id.toString(),
          professions: h.professions || [],
          distance_km: h.distance_km || 0,
        }));
        setHandymans(mappedData);
      } catch (err: any) {
        console.error('Failed to fetch handymen:', err);
        setHandymans([]);
      } finally {
        setLoading(false);
      }
    };

    fetchHandymans();
  }, [job, center.lat, center.lng, user?.searchRadius]);

  const MapEvents = () => {
    useMapEvents({
      moveend: () => {},
      zoomend: () => {},
    });
    return null;
  };

  const renderMap = () => (
    <MapContainer
      key={`${job || 'default'}-${center.lat}-${center.lng}`}
      center={[center.lat, center.lng]}
      zoom={12}
      style={{ height: '100vh', width: '100vw' }}
      preferCanvas={true}
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <MapEvents />

      {user?.location && (
        <Marker position={[user.location.lat, user.location.lng]} icon={userIcon}>
          <Popup>{t('youAreHere')}</Popup>
        </Marker>
      )}

      <MarkerClusterGroup chunkedLoading maxClusterRadius={100}>
        {filteredHandymans.map((handyman) => {
          // If user is online with realtime coords, use that, otherwise use static location
          const live = onlineUsers.get(handyman.uid);
          const position: [number, number] = live ? [live.lat, live.lng] : [handyman.location.lat, handyman.location.lng];
          const isOnline = onlineUsers.has(handyman.uid);

          const piIcon = L.divIcon({
            className: '',
            html: `
              <div style="position: relative; width: 32px; height: 32px;">
                <div style="
                  position: absolute;
                  top: 0;
                  left: 0;
                  width: 32px;
                  height: 32px;
                  border-radius: 50%;
                  border: 3px solid ${isOnline ? "rgba(149, 214, 105, 0.8)" : "rgba(218, 220, 223, 0.8)"};
                  box-sizing: border-box;
                "></div>
                <svg width="32" height="32" viewBox="0 0 32 32">
                  <circle cx="16" cy="16" r="16" fill="#007bff"/>
                  <text x="16" y="22" font-size="28" font-family="Roboto" fill="white" text-anchor="middle">π</text>
                </svg>
              </div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          });

          return (
            <Marker key={handyman.uid} position={position} icon={piIcon}>
              <Popup>
                <PopupHandyman handyman={handyman} isOnline={isOnline}/>
              </Popup>
            </Marker>
          );
        })}
      </MarkerClusterGroup>
      
      {center.lat && center.lng && (
        <RadarOverlay
          lat={center.lat}
          lng={center.lng}
          radius={(user?.searchRadius ?? 100) * 1000}
          speed={2}
          color="rgba(11, 192, 241, 0.5)"
        />
      )}
    </MapContainer>
  );

  if (loading) {
    return (
      <div style={{ position: 'relative', height: '100vh', width: '100vw' }}>
        {renderMap()}
        <div style={{ 
          position: 'absolute', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)', 
          zIndex: 1000, 
          background: 'white', 
          padding: '20px', 
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
        }}>
          Loading ...
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', width: '100vw' }}>
      {renderMap()}
    </div>
  );
};

export default MapHandymans;