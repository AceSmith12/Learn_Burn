// app/_layout.js - FIXED
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase.config';

export default function Layout() {
  const [initializing, setInitializing] = useState(true);
  
  useEffect(() => {
    // Check auth state before mounting
    const unsubscribe = onAuthStateChanged(auth, () => {
      if (initializing) setInitializing(false);
    });
    
    return unsubscribe;
  }, []);

  if (initializing) {
    return null; // Or a loading screen
  }

  return (
    <Stack 
      screenOptions={{ 
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen 
        name="login" 
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="signup"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="profile"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
}