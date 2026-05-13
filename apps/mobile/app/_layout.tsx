import '../global.css';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { View, ActivityIndicator } from 'react-native';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Cairo_400Regular, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { LocaleProvider, useLocale } from '@/lib/i18n/LocaleProvider';
import { AuthProvider, useAuth } from '@/lib/auth/context';
import { ToastProvider } from '@/components/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Cairo_400Regular,
    Cairo_700Bold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ToastProvider>
          <LocaleProvider>
            <AuthProvider>
              <Bootstrapped fontsLoaded={fontsLoaded} />
            </AuthProvider>
          </LocaleProvider>
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Bootstrapped({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { ready } = useLocale();
  const { status } = useAuth();
  const allReady = fontsLoaded && ready && status !== 'bootstrapping';

  useEffect(() => {
    if (allReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [allReady]);

  if (!allReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F766E' }}>
        {/* Splash background is dark teal — use light status bar icons here. */}
        <StatusBar style="light" backgroundColor="#0F766E" />
        <ActivityIndicator color="#FFFFFF" size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F8FAFC' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
      </Stack>
    </>
  );
}
