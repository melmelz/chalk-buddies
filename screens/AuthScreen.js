import { useState } from 'react';
import {
  StyleSheet, View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Image
} from 'react-native';
import { useFonts } from 'expo-font';
import Svg, { Path } from 'react-native-svg';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../firebase';

const GREEN = '#729461';

function IconEmail() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" fill="#888"/>
    </Svg>
  );
}

function IconLock() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" fill="#888"/>
    </Svg>
  );
}

function IconUser() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="#888"/>
    </Svg>
  );
}

function GoogleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </Svg>
  );
}

export default function AuthScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);

  const [fontsLoaded] = useFonts({
    'Caroni': require('../assets/fonts/Caroni-Regular.otf'),
  });
  const font = fontsLoaded ? 'Caroni' : 'System';

  const handleEmailAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('MISSING FIELDS', 'PLEASE FILL IN ALL FIELDS');
      return;
    }
    if (mode === 'signup' && !username.trim()) {
      Alert.alert('MISSING USERNAME', 'PLEASE ENTER A USERNAME');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: username.trim() });
        onAuthSuccess(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        onAuthSuccess(cred.user);
      }
    } catch (e) {
      const msg = e.code === 'auth/wrong-password' ? 'INCORRECT PASSWORD'
        : e.code === 'auth/user-not-found' ? 'NO ACCOUNT WITH THAT EMAIL'
        : e.code === 'auth/email-already-in-use' ? 'EMAIL ALREADY IN USE'
        : e.code === 'auth/weak-password' ? 'PASSWORD MUST BE AT LEAST 6 CHARACTERS'
        : e.code === 'auth/invalid-email' ? 'INVALID EMAIL ADDRESS'
        : 'SOMETHING WENT WRONG, PLEASE TRY AGAIN';
      Alert.alert('ERROR', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>

        <View style={styles.logoArea}>
          <Image
            source={require('../assets/images/chalk_logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={[styles.tagline, { fontFamily: font }]}>
            {mode === 'login' ? 'WELCOME BACK' : 'JOIN THE COMMUNITY'}
          </Text>
        </View>

        <View style={styles.form}>
          {mode === 'signup' && (
            <View style={styles.inputWrap}>
              <IconUser />
              <TextInput
                style={[styles.input, { fontFamily: font }]}
                placeholder="USERNAME"
                placeholderTextColor="#555"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>
          )}

          <View style={styles.inputWrap}>
            <IconEmail />
            <TextInput
              style={[styles.input, { fontFamily: font }]}
              placeholder="EMAIL"
              placeholderTextColor="#555"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputWrap}>
            <IconLock />
            <TextInput
              style={[styles.input, { fontFamily: font }]}
              placeholder="PASSWORD"
              placeholderTextColor="#555"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && { opacity: 0.6 }]}
            onPress={handleEmailAuth}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={[styles.primaryBtnText, { fontFamily: font }]}>
                  {mode === 'login' ? 'LOG IN' : 'SIGN UP'}
                </Text>
            }
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={[styles.dividerText, { fontFamily: font }]}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.googleBtn}
            onPress={() => Alert.alert('GOOGLE SIGN IN', 'GOOGLE SIGN-IN REQUIRES A DEVELOPMENT BUILD. USE EMAIL FOR NOW!')}
          >
            <GoogleIcon />
            <Text style={[styles.googleBtnText, { fontFamily: font }]}>CONTINUE WITH GOOGLE</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.switchRow}>
          <Text style={[styles.switchText, { fontFamily: font }]}>
            {mode === 'login' ? "DON'T HAVE AN ACCOUNT? " : 'ALREADY HAVE AN ACCOUNT? '}
          </Text>
          <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            <Text style={[styles.switchLink, { fontFamily: font }]}>
              {mode === 'login' ? 'SIGN UP' : 'LOG IN'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() =>
  onAuthSuccess({
    uid: 'guest',
    isGuest: true,
  })
} style={styles.skipBtn}>
          <Text style={[styles.skipText, { fontFamily: font }]}>SKIP FOR NOW</Text>
        </TouchableOpacity>

      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f0f' },
  inner: { flex: 1, padding: 28, justifyContent: 'center', gap: 0 },
  logoArea: { alignItems: 'center', marginBottom: 36, gap: 12 },
  logo: { width: 260, height: 160 },
  tagline: { color: '#888', fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  form: { gap: 12, marginBottom: 24 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a1a', borderRadius: 14, paddingHorizontal: 14, gap: 10, borderWidth: 0.5, borderColor: '#2a2a2a' },
  input: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '700', paddingVertical: 14, letterSpacing: 1 },
  primaryBtn: { backgroundColor: GREEN, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 2 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 },
  dividerLine: { flex: 1, height: 0.5, backgroundColor: '#2a2a2a' },
  dividerText: { color: '#555', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#1a1a1a', borderRadius: 14, paddingVertical: 14, borderWidth: 0.5, borderColor: '#2a2a2a' },
  googleBtnText: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 1 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 16 },
  switchText: { color: '#555', fontSize: 13, fontWeight: '700' },
  switchLink: { color: GREEN, fontSize: 13, fontWeight: '700' },
  skipBtn: { alignItems: 'center', paddingVertical: 8 },
  skipText: { color: '#444', fontSize: 13, fontWeight: '700', letterSpacing: 1 },
});