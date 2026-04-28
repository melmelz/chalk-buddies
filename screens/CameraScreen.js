import { useState, useRef, useEffect } from 'react';
import {
  StyleSheet, View, TouchableOpacity, Image, Text,
  Dimensions, Animated
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Path, Line } from 'react-native-svg';
import { useFonts } from 'expo-font';
import * as Location from 'expo-location';
import { Magnetometer } from 'expo-sensors';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

const { width, height } = Dimensions.get('window');
const NEARBY_RADIUS = 200;
const FOV = 60;
const GREEN = '#729461';

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getBearing(lat1, lon1, lat2, lon2) {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
  const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
    Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function getCompassHeading(mag) {
  let angle = Math.atan2(mag.y, mag.x) * (180 / Math.PI);
  if (angle < 0) angle += 360;
  return angle;
}

function bearingToScreenX(diff) {
  const clamped = Math.max(-FOV / 2, Math.min(FOV / 2, diff));
  return width / 2 + (clamped / (FOV / 2)) * (width / 2.5);
}

function IconScan() {
  return (
    <Svg width="28" height="28" viewBox="0 0 24 24" fill="none">
      <Path d="M3 7V5a2 2 0 0 1 2-2h2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
      <Path d="M17 3h2a2 2 0 0 1 2 2v2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
      <Path d="M21 17v2a2 2 0 0 1-2 2h-2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
      <Path d="M7 21H5a2 2 0 0 1-2-2v-2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
      <Line x1="3" y1="12" x2="21" y2="12" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
    </Svg>
  );
}

function IconRetake() {
  return (
    <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <Path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" fill="#aaa"/>
    </Svg>
  );
}

function IconDraw() {
  return (
    <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <Path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="#fff"/>
    </Svg>
  );
}

function IconSpots() {
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <Path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#aaa"/>
    </Svg>
  );
}

function IconTimeline() {
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <Path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z" fill="#aaa"/>
    </Svg>
  );
}

function IconQR() {
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <Path d="M3 11h8V3H3v8zm2-6h4v4H5V5zM3 21h8v-8H3v8zm2-6h4v4H5v-4zM13 3v8h8V3h-8zm6 6h-4V5h4v4zM13 13h2v2h-2zM15 15h2v2h-2zM13 17h2v2h-2zM17 13h2v2h-2zM19 15h2v2h-2zM17 17h2v2h-2zM19 19h2v2h-2zM15 19h2v2h-2zM13 21h2v-2h-2z" fill="#aaa"/>
    </Svg>
  );
}

function IconEyeOpen() {
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <Path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" fill="#fff"/>
    </Svg>
  );
}

function IconEyeClosed() {
  return (
    <Svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <Path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z" fill="#aaa"/>
    </Svg>
  );
}

