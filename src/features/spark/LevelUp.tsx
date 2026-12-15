import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Confetti } from '@/features/today/Confetti';
import { count } from '@/lib/format';
import { useCloud } from '@/lib/cloud';
import { isLocked } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { go } from '@/lib/routes';
import { isSignedIn, useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { Art, Btn, Sheet, T } from '@/ui';

import { ITEMS, NO_LOOKS, type Item } from './items';
import { nameOf, needFor } from './levels';
import { postcardXml } from './postcards';
import { giftAt, nextStop, stopOf } from './route';
import { useSparkStore } from './store';
import { STORES } from './stores';

/** The next thing worth saving for: the cheapest road ride or mark that is not bought yet. */
export function nextUnlock(owned: readonly string[]): Item | null {
  return ITEMS.filter((i) => (i.slot === 'traveler' || i.slot === 'mark') && !owned.includes(i.id)).sort((a, b) => a.cost - b.cost)[0] ?? null;
}

/** Every store Spark counts from. A level is only worked out once all of them have loaded. */
const INPUTS = STORES;

/** True once every Spark input store has loaded from the phone. Tries again until they have. */
function useInputsLoaded(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (ok) return undefined;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () => {
      void registry.whenHydrated([...INPUTS] as never, 2000).then((r) => {
        if (stop) return;
        if (r === 'ok') setOk(true);
        else timer = setTimeout(ask, 500);
      });
    };
    ask();
    return () => { stop = true; clearTimeout(timer); };
  }, [ok]);
  return ok;
}

/**
 * When the level goes up, a sheet says so with confetti and points at the next unlock. It shows once
 * per level: the highest level seen is kept on this phone. Render it once in the layout.
 *
 * It only decides when the answer is real: every Spark store has loaded, the person is signed in and
 * past onboarding, and the app is not behind the lock. The first look on a phone, and any level that
 * arrives while the account is syncing (a restore from the cloud), is noted without a sheet.
 */
export function LevelUp() {
  const s = useStat('spark.summary');
  const seen = useSparkStore((x) => x.seenLevel);
  const owned = useStat('spark.owned') ?? NO_LOOKS;
  const see = useSparkStore((x) => x.seeLevel);
  const quiet = useSparkStore((x) => x.quiet === true);
  const onboarded = useSettings((x) => x.onboarded);
  const signedIn = useSettings((x) => isSignedIn(x));
  const syncing = useCloud((x) => x.status === 'syncing');
  const loaded = useInputsLoaded();
  const { width } = useWindowDimensions();
  const [shown, setShown] = useState<number | null>(null);
  // The lock is not state anywhere; look again while a decision is waiting on it.
  const [, look] = useState(0);
  const level = s?.level.level;
  const ready = loaded && onboarded && signedIn;
  const locked = ready && isLocked();
  const waiting = ready && locked;

  useEffect(() => {
    if (!waiting) return undefined;
    const t = setInterval(() => look((n) => n + 1), 400);
    return () => clearInterval(t);
  }, [waiting]);

  useEffect(() => {
    if (level === undefined || !ready || locked) return;
    if (seen === null) {
      see(level);
    } else if (level > seen && shown === null) {
      // Data that came from the account is not an achievement of this session.
      // Quiet mode and data from the account are noted without a sheet.
      if (syncing || quiet) see(level);
      else setShown(level);
    }
  }, [level, seen, shown, see, ready, locked, syncing, quiet]);

  const close = () => {
    if (shown !== null) see(Math.max(shown, level ?? 0, seen ?? 0));
    setShown(null);
  };
  const next = nextUnlock(owned);
  const stop = shown === null ? null : stopOf(shown);
  const ahead = shown === null ? null : nextStop(shown);
  const gift = shown === null ? null : giftAt(shown);
  const left = shown === null ? 0 : Math.max(0, needFor(shown + 1) - (s?.lifetime ?? 0));
  return (
    <Sheet open={shown !== null} onClose={close} title={shown === null ? 'Level up' : `Level ${shown}. ${nameOf(shown)}.`}>
      {/* Inside the sheet, so it plays over the card and is gone when the sheet is. */}
      {shown !== null ? <Confetti burstKey={shown} origin={{ x: width / 2, y: 0 }} /> : null}
      <View style={{ gap: 12 }}>
        {stop ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Art xml={postcardXml(stop.town.id)} w={180} h={120} viewBox="0 0 120 80" />
            <T w={700} center>{`${stop.town.name}${stop.lapLabel ? `, ${stop.lapLabel}` : ''}`}</T>
            <T size={14} lh={19} color="sub" center>{stop.town.line}</T>
          </View>
        ) : null}
        <T color="sub">New postcard on your shelf.</T>
        {gift ? <T w={600}>Gift: 1 freeze shard.</T> : null}
        {ahead ? <T color="sub">{`Next stop: ${ahead.town.name}, ${count(left)} Spark away.`}</T> : null}
        {next ? <T w={600}>{`Next unlock: ${next.name}, ${count(next.cost)} Spark.`}</T> : <T w={600}>You own every ride and mark.</T>}
        <Btn label="See the shop" onPress={() => { close(); go('SparkShop'); }} />
        <Btn kind="s" label="Not now" onPress={close} />
      </View>
    </Sheet>
  );
}
