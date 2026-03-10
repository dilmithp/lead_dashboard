import React, { useEffect } from "react";
import { MapContainer, TileLayer, Circle, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet's default icon issues in Next.js/React
import L from "leaflet";
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface MapComponentProps {
    gridPoints: { lat: number; lng: number }[];
    searchRadius: number;
}

// Component to automatically adjust the map bounds to fit all circles
function MapBounds({ gridPoints, searchRadius }: MapComponentProps) {
    const map = useMap();

    useEffect(() => {
        if (gridPoints.length === 0) return;

        // Convert radius to approximate degrees to ensure circles aren't cut off at the edges
        const radiusInDegrees = searchRadius / 111320;

        // Find min and max bounds
        const lats = gridPoints.map(p => p.lat);
        const lngs = gridPoints.map(p => p.lng);
        const minLat = Math.min(...lats) - radiusInDegrees;
        const maxLat = Math.max(...lats) + radiusInDegrees;
        const minLng = Math.min(...lngs) - radiusInDegrees;
        const maxLng = Math.max(...lngs) + radiusInDegrees;

        const bounds = L.latLngBounds([minLat, minLng], [maxLat, maxLng]);

        // Animate map to fit the bounds
        map.fitBounds(bounds, { padding: [20, 20] });
    }, [map, gridPoints, searchRadius]);

    return null;
}

export default function MapComponent({ gridPoints, searchRadius }: MapComponentProps) {
    if (gridPoints.length === 0) return null;

    // Initial center before bounds calculate
    const center = [gridPoints[0].lat, gridPoints[0].lng] as [number, number];

    return (
        <MapContainer
            center={center}
            zoom={13}
            scrollWheelZoom={true}
            className="w-full h-[400px] sm:h-[500px] rounded-xl z-0"
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapBounds gridPoints={gridPoints} searchRadius={searchRadius} />

            {gridPoints.map((p, idx) => (
                <Circle
                    key={idx}
                    center={[p.lat, p.lng]}
                    radius={searchRadius}
                    pathOptions={{
                        color: "#3b82f6",     // Tailwind blue-500
                        fillColor: "#3b82f6",
                        fillOpacity: 0.2,
                        weight: 2,
                    }}
                >
                    <Popup>
                        <div className="text-center">
                            <p className="font-semibold text-sm mb-1">Search Point #{idx + 1}</p>
                            <p className="text-xs text-slate-500 m-0">Lat: {p.lat.toFixed(5)}</p>
                            <p className="text-xs text-slate-500 m-0">Lng: {p.lng.toFixed(5)}</p>
                        </div>
                    </Popup>
                </Circle>
            ))}
        </MapContainer>
    );
}