function ChalkIcon({ spot, screenX, onPress, font }) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 6 }).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -7, duration: 950, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 950, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.25, duration: 100, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start(() => onPress(spot));
  };

  return (
    <Animated.View style={[
      styles.chalkIconWrap,
      {
        left: screenX - 24,
        top: height * 0.38,
        transform: [{ translateY: bounceAnim }, { scale: scaleAnim }],
      }
    ]}>
      <TouchableOpacity onPress={handlePress} activeOpacity={0.85}>
        <View style={styles.chalkIconBubble}>
          <Svg width={26} height={26} viewBox="0 0 24 24">
            <Path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="#fff"/>
          </Svg>
        </View>
        <View style={styles.chalkIconLabel}>
          <Text style={[styles.chalkIconName, { fontFamily: font }]} numberOfLines={1}>{spot.artName}</Text>
          <Text style={[styles.chalkIconDist, { fontFamily: font }]}>{Math.round(spot.distance)}M</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

function AROverlay({ spot, onClose, onDraw, font }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, []);

  return (
    <Animated.View style={[styles.arOverlayContainer, { opacity: fadeAnim }]}>
      <Svg style={StyleSheet.absoluteFill} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {(spot.paths || []).map((p, i) => (
          <Path key={i} d={p.d} stroke={p.color} strokeWidth={Math.max(p.size * 0.6, 2)} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.82}/>
        ))}
      </Svg>
      <View style={styles.arTopBar}>
        <TouchableOpacity style={styles.arCloseBtn} onPress={onClose}>
          <Text style={[styles.arCloseBtnText, { fontFamily: font }]}>✕</Text>
        </TouchableOpacity>
        <View style={styles.arSpotInfo}>
          <Text style={[styles.arSpotName, { fontFamily: font }]}>{spot.artName}</Text>
          <Text style={[styles.arSpotDist, { fontFamily: font }]}>{Math.round(spot.distance)}M AWAY</Text>
        </View>
        <TouchableOpacity style={styles.arDrawBtn} onPress={onDraw}>
          <Text style={[styles.arDrawBtnText, { fontFamily: font }]}>ADD ART</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export default function CameraScreen({ navigation, user }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [frozenImage, setFrozenImage] = useState(null);
  const [allNearbySpots, setAllNearbySpots] = useState([]);
  const [visibleSpots, setVisibleSpots] = useState([]);
  const [activeSpot, setActiveSpot] = useState(null);
  const [iconsVisible, setIconsVisible] = useState(true);
  const [heading, setHeading] = useState(0);
  const userLocation = useRef(null);
  const cameraRef = useRef(null);
  const locationSub = useRef(null);
  const magSub = useRef(null);
  const [fontsLoaded] = useFonts({ 'Caroni': require('../assets/fonts/Caroni-Regular.otf') });
  const font = fontsLoaded ? 'Caroni' : 'System';

  useEffect(() => {
    startSensors();
    return () => {
      locationSub.current?.remove();
      magSub.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (allNearbySpots.length === 0) return;
    const inView = allNearbySpots.map(spot => {
      const bearing = getBearing(
        userLocation.current?.latitude || 0,
        userLocation.current?.longitude || 0,
        spot.latitude, spot.longitude
      );
      const diff = ((bearing - heading + 180 + 360) % 360) - 180;
      const inFOV = Math.abs(diff) < FOV / 2;
      const screenX = bearingToScreenX(diff);
      return { ...spot, diff, screenX, inFOV };
    }).filter(s => s.inFOV);
    setVisibleSpots(inView);
  }, [heading, allNearbySpots]);

  const startSensors = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      locationSub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 15 },
        async (loc) => {
          userLocation.current = loc.coords;
          await fetchNearbySpots(loc.coords.latitude, loc.coords.longitude);
        }
      );
      Magnetometer.setUpdateInterval(200);
      magSub.current = Magnetometer.addListener(mag => setHeading(getCompassHeading(mag)));
    } catch (e) { console.error(e); }
  };

  const fetchNearbySpots = async (latitude, longitude) => {
    try {
      const snapshot = await getDocs(query(collection(db, 'chalk_spots'), orderBy('createdAt', 'asc')));
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const grouped = {};
      all.forEach(entry => {
        const key = entry.spotId || entry.id;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(entry);
      });
      const nearby = Object.values(grouped).map(versions => {
        const latest = versions[versions.length - 1];
        const dist = getDistance(latitude, longitude, latest.latitude, latest.longitude);
        return {
          key: versions[0].id,
          paths: latest.paths,
          imageUri: latest.imageUri,
          artName: latest.artName || 'CHALK SPOT',
          distance: dist,
          latitude: latest.latitude,
          longitude: latest.longitude,
        };
      }).filter(s => s.distance < NEARBY_RADIUS);
      setAllNearbySpots(nearby);
    } catch (e) { console.error(e); }
  };

  const freezeScreen = async () => {
    if (!cameraRef.current) return;
    const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
    setFrozenImage(photo.uri);
  };

  const goToDraw = () => navigation.navigate('Drawing', {
    imageUri: frozenImage, existingPaths: null, spotId: null,
  });

  const retake = () => setFrozenImage(null);

  const openSpotDraw = () => {
    if (activeSpot) navigation.navigate('Drawing', {
      imageUri: activeSpot.imageUri,
      existingPaths: activeSpot.paths,
      spotId: activeSpot.key,
    });
  };

  if (!permission) return <View />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={[styles.permissionText, { fontFamily: font }]}>CHALK BUDDIES NEEDS CAMERA ACCESS</Text>
        <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={[styles.permissionBtnText, { fontFamily: font }]}>ALLOW CAMERA</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (frozenImage) {
    return (
      <View style={styles.container}>
        <Image source={{ uri: frozenImage }} style={styles.frozenImage} />
        <View style={styles.frozenToolbar}>
          <TouchableOpacity style={styles.iconBtn} onPress={retake}><IconRetake /></TouchableOpacity>
          <TouchableOpacity style={[styles.iconBtn, styles.iconBtnPrimary]} onPress={goToDraw}><IconDraw /></TouchableOpacity>
        </View>
      </View>
    );
  }

  const showIcons = iconsVisible && !activeSpot;

  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} ref={cameraRef}>

        {showIcons && visibleSpots.map(spot => (
          <ChalkIcon
            key={spot.key}
            spot={spot}
            screenX={spot.screenX}
            font={font}
            onPress={s => setActiveSpot(s)}
          />
        ))}

        {activeSpot && (
          <AROverlay
            spot={activeSpot}
            font={font}
            onClose={() => setActiveSpot(null)}
            onDraw={openSpotDraw}
          />
        )}

        {!activeSpot && (
          <View style={styles.overlay} pointerEvents="box-none">
            <View style={styles.topBar}>
              {allNearbySpots.length > 0 ? (
                <View style={styles.spotsCountBadge}>
                  <Text style={[styles.spotsCountText, { fontFamily: font }]}>
                    {allNearbySpots.length} CHALK {allNearbySpots.length === 1 ? 'SPOT' : 'SPOTS'} NEARBY
                  </Text>
                </View>
              ) : (
                <Text style={[styles.hint, { fontFamily: font }]}>POINT AT A WALL OR SURFACE</Text>
              )}
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setIconsVisible(v => !v)}>
                {iconsVisible ? <IconEyeOpen /> : <IconEyeClosed />}
              </TouchableOpacity>
            </View>

            <View style={styles.bottomSection}>
              <TouchableOpacity style={[styles.iconBtn, styles.iconBtnPrimary]} onPress={freezeScreen}>
                <IconScan />
              </TouchableOpacity>
              <View style={styles.navRow}>
                <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('Spots')}>
                  <IconSpots />
                  <Text style={[styles.navBtnText, { fontFamily: font }]}>NEARBY SPOTS</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('Timeline')}>
                  <IconTimeline />
                  <Text style={[styles.navBtnText, { fontFamily: font }]}>TIMELINE</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.navBtn} onPress={() => navigation.navigate('QR')}>
                  <IconQR />
                  <Text style={[styles.navBtnText, { fontFamily: font }]}>QR CODES</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between', paddingBottom: 50 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60 },
  hint: { backgroundColor: 'rgba(0,0,0,0.5)', color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, overflow: 'hidden' },
  spotsCountBadge: { backgroundColor: `${GREEN}cc`, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  spotsCountText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  eyeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  chalkIconWrap: { position: 'absolute', alignItems: 'center', zIndex: 20 },
  chalkIconBubble: { width: 48, height: 48, borderRadius: 24, backgroundColor: `${GREEN}eb`, alignItems: 'center', justifyContent: 'center', shadowColor: GREEN, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 10, elevation: 10 },
  chalkIconLabel: { backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, marginTop: 4, alignItems: 'center', maxWidth: 90 },
  chalkIconName: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  chalkIconDist: { color: GREEN, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  arOverlayContainer: { ...StyleSheet.absoluteFillObject, zIndex: 15 },
  arTopBar: { position: 'absolute', top: 55, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  arCloseBtn: { padding: 6 },
  arCloseBtnText: { color: '#aaa', fontSize: 18, fontWeight: '700' },
  arSpotInfo: { alignItems: 'center', flex: 1, gap: 2 },
  arSpotName: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 2 },
  arSpotDist: { color: '#888', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  arDrawBtn: { backgroundColor: GREEN, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8 },
  arDrawBtnText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  bottomSection: { alignItems: 'center', gap: 20, paddingBottom: 0 },
  navRow: { flexDirection: 'row', gap: 10 },
  navBtn: { backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, alignItems: 'center', gap: 4 },
  navBtnText: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  frozenImage: { flex: 1 },
  frozenToolbar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#0f0f0f', paddingVertical: 20, paddingHorizontal: 40, paddingBottom: 36 },
  iconBtn: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#1e1e1e', alignItems: 'center', justifyContent: 'center' },
  iconBtnPrimary: { backgroundColor: GREEN },
  permissionContainer: { flex: 1, backgroundColor: '#0f0f0f', alignItems: 'center', justifyContent: 'center', padding: 30 },
  permissionText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1, textAlign: 'center', marginBottom: 24 },
  permissionBtn: { backgroundColor: GREEN, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  permissionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 },
});