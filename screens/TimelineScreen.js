import { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator, Dimensions, Image, ScrollView, Modal, TextInput, Animated } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { collection, getDocs, query, orderBy, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useFonts } from 'expo-font';

const { width, height } = Dimensions.get('window');
const CARD_WIDTH = width - 48;
const CARD_HEIGHT = CARD_WIDTH * 0.75;
const GREEN = '#729461';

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

function BackArrow() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" fill={GREEN}/>
    </Svg>
  );
}

function SpotPreview({ imageUri, paths, previewWidth, previewHeight }) {
  return (
    <View style={{ width: previewWidth, height: previewHeight, backgroundColor: '#222', borderRadius: 12, overflow: 'hidden' }}>
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={{ width: previewWidth, height: previewHeight }} resizeMode="cover" />
      ) : (
        <View style={{ width: previewWidth, height: previewHeight, backgroundColor: '#222' }} />
      )}
      <Svg style={StyleSheet.absoluteFill} width={previewWidth} height={previewHeight} viewBox={`0 0 ${width} ${height}`}>
        {(paths || []).map((p, i) => (
          <Path key={i} d={p.d} stroke={p.color} strokeWidth={Math.max(p.size * 0.5, 1.5)} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.9}/>
        ))}
      </Svg>
    </View>
  );
}

