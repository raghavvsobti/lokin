import '@/features';
import Settings from '@/app/Settings';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { HERO, THEMES } from '@/theme';
import { Hero } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
});
afterEach(() => { useSettings.setState({ theme: 'bodega' }); });

describe('Themes', () => {
  it('UI-Theme-10 Settings shows the theme in use and lists all five to pick from', async () => {
    await renderScreen(<Settings />);
    await act(async () => { fireEvent.press(screen.getByText('Theme')); });
    for (const t of Object.values(THEMES)) expect(screen.getByRole('radio', { name: `${t.label}. ${t.blurb}` })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Bodega/ }).props.accessibilityState?.selected).toBe(true);
    expect(screen.getByTestId('theme-on-bodega')).toBeTruthy();
  });

  it('UI-Theme-11 picking Matcha saves it, marks it and swaps the hero colours', async () => {
    await renderScreen(<Settings />);
    await act(async () => { fireEvent.press(screen.getByText('Theme')); });
    await act(async () => { fireEvent.press(screen.getByRole('radio', { name: /^Matcha/ })); });
    expect(useSettings.getState().theme).toBe('matcha');
    expect(HERO.pop).toBe(THEMES.matcha.hero.pop);
    expect(screen.getByTestId('theme-on-matcha')).toBeTruthy();
    expect(screen.getAllByText('Matcha').length).toBeGreaterThan(0);
  });

  it('UI-Theme-12 settings saved before themes existed still draw, in Bodega', async () => {
    useSettings.setState({ theme: undefined as never });
    await renderScreen(<Hero bg={HERO.pop}><></></Hero>);
    expect(HERO.pop).toBe(THEMES.bodega.hero.pop);
  });
});
