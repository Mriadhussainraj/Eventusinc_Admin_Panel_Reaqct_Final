import React, { useEffect, useRef, useState } from 'react';

const DEFAULT_MAPS_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyDbcJJ09EMXK7uS2REi1TqUqF_91f3OoWA';

let googleMapsScriptPromise = null;

function loadGoogleMapsScript(apiKey) {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google && window.google.maps) {
    return Promise.resolve(window.google.maps);
  }
  if (!apiKey) {
    return Promise.reject(new Error('Missing Google Maps API key'));
  }
  if (googleMapsScriptPromise) {
    return googleMapsScriptPromise;
  }

  googleMapsScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-eventus-gmaps="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps));
      existing.addEventListener('error', (err) => reject(err));
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=geometry`;
    script.async = true;
    script.defer = true;
    script.dataset.eventusGmaps = 'true';
    script.onload = () => {
      if (window.google && window.google.maps) {
        resolve(window.google.maps);
      } else {
        reject(new Error('Google Maps JS failed to initialize'));
      }
    };
    script.onerror = (err) => {
      googleMapsScriptPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return googleMapsScriptPromise;
}

function decodePolyline(encoded) {
  if (!encoded || typeof encoded !== 'string') return [];
  const poly = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

const isValidCoord = (lat, lng) =>
  Number.isFinite(Number(lat)) &&
  Number.isFinite(Number(lng)) &&
  (Number(lat) !== 0 || Number(lng) !== 0);

const LiveGoogleMap = ({
  pickup,
  dropoff,
  driverLocation,
  routePolyline,
  trail = [],
  driverLabel = 'Driver',
  height = 240,
}) => {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const overlaysRef = useRef([]);
  const [mapError, setMapError] = useState('');
  const [mapsReady, setMapsReady] = useState(false);

  const apiKey = DEFAULT_MAPS_KEY;

  useEffect(() => {
    let active = true;
    loadGoogleMapsScript(apiKey)
      .then(() => {
        if (active) {
          setMapsReady(true);
          setMapError('');
        }
      })
      .catch((err) => {
        if (active) {
          setMapError(err?.message || 'Unable to load Google Maps');
        }
      });
    return () => {
      active = false;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapsReady || !containerRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;

    const pValid = isValidCoord(pickup?.lat, pickup?.lng);
    const dValid = isValidCoord(dropoff?.lat, dropoff?.lng);
    const drvValid = isValidCoord(driverLocation?.lat, driverLocation?.lng);

    const center = drvValid
      ? { lat: Number(driverLocation.lat), lng: Number(driverLocation.lng) }
      : pValid
      ? { lat: Number(pickup.lat), lng: Number(pickup.lng) }
      : dValid
      ? { lat: Number(dropoff.lat), lng: Number(dropoff.lng) }
      : { lat: 39.8283, lng: -98.5795 };

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new gmaps.Map(containerRef.current, {
        center,
        zoom: pValid || dValid || drvValid ? 6 : 4,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
    }

    const map = mapInstanceRef.current;

    overlaysRef.current.forEach((o) => {
      if (o && typeof o.setMap === 'function') o.setMap(null);
    });
    overlaysRef.current = [];

    const bounds = new gmaps.LatLngBounds();
    let pointCount = 0;

    if (pValid) {
      const pos = { lat: Number(pickup.lat), lng: Number(pickup.lng) };
      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: pickup.label || pickup.city || 'Pickup',
        label: { text: 'P', color: '#ffffff', fontWeight: '700' },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: '#16a34a',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });
      overlaysRef.current.push(marker);
      bounds.extend(pos);
      pointCount += 1;
    }

    if (dValid) {
      const pos = { lat: Number(dropoff.lat), lng: Number(dropoff.lng) };
      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: dropoff.label || dropoff.city || 'Dropoff',
        label: { text: 'D', color: '#ffffff', fontWeight: '700' },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: '#dc2626',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
      });
      overlaysRef.current.push(marker);
      bounds.extend(pos);
      pointCount += 1;
    }

    if (drvValid) {
      const pos = { lat: Number(driverLocation.lat), lng: Number(driverLocation.lng) };
      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${driverLabel}: ${driverLocation.city || 'Live GPS'}`,
        label: { text: 'T', color: '#111827', fontWeight: '700' },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: '#f59e0b',
          fillOpacity: 1,
          strokeColor: '#111827',
          strokeWeight: 2.5,
        },
        zIndex: 10,
      });
      overlaysRef.current.push(marker);
      bounds.extend(pos);
      pointCount += 1;
    }

    const decodedRoute = decodePolyline(routePolyline);
    if (decodedRoute.length >= 2) {
      const routeLine = new gmaps.Polyline({
        path: decodedRoute,
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.85,
        strokeWeight: 4,
        map,
      });
      overlaysRef.current.push(routeLine);
    } else if (pValid && dValid) {
      const straightLine = new gmaps.Polyline({
        path: [
          { lat: Number(pickup.lat), lng: Number(pickup.lng) },
          { lat: Number(dropoff.lat), lng: Number(dropoff.lng) },
        ],
        geodesic: true,
        strokeColor: '#3b82f6',
        strokeOpacity: 0.6,
        strokeWeight: 3,
        map,
      });
      overlaysRef.current.push(straightLine);
    }

    const validTrail = Array.isArray(trail)
      ? trail
          .filter((pt) => isValidCoord(pt?.lat, pt?.lng))
          .map((pt) => ({ lat: Number(pt.lat), lng: Number(pt.lng) }))
      : [];
    if (validTrail.length >= 2) {
      const trailLine = new gmaps.Polyline({
        path: validTrail,
        geodesic: true,
        strokeColor: '#f59e0b',
        strokeOpacity: 0.9,
        strokeWeight: 3,
        map,
      });
      overlaysRef.current.push(trailLine);
    }

    if (pointCount > 1) {
      map.fitBounds(bounds, 44);
    } else if (pointCount === 1) {
      map.setCenter(center);
      map.setZoom(11);
    }
  }, [mapsReady, pickup, dropoff, driverLocation, routePolyline, trail, driverLabel]);

  if (mapError) {
    return (
      <div
        style={{
          height,
          borderRadius: '10px',
          border: '1px dashed var(--border-color, #cbd5e1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem',
          fontSize: '0.85rem',
          color: '#64748b',
          background: '#f8fafc',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Live Map Preview</div>
          <div>{mapError}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height,
        borderRadius: '10px',
        overflow: 'hidden',
        border: '1px solid #e2e8f0',
        background: '#f1f5f9',
      }}
    />
  );
};

export default LiveGoogleMap;