function SortModal({ visible, current, onSelect, onClose, font }) {
  const options = [
    { key: 'time_desc', label: 'TIME', arrow: '↓', sub: 'Newest first' },
    { key: 'time_asc', label: 'TIME', arrow: '↑', sub: 'Oldest first' },
    { key: 'collab_desc', label: 'COLLAB', arrow: '↓', sub: 'Most layers first' },
    { key: 'collab_asc', label: 'COLLAB', arrow: '↑', sub: 'Least layers first' },
    { key: 'name_az', label: 'A–Z', arrow: '', sub: 'Alphabetical' },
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

function TimelineSlider({ spot, font, onClose, user, favorites, onToggleFavorite }) {
  const [index, setIndex] = useState(spot.allVersions.length - 1);
  const current = spot.allVersions[index];
  const previewWidth = width - 48;
  const previewHeight = previewWidth * 0.75;

  return (
    <View style={styles.sliderContainer}>
      <View style={styles.sliderHeader}>
        <TouchableOpacity onPress={onClose} style={styles.backBtn}>
          <BackArrow />
        </TouchableOpacity>
        <Text style={[styles.sliderTitle, { fontFamily: font }]} numberOfLines={1}>
          {current.artName || 'UNTITLED'}
        </Text>
        {user && (
          <TouchableOpacity onPress={() => onToggleFavorite(spot.key)} style={styles.starBtn}>
            <IconStar filled={!!favorites[spot.key]} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.sliderContent}>
        <SpotPreview imageUri={current.imageUri} paths={current.paths} previewWidth={previewWidth} previewHeight={previewHeight} />
        <View style={styles.versionInfo}>
          <Text style={[styles.versionName, { fontFamily: font }]}>{current.artName || `VERSION ${index + 1}`}</Text>
          {current.username && (
            <Text style={[styles.versionUser, { fontFamily: font }]}>BY {current.username.toUpperCase()}</Text>
          )}
          <Text style={[styles.versionDate, { fontFamily: font }]}>{current.date}</Text>
          <Text style={[styles.versionCount, { fontFamily: font }]}>{index + 1} OF {spot.allVersions.length}</Text>
        </View>
        <View style={styles.sliderTrack}>
          <TouchableOpacity style={[styles.sliderArrow, index === 0 && styles.sliderArrowDisabled]} onPress={() => setIndex(i => Math.max(0, i - 1))} disabled={index === 0}>
            <Text style={[styles.sliderArrowText, { fontFamily: font }]}>‹ OLDER</Text>
          </TouchableOpacity>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dotsRow}>
            {spot.allVersions.map((_, i) => (
              <TouchableOpacity key={i} onPress={() => setIndex(i)}>
                <View style={[styles.dot, i === index && styles.dotActive]} />
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={[styles.sliderArrow, index === spot.allVersions.length - 1 && styles.sliderArrowDisabled]} onPress={() => setIndex(i => Math.min(spot.allVersions.length - 1, i + 1))} disabled={index === spot.allVersions.length - 1}>
            <Text style={[styles.sliderArrowText, { fontFamily: font }]}>NEWER ›</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

export default function TimelineScreen({ navigation, user }) {
  const [spots, setSpots] = useState([]);
  const [sorted, setSorted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('time_desc');
  const [showSort, setShowSort] = useState(false);
  const [selectedSpot, setSelectedSpot] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState({});
  const searchWidth = useRef(new Animated.Value(0)).current;
  const searchRef = useRef(null);
  const [fontsLoaded] = useFonts({ 'Caroni': require('../assets/fonts/Caroni-Regular.otf') });
  const font = fontsLoaded ? 'Caroni' : 'System';

  useEffect(() => { loadTimeline(); }, []);
  useEffect(() => { if (user) loadFavorites(); }, [user]);

  useEffect(() => {
    let s = [...spots];
    if (sortBy === 'time_desc') s.sort((a, b) => new Date(b.latestCreatedAt) - new Date(a.latestCreatedAt));
    else if (sortBy === 'time_asc') s.sort((a, b) => new Date(a.latestCreatedAt) - new Date(b.latestCreatedAt));
    else if (sortBy === 'collab_desc') s.sort((a, b) => b.versionCount - a.versionCount);
    else if (sortBy === 'collab_asc') s.sort((a, b) => a.versionCount - b.versionCount);
    else if (sortBy === 'name_az') s.sort((a, b) => a.artName.localeCompare(b.artName));
    if (searchQuery.trim()) s = s.filter(spot => spot.artName.toLowerCase().includes(searchQuery.toLowerCase()));
    setSorted(s);
  }, [sortBy, spots, searchQuery]);

  const sortLabel = {
    time_desc: 'TIME ↓', time_asc: 'TIME ↑',
    collab_desc: 'COLLAB ↓', collab_asc: 'COLLAB ↑', name_az: 'A–Z',
  }[sortBy] || 'TIME ↓';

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

  const loadTimeline = async () => {
    try {
      const snapshot = await getDocs(query(collection(db, 'chalk_spots'), orderBy('createdAt', 'asc')));
      const all = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const grouped = {};
      all.forEach(entry => {
        const key = entry.spotId || entry.id;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push({
          id: entry.id, paths: entry.paths, imageUri: entry.imageUri,
          artName: entry.artName || 'UNTITLED', username: entry.username || null,
          date: new Date(entry.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase(),
          createdAt: entry.createdAt,
        });
      });
      const spotList = Object.values(grouped).map(versions => {
        const latest = versions[versions.length - 1];
        return {
          key: versions[0].id, latestImageUri: latest.imageUri, latestPaths: latest.paths,
          artName: latest.artName, latestDate: latest.date, latestCreatedAt: latest.createdAt,
          latestUsername: latest.username, versionCount: versions.length, allVersions: versions,
        };
      });
      setSpots(spotList);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={GREEN} />
        <Text style={[styles.loadingText, { fontFamily: font }]}>LOADING TIMELINE...</Text>
      </View>
    );
  }

  if (selectedSpot) {
    return (
      <TimelineSlider
        spot={selectedSpot} font={font}
        onClose={() => setSelectedSpot(null)}
        user={user} favorites={favorites}
        onToggleFavorite={toggleFavorite}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        {!searchOpen && (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <BackArrow />
          </TouchableOpacity>
        )}
        {!searchOpen && <Text style={[styles.header, { fontFamily: font }]}>CHALK TIMELINE</Text>}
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
            <IconFilter active={sortBy !== 'time_desc'} />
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
          <Text style={[styles.emptyText, { fontFamily: font }]}>{searchQuery ? 'NO RESULTS FOUND' : 'NO SPOTS YET'}</Text>
          <Text style={[styles.emptySubText, { fontFamily: font }]}>{searchQuery ? 'TRY A DIFFERENT NAME' : 'SEND YOUR FIRST CHALK ART!'}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {sorted.map(spot => (
            <TouchableOpacity key={spot.key} style={styles.card} onPress={() => setSelectedSpot(spot)} activeOpacity={0.85}>
              <SpotPreview imageUri={spot.latestImageUri} paths={spot.latestPaths} previewWidth={CARD_WIDTH} previewHeight={CARD_HEIGHT} />
              <View style={styles.cardInfo}>
                <View style={styles.cardLeft}>
                  <Text style={[styles.artName, { fontFamily: font }]}>{spot.artName}</Text>
                  {spot.latestUsername && (
                    <Text style={[styles.contributor, { fontFamily: font }]}>BY {spot.latestUsername.toUpperCase()}</Text>
                  )}
                  <Text style={[styles.cardMeta, { fontFamily: font }]}>
                    {spot.versionCount} {spot.versionCount === 1 ? 'VERSION' : 'VERSIONS'} · {spot.latestDate}
                  </Text>
                </View>
                <View style={styles.cardRight}>
                  {user && (
                    <TouchableOpacity onPress={() => toggleFavorite(spot.key)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <IconStar filled={!!favorites[spot.key]} />
                    </TouchableOpacity>
                  )}
                  <Text style={[styles.tapLabel, { fontFamily: font }]}>VIEW ›</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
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
  starBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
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
  list: { padding: 24, gap: 24 },
  card: { backgroundColor: '#1a1a1a', borderRadius: 16, overflow: 'hidden', borderWidth: 0.5, borderColor: '#2a2a2a' },
  cardInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  cardLeft: { gap: 3, flex: 1 },
  artName: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 2 },
  contributor: { color: GREEN, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  cardMeta: { color: '#888', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  tapLabel: { color: GREEN, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  sliderContainer: { flex: 1, backgroundColor: '#0f0f0f' },
  sliderHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 60, paddingBottom: 16 },
  sliderTitle: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 2, flex: 1, textAlign: 'center' },
  sliderContent: { padding: 24, gap: 20, alignItems: 'center' },
  versionInfo: { alignItems: 'center', gap: 4, width: '100%' },
  versionName: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 2 },
  versionUser: { color: GREEN, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  versionDate: { color: '#888', fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  versionCount: { color: '#555', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  sliderTrack: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginTop: 8 },
  sliderArrow: { paddingVertical: 8, paddingHorizontal: 4 },
  sliderArrowDisabled: { opacity: 0.25 },
  sliderArrowText: { color: GREEN, fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  dotsRow: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2a2a2a' },
  dotActive: { backgroundColor: GREEN, width: 10, height: 10, borderRadius: 5 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#1a1a1a', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 4, borderWidth: 0.5, borderColor: '#2a2a2a' },
  modalTitle: { color: '#888', fontSize: 12, fontWeight: '700', letterSpacing: 2, marginBottom: 12 },
  sortGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sortChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#2a2a2a', borderWidth: 0.5, borderColor: '#333', alignItems: 'center', minWidth: '30%', flex: 1 },
  sortChipActive: { backgroundColor: GREEN, borderColor: GREEN },
  sortChipText: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  sortChipSub: { color: '#888', fontSize: 9, fontWeight: '700', letterSpacing: 0.5, marginTop: 2, textAlign: 'center' },
});