import { Linking } from 'react-native';
import { act } from '@testing-library/react-native';

import { RecorderSheet } from '@/features/notes/recorder';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const audio = {
  granted: true,
  state: { isRecording: false, durationMillis: 0 },
  stop: jest.fn(async () => undefined),
  uri: 'file:///cache/rec.m4a',
};
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: (jest.requireActual('react') as unknown, globalThis as { __mic?: boolean }).__mic !== false })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ record: jest.fn(), stop: (globalThis as { __stop?: () => Promise<void> }).__stop, prepareToRecordAsync: jest.fn(async () => undefined), uri: 'file:///cache/rec.m4a' }),
  useAudioRecorderState: () => (globalThis as { __rec?: unknown }).__rec,
}));

const g = globalThis as unknown as { __mic?: boolean; __rec?: unknown; __stop?: () => Promise<void> };
beforeEach(() => {
  g.__mic = true;
  g.__rec = { isRecording: false, durationMillis: 0 };
  g.__stop = audio.stop;
  audio.stop.mockClear();
});

describe('RecorderSheet', () => {
  it('SQUAD-NoteEdit-23 mic denied shows a message and Open settings', async () => {
    g.__mic = false;
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await renderScreen(<RecorderSheet onDone={jest.fn()} onCancel={jest.fn()} />);
    await waitFor(() => expect(screen.getByText('Allow the microphone in settings to record.')).toBeTruthy());
    await fireEvent.press(screen.getByText('Open settings'));
    expect(open).toHaveBeenCalled();
  });

  it('SQUAD-NoteEdit-24 an interruption stops the recording and keeps the clip', async () => {
    const onDone = jest.fn();
    g.__rec = { isRecording: true, durationMillis: 3000 };
    const view = await renderScreen(<RecorderSheet onDone={onDone} onCancel={jest.fn()} />);
    g.__rec = { isRecording: false, durationMillis: 3000 };
    await act(async () => { view.rerender(<RecorderSheet onDone={onDone} onCancel={jest.fn()} />); });
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('file:///cache/rec.m4a', 3));
  });
});
