import { Suspense, lazy } from 'react';
import { Skeleton } from './ui/Feedback.jsx';

// Leaflet is large, so it loads only on screens that show a map.
const load = (name) => {
  const Inner = lazy(() => import('./Map.jsx').then((m) => ({ default: m[name] })));
  return function LazyMap(props) {
    return (
      <Suspense fallback={<Skeleton className="h-72 rounded-card" />}>
        <Inner {...props} />
      </Suspense>
    );
  };
};
export const MapPicker = load('MapPicker');
export const RouteMap = load('RouteMap');
