import { useState, useRef } from 'react';
import { StyleSheet, View, TouchableOpacity, Image, PanResponder, Dimensions, ScrollView, Text, Alert, Modal, TextInput } from 'react-native';
import Svg, { Path, Polygon, Circle } from 'react-native-svg';
import { useFonts } from 'expo-font';
import * as Location from 'expo-location';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

const { width, height } = Dimensions.get('window');
const GREEN = '#729461';

const COLORS = [
  { hex: '#FFFFFF', name: 'WHITE' },
  { hex: '#F5F5DC', name: 'CREAM' },
  { hex: '#FFFF00', name: 'YELLOW' },
  { hex: '#FFD700', name: 'GOLDENROD' },
  { hex: '#FFA500', name: 'ORANGE' },
  { hex: '#FF6347', name: 'RED ORANGE' },
  { hex: '#FF0000', name: 'RED' },
  { hex: '#FF69B4', name: 'PINK' },
  { hex: '#FF1493', name: 'HOT PINK' },
  { hex: '#C71585', name: 'VIOLET RED' },
  { hex: '#800080', name: 'PURPLE' },
  { hex: '#9370DB', name: 'LAVENDER' },
  { hex: '#0000FF', name: 'BLUE' },
  { hex: '#1E90FF', name: 'SKY BLUE' },
  { hex: '#00BFFF', name: 'CERULEAN' },
  { hex: '#00CED1', name: 'ROBIN EGG' },
  { hex: '#00FF7F', name: 'SPRING GREEN' },
  { hex: '#00C000', name: 'GREEN' },
  { hex: '#729461', name: 'SAGE' },
  { hex: '#228B22', name: 'FOREST' },
  { hex: '#8B4513', name: 'BROWN' },
  { hex: '#D2691E', name: 'MAHOGANY' },
  { hex: '#F4A460', name: 'TAN' },
  { hex: '#808080', name: 'GRAY' },
  { hex: '#1a1a1a', name: 'BLACK' },
];

const BRUSH_SIZES = [4, 8, 14, 22];
const TOOLS = { CHALK: 'chalk', BLEND: 'blend' };

function chalkStrokes(pathD, strokeWidth, isBlend) {
  if (isBlend) {
    return [
      { offset: 0, offsetY: 0, opacity: 0.12, width: strokeWidth * 2.8 },
      { offset: -2, offsetY: 1, opacity: 0.08, width: strokeWidth * 3.2 },
      { offset: 2, offsetY: -1, opacity: 0.08, width: strokeWidth * 2.4 },
    ].map((c, i) => ({ ...c, key: i, d: pathD }));
  }
  return [
    { offset: -2,   offsetY: -1,   opacity: 0.18, width: strokeWidth * 0.55 },
    { offset: -1,   offsetY: 0.5,  opacity: 0.22, width: strokeWidth * 0.40 },
    { offset: 0,    offsetY: 0,    opacity: 0.28, width: strokeWidth * 0.60 },
    { offset: 1,    offsetY: -0.5, opacity: 0.20, width: strokeWidth * 0.35 },
    { offset: 2,    offsetY: 1,    opacity: 0.15, width: strokeWidth * 0.45 },
    { offset: -0.5, offsetY: 1.5,  opacity: 0.12, width: strokeWidth * 0.30 },
    { offset: 1.5,  offsetY: -1,   opacity: 0.10, width: strokeWidth * 0.25 },
  ].map((c, i) => ({ ...c, key: i, d: pathD }));
}

function ChalkStick({ color, selected, onPress }) {
  const isBlack = color.hex === '#1a1a1a';
  const c = color.hex;
  const s = selected;
  const stroke = s ? '#fff' : (isBlack ? '#555' : 'none');
  const sw = s ? 1.5 : 0.5;
  return (
    <TouchableOpacity onPress={onPress} style={styles.crayonWrap}>
      <Svg width={12} height={44} viewBox="0 0 12 44">
        <Path d="M 1 8 Q 1 1 6 1 Q 11 1 11 8" fill={c} stroke={stroke} strokeWidth={sw}/>
        <Path d="M 1 8 L 1 36 L 11 36 L 11 8 Z" fill={c} stroke={stroke} strokeWidth={sw}/>
        <Path d="M 1 36 L 1 40 L 11 40 L 11 36 Z" fill="rgba(255,255,255,0.25)" stroke={stroke} strokeWidth={sw}/>
        <Path d="M 1 40 Q 1 43 6 43 Q 11 43 11 40 Z" fill={c} stroke={stroke} strokeWidth={sw}/>
        <Path d="M 3 4 Q 3 2 5 2 L 5 34 Q 3 34 3 32 Z" fill="rgba(255,255,255,0.15)"/>
      </Svg>
    </TouchableOpacity>
  );
}

function IconCamera() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M20 5h-3.17L15 3H9L7.17 5H4C2.9 5 2 5.9 2 7v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-8 13c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z" fill="#aaa"/>
      <Circle cx="12" cy="15" r="3" fill="#aaa"/>
    </Svg>
  );
}

