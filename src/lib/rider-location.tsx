import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type Ctx = { online: boolean; error: string | null; setOnline: (on: boolean) => Promise<void> };

const RiderLocationContext = createContext<Ctx | null>(null);

/**
 * While the rider is "online", streams their position to rider_locations
 * (at most every 15s / 30m). Customers on an active delivery see it live.
 * Foreground only for now; background tracking needs a dev build + task manager.
 */
export function RiderLocationProvider({ riderId, children }: { riderId: string; children: ReactNode }) {
  const [online, setOnlineState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sub = useRef<Location.LocationSubscription | null>(null);

  const stop = useCallback(() => {
    sub.current?.remove();
    sub.current = null;
  }, []);

  const setOnline = useCallback(
    async (on: boolean) => {
      setError(null);
      if (!on) {
        stop();
        setOnlineState(false);
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission is needed so customers can follow their parcel.');
        return;
      }
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 15000, distanceInterval: 30 },
        (pos) => {
          supabase
            .from('rider_locations')
            .upsert({
              rider_id: riderId,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              heading: pos.coords.heading,
              updated_at: new Date().toISOString(),
            })
            .then(({ error: e }) => e && console.warn('location upload failed', e.message));
        },
      );
      setOnlineState(true);
    },
    [riderId, stop],
  );

  useEffect(() => stop, [stop]);

  return <RiderLocationContext.Provider value={{ online, error, setOnline }}>{children}</RiderLocationContext.Provider>;
}

export function useRiderLocation(): Ctx {
  const ctx = useContext(RiderLocationContext);
  if (!ctx) throw new Error('useRiderLocation must be used inside RiderLocationProvider');
  return ctx;
}
