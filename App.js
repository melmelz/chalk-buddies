import { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import CameraScreen from './screens/CameraScreen';
import DrawingScreen from './screens/DrawingScreen';
import SpotsScreen from './screens/SpotsScreen';
import TimelineScreen from './screens/TimelineScreen';
import AuthScreen from './screens/AuthScreen';
import QRScreen from './screens/QRScreen';
import { useProximityAlert } from './useProximityAlert';
import { View, ActivityIndicator } from 'react-native';

const Stack = createStackNavigator();

function AppContent({ user }) {
  useProximityAlert();
  return (
    <Stack.Navigator initialRouteName="Camera">
      <Stack.Screen name="Camera" options={{ headerShown: false }}>
        {props => <CameraScreen {...props} user={user} />}
      </Stack.Screen>
      <Stack.Screen name="Drawing" options={{ headerShown: false }}>
        {props => <DrawingScreen {...props} user={user} />}
      </Stack.Screen>
      <Stack.Screen name="Spots" options={{ headerShown: false }}>
        {props => <SpotsScreen {...props} user={user} />}
      </Stack.Screen>
      <Stack.Screen name="Timeline" options={{ headerShown: false }}>
        {props => <TimelineScreen {...props} user={user} />}
      </Stack.Screen>
      <Stack.Screen name="QR" options={{ headerShown: false }}>
        {props => <QRScreen {...props} user={user} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => setUser(u || null));
    return unsub;
  }, []);

  if (user === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0f0f0f', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#729461" size="large" />
      </View>
    );
  }

  if (user === null) {
    return <AuthScreen onAuthSuccess={u => setUser(u)} />;
  }

  return (
    <NavigationContainer>
      <AppContent user={user} />
    </NavigationContainer>
  );
}