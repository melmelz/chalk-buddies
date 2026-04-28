import { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, FlatList, TouchableOpacity, ActivityIndicator, Dimensions, Image, Modal, TextInput, Animated } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Location from 'expo-location';
import { collection, getDocs, query, orderBy, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useFonts } from 'expo-font';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 32;
const CARD_HEIGHT = CARD_WIDTH * 0.65;
const GREEN = '#729461';

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const p1 = lat1 * Math.PI / 180;
  const p2 = lat2 * Math.PI / 180;
  const dp = (lat2 - lat1) * Math.PI / 180;
  const dl = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dp/2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function IconFilter({ active }) {
  return (
    <Svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <Path d="M4.25 5.61C6.27 8.2 10 13 10 13v6c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-6s3.72-4.8 5.74-7.39A.998.998 0 0 0 18.95 4H5.04a1 1 0 0 0-.79 1.61z" fill={active ? GREEN : '#aaa'}/>
    </Svg>
  );
}

function IconSearch({ active }) {
  return (
    <Svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <Path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" fill={active ? GREEN : '#aaa'}/>
    </Svg>
  );
}

function IconStar({ filled }) {
  return (
    <Svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <Path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill={filled ? GREEN : 'none'} stroke={GREEN} strokeWidth="1.5"/>
    </Svg>
  );
}

function SpotPreview({ imageUri, paths }) {
  return (
    <View style={styles.previewContainer}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
      ) : (
        <View style={styles.previewImageFallback} />
      )}
      <Svg style={StyleSheet.absoluteFill} width={CARD_WIDTH} height={CARD_HEIGHT} viewBox={`0 0 ${width} ${Dimensions.get('window').height}`}>
        {(paths || []).map((p, i) => (
          <Path key={i} d={p.d} stroke={p.color} strokeWidth={Math.max(p.size * 0.5, 1.5)} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.9}/>
        ))}
      </Svg>
    </View>
  );
}

function SortModal({ visible, current, onSelect, onClose, font }) {
  const options = [
    { key: 'distance_asc', label: 'DISTANCE', arrow: '↑', sub: 'Nearest first' },
    { key: 'distance_desc', label: 'DISTANCE', arrow: '↓', sub: 'Furthest first' },
    { key: 'time_asc', label: 'TIME', arrow: '↑', sub: 'Oldest first' },
    { key: 'time_desc', label: 'TIME', arrow: '↓', sub: 'Newest first' },
    { key: 'collab_asc', label: 'COLLAB', arrow: '↑', sub: 'Least layers first' },
    { key: 'name_az', label: 'A–Z', arrow: '', sub: 'Alphabetical by name' },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide">
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.modalCard}>
          <Text style={[styles.modalTitle, { fontFamily: font }]}>SORT BY</Text>
          <View style={styles.sortGrid}>
            {options.map(opt => (
              <TouchableOpacity key={opt.key} style={[styles.sortChip, current === opt.key && styles.sortChipActive]} onPress={() => { onSelect(opt.key); onClose(); }}>
                <Text style={[styles.sortChipText, { fontFamily: font, color: current === opt.key ? '#fff' : '#aaa' }]}>{opt.label}{opt.arrow ? ` ${opt.arrow}` : ''}</Text>
                <Text style={[styles.sortChipSub, { fontFamily: font }]}>{opt.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export default function SpotsScreen({ navigation, user }) {
  const [spots, setSpots] = useState([]);
  const [sorted, setSorted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('distance_asc');
  const [showSort, setShowSort] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState({});
  const searchWidth = useRef(new Animated.Value(0)).current;
  const searchRef = useRef(null);
  const [fontsLoaded] = useFonts({ 'Caroni': require('../assets/fonts/Caroni-Regular.otf') });
  const font = fontsLoaded ? 'Caroni' : 'System';

  useEffect(() => { loadSpots(); }, []);

  useEffect(() => {
    if (user) loadFavorites();
  }, [user]);

  useEffect(() => {
    let s = [...spots];
    if (sortBy === 'distance_asc') s.sort((a, b) => a.distance - b.distance);
    else if (sortBy === 'distance_desc') s.sort((a, b) => b.distance - a.distance);
    else if (sortBy === 'time_asc') s.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (sortBy === 'time_desc') s.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sortBy === 'collab_asc') s.sort((a, b) => a.versionCount - b.versionCount);
    else if (sortBy === 'name_az') s.sort((a, b) => a.artName.localeCompare(b.artName));
    if (searchQuery.trim()) s = s.filter(spot => spot.artName.toLowerCase().includes(searchQuery.toLowerCase()));
    setSorted(s);
  }, [sortBy, spots, searchQuery]);

  const sortLabel = {
    distance_asc: 'DISTANCE ↑', distance_desc: 'DISTANCE ↓',
    time_asc: 'TIME ↑', time_desc: 'TIME ↓',
    collab_asc: 'COLLAB ↑', name_az: 'A–Z',
  }[sortBy] || 'DISTANCE ↑';

  const loadFavorites = async () => {
    if (!user) return;
    try {
      const snap = await getDocs(collection(db, 'users', user.uid, 'favorites'));
      const favMap = {};
      snap.docs.forEach(d => { favMap[d.id] = true; });
      setFavorites(favMap);
    } catch (e) { console.error(e); }
  };

  const toggleFavorite = async (spotKey) => {
    if (!user) return;
    const ref = doc(db, 'users', user.uid, 'favorites', spotKey);
    if (favorites[spotKey]) {
      await deleteDoc(ref);
      setFavorites(prev => { const n = { ...prev }; delete n[spotKey]; return n; });
    } else {
      await setDoc(ref, { savedAt: new Date().toISOString() });
      setFavorites(prev => ({ ...prev, [spotKey]: true }));
    }
  };

  const toggleSearch = () => {
    if (searchOpen) {
      Animated.timing(searchWidth, { toValue: 0, duration: 250, useNativeDriver: false }).start(() => { setSearchOpen(false); setSearchQuery(''); });
    } else {
      setSearchOpen(true);
      Animated.timing(searchWidth, { toValue: width - 160, duration: 250, useNativeDriver: false }).start(() => searchRef.current?.focus());
    }
  };

  const loadSpots = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLoading(false); return; }
      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      const snapshot = await getDocs(query(collection(db, 'chalk_spots'), orderBy('createdAt', 'asc')));
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const grouped = {};
      all.forEach(entry => {
        const key = entry.spotId || entry.id;
        if (!grouped[key]) grouped[key] = { key, versions: [] };
        grouped[key].versions.push(entry);
      });
      const spotList = Object.values(grouped).map(group => {
        const latest = group.versions[group.versions.length - 1];
        const distance = getDistance(latitude, longitude, latest.latitude, latest.longitude);
        return {
          key: group.key, id: latest.id, imageUri: latest.imageUri,
          paths: latest.paths, artName: latest.artName || 'UNTITLED',
          createdAt: latest.createdAt, latitude: latest.latitude,
          longitude: latest.longitude, distance, versionCount: group.versions.length,
          contributor: latest.username || null,
        };
      }).filter(s => s.distance < 5000);
      setSpots(spotList);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const openSpot = (spot) => {
    navigation.navigate('Drawing', { imageUri: spot.imageUri, existingPaths: spot.paths, spotId: spot.key });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={GREEN} />
        <Text style={[styles.loadingText, { fontFamily: font }]}>FINDING NEARBY SPOTS...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        {!searchOpen && (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" fill={GREEN}/>
            </Svg>
          </TouchableOpacity>
        )}
        {!searchOpen && <Text style={[styles.header, { fontFamily: font }]}>NEARBY SPOTS</Text>}
        <View style={styles.headerRight}>
          {searchOpen && (
            <Animated.View style={[styles.searchInputWrap, { width: searchWidth }]}>
              <TextInput ref={searchRef} style={[styles.searchInput, { fontFamily: font }]} placeholder="SEARCH BY NAME..." placeholderTextColor="#555" value={searchQuery} onChangeText={setSearchQuery} autoCapitalize="characters"/>
            </Animated.View>
          )}
          <TouchableOpacity onPress={toggleSearch} style={styles.iconBtn}>
            <IconSearch active={searchOpen || searchQuery.length > 0} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowSort(true)} style={styles.iconBtn}>
            <IconFilter active={sortBy !== 'distance_asc'} />
          </TouchableOpacity>
        </View>
      </View>

      {!searchOpen && (
        <TouchableOpacity style={styles.sortBar} onPress={() => setShowSort(true)}>
          <Text style={[styles.sortBarText, { fontFamily: font }]}>{sortLabel}</Text>
          <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M7 10l5 5 5-5z" fill={GREEN}/></Svg>
        </TouchableOpacity>
      )}

      {sorted.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, { fontFamily: font }]}>{searchQuery ? 'NO RESULTS FOUND' : 'NO SPOTS NEARBY'}</Text>
          <Text style={[styles.emptySubText, { fontFamily: font }]}>{searchQuery ? 'TRY A DIFFERENT NAME' : 'BE THE FIRST TO CREATE ONE!'}</Text>
        </View>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={item => item.key}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => openSpot(item)} activeOpacity={0.85}>
              <SpotPreview imageUri={item.imageUri} paths={item.paths} />
              <View style={styles.cardInfo}>
                <View style={styles.cardLeft}>
                  <Text style={[styles.artName, { fontFamily: font }]}>{item.artName}</Text>
                  {item.contributor && (
                    <Text style={[styles.contributor, { fontFamily: font }]}>BY {item.contributor.toUpperCase()}</Text>
                  )}
                  <Text style={[styles.cardMeta, { fontFamily: font }]}>
                    {item.versionCount} {item.versionCount === 1 ? 'VERSION' : 'VERSIONS'}{' · '}{new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.cardRight}>
                  <Text style={[styles.distance, { fontFamily: font }]}>
                    {item.distance < 1000 ? `${Math.round(item.distance)}M` : `${(item.distance / 1000).toFixed(1)}KM`}
                  </Text>
                  {user && (
                    <TouchableOpacity onPress={() => toggleFavorite(item.key)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <IconStar filled={!!favorites[item.key]} />
                    </TouchableOpacity>
                  )}
                  <Text style={[styles.addLabel, { fontFamily: font }]}>TAP TO ADD</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <SortModal visible={showSort} current={sortBy} onSelect={setSortBy} onClose={() => setShowSort(false)} font={font} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f0f' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  header: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 2, flex: 1, textAlign: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  searchInputWrap: { overflow: 'hidden' },
  searchInput: { backgroundColor: '#1a1a1a', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1, borderWidth: 0.5, borderColor: '#333', height: 36 },
  sortBar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, marginHorizontal: 16, marginBottom: 8, backgroundColor: '#1a1a1a', borderRadius: 10, borderWidth: 0.5, borderColor: '#2a2a2a' },
  sortBarText: { color: GREEN, fontSize: 12, fontWeight: '700', letterSpacing: 1, flex: 1 },
  loadingText: { color: '#888', fontSize: 14, fontWeight: '700', letterSpacing: 1, marginTop: 12 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 },
  emptySubText: { color: '#888', fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  list: { padding: 16, gap: 20 },
  card: { backgroundColor: '#1a1a1a', borderRadius: 16, overflow: 'hidden', borderWidth: 0.5, borderColor: '#2a2a2a' },
  previewContainer: { width: CARD_WIDTH, height: CARD_HEIGHT, backgroundColor: '#222', overflow: 'hidden' },
  previewImage: { width: CARD_WIDTH, height: CARD_HEIGHT },
  previewImageFallback: { width: CARD_WIDTH, height: CARD_HEIGHT, backgroundColor: '#222' },
  cardInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  cardLeft: { gap: 3, flex: 1 },
  artName: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 2 },
  contributor: { color: GREEN, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  cardMeta: { color: '#888', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  distance: { color: GREEN, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  addLabel: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 4, borderWidth: 0.5, borderColor: '#2a2a2a' },
  modalTitle: { color: '#888', fontSize: 12, fontWeight: '700', letterSpacing: 2, marginBottom: 12 },
  sortGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sortChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#2a2a2a', borderWidth: 0.5, borderColor: '#333', alignItems: 'center', minWidth: '30%', flex: 1 },
  sortChipActive: { backgroundColor: GREEN, borderColor: GREEN },
  sortChipText: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  sortChipSub: { color: '#888', fontSize: 9, fontWeight: '700', letterSpacing: 0.5, marginTop: 2, textAlign: 'center' },
});