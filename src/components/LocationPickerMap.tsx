import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import { getCurrentCoordinates } from '../services/native';

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  radiusMeters: number;
  onSelectLocation: (lat: number, lng: number, suggestedLabel?: string) => void;
  onGpsError?: (msg: string) => void;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

function createPinIcon() {
  return L.divIcon({
    className: 'mylife-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#2563EB,#06B6D4);border:3px solid #ffffff;box-shadow:0 0 14px rgba(56,189,248,0.8);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function LocationPickerMap({
  lat,
  lng,
  radiusMeters,
  onSelectLocation,
  onGpsError,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const marker = L.marker([lat, lng], { icon: createPinIcon() }).addTo(map);
    const circle = L.circle([lat, lng], {
      radius: Math.max(25, radiusMeters),
      color: '#0EA5E9',
      fillColor: '#38BDF8',
      fillOpacity: 0.22,
      weight: 2,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      onSelectRef.current(
        Number(ev.latlng.lat.toFixed(6)),
        Number(ev.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle) return;

    const nextLatLng = L.latLng(lat, lng);
    marker.setLatLng(nextLatLng);
    circle.setLatLng(nextLatLng);
    circle.setRadius(Math.max(25, radiusMeters));

    const currentCenter = map.getCenter();
    if (currentCenter.distanceTo(nextLatLng) > 35) {
      map.setView(nextLatLng, Math.max(map.getZoom(), 15), { animate: true });
    }
  }, [lat, lng, radiusMeters]);

  const handleSearch = async (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
          trimmed
        )}`,
        {
          headers: {
            Accept: 'application/json',
          },
        }
      );
      if (!res.ok) {
        throw new Error('Location search service temporarily unavailable.');
      }
      const data = (await res.json()) as NominatimResult[];
      setResults(data);
      if (data.length === 0) {
        setSearchError('No places found. Try a broader area or tap on the map.');
      }
    } catch {
      setSearchError(
        'Could not search right now. You can tap anywhere on the map to drop a pin.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handlePickResult = (item: NominatimResult) => {
    const parsedLat = Number(Number(item.lat).toFixed(6));
    const parsedLng = Number(Number(item.lon).toFixed(6));
    const shortLabel = item.display_name.split(',').slice(0, 2).join(',').trim();
    onSelectLocation(parsedLat, parsedLng, shortLabel);
    setResults([]);
    setQuery(shortLabel);
  };

  const handleUseCurrentGps = async () => {
    setGpsLoading(true);
    try {
      const coords = await getCurrentCoordinates();
      onSelectLocation(
        Number(coords.lat.toFixed(6)),
        Number(coords.lng.toFixed(6))
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch current GPS.';
      onGpsError?.(msg);
    } finally {
      setGpsLoading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Nominatim Place Search */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-sky-300/75" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search market, shop, or area..."
            aria-label="Search map location"
            className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] pr-3 pl-9 text-xs text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={searching}
          onClick={handleSearch}
          className="glow-pill-active flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3.5 text-xs font-bold transition-transform duration-150 active:scale-95 disabled:opacity-60"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span>Search</span>
          )}
        </button>
      </div>

      {/* Nominatim Search Results */}
      {results.length > 0 && (
        <ul className="max-h-40 divide-y divide-sky-400/20 overflow-y-auto rounded-xl border border-sky-400/35 bg-[#0A1E4D] shadow-xl">
          {results.map((item) => (
            <li key={item.place_id}>
              <button
                type="button"
                onClick={() => handlePickResult(item)}
                className="flex min-h-[42px] w-full items-start gap-2 px-3 py-2 text-left text-xs text-sky-100 transition-colors hover:bg-blue-500/25"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <span className="line-clamp-2">{item.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {searchError && (
        <p className="text-[11px] font-medium text-amber-200">{searchError}</p>
      )}

      {/* Interactive Leaflet Map Canvas */}
      <div className="isolate relative z-0 overflow-hidden rounded-xl border border-sky-400/40 bg-[#081A45] shadow-md">
        <div ref={containerRef} className="h-48 w-full sm:h-52" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-sky-200/80">
          Tap map to drop pin remotely ·{' '}
          <span className="font-mono font-semibold text-cyan-200 tabular-nums">
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        </p>

        <button
          type="button"
          disabled={gpsLoading}
          onClick={handleUseCurrentGps}
          className="glow-pill-idle flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-cyan-200 transition-transform active:scale-95 disabled:opacity-60"
        >
          <Crosshair className="h-3.5 w-3.5 text-cyan-300" />
          <span>{gpsLoading ? 'Locating...' : 'Use Current GPS'}</span>
        </button>
      </div>
    </div>
  );
}