function IconUndo() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M12.5 8c-2.65 0-5.05 1-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z" fill="#ccc"/>
    </Svg>
  );
}

function IconRedo() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z" fill="#ccc"/>
    </Svg>
  );
}

function IconDelete() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM8 9h8v10H8V9zm7.5-5l-1-1h-5l-1 1H5v2h14V4h-3.5z" fill="#ff5252"/>
    </Svg>
  );
}

function IconSend() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill="#fff"/>
    </Svg>
  );
}

function IconBlend({ active }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" fill={active ? '#fff' : '#aaa'}/>
    </Svg>
  );
}

export default function DrawingScreen({ route, navigation, user }) {
  const { imageUri, existingPaths, spotId } = route.params;
  const [paths, setPaths] = useState(
    existingPaths
      ? existingPaths.map(p => ({ ...p, strokes: chalkStrokes(p.d, p.size, p.isBlend || false) }))
      : []
  );
  const [redoStack, setRedoStack] = useState([]);
  const [currentPath, setCurrentPath] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1]);
  const [tool, setTool] = useState(TOOLS.CHALK);
  const [sending, setSending] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [artName, setArtName] = useState('');
  const currentColor = useRef(COLORS[0].hex);
  const currentBrush = useRef(BRUSH_SIZES[1]);
  const currentTool = useRef(TOOLS.CHALK);

  const [fontsLoaded] = useFonts({
    'Caroni': require('../assets/fonts/Caroni-Regular.otf'),
  });
  const font = fontsLoaded ? 'Caroni' : 'System';
  const isBlend = tool === TOOLS.BLEND;

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      setCurrentPath(`M ${locationX} ${locationY}`);
    },
    onPanResponderMove: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      setCurrentPath(prev => `${prev} L ${locationX} ${locationY}`);
    },
    onPanResponderRelease: () => {
      const blend = currentTool.current === TOOLS.BLEND;
      setPaths(prev => [...prev, {
        d: currentPath,
        color: currentColor.current,
        size: currentBrush.current,
        isBlend: blend,
        strokes: chalkStrokes(currentPath, currentBrush.current, blend),
      }]);
      setRedoStack([]);
      setCurrentPath('');
    },
  });

  const selectColor = (i) => { setColorIndex(i); currentColor.current = COLORS[i].hex; };
  const selectBrush = (s) => { setBrushSize(s); currentBrush.current = s; };
  const selectTool = (t) => { setTool(t); currentTool.current = t; };
  const undo = () => {
    if (paths.length === 0) return;
    const last = paths[paths.length - 1];
    setRedoStack(prev => [...prev, last]);
    setPaths(prev => prev.slice(0, -1));
  };
  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));
    setPaths(prev => [...prev, next]);
  };
  const clear = () => { setRedoStack([]); setPaths([]); };

  const handleSendPress = () => {
    if (paths.length === 0) { Alert.alert('NOTHING TO SEND', 'DRAW SOMETHING FIRST!'); return; }
    setShowNameModal(true);
  };

  const sendToSpot = async () => {
    if (!artName.trim()) { Alert.alert('NAME YOUR ART', 'PLEASE GIVE YOUR ART A NAME'); return; }
    setShowNameModal(false);
    setSending(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { Alert.alert('LOCATION NEEDED', 'PLEASE ALLOW LOCATION ACCESS'); setSending(false); return; }
      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      const pathData = paths.map(p => ({ d: p.d, color: p.color, size: p.size, isBlend: p.isBlend || false }));
      await addDoc(collection(db, 'chalk_spots'), {
        latitude,
        longitude,
        paths: pathData,
        imageUri,
        spotId: spotId || null,
        artName: artName.trim().toUpperCase(),
        username: user?.displayName || null,
        createdAt: new Date().toISOString(),
      });
      Alert.alert('CHALK SPOT SAVED!', `"${artName.toUpperCase()}" HAS BEEN ADDED`, [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      console.error(e);
      Alert.alert('SOMETHING WENT WRONG', 'PLEASE TRY AGAIN');
    } finally {
      setSending(false);
      setArtName('');
    }
  };

  const liveStrokes = chalkStrokes(currentPath, currentBrush.current, isBlend);

  return (
    <View style={styles.container}>
      <Image source={{ uri: imageUri }} style={styles.backgroundImage} />

      <View style={styles.svgContainer} {...panResponder.panHandlers}>
        <Svg height={height} width={width} style={StyleSheet.absoluteFill}>
          {paths.map((p, i) =>
            p.strokes.map((c) => (
              <Path
                key={`${i}-${c.key}`}
                d={c.d}
                stroke={p.isBlend ? 'rgba(255,255,255,0.15)' : p.color}
                strokeWidth={c.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                opacity={c.opacity}
                translateX={c.offset}
                translateY={c.offsetY}
              />
            ))
          )}
          {currentPath ? liveStrokes.map((c, i) => (
            <Path
              key={`live-${i}`}
              d={c.d}
              stroke={isBlend ? 'rgba(255,255,255,0.15)' : currentColor.current}
              strokeWidth={c.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity={c.opacity}
              translateX={c.offset}
              translateY={c.offsetY}
            />
          )) : null}
        </Svg>
      </View>

      <View style={styles.toolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.paletteRow}>
          {COLORS.map((c, i) => (
            <ChalkStick key={c.hex} color={c} selected={colorIndex === i} onPress={() => selectColor(i)} />
          ))}
        </ScrollView>

        <Text style={[styles.colorName, {
          color: COLORS[colorIndex].hex === '#1a1a1a' ? '#888' : COLORS[colorIndex].hex,
          fontFamily: font,
        }]}>
          {COLORS[colorIndex].name}
        </Text>

        <View style={styles.brushRow}>
          {BRUSH_SIZES.map(s => (
            <TouchableOpacity
              key={s}
              onPress={() => selectBrush(s)}
              style={[styles.brushBtn, brushSize === s && styles.brushBtnSelected]}
            >
              <View style={{
                width: s, height: s, borderRadius: s,
                backgroundColor: COLORS[colorIndex].hex,
                opacity: brushSize === s ? 1 : 0.35,
              }} />
            </TouchableOpacity>
          ))}

          <View style={styles.toolDivider} />

          <TouchableOpacity
            style={[styles.toolBtn, tool === TOOLS.CHALK && styles.toolBtnActive]}
            onPress={() => selectTool(TOOLS.CHALK)}
          >
            <Text style={[styles.toolBtnText, { fontFamily: font, color: tool === TOOLS.CHALK ? '#fff' : '#888' }]}>CHALK</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolBtn, tool === TOOLS.BLEND && styles.toolBtnActive]}
            onPress={() => selectTool(TOOLS.BLEND)}
          >
            <IconBlend active={tool === TOOLS.BLEND} />
          </TouchableOpacity>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
            <IconCamera />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={undo}>
            <IconUndo />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={redo}>
            <IconRedo />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={clear}>
            <IconDelete />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, styles.iconBtnPrimary, sending && styles.iconBtnDisabled]}
            onPress={handleSendPress}
            disabled={sending}
          >
            <IconSend />
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={showNameModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, { fontFamily: font }]}>NAME YOUR ART</Text>
            <TextInput
              style={[styles.modalInput, { fontFamily: font }]}
              placeholder="E.G. SUNSET DREAMS"
              placeholderTextColor="#555"
              value={artName}
              onChangeText={setArtName}
              autoFocus
              autoCapitalize="characters"
              maxLength={30}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => { setShowNameModal(false); setArtName(''); }}>
                <Text style={[styles.modalBtnText, { fontFamily: font, color: '#888' }]}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSend} onPress={sendToSpot}>
                <Text style={[styles.modalBtnText, { fontFamily: font }]}>SEND</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  backgroundImage: { ...StyleSheet.absoluteFillObject, width, height },
  svgContainer: { flex: 1 },
  toolbar: { backgroundColor: '#0f0f0f', paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: '#1e1e1e' },
  paletteRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, gap: 4, marginBottom: 8 },
  crayonWrap: { alignItems: 'center', padding: 2 },
  colorName: { textAlign: 'center', fontSize: 20, fontWeight: '700', letterSpacing: 1, marginBottom: 10 },
  brushRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginBottom: 14, paddingHorizontal: 12 },
  brushBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  brushBtnSelected: { borderColor: '#fff', backgroundColor: '#1e1e1e' },
  toolDivider: { width: 1, height: 24, backgroundColor: '#333', marginHorizontal: 4 },
  toolBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  toolBtnActive: { backgroundColor: GREEN },
  toolBtnText: { fontSize: 14, fontWeight: '700' },
  btnRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 16 },
  iconBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#1e1e1e', alignItems: 'center', justifyContent: 'center' },
  iconBtnPrimary: { backgroundColor: GREEN },
  iconBtnDisabled: { opacity: 0.5 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  modalCard: { backgroundColor: '#1a1a1a', borderRadius: 20, padding: 24, width: '80%', gap: 16, borderWidth: 1, borderColor: '#2a2a2a' },
  modalTitle: { color: '#fff', fontSize: 22, fontWeight: '700', textAlign: 'center', letterSpacing: 2 },
  modalInput: { backgroundColor: '#2a2a2a', borderRadius: 12, padding: 14, color: '#fff', fontSize: 18, fontWeight: '700', borderWidth: 0.5, borderColor: '#444', letterSpacing: 1 },
  modalBtns: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  modalBtnCancel: { flex: 1, backgroundColor: '#2a2a2a', borderRadius: 12, padding: 12, alignItems: 'center' },
  modalBtnSend: { flex: 1, backgroundColor: GREEN, borderRadius: 12, padding: 12, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 },
});