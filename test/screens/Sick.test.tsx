import { Linking } from 'react-native';

import Emergency from '@/app/Emergency';
import Sick from '@/app/Sick';
import { useGlow } from '@/features/glow/store';
import { useMedicine, blankMed } from '@/features/medicine/store';
import { registry } from '@/lib/registry';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';
import { setLocale } from '../mocks';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const readFileSync = (require as (m: string) => { readFileSync: (f: string, e: string) => string })('fs').readFileSync;

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
});

const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });

describe('Sick', () => {
  it('GLOW-Sick-01 no illness: sub "Check how you feel"', async () => {
    await renderScreen(<Sick />);
    expect(screen.getByText('Check how you feel')).toBeTruthy();
    expect(screen.queryByText(/Started today/)).toBeNull();
  });

  it('GLOW-Sick-05 tapping No creates no illness record', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    expect(useGlow.getState().illnesses.filter((i) => i.deletedAt === null)).toHaveLength(0);
  });

  it('GLOW-Sick-06 Yes shows the red panel and no medicine', async () => {
    addMed({ name: 'Paracetamol', dose: '1 tablet', symptoms: ['Fever'] });
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('Yes, I have one of these'));
    expect(screen.getByText('Get emergency help now')).toBeTruthy();
    expect(screen.queryByText('Paracetamol')).toBeNull();
    expect(screen.queryByText('In your cabinet')).toBeNull();
    expect(useGlow.getState().illnesses).toHaveLength(0);
  });

  it('GLOW-Sick-07 Call dials the region number', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('Yes, I have one of these'));
    await fireEvent.press(screen.getByText('Call 911'));
    expect(Linking.openURL).toHaveBeenCalledWith('tel:911');
  });

  it('GLOW-Sick-03 changing symptom clears the answer', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    expect(screen.getByText('In your cabinet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Acidity'));
    expect(screen.queryByText('In your cabinet')).toBeNull();
  });

  it('GLOW-Sick-04 the answer clears after 30 minutes', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    await act(async () => { advance(31 * 60_000); });
    expect(screen.queryByText('In your cabinet')).toBeNull();
  });

  it('GLOW-Sick-12 a medicine with no dose is hidden with its reason, one with a dose shows "From your label"', async () => {
    addMed({ name: 'Paracetamol', dose: '', symptoms: ['Fever'] });
    addMed({ name: 'Ibuprofen', dose: '1 tablet', symptoms: ['Fever'] });
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    expect(screen.getByText('Hidden: Paracetamol. No dose saved from your label.')).toBeTruthy();
    expect(screen.getByText('From your label: 1 tablet')).toBeTruthy();
  });

  it('GLOW-Sick-29 no banned word on the Sick, Medicine or MedAdd source', () => {
    const banned = /\b(safe|recommend|you should take|you have|probably|likely|dose for you)\b|diagnos(?!e\.)/i;
    for (const f of ['src/app/Sick.tsx', 'src/app/Medicine.tsx', 'src/app/MedAdd.tsx', 'src/features/medicine/logic.ts']) {
      const strings = [...readFileSync(f, 'utf8').matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]).filter((s) => /\s/.test(s) && !/^[./@]/.test(s) && !/\$\{.*\}.*\b(safe)\b/.test(s));
      const hits = strings.filter((s) => banned.test(s) && !s.includes('It does not diagnose.') && !/^\^|\\b|=>/.test(s));
      expect(hits).toEqual([]);
    }
  });
});

describe('Emergency', () => {
  it('GLOW-Emergency-02 Call dials the US number', async () => {
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText('Call emergency services, 911'));
    expect(Linking.openURL).toHaveBeenCalledWith('tel:911');
  });

  it('GLOW-Emergency-03 an override changes the row and the note', async () => {
    useGlow.getState().saveCard({ numberOverride: '100' });
    await renderScreen(<Emergency />);
    expect(screen.getByText('Using the number you set.')).toBeTruthy();
    expect(screen.getByText(/^100 /)).toBeTruthy();
  });

  it('GLOW-Emergency-08 source holds no sample medical values', () => {
    const src = readFileSync('src/app/Emergency.tsx', 'utf8');
    for (const w of ['+91', 'Penicillin', 'Asthma']) expect(src).not.toContain(w);
    expect(src).not.toMatch(/['"]B\+['"]\s*[,\]]\s*$/m);
  });

  it('GLOW-Emergency-09 fresh install shows current medicine None', async () => {
    await renderScreen(<Emergency />);
    expect(screen.getByText('None')).toBeTruthy();
  });

  it('GLOW-Emergency-12 a contact with a number dials stripped digits', async () => {
    useGlow.getState().saveCard({ contacts: { first: { name: 'Sam', phone: '+1 555-0100' }, second: { name: '', phone: '' }, doctor: { name: '', phone: '' } } });
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText(/^First contact, Sam/));
    expect(Linking.openURL).toHaveBeenCalledWith('tel:+15550100');
  });

  it('GLOW-Emergency-23 the edit icon reads "Edit First contact"', async () => {
    useGlow.getState().saveCard({ contacts: { first: { name: 'Sam', phone: '' }, second: { name: '', phone: '' }, doctor: { name: '', phone: '' } } });
    await renderScreen(<Emergency />);
    expect(screen.getByLabelText('Edit First contact')).toBeTruthy();
  });
});
