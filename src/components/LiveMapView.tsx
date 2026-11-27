import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import {
  AlertTriangle,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TODAY_ISO } from '../data/seedData';
import type { GuardLocation, Officer } from '../types/security';
import {
  SITE_COORDINATES,
  evaluateGuardLocationStatus,
} from '../utils/geolocation';
import { getInitials, getSiaStatus } from '../utils/operations';
import { StatusBadge } from './StatusBadge';

interface LiveMapViewProps {
  officers: Officer[];
  locations: GuardLocation[];
  onSelectOfficer: (officerId: string) => void;
  onOpenChat: (officer: Officer, focusMic?: boolean) => void;
  onStartVideoCall: (officer: Officer) => void;
  onToggleCanCommunicate: (officerId: string, nextValue: boolean) => void;
}

export function LiveMapView({
  officers,
  locations,
  onSelectOfficer,
  onOpenChat,
  onStartVideoCall,
  onToggleCanCommunicate,
}: LiveMapViewProps) {
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(
    locations[0]?.officerId ?? officers[0]?.id ?? ''
  );
  const [filterMode, setFilterMode] = useState<'ALL' | 'ON_DUTY' | 'ALERTS'>('ALL');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mapError, setMapError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const enrichedGuards = useMemo(() => {
    const locByOfficer = new Map(locations.map((l) => [l.officerId, l]));
    return officers
      .filter((o) => locByOfficer.has(o.id) || o.status === 'Active')
      .map((officer) => {
        const siteMeta = SITE_COORDINATES[officer.primarySite];
        const fallbackLoc: GuardLocation = locByOfficer.get(officer.id) ?? {
          officerId: officer.id,
          officerUid: officer.ownerUid ?? officer.id,
          officerName: officer.name,
          site: officer.primarySite,
          lat: siteMeta?.lat ?? 51.5074,
          lng: siteMeta?.lng ?? -0.1278,
          accuracy: 25,
          dutyStatus: 'Off Duty',
          gpsStatus: 'Off Duty',
          updatedAt: new Date(nowMs - 90 * 60_000).toISOString(),
        };
        const evalResult = evaluateGuardLocationStatus(
          fallbackLoc,
          officer.primarySite,
          nowMs
        );
        const sia = getSiaStatus(officer.sia.expiryDate, TODAY_ISO);
        return {
          officer,
          location: fallbackLoc,
          evalResult,
          sia,
        };
      });
  }, [locations, officers, nowMs]);

  const filteredGuards = useMemo(() => {
    return enrichedGuards.filter((item) => {
      if (filterMode === 'ON_DUTY') return item.location.dutyStatus === 'On Duty';
      if (filterMode === 'ALERTS') {
        return item.evalResult.isStale || item.evalResult.isOutsideGeofence;
      }
      return true;
    });
  }, [enrichedGuards, filterMode]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    try {
      const map = L.map(mapContainerRef.current, {
        center: [52.4862, -1.5904],
        zoom: 6,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
      setMapError(null);

      return () => {
        try {
          map.remove();
        } catch {
          // ignore cleanup failures
        }
        mapRef.current = null;
        layerGroupRef.current = null;
      };
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : 'Interactive map unavailable in this browser'
      );
      return undefined;
    }
  }, []);

  // Sync guard pins, accuracy circles, and site geofences cleanly using custom divIcon (no broken default PNG paths)
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    try {
      group.clearLayers();

    // Draw site geofence perimeters
    Object.values(SITE_COORDINATES).forEach((site) => {
      L.circle([site.lat, site.lng], {
        radius: site.radiusMeters,
        color: '#0284c7',
        weight: 1.5,
        dashArray: '4 4',
        fillColor: '#38bdf8',
        fillOpacity: 0.08,
      })
        .bindTooltip(`${site.site} (${site.radiusMeters}m geofence)`, {
          direction: 'top',
        })
        .addTo(group);
    });

    filteredGuards.forEach(({ officer, location, evalResult }) => {
      const hasAlert = evalResult.isOutsideGeofence || evalResult.isStale;
      const isOnDuty = location.dutyStatus === 'On Duty';
      const ringColor = hasAlert
        ? '#dc2626'
        : isOnDuty
          ? '#059669'
          : '#64748b';
      const bgColor = hasAlert
        ? '#fef2f2'
        : isOnDuty
          ? '#0a1628'
          : '#475569';
      const textColor = hasAlert ? '#991b1b' : '#ffffff';

      // Accuracy halo
      if (isOnDuty) {
        L.circle([location.lat, location.lng], {
          radius: Math.max(25, Math.min(250, location.accuracy)),
          color: ringColor,
          weight: 1,
          fillColor: ringColor,
          fillOpacity: 0.14,
        }).addTo(group);
      }

      const pinHtml = `
        <div style="
          width: 36px;
          height: 36px;
          border-radius: 9999px;
          background: ${bgColor};
          color: ${textColor};
          border: 3px solid ${ringColor};
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 12px;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
        ">
          ${getInitials(officer.name)}
        </div>
      `;

      const icon = L.divIcon({
        html: pinHtml,
        className: 'ahs-guard-pin',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      const marker = L.marker([location.lat, location.lng], { icon });
      marker.on('click', () => setSelectedOfficerId(officer.id));
      marker.bindTooltip(
        `${officer.name} · ${location.dutyStatus} · ${evalResult.relativeAgeLabel}`,
        { direction: 'top', offset: [0, -16] }
      );
      marker.addTo(group);
    });
    } catch (err) {
      setMapError(
        err instanceof Error ? err.message : 'Map layer sync unavailable'
      );
    }
  }, [filteredGuards]);

  const focusGuardOnMap = (guardId: string) => {
    setSelectedOfficerId(guardId);
    const match = enrichedGuards.find((g) => g.officer.id === guardId);
    if (match && mapRef.current) {
      try {
        mapRef.current.setView([match.location.lat, match.location.lng], 15, {
          animate: true,
        });
      } catch {
        // ignore map view pan failures
      }
    }
  };

  const fitAllGuards = () => {
    if (!mapRef.current || filteredGuards.length === 0) return;
    try {
      const bounds = L.latLngBounds(
        filteredGuards.map((g) => [g.location.lat, g.location.lng] as [number, number])
      );
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    } catch {
      // ignore fitBounds failures
    }
  };

  const selectedGuard =
    enrichedGuards.find((g) => g.officer.id === selectedOfficerId) ??
    filteredGuards[0] ??
    null;

  const onDutyCount = enrichedGuards.filter(
    (g) => g.location.dutyStatus === 'On Duty'
  ).length;
  const alertCount = enrichedGuards.filter(
    (g) => g.evalResult.isStale || g.evalResult.isOutsideGeofence
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h1 className="font-display text-base font-bold text-slate-900">
            Live Guard Locations &amp; Geofence Monitor
          </h1>
          <p className="text-xs text-slate-500">
            Real-time GPS telemetry, post geofence verification, and instant dispatch actions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: 'ALL', label: `All (${enrichedGuards.length})` },
                { id: 'ON_DUTY', label: `On Duty (${onDutyCount})` },
                { id: 'ALERTS', label: `Alerts (${alertCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filterMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fitAllGuards}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fit All Pins</span>
          </button>
        </div>
      </div>

      {/* Map + Guard List */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7 flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div
              ref={mapContainerRef}
              aria-label="Live guard locations map"
              className="h-[440px] w-full z-10"
            />
            {mapError && (
              <div
                role="status"
                className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-50/95 p-6 text-center"
              >
                <MapPin className="mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-800">
                  Interactive Map Fallback Active
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Live telemetry and coordinates remain available in the officer list ({mapError}).
                </p>
              </div>
            )}
          </div>

          {selectedGuard && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectOfficer(selectedGuard.officer.id)}
                      className="font-display text-sm font-bold text-slate-900 hover:text-sky-700 hover:underline"
                    >
                      {selectedGuard.officer.name}
                    </button>
                    <StatusBadge
                      label={selectedGuard.location.dutyStatus}
                      tone={
                        selectedGuard.location.dutyStatus === 'On Duty'
                          ? 'ok'
                          : 'neutral'
                      }
                    />
                    <StatusBadge
                      label={
                        selectedGuard.sia.state === 'Valid'
                          ? 'SIA Valid'
                          : selectedGuard.sia.state === 'Expiring'
                            ? 'SIA Expiring'
                            : 'SIA Expired'
                      }
                      tone={
                        selectedGuard.sia.state === 'Valid'
                          ? 'ok'
                          : selectedGuard.sia.state === 'Expiring'
                            ? 'warn'
                            : 'bad'
                      }
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {selectedGuard.officer.primarySite}
                    </span>
                    <span className="font-mono tabular-nums">
                      ±{selectedGuard.location.accuracy} m GPS
                    </span>
                    <span className="tabular-nums">
                      {selectedGuard.evalResult.relativeAgeLabel}
                    </span>
                    {selectedGuard.evalResult.distanceMeters !== null && (
                      <span className="font-mono tabular-nums">
                        {selectedGuard.evalResult.distanceMeters} m from post
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChat(selectedGuard.officer, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(selectedGuard.officer, true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Voice Note</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartVideoCall(selectedGuard.officer)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0a1628] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Video Call</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Guard Telemetry Cards */}
        <div className="xl:col-span-5 space-y-3">
          {filteredGuards.map(({ officer, location, evalResult, sia }) => {
            const isSelected = selectedGuard?.officer.id === officer.id;
            const hasWarning = evalResult.isStale || evalResult.isOutsideGeofence;

            return (
              <div
                key={officer.id}
                className={`rounded-xl border bg-white p-4 transition-colors ${
                  isSelected
                    ? 'border-sky-400 ring-2 ring-sky-100'
                    : hasWarning
                      ? 'border-amber-300'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => focusGuardOnMap(officer.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">
                      {getInitials(officer.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-slate-900">
                          {officer.name}
                        </span>
                        <StatusBadge
                          label={location.dutyStatus}
                          tone={location.dutyStatus === 'On Duty' ? 'ok' : 'neutral'}
                        />
                        <StatusBadge
                          label={sia.state === 'Valid' ? 'SIA Valid' : sia.state}
                          tone={
                            sia.state === 'Valid'
                              ? 'ok'
                              : sia.state === 'Expiring'
                                ? 'warn'
                                : 'bad'
                          }
                        />
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {officer.employeeCode} · {officer.primarySite}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        <span>{evalResult.relativeAgeLabel}</span>
                        <span>±{location.accuracy} m</span>
                        {evalResult.distanceMeters !== null && (
                          <span>{evalResult.distanceMeters} m from post</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>

                {hasWarning && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    {evalResult.isStale && (
                      <span>Stale GPS ({evalResult.staleMinutes}m without update)</span>
                    )}
                    {evalResult.isOutsideGeofence && (
                      <span>
                        Outside site geofence ({evalResult.distanceMeters}m &gt;{' '}
                        {evalResult.geofenceRadiusMeters}m)
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={officer.canCommunicate}
                      onChange={(e) =>
                        onToggleCanCommunicate(officer.id, e.target.checked)
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                    />
                    <span>Allow Comms</span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenChat(officer, false)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(officer, true)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      Voice Note
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartVideoCall(officer)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0a1628] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Video className="h-3 w-3" aria-hidden="true" />
                      <span>Video Call</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
