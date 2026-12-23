import { useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';

import { Btn, Sheet, T } from '@/ui';

import { dndIsOn, hasDndAccess, isAirplaneOn, onReturn, openAirplaneSettings, openDndAccess, quietPlatform, setDnd } from './focus';
import { quietMem, quietPlan, restorePlan, type QuietState } from './quiet';

/** What the phone says right now. */
export const readQuiet = (): QuietState => ({ platform: quietPlatform(), hasDndAccess: hasDndAccess(), dndOn: dndIsOn(), airplaneOn: isAirplaneOn() });

/**
 * Before the audio starts: offer Do Not Disturb for the session and a shortcut to airplane mode.
 * `onDone` starts the session, whatever was chosen. `onNever` is "Do not ask again".
 */
export function GoQuietSheet({ open, onDone, onNever }: { open: boolean; onDone: () => void; onNever: () => void }) {
  const [st, setSt] = useState(readQuiet);
  const [note, setNote] = useState('');
  const off = useRef<(() => void) | null>(null);
  useEffect(() => { if (open) setSt(readQuiet()); }, [open]);
  useEffect(() => () => off.current?.(), []);
  const plan = quietPlan(st);

  const apply = () => {
    setDnd(true);
    quietMem.note({ dndWasOff: true });
    onDone();
  };
  const goQuiet = () => {
    if (plan.dnd === 'already-on') return onDone();
    if (plan.dnd === 'turn-on') return apply();
    // No access yet: send the person to the access screen and carry on when they come back.
    setNote('Betterish needs Do Not Disturb access first. Turn it on for Betterish, then come back.');
    openDndAccess();
    off.current?.();
    off.current = onReturn(() => {
      off.current?.();
      off.current = null;
      if (hasDndAccess()) apply();
      else setNote('Access is still off. Try again, or start without.');
    });
  };
  const airplane = () => {
    quietMem.note({ airplaneWasOff: !st.airplaneOn });
    openAirplaneSettings();
    off.current?.();
    off.current = onReturn(() => { off.current?.(); off.current = null; setSt(readQuiet()); });
  };

  return (
    <Sheet open={open && plan.show} onClose={onDone} title="Go quiet first?">
      <T color="sub">Betterish turns on Do Not Disturb for this session and turns it off when you finish. Airplane mode is yours to flip: Android does not let apps do it.</T>
      {note ? <T size={14} lh={19} accessibilityLiveRegion="polite">{note}</T> : null}
      {plan.dnd !== 'already-on' ? <Btn label="Go quiet" onPress={goQuiet} /> : null}
      {plan.airplane === 'offer' ? <Btn kind="s" label="Open airplane mode" onPress={airplane} /> : null}
      <Btn kind="s" label="Start without" onPress={onDone} />
      <Pressable onPress={onNever} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <T size={15} w={600} color="sub" center>Do not ask again</T>
      </Pressable>
    </Sheet>
  );
}

/**
 * After the session ends or is left: give back Do Not Disturb if Betterish turned it on, and point to
 * airplane mode if it was switched on for the session. Closes itself when there is nothing to give back.
 */
export function QuietRestoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  // The phone is read when the sheet opens, so wait for that before deciding there is nothing to give back.
  const [now, setNow] = useState<{ dndOn: boolean; airplaneOn: boolean } | null>(null);
  useEffect(() => { setNow(open ? { dndOn: dndIsOn(), airplaneOn: isAirplaneOn() } : null); }, [open]);
  const plan = now ? restorePlan(quietMem.get(), now) : { ask: false, dnd: false, airplane: false };
  useEffect(() => {
    if (open && now && !plan.ask) { quietMem.clear(); onClose(); }
  }, [open, now, plan.ask, onClose]);

  const back = () => { setDnd(false); quietMem.clear(); onClose(); };
  const keep = () => { quietMem.clear(); onClose(); };
  const title = plan.dnd ? 'Turn notifications back on?' : 'Airplane mode is still on';

  return (
    <Sheet open={open && plan.ask} onClose={keep} title={title}>
      <T color="sub">{plan.dnd ? 'Do Not Disturb is still on from your session.' : 'You switched it on for your session.'}</T>
      {plan.dnd ? <Btn label="Turn back on" onPress={back} /> : null}
      {plan.airplane ? <Btn kind={plan.dnd ? 's' : 'p'} label="Open airplane mode" onPress={() => { openAirplaneSettings(); keep(); }} /> : null}
      <Btn kind="s" label={plan.dnd ? 'Keep quiet' : 'Leave it'} onPress={keep} />
    </Sheet>
  );
}
