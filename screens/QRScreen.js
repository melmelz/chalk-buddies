import { useState, useEffect } from 'react';
import { StyleSheet, View, Text, FlatList, TouchableOpacity, ActivityIndicator, Share, Dimensions } from 'react-native';
import { useFonts } from 'expo-font';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import Svg, { Path, Rect, G } from 'react-native-svg';

const { width } = Dimensions.get('window');
const GREEN = '#729461';

function QRCode({ value, size = 160 }) {
  const [modules, setModules] = useState(null);

  useEffect(() => {
    generateQR(value, size);
  }, [value]);

  const generateQR = async (text, sz) => {
    try {
      const QRCode = await import('qrcode');
      const data = await QRCode.create(text, { errorCorrectionLevel: 'M' });
      setModules(data.modules);
    } catch (e) {
      console.error(e);
    }
  };

  if (!modules) return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={GREEN} />
    </View>
  );

  const count = modules.size;
  const cellSize = size / count;

  return (
    <Svg width={size} height={size}>
      <Rect x={0} y={0} width={size} height={size} fill="#fff" rx={8}/>
      {Array.from({ length: count }, (_, row) =>
        Array.from({ length: count }, (_, col) => {
          if (!modules.get(row, col)) return null;
          return (
            <Rect
              key={`${row}-${col}`}
              x={col * cellSize}
              y={row * cellSize}
              width={cellSize}
              height={cellSize}
              fill="#0f0f0f"
            />
          );
        })
      )}
    </Svg>
  );
}

export default function QRScreen({ navigation }) {
  const [spots, setSpots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fontsLoaded] = useFonts({ 'Caroni': require('../assets/fonts/Caroni-Regular.otf') });
  const font = fontsLoaded ? 'Caroni' : 'System';

  useEffect(() => { loadSpots(); }, []);

  const loadSpots = async () => {
    try {
      const snapshot = await getDocs(query(collection(db, 'chalk_spots'), orderBy('createdAt', 'asc')));
      const all = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const grouped = {};
      all.forEach(entry => {
        const key = entry.spotId || entry.id;
        if (!grouped[key]) grouped[key] = { key, versions: [] };
        grouped[key].versions.push(entry);
      });
      const spotList = Object.values(grouped).map(group => {
        const latest = group.versions[group.versions.length - 1];
        return {
          key: group.key,
          artName: latest.artName || 'UNTITLED',
          versionCount: group.versions.length,
          createdAt: latest.createdAt,
        };
      });
      setSpots(spotList);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const shareSpot = async (spot) => {
    const url = `https://chalk-buddies.web.app/spot?spot=${spot.key}`;
    try {
      await Share.share({
        message: `Add your chalk art to "${spot.artName}" on Chalk Buddies! ${url}`,
        url,
      });
    } catch (e) { console.error(e); }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={GREEN} />
        <Text style={[styles.loadingText, { fontFamily: font }]}>LOADING SPOTS...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" fill={GREEN}/>
          </Svg>
        </TouchableOpacity>
        <Text style={[styles.header, { fontFamily: font }]}>QR CODES</Text>
        <View style={{ width: 40 }} />
      </View>

      <Text style={[styles.subtitle, { fontFamily: font }]}>
        PRINT THESE AND PLACE THEM AT EACH CHALK SPOT SO ANYONE CAN CONTRIBUTE WITHOUT THE APP
      </Text>

      {spots.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { fontFamily: font }]}>NO SPOTS YET</Text>
          <Text style={[styles.emptySubText, { fontFamily: font }]}>CREATE A CHALK SPOT FIRST</Text>
        </View>
      ) : (
        <FlatList
          data={spots}
          keyExtractor={item => item.key}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const url = `https://chalk-buddies.web.app/spot?spot=${item.key}`;
            return (
              <View style={styles.card}>
                <View style={styles.qrWrap}>
                  <QRCode value={url} size={140} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={[styles.artName, { fontFamily: font }]}>{item.artName}</Text>
                  <Text style={[styles.cardMeta, { fontFamily: font }]}>
                    {item.versionCount} {item.versionCount === 1 ? 'VERSION' : 'VERSIONS'}
                  </Text>
                  <Text style={[styles.urlText, { fontFamily: font }]} numberOfLines={1}>{url}</Text>
                  <TouchableOpacity style={styles.shareBtn} onPress={() => shareSpot(item)}>
                    <Text style={[styles.shareBtnText, { fontFamily: font }]}>SHARE LINK ↗</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f0f' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  header: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 2 },
  subtitle: { color: '#888', fontSize: 12, fontWeight: '700', letterSpacing: 1, paddingHorizontal: 20, paddingBottom: 12, lineHeight: 18 },
  loadingText: { color: '#888', fontSize: 14, fontWeight: '700', letterSpacing: 1, marginTop: 12 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 },
  emptySubText: { color: '#888', fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  list: { padding: 16, gap: 16 },
  card: { backgroundColor: '#1a1a1a', borderRadius: 16, padding: 16, flexDirection: 'row', gap: 16, borderWidth: 0.5, borderColor: '#2a2a2a', alignItems: 'center' },
  qrWrap: { backgroundColor: '#fff', borderRadius: 12, padding: 6 },
  cardInfo: { flex: 1, gap: 6 },
  artName: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  cardMeta: { color: '#888', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  urlText: { color: '#555', fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  shareBtn: { backgroundColor: GREEN, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, alignSelf: 'flex-start' },
  shareBtnText: { color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
});