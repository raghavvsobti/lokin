import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { Btn, T } from '@/ui';
import { Sheet } from './parts';

/** The sheet warns at 10 minutes and stops at 30. */
export const WARN_SECS = 600;
export const MAX_SECS = 1800;

export const DENIED = 'Allow the microphone in settings to record.';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Records from the microphone while mounted. Stop hands back the file and its length. If something else takes the
 * microphone (a call, another app) the recording stops by itself and what was recorded is kept.
 */
export function RecorderSheet({ onDone, onCancel, bottom }: { onDone: (uri: string, secs: number) => void; onCancel: () => void; bottom?: number }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const started = useRef(false);
  const finished = useRef(false);
  const last = useRef(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) { if (live) { setDenied(true); setError(DENIED); } return; }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      if (live) recorder.record();
    })().catch(() => live && setError('Recording could not start.'));
    return () => {
      live = false;
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
    };
  }, [recorder]);

  const secsNow = Math.floor(state.durationMillis / 1000);
  if (state.durationMillis) last.current = state.durationMillis / 1000;

  /** Stop and hand back the clip, once. */
  const finish = async () => {
    if (finished.current) return;
    finished.current = true;
    const secs = last.current;
    try { await recorder.stop(); } catch { /* the recorder was already stopped by the system */ }
    if (recorder.uri && secs > 0) onDone(recorder.uri, secs);
    else onCancel();
  };

  useEffect(() => {
    if (state.isRecording) started.current = true;
    // Recording was running and is not any more, and Stop was not pressed: the system took the microphone.
    else if (started.current && !finished.current) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isRecording]);

  useEffect(() => {
    if (secsNow >= MAX_SECS) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secsNow]);

  const note = error || (secsNow >= WARN_SECS ? `Recording stops at ${clock(MAX_SECS)}.` : state.isRecording ? 'Recording. Stays on this phone.' : 'Getting the mic ready');
  return (
    <Sheet title="Record audio" bottom={bottom}>
      <T size={34} lh={40} w={700} title center>{clock(secsNow)}</T>
      <T size={15} lh={20} color="sub" center style={{ marginTop: 4 }} accessibilityLiveRegion="polite">{note}</T>
      {denied ? <Btn label="Open settings" kind="s" style={{ marginTop: 12 }} onPress={() => { Linking.openSettings().catch(() => undefined); }} /> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Btn label="Cancel" kind="s" style={{ flex: 1 }} onPress={async () => { finished.current = true; if (state.isRecording) await recorder.stop().catch(() => undefined); onCancel(); }} />
        <Btn label="Stop and add" style={{ flex: 1 }} disabled={!state.isRecording} onPress={finish} />
      </View>
    </Sheet>
  );
}
