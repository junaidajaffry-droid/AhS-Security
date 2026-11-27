import { useCallback, useEffect, useRef, useState } from 'react';
import type { DutyStatus, GpsStatus } from '../types/security';
import { shouldPublishLocationUpdate } from '../utils/geolocation';

export interface GeolocationSample {
  lat: number;
  lng: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  updatedAt: string;
  isManualCheckIn?: boolean;
}

interface UseGuardGeolocationOptions {
  enabled: boolean;
  dutyStatus: DutyStatus;
  onPublishLocation: (sample: GeolocationSample) => void;
  onStatusChange?: (gpsStatus: GpsStatus, errorMessage?: string | null) => void;
}

export function useGuardGeolocation({
  enabled,
  dutyStatus,
  onPublishLocation,
  onStatusChange,
}: UseGuardGeolocationOptions) {
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>(
    dutyStatus === 'On Duty' ? 'Signal Unavailable' : 'Off Duty'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  const lastPublishedRef = useRef<{ lat: number; lng: number; timestampMs: number } | null>(null);
  const onPublishRef = useRef(onPublishLocation);
  const onStatusRef = useRef(onStatusChange);

  useEffect(() => {
    onPublishRef.current = onPublishLocation;
  }, [onPublishLocation]);

  useEffect(() => {
    onStatusRef.current = onStatusChange;
  }, [onStatusChange]);

  const handleSuccess = useCallback((pos: GeolocationPosition, force = false) => {
    const nowMs = Date.now();
    const { latitude, longitude, accuracy, heading, speed } = pos.coords;

    setGpsStatus('Active');
    setErrorMsg(null);
    onStatusRef.current?.('Active', null);

    if (force || shouldPublishLocationUpdate(lastPublishedRef.current, { lat: latitude, lng: longitude }, nowMs)) {
      lastPublishedRef.current = { lat: latitude, lng: longitude, timestampMs: nowMs };
      onPublishRef.current({
        lat: latitude,
        lng: longitude,
        accuracy: Math.round(accuracy || 0),
        heading: typeof heading === 'number' && !Number.isNaN(heading) ? heading : null,
        speed: typeof speed === 'number' && !Number.isNaN(speed) ? speed : null,
        updatedAt: new Date(nowMs).toISOString(),
        isManualCheckIn: force,
      });
    }
  }, []);

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      const msg =
        'Location access was denied. Enable browser GPS permissions so Dispatch can verify your post check-in.';
      setGpsStatus('Permission Denied');
      setErrorMsg(msg);
      onStatusRef.current?.('Permission Denied', msg);
    } else if (err.code === err.TIMEOUT) {
      const msg =
        'Indoor GPS signal timed out. Move near an entrance or tap Check-In Location to retry.';
      setGpsStatus('Signal Unavailable');
      setErrorMsg(msg);
      onStatusRef.current?.('Signal Unavailable', msg);
    } else {
      const msg = 'Unable to acquire GPS fix right now. Check device location services.';
      setGpsStatus('Signal Unavailable');
      setErrorMsg(msg);
      onStatusRef.current?.('Signal Unavailable', msg);
    }
  }, []);

  useEffect(() => {
    if (!enabled || dutyStatus !== 'On Duty') {
      setGpsStatus('Off Duty');
      setErrorMsg(null);
      onStatusRef.current?.('Off Duty', null);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = 'Geolocation is not supported in this browser.';
      setGpsStatus('Signal Unavailable');
      setErrorMsg(msg);
      onStatusRef.current?.('Signal Unavailable', msg);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => handleSuccess(pos, false),
      handleError,
      {
        enableHighAccuracy: true,
        maximumAge: 15_000,
        timeout: 15_000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [enabled, dutyStatus, handleError, handleSuccess]);

  const manualCheckIn = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = 'Geolocation is not supported in this browser.';
      setGpsStatus('Signal Unavailable');
      setErrorMsg(msg);
      onStatusRef.current?.('Signal Unavailable', msg);
      return;
    }

    setCheckingIn(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckingIn(false);
        handleSuccess(pos, true);
      },
      (err) => {
        setCheckingIn(false);
        handleError(err);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 12_000,
      }
    );
  }, [handleError, handleSuccess]);

  return {
    gpsStatus,
    errorMsg,
    checkingIn,
    manualCheckIn,
  };
}
