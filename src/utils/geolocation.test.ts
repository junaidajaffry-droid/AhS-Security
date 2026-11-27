import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_COORDINATES,
  calculateDistanceMeters,
  evaluateGuardLocationStatus,
  formatRelativeAge,
  shouldPublishLocationUpdate,
} from './geolocation';

test('calculateDistanceMeters computes accurate UK site distances', () => {
  const cw = SITE_COORDINATES['Canary Wharf Tower'];
  assert.equal(calculateDistanceMeters(cw.lat, cw.lng, cw.lat, cw.lng), 0);

  const bham = SITE_COORDINATES['Birmingham Hospital'];
  const distKm = calculateDistanceMeters(cw.lat, cw.lng, bham.lat, bham.lng) / 1000;
  assert.ok(distKm > 150 && distKm < 190);
});

test('evaluateGuardLocationStatus flags outside geofence and stale updates', () => {
  const cw = SITE_COORDINATES['Canary Wharf Tower'];
  const now = Date.UTC(2026, 10, 27, 12, 0, 0);

  const onSiteFresh = evaluateGuardLocationStatus(
    {
      lat: cw.lat + 0.0005,
      lng: cw.lng,
      updatedAt: new Date(now - 12_000).toISOString(),
      dutyStatus: 'On Duty',
    },
    'Canary Wharf Tower',
    now
  );
  assert.equal(onSiteFresh.isOutsideGeofence, false);
  assert.equal(onSiteFresh.isStale, false);
  assert.equal(onSiteFresh.relativeAgeLabel, 'Updated 12s ago');

  const offSiteStale = evaluateGuardLocationStatus(
    {
      lat: cw.lat + 0.01,
      lng: cw.lng + 0.01,
      updatedAt: new Date(now - 7 * 60_000).toISOString(),
      dutyStatus: 'On Duty',
    },
    'Canary Wharf Tower',
    now
  );
  assert.equal(offSiteStale.isOutsideGeofence, true);
  assert.equal(offSiteStale.isStale, true);
  assert.equal(offSiteStale.staleMinutes, 7);
});

test('shouldPublishLocationUpdate throttles stationary updates within 20s and allows significant movement', () => {
  const baseTime = 1_700_000_000_000;
  const last = { lat: 51.5054, lng: -0.0235, timestampMs: baseTime };

  assert.equal(
    shouldPublishLocationUpdate(last, { lat: 51.50541, lng: -0.02351 }, baseTime + 5_000),
    false
  );
  assert.equal(
    shouldPublishLocationUpdate(last, { lat: 51.50541, lng: -0.02351 }, baseTime + 21_000),
    true
  );
  assert.equal(
    shouldPublishLocationUpdate(last, { lat: 51.5064, lng: -0.0235 }, baseTime + 4_000),
    true
  );
});

test('formatRelativeAge formats seconds, minutes, and hours cleanly', () => {
  const now = Date.UTC(2026, 10, 27, 12, 0, 0);
  assert.equal(formatRelativeAge(new Date(now - 2_000).toISOString(), now), 'Updated just now');
  assert.equal(formatRelativeAge(new Date(now - 45_000).toISOString(), now), 'Updated 45s ago');
  assert.equal(formatRelativeAge(new Date(now - 180_000).toISOString(), now), 'Updated 3m ago');
});
