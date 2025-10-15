import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";

interface Props {
  lat: number;
  lng: number;
  radius?: number; 
  speed?: number;
  color?: string;
}

const RadarOverlay: React.FC<Props> = ({ lat, lng, radius = 10000, speed = 2, color = "rgba(0, 255, 0, 0.5)" }) => {
  const map = useMap();

  useEffect(() => {
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) return;
    if (!(L as any).radarScan) return;

    // Create custom pane for radar if it's existing (z-index is lower than marker)
    let radarPane = map.getPane('radarPane');
    if (!radarPane) {
      radarPane = map.createPane('radarPane');
      radarPane.style.zIndex = '350';
    }

    const radar = (L as any).radarScan({
        center: [lat, lng],
        radius,
        animationDuration: speed * 1000,  // speed
        sweepAngle: 60,
        radarColor: color,
        pane: 'radarPane' // Pass pane
    }).addTo(map);
    radar.startScan();

    return () => radar.remove();
  }, [lat, lng, radius, speed, color, map]);

  return null;
};

export default RadarOverlay;