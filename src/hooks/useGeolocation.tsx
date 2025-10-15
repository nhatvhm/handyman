import { useState, useEffect, useRef } from 'react';

export const useGeolocation = () => {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep the last known position to compare distance changes
  const lastLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  // Minimum movement threshold to trigger an update (~200m as requested)
  // Use degrees approximation: 1 deg ~ 111km -> 200m ~ 0.0018 deg
  const MOVEMENT_THRESHOLD_METERS = 200; // 200 m
  const MOVEMENT_THRESHOLD_DEGREES = 200.0 / 111000.0; // ~0.0018018

  // Limit update frequency (milliseconds)
  const UPDATE_INTERVAL = 10000; // 10s
  const lastUpdateTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      return;
    }

    const handlePosition = (position: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = position.coords;
      const newLocation = { lat: latitude, lng: longitude };
      const lastLocation = lastLocationRef.current;
      const now = Date.now();

      // Calculate movement in degrees (Pythagorean on lat/lng) — reasonable for short distances
      const distanceDeg = lastLocation
        ? Math.sqrt((newLocation.lat - lastLocation.lat) ** 2 + (newLocation.lng - lastLocation.lng) ** 2)
        : Infinity;

      // If not moved enough AND not passed update interval -> skip
      if (lastLocation && distanceDeg < MOVEMENT_THRESHOLD_DEGREES && (now - lastUpdateTimeRef.current) < UPDATE_INTERVAL) {
        return;
      }

      // Update
      lastLocationRef.current = newLocation;
      lastUpdateTimeRef.current = now;
      setLocation(newLocation);
      setAccuracy(accuracy ?? null);
    };

    const handleError = (err: GeolocationPositionError) => {
      setError(err.message);
    };

    const watchId = navigator.geolocation.watchPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 20000,
    });

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return { location, accuracy, error };
};
