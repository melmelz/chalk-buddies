import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyDYzV3NuHNzjf9kdAP96d52I64nZ8XmvZE",
  authDomain: "chalk-buddies.firebaseapp.com",
  projectId: "chalk-buddies",
  storageBucket: "chalk-buddies.firebasestorage.app",
  messagingSenderId: "748313368770",
  appId: "1:748313368770:web:ad070e0995c6188ff9c35b"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});