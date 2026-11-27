import type { GuardLocation } from '../types/security';

export interface SiteCoordinate {
  site: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  address: string;
}

export const SITE_COORDINATES: Record<string, SiteCoordinate> = {
  'Canary Wharf Tower': {
    site: 'Canary Wharf Tower',
    lat: 51.5054,
    lng: -0.0235,
    radiusMeters: 300,
    address: '1 Canada Square, London E14 5AB',
  },
  'London Estate': {
    site: 'London Estate',
    lat: 51.5145,
    lng: -0.0922,
    radiusMeters: 350,
    address: '22 Bishopsgate, London EC2N 4BQ',
  },
  'Birmingham Hospital': {
    site: 'Birmingham Hospital',
    lat: 52.4519,
    lng: -1.9426,
    radiusMeters: 400,
    address: 'Mindelsohn Way, Birmingham B15 2GW',
  },
  'Manchester Retail Park': {
    site: 'Manchester Retail Park',
    lat: 53.4675,
    lng: -2.3478,
    radiusMeters: 350,
    address: 'Trafford Way, Manchester M17 8AA',
  },
  'Leeds Office Campus': {
    site: 'Leeds Office Campus',
    lat: 53.7965,
    lng: -1.5478,
    radiusMeters: 300,
    address: 'Wellington Place, Leeds LS1 4AP',
  },
};

export const STALE_LOCATION_THRESHOLD_MS = 5 * 60 * 1000;

/**
 * Haversine distance between two WGS84 coordinates in metres.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatRelativeAge(updatedAtIso: string, nowMs = Date.now()): string {
  const parsed = Date.parse(updatedAtIso);
  if (Number.isNaN(parsed)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 5) return 'Updated just now';
  if (diffSec < 60) return `Updated ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Updated ${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `Updated ${diffDays}d ago`;
}

export interface GuardLocationEvaluation {
  distanceMeters: number | null;
  geofenceRadiusMeters: number | null;
  isOutsideGeofence: boolean;
  isStale: boolean;
  staleMinutes: number;
  relativeAgeLabel: string;
}

export function evaluateGuardLocationStatus(
  location: Pick<GuardLocation, 'lat' | 'lng' | 'updatedAt' | 'dutyStatus'>,
  assignedSite: string,
  nowMs = Date.now()
): GuardLocationEvaluation {
  const siteInfo = SITE_COORDINATES[assignedSite];
  const distanceMeters = siteInfo
    ? calculateDistanceMeters(location.lat, location.lng, siteInfo.lat, siteInfo.lng)
    : null;
  const geofenceRadiusMeters = siteInfo ? siteInfo.radiusMeters : null;
  const isOutsideGeofence =
    distanceMeters !== null &&
    geofenceRadiusMeters !== null &&
    location.dutyStatus === 'On Duty' &&
    distanceMeters > geofenceRadiusMeters;

  const updatedMs = Date.parse(location.updatedAt);
  const ageMs = Number.isNaN(updatedMs) ? Number.POSITIVE_INFINITY : Math.max(0, nowMs - updatedMs);
  const isStale = location.dutyStatus === 'On Duty' && ageMs > STALE_LOCATION_THRESHOLD_MS;
  const staleMinutes = Number.isFinite(ageMs) ? Math.floor(ageMs / 60_000) : 999;

  return {
    distanceMeters,
    geofenceRadiusMeters,
    isOutsideGeofence,
    isStale,
    staleMinutes,
    relativeAgeLabel: formatRelativeAge(location.updatedAt, nowMs),
  };
}

export function shouldPublishLocationUpdate(
  lastPublished: { lat: number; lng: number; timestampMs: number } | null,
  nextCoords: { lat: number; lng: number },
  nowMs = Date.now(),
  minIntervalMs = 20_000,
  minDistanceMeters = 25
): boolean {
  if (!lastPublished) return true;
  if (nowMs - lastPublished.timestampMs >= minIntervalMs) return true;
  const movedMeters = calculateDistanceMeters(
    lastPublished.lat,
    lastPublished.lng,
    nextCoords.lat,
    nextCoords.lng
  );
  return movedMeters >= minDistanceMeters;
}
