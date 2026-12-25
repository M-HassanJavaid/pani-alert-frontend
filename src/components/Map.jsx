import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { Icon } from './ui/Icon.jsx';

const DEV_TILES = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};
// The public OpenStreetMap server is for development only (spec 12.9).
const TILES = import.meta.env.VITE_TILE_URL
  ? { url: import.meta.env.VITE_TILE_URL, attribution: import.meta.env.VITE_TILE_ATTRIBUTION }
  : import.meta.env.DEV
    ? DEV_TILES
    : null;

const KARACHI = { lat: 24.92, lng: 67.095 };
const NUDGE = 0.0001;

const pin = (kind, text = '') =>
  L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<span class="flex size-8 items-center justify-center rounded-pill border-2 border-white text-small font-bold text-white shadow-float ${
      kind === 'tanker' ? 'bg-navy-900' : 'bg-tide-600'
    }">${text}</span>`,
  });

function Recentre({ centre, points }) {
  const map = useMap();
  const key = JSON.stringify(points ?? centre);
  useEffect(() => {
    const value = JSON.parse(key);
    if (Array.isArray(value)) {
      if (value.length > 1)
        map.fitBounds(
          value.map((p) => [p.lat, p.lng]),
          { padding: [32, 32], maxZoom: 17 },
        );
      else if (value.length) map.setView(value[0], 16);
    } else map.panTo(value);
  }, [map, key]);
  return null;
}

function ClickToPlace({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function BaseMap({ centre, zoom = 15, label, height = 'h-72', children }) {
  return (
    <div
      role="region"
      aria-label={label}
      className={`isolate overflow-hidden rounded-card border border-line ${height}`}
    >
      <MapContainer center={centre} zoom={zoom} scrollWheelZoom={false} className="size-full">
        {TILES && <TileLayer {...TILES} />}
        {children}
      </MapContainer>
    </div>
  );
}

const DIRECTIONS = [
  ['north', ArrowUp, NUDGE, 0],
  ['south', ArrowDown, -NUDGE, 0],
  ['west', ArrowLeft, 0, -NUDGE],
  ['east', ArrowRight, 0, NUDGE],
];

/** Map with one draggable pin. The arrow buttons do the same job from a keyboard. */
export function MapPicker({ value, onChange, polygon, label = 'Map to place your pin' }) {
  const centre = value ?? KARACHI;
  const icon = useMemo(() => pin('stop'), []);
  return (
    <div>
      <BaseMap centre={centre} zoom={16} label={label}>
        <Recentre centre={centre} />
        <ClickToPlace onChange={onChange} />
        {polygon && (
          <Polygon
            positions={polygon.coordinates[0].map(([lng, lat]) => [lat, lng])}
            pathOptions={{
              className: 'stroke-tide-600 fill-tide-600',
              fillOpacity: 0.06,
              weight: 2,
            }}
            interactive={false}
          />
        )}
        <Marker
          draggable
          icon={icon}
          position={centre}
          title="Your home. Drag to move."
          alt="Your home"
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = e.target.getLatLng();
              onChange({ lat, lng });
            },
          }}
        />
      </BaseMap>
      <div
        role="group"
        aria-label="Move the pin about 10 metres"
        className="mt-2 flex items-center gap-2"
      >
        <span className="text-small text-slate-700">Move pin</span>
        {DIRECTIONS.map(([name, arrow, dLat, dLng]) => (
          <button
            key={name}
            type="button"
            onClick={() => onChange({ lat: centre.lat + dLat, lng: centre.lng + dLng })}
            className="flex size-11 items-center justify-center rounded-button border border-slate-300 bg-white hover:bg-sand-50"
          >
            <Icon as={arrow} label={`Move ${name}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Route map. Stops are numbered in delivery order.
 * @param {{ start?: { lat: number, lng: number }, stops: { lat: number, lng: number, label: string }[], label: string }} props
 */
export function RouteMap({ start, stops, label, height }) {
  const points = [start, ...stops].filter(Boolean);
  if (!points.length) return null;
  return (
    <BaseMap centre={points[0]} label={label} height={height}>
      <Recentre points={points} />
      {/* Not keyboard stops: every home here is also listed as text on the page. */}
      {start && (
        <Marker icon={pin('tanker', 'T')} position={start} keyboard={false}>
          <Tooltip>Tanker starts here</Tooltip>
        </Marker>
      )}
      {stops.map((s, i) => (
        <Marker
          key={s.label + i}
          icon={pin('stop', stops.length > 1 ? i + 1 : '')}
          position={s}
          keyboard={false}
        >
          <Tooltip>{s.label}</Tooltip>
        </Marker>
      ))}
      {points.length > 1 && (
        <Polyline
          positions={points}
          pathOptions={{ className: 'stroke-tide-600', weight: 3, dashArray: '6 6' }}
        />
      )}
    </BaseMap>
  );
}
