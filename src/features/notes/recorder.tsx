import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Btn, T } from '@/ui';
import { Sheet } from './parts';

/** Records from the microphone while mounted. Stop hands back the file; it stays on the phone. */
export function RecorderSheet({ onDone, onCancel }: { onDone: (uri: string, secs: number) => void; onCancel: () => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) { if (live) setError('Allow the microphone in settings to record.'); return; }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      if (live) recorder.record();
    })().catch(() => live && setError('Recording could not start.'));
    return () => {
      live = false;
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    };
  }, [recorder]);

  const stop = async () => {
    const secs = state.durationMillis / 1000;
    await recorder.stop();
    if (recorder.uri) onDone(recorder.uri, secs);
    else onCancel();
  };

  const s = Math.floor(state.durationMillis / 1000);
  return (
    <Sheet title="Record audio">
      <T size={34} lh={40} w={700} title center>{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</T>
      <T size={15} lh={20} color="sub" center style={{ marginTop: 4 }}>{error || (state.isRecording ? 'Recording. Stays on this phone.' : 'Getting the mic ready')}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Btn label="Cancel" kind="s" style={{ flex: 1 }} onPress={async () => { if (state.isRecording) await recorder.stop().catch(() => {}); onCancel(); }} />
        <Btn label="Stop and add" style={{ flex: 1 }} disabled={!state.isRecording} onPress={stop} />
      </View>
    </Sheet>
  );
}
