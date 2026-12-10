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

describe('Sick logs, modes and doses', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const today = () => (require('@/features/today/store') as typeof import('@/features/today/store')).useToday.getState();

  it('GLOW-Sick-02 an illness started yesterday reads "Day 2. Fever"', async () => {
    useGlow.setState({ illnesses: [{ ...useGlow.getState().startIllness('Fever'), startedAt: Date.parse('2026-12-09T20:00:00Z') }] });
    await renderScreen(<Sick />);
    expect(screen.getByText('Day 2. Fever')).toBeTruthy();
  });

  it('HS-6 a fever of 72 hours shows "See a doctor" first, before any answer', async () => {
    useGlow.setState({ illnesses: [{ ...useGlow.getState().startIllness('Fever'), startedAt: Date.parse('2026-12-07T10:00:00Z') }] });
    await renderScreen(<Sick />);
    const texts = screen.getAllByText(/./).map((n) => String(n.props.children));
    expect(texts.indexOf('See a doctor')).toBeGreaterThan(-1);
    expect(texts.indexOf('See a doctor')).toBeLessThan(texts.indexOf('Main symptom'));
    expect(screen.getByText('Your fever has lasted 3 days.')).toBeTruthy();
  });

  it.each(['GLOW-Sick-14', 'GLOW-X-05'])('%s Start a sick log creates the illness, and yes to Sick mode sets the day mode', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    await fireEvent.press(screen.getByText('Start a sick log'));
    expect(useGlow.getState().illnesses.filter((i) => i.deletedAt === null && i.endedAt === null)).toHaveLength(1);
    expect(await screen.findByText('Switch to Sick mode?')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Switch'));
    expect(today().mode).toBe('Sick');
  });

  it('GLOW-Sick-27 I feel better ends the log and leaves Sick mode', async () => {
    useGlow.getState().startIllness('Fever');
    today().setMode('Sick');
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByText('I feel better'));
    await fireEvent.press(await screen.findByText('End log'));
    expect(useGlow.getState().illnesses[0].endedAt).not.toBeNull();
    expect(today().mode).toBe('Normal');
  });

  it('GLOW-Sick-26 Log a dose writes a dose log and the row shows it', async () => {
    const m = addMed({ name: 'Paracetamol', dose: '1 tablet', symptoms: ['Fever'] });
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    expect(screen.getByText('No dose logged today')).toBeTruthy();
    await fireEvent.press(screen.getByText('Log a dose'));
    expect(useMedicine.getState().doses.filter((d) => d.medId === m.id && d.deletedAt === null)).toHaveLength(1);
    expect(screen.getByText(/^Last dose logged at /)).toBeTruthy();
  });

  it('GLOW-Sick-23 a match shows the label dose, gap and maximum verbatim', async () => {
    addMed({ name: 'Paracetamol', dose: '1 tablet', gapHours: 6, maxDoses: 4, symptoms: ['Fever'] });
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    for (const t of ['From your label: 1 tablet', 'Gap on your label: 6 hours', 'Most in a day on your label: 4']) expect(screen.getByText(t)).toBeTruthy();
  });

  it('GLOW-Sick-33 fresh install, No on Fever: nothing in the cabinet', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    expect(screen.getByText('Nothing in your cabinet for this. Ask a pharmacist or doctor.')).toBeTruthy();
  });
});
