import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export function LocationMap({
  latitude,
  longitude,
  accuracy = null,
  height = 200,
  label = 'Shared location',
  isLive = false,
  theme = 'dark',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  const hasCoords = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));

  useEffect(() => {
    if (!hasCoords || !containerRef.current) return;

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!mapRef.current) {
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 15,
        zoomControl: true,
        attributionControl: false,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const markerIcon = L.divIcon({
        className: 'pl-map-pin-wrapper',
        html: `<div class="pl-map-pin ${isLive ? 'pl-map-pin--live' : ''}"><span></span></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      markerRef.current = L.marker([lat, lng], { icon: markerIcon })
        .addTo(map)
        .bindPopup(label);

      if (accuracy !== null && Number.isFinite(Number(accuracy)) && Number(accuracy) > 0) {
        circleRef.current = L.circle([lat, lng], {
          radius: Number(accuracy),
          color: isLive ? '#10b981' : '#06b6d4',
          fillColor: isLive ? '#10b981' : '#06b6d4',
          fillOpacity: 0.14,
          weight: 1.5,
        }).addTo(map);
      }

      mapRef.current = map;

      // Ensure tiles size correctly after mount animation
      window.setTimeout(() => {
        map.invalidateSize();
      }, 150);
    } else {
      const map = mapRef.current;
      map.setView([lat, lng], map.getZoom(), { animate: true });
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        markerRef.current.setPopupContent(label);
      }
      if (accuracy !== null && Number.isFinite(Number(accuracy)) && Number(accuracy) > 0) {
        if (circleRef.current) {
          circleRef.current.setLatLng([lat, lng]);
          circleRef.current.setRadius(Number(accuracy));
        } else {
          circleRef.current = L.circle([lat, lng], {
            radius: Number(accuracy),
            color: isLive ? '#10b981' : '#06b6d4',
            fillColor: isLive ? '#10b981' : '#06b6d4',
            fillOpacity: 0.14,
            weight: 1.5,
          }).addTo(map);
        }
      }
    }
  }, [hasCoords, latitude, longitude, accuracy, label, isLive]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
  }, []);

  if (!hasCoords) {
    return (
      <div className="pl-map-placeholder" style={{ height }}>
        <span>Waiting for GPS coordinates…</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`pl-map-container ${theme === 'dark' ? 'pl-map-container--dark' : ''}`}
      style={{ height }}
      aria-label={label}
    />
  );
}
