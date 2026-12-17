import { StyleSheet, Text } from 'react-native';

import { Header, Screen } from '@/ui/screen';
import { renderScreen, screen } from '../../../test/render';

const LONG = 'Thank you, Shiv ji. Thank you, Hanuman ji. '.repeat(20).trim();

describe('Header with a very long title', () => {
  it('HDR-LONG-01 keeps every word and lets the title scroll instead of filling the screen', async () => {
    await renderScreen(<Screen header={<Header title={LONG} back={{ label: 'Close', to: 'Manifest' }} />}><Text>Body</Text></Screen>);
    expect(screen.getByText(LONG)).toBeTruthy();
    expect(screen.getByTestId('header-title-scroll')).toBeTruthy();
    const size = StyleSheet.flatten(screen.getByText(LONG).props.style).fontSize as number;
    expect(size).toBeLessThan(38);
    expect(screen.getByText('Body')).toBeTruthy();
  });

  it('HDR-LONG-02 short titles look the same as before', async () => {
    await renderScreen(<Screen header={<Header title="Check-in" back={{ label: 'Today', to: 'Main' }} />}><Text>Body</Text></Screen>);
    expect(screen.queryByTestId('header-title-scroll')).toBeNull();
    expect(StyleSheet.flatten(screen.getByText('Check-in').props.style).fontSize).toBe(38);
  });
});
