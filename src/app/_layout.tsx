import { Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Gate } from '@/lib/gate';
import { go } from '@/lib/routes';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Tab roots switch without a slide, like a tab bar. Everything else slides in. */
const ROOTS = ['index', 'squad', 'glow', 'brain', 'stash'];

function Nav() {
  const { c, dark } = useTheme();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={({ route }) => ({ headerShown: false, contentStyle: { backgroundColor: c.paper }, animation: ROOTS.includes(route.name) ? 'none' : 'default' })} />
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // A tapped notification opens the screen named in its data, e.g. { to: 'ManifestSession' }.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const to = r.notification.request.content.data?.to;
      if (typeof to === 'string') go(to);
    });
    return () => sub.remove();
  }, []);

  if (!loaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Gate>
            <Nav />
          </Gate>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
