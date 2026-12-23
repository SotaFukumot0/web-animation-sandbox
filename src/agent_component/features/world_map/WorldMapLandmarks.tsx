import {
  MapPin,
  MapPinCheckInside,
  MapPinMinusInside,
  MapPinPlusInside,
  MapPinX,
  Pin,
} from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";

const symbols = [
  { icon: MapPin, dashSize: 0, gapSize: 0, rotatingRings: true, rotatingRingScale: 2 },
  { icon: MapPinCheckInside, dashSize: 0.012, gapSize: 0.004 },
  { icon: MapPinMinusInside, dashSize: 0.006, gapSize: 0.004 },
  { icon: MapPinPlusInside, dashSize: 0.009, gapSize: 0.004 },
  { icon: MapPinX, dashSize: 0.003, gapSize: 0.005 },
  { icon: Pin, dashSize: 0, gapSize: 0, rotatingRings: true },
];

export const worldMapLandmarks = symbols.map(
  ({ icon: Icon, dashSize, gapSize, rotatingRings, rotatingRingScale }) => {
    const svg = renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 40 40">
        <Icon x="8" y="8" size={24} strokeWidth={2.2} color="#000" />
      </svg>,
    );
    return {
      url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
      count: 2 + Math.floor(Math.random() * 4),
      route: { dashSize, gapSize },
      rotatingRings,
      rotatingRingScale,
    };
  },
);
