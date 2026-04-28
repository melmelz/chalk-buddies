import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';

const ALERT_RADIUS = 100;

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dp/2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export function useProximityAlert() {
  const alertedSpots = useRef(new Set());

  useEffect(() => {
    let subscription;

    const start = async () => {
      const { status: notifStatus } = await Notifications.requestPermissionsAsync();
      if (notifStatus !== 'granted') return;

      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
      if (locStatus !== 'granted') return;

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 20 },
        async (location) => {
          const { latitude, longitude } = location.coords;
          const snapshot = await getDocs(collection(db, 'chalk_spots'));
          const spots = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

          spots.forEach(spot => {
            const dist = getDistance(latitude, longitude, spot.latitude, spot.longitude);
            if (dist < ALERT_RADIUS && !alertedSpots.current.has(spot.id)) {
              alertedSpots.current.add(spot.id);
              Notifications.scheduleNotificationAsync({
                content: {
                  title: 'CHALK SPOT NEARBY!',
                  body: 'TAP TO ADD YOUR ART TO THIS SPOT',
                },
                trigger: null,
              });
            }
          });
        }
      );
    };

    start();
    return () => subscription?.remove();
  }, []);
}