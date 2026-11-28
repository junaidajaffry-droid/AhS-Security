import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import {
  AlertTriangle,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  Radio,
  ShieldCheck,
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
import { TactileToggle } from './TactileToggle';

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
  const [filterMode, setFilterMode] = useState<
    'ALL' | 'ON_DUTY' | 'INSIDE_GEOFENCE' | 'ALERTS'
  >('ALL');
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
      if (filterMode === 'INSIDE_GEOFENCE') {
        return !item.evalResult.isOutsideGeofence && item.location.dutyStatus === 'On Duty';
      }
      if (filterMode === 'ALERTS') {
        return item.evalResult.isStale || item.evalResult.isOutsideGeofence;
      }
      return true;
    });
  }, [enrichedGuards, filterMode]);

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

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    try {
      group.clearLayers();

      Object.values(SITE_COORDINATES).forEach((site) => {
        L.circle([site.lat, site.lng], {
          radius: site.radiusMeters,
          color: '#EA580C',
          weight: 2,
          dashArray: '5 5',
          fillColor: '#F97316',
          fillOpacity: 0.14,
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
          ? '#EF4444'
          : isOnDuty
            ? '#10B981'
            : '#64748B';
        const badgeBg = hasAlert
          ? '#FEF2F2'
          : isOnDuty
            ? '#FFFFFF'
            : '#F1F5F9';
        const badgeText = hasAlert
          ? '#B91C1C'
          : isOnDuty
            ? '#065F46'
            : '#334155';
        const shadowColor = hasAlert
          ? 'rgba(239, 68, 68, 0.35)'
          : isOnDuty
            ? 'rgba(16, 185, 129, 0.32)'
            : 'rgba(15, 23, 42, 0.18)';

        if (isOnDuty) {
          L.circle([location.lat, location.lng], {
            radius: Math.max(25, Math.min(250, location.accuracy)),
            color: ringColor,
            weight: 1.5,
            fillColor: ringColor,
            fillOpacity: 0.16,
          }).addTo(group);
        }

        const pulseMarkup = isOnDuty
          ? `<span class="ahs-pin-pulse" style="
              position:absolute;
              inset:-6px;
              border-radius:9999px;
              border:2px solid ${ringColor};
              pointer-events:none;
            "></span>`
          : '';

        const pinHtml = `
          <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
            ${pulseMarkup}
            <div style="
              width:40px;
              height:40px;
              border-radius:9999px;
              background:${badgeBg};
              color:${badgeText};
              border:3px solid ${ringColor};
              display:flex;
              align-items:center;
              justify-content:center;
              font-weight:800;
              font-size:12px;
              font-family:'Plus Jakarta Sans',system-ui,sans-serif;
              box-shadow:0 8px 18px ${shadowColor}, inset 0 1px 0 rgba(255,255,255,0.95);
            ">
              ${getInitials(officer.name)}
            </div>
          </div>
        `;

        const icon = L.divIcon({
          html: pinHtml,
          className: 'ahs-guard-pin',
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });

        const marker = L.marker([location.lat, location.lng], { icon });
        marker.on('click', () => setSelectedOfficerId(officer.id));
        marker.bindTooltip(
          `${officer.name} · ${location.dutyStatus} · ${evalResult.relativeAgeLabel}`,
          { direction: 'top', offset: [0, -18] }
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
  const insideGeofenceCount = enrichedGuards.filter(
    (g) => g.location.dutyStatus === 'On Duty' && !g.evalResult.isOutsideGeofence
  ).length;
  const alertCount = enrichedGuards.filter(
    (g) => g.evalResult.isStale || g.evalResult.isOutsideGeofence
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="tactile-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#111827]">
            Live Guard Map &amp; Geofence Telemetry
          </h1>
          <p className="text-xs text-slate-600">
            Real-time GPS perimeter tracking across UK client sites with one-tap messaging, voice notes, and video dispatch
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="tactile-well inline-flex flex-wrap rounded-xl p-1 gap-1">
            {(
              [
                { id: 'ALL', label: `All (${enrichedGuards.length})` },
                { id: 'ON_DUTY', label: `On Duty (${onDutyCount})` },
                { id: 'INSIDE_GEOFENCE', label: `In Geofence (${insideGeofenceCount})` },
                { id: 'ALERTS', label: `Alerts (${alertCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  filterMode === opt.id
                    ? 'bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_3px_10px_rgba(234,88,12,0.3)]'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fitAllGuards}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <span>Fit All Pins</span>
          </button>
        </div>
      </div>

      {/* Map + Guard Telemetry Deck */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7 flex flex-col gap-4">
          {/* Sleek Porcelain 3D Map Viewport Bevel */}
          <div className="tactile-panel rounded-2xl p-2">
            <div className="tactile-well relative overflow-hidden rounded-xl">
              <div
                ref={mapContainerRef}
                aria-label="Live guard locations map"
                className="h-[440px] w-full z-10"
              />

              {/* Floating Light-Glass Telemetry Filter Pills */}
              <div className="pointer-events-none absolute left-3 right-3 top-3 z-[400] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilterMode('ON_DUTY')}
                  className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all shadow-[0_8px_20px_rgba(15,23,42,0.14)] ${
                    filterMode === 'ON_DUTY'
                      ? 'border-emerald-300 bg-emerald-50/95 text-emerald-950'
                      : 'border-white/90 bg-white/90 text-[#111827] hover:border-emerald-300'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="tabular-nums">Active Guards: {onDutyCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterMode('INSIDE_GEOFENCE')}
                  className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all shadow-[0_8px_20px_rgba(15,23,42,0.14)] ${
                    filterMode === 'INSIDE_GEOFENCE'
                      ? 'border-orange-300 bg-orange-50/95 text-orange-950'
                      : 'border-white/90 bg-white/90 text-[#111827] hover:border-orange-300'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  <span className="tabular-nums">Inside Geofence: {insideGeofenceCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterMode('ALERTS')}
                  className={`pointer-events-auto inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all shadow-[0_8px_20px_rgba(15,23,42,0.14)] ${
                    filterMode === 'ALERTS'
                      ? 'border-rose-300 bg-rose-50/95 text-rose-950'
                      : 'border-white/90 bg-white/90 text-[#111827] hover:border-rose-300'
                  }`}
                >
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${alertCount > 0 ? 'text-rose-600' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">Alerts: {alertCount}</span>
                </button>
              </div>

              {mapError && (
                <div
                  role="status"
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-50/95 p-6 text-center"
                >
                  <MapPin className="mb-2 h-6 w-6 text-orange-600" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#111827]">
                    Interactive Map Fallback Active
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-600">
                    Live telemetry and coordinates remain available in the officer list ({mapError}).
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Selected Pin Dock */}
          {selectedGuard && (
            <div className="tactile-panel rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-50 border border-orange-200 font-display text-sm font-extrabold text-[#111827] ${
                      selectedGuard.evalResult.isOutsideGeofence ||
                      selectedGuard.evalResult.isStale
                        ? 'guard-ring-alert'
                        : selectedGuard.location.dutyStatus === 'On Duty'
                          ? 'guard-ring-active'
                          : 'guard-ring-idle'
                    }`}
                  >
                    {getInitials(selectedGuard.officer.name)}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectOfficer(selectedGuard.officer.id)}
                        className="font-display text-base font-bold text-[#111827] hover:text-orange-700 hover:underline"
                      >
                        {selectedGuard.officer.name}
                      </button>
                      <StatusBadge
                        label={selectedGuard.location.dutyStatus}
                        tone={
                          selectedGuard.location.dutyStatus === 'On Duty' ? 'ok' : 'neutral'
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
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                        {selectedGuard.officer.primarySite}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        ±{selectedGuard.location.accuracy} m GPS
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {selectedGuard.evalResult.relativeAgeLabel}
                      </span>
                      {selectedGuard.evalResult.distanceMeters !== null && (
                        <span className="font-mono font-semibold tabular-nums text-orange-700">
                          {selectedGuard.evalResult.distanceMeters} m from post
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* One-Tap 3D Pill Action Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChat(selectedGuard.officer, false)}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(selectedGuard.officer, true)}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    <Mic className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Voice Note</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartVideoCall(selectedGuard.officer)}
                    className="btn-tactile-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap"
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
        <div className="xl:col-span-5 space-y-3.5">
          {filteredGuards.map(({ officer, location, evalResult, sia }) => {
            const isSelected = selectedGuard?.officer.id === officer.id;
            const hasWarning = evalResult.isStale || evalResult.isOutsideGeofence;
            const isOnDuty = location.dutyStatus === 'On Duty';

            return (
              <div
                key={officer.id}
                className={`tactile-panel tactile-card-3d rounded-2xl p-4 ${
                  isSelected
                    ? 'border-orange-300 ring-1 ring-orange-300/70'
                    : hasWarning
                      ? 'border-amber-300'
                      : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => focusGuardOnMap(officer.id)}
                    className="flex min-h-[44px] items-start gap-3.5 text-left min-w-0 flex-1"
                  >
                    <div
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 border border-slate-200 text-xs font-extrabold text-[#111827] ${
                        hasWarning
                          ? 'guard-ring-alert'
                          : isOnDuty
                            ? 'guard-ring-active'
                            : 'guard-ring-idle'
                      }`}
                    >
                      {getInitials(officer.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-[#111827]">
                          {officer.name}
                        </span>
                        <StatusBadge
                          label={location.dutyStatus}
                          tone={isOnDuty ? 'ok' : 'neutral'}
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
                      <div className="mt-1 text-xs text-slate-600">
                        {officer.employeeCode} · {officer.primarySite}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        <span>{evalResult.relativeAgeLabel}</span>
                        <span>±{location.accuracy} m</span>
                        {evalResult.distanceMeters !== null && (
                          <span className="font-semibold text-orange-700">
                            {evalResult.distanceMeters} m from post
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>

                {hasWarning && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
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

                {/* One-Tap Guard Controls */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
                  <TactileToggle
                    checked={officer.canCommunicate}
                    onChange={(next) => onToggleCanCommunicate(officer.id, next)}
                    label="Allow Communication"
                    compact
                    ariaLabel={`Allow Communication for ${officer.name}`}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenChat(officer, false)}
                      className="btn-tactile inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                      <span>Message</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(officer, true)}
                      className="btn-tactile inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      <Mic className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Voice Note</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartVideoCall(officer)}
                      className="btn-tactile-primary inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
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
