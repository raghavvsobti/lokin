import { Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import '@/features';
import { router, Stack, useGlobalSearchParams, useNavigationContainerRef, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDiscover } from '@/features/discover/store';
import { Launcher } from '@/features/quick/Launcher';
import { ShareIn } from '@/features/share/ShareIn';
import { LevelUp } from '@/features/spark/LevelUp';
import { SparkPop } from '@/features/spark/SparkPop';
import { launchOnce } from '@/features/shell/launch';
import { LockEmergency } from '@/features/shell/LockEmergency';
import { Gate } from '@/lib/gate';
import { bootDemo } from '@/lib/demo';
import { startNotify } from '@/lib/notify';
import { listFallback, setNavReader } from '@/lib/routes';
import { startShotTour } from '@/lib/shotTour';
import { checkSession, cloudConfigured, loadCloud, sessionLost, startCloudSync } from '@/lib/cloud';
import { AppTheme } from '@/features/shell/AppTheme';
import { useTheme } from '@/theme';
import { T, toast, ToastHost } from '@/ui';
import { registry } from '@/lib/registry';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Web only: text boxes keep the app's look when focused (no thick browser outline). The card
// around each field shows where you are typing, as on the phone.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('betterish-web-css')) {
  const el = document.createElement('style');
  el.id = 'betterish-web-css';
  el.textContent = 'input:focus,textarea:focus{outline:none}';
  document.head.appendChild(el);
}

/** Tab roots cross-fade, like a tab bar. Everything else slides in from the right. */
const ROOTS = ['index', 'squad', 'glow', 'brain', 'stash', 'more'];

/** A detail screen opened by a link without an item goes to its list, like `go()` does in the app. */
function ListFallback() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  useEffect(() => {
    const to = listFallback(pathname, params);
    if (to) router.replace(to as never);
  }, [pathname, params]);
  return null;
}

/** Remembers which places a person has opened, for the shortcuts row and the daily tip. */
function Opened() {
  const pathname = usePathname();
  useEffect(() => {
    const name = pathname.replace(/^\//, '').split('/')[0] ?? '';
    if (name) useDiscover.getState().markOpened(name);
  }, [pathname]);
  return null;
}

function Nav() {
  const { c, dark, theme } = useTheme();
  // Tabs look through the open screens to return to their page instead of opening a second copy.
  const nav = useNavigationContainerRef();
  useEffect(() => {
    setNavReader(() => (nav.isReady() ? nav.getRootState() : undefined) as ReturnType<Parameters<typeof setNavReader>[0] & object>);
    return () => setNavReader(null);
  }, [nav]);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ListFallback />
      <Opened />
      <Launcher />
      <ShareIn />
      {/* A new theme remounts the screens so each one reads the new colours. */}
      <Stack key={theme} screenOptions={({ route }) => ({ headerShown: false, contentStyle: { backgroundColor: c.paper }, animation: ROOTS.includes(route.name) ? 'fade' : 'slide_from_right', animationDuration: ROOTS.includes(route.name) ? 160 : 260 })} />
      <SparkPop />
      <LevelUp />
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // The notify engine owns delivery, taps (running and cold start) and the Inbox. Start it once.
  useEffect(() => {
    void bootDemo();
    const stop = startNotify();
    startShotTour();
    // Account sync: load what this device knows, check the session, then keep it in step.
    if (cloudConfigured()) void loadCloud().then(checkSession).then(startCloudSync).then(() => registry.whenHydrated()).then(() => {
      if (sessionLost()) toast('Sync is off: you are signed out. Your data is safe on this device.', { action: { label: 'Sign in', onPress: () => router.push({ pathname: '/SignIn', params: { from: 'Settings' } }) }, ms: 10_000 });
    }).catch(() => undefined);
    // Media sweep and the missed recap, once the stores are loaded.
    void launchOnce().catch(() => undefined);
    return stop;
  }, []);

  if (!loaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppTheme>
          <Gate lockExtra={<LockEmergency />}>
            <Nav />
            <ToastHost />
          </Gate>
        </AppTheme>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Expo Router shows this when a screen throws. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: '#efe8da' }}>
      <T size={28} lh={32} w={800} title center accessibilityRole="header">Something broke. Your data is safe.</T>
      <Pressable onPress={retry} accessibilityRole="button" style={{ minHeight: 54, paddingHorizontal: 28, borderRadius: 27, backgroundColor: '#ff5c39', justifyContent: 'center' }}>
        <T w={600} color="#17140f">Retry</T>
      </Pressable>
      <Pressable onPress={() => void Clipboard.setStringAsync(`${error.name}: ${error.message}`)} accessibilityRole="button" style={{ minHeight: 54, paddingHorizontal: 28, justifyContent: 'center' }}>
        <T w={600} color="#17140f">Copy details</T>
      </Pressable>
    </View>
  );
}
