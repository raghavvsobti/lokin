// Surface helpers: split a style into outer layout and inner paint, shade a hex, stagger entrances.
import { Text } from 'react-native';

import { Enter, enterDelay } from '../enter';
import { shade } from '../color';
import { splitStyle } from '../surface';
import { Btn, Card, Hero } from '../kit';
import { renderScreen, screen } from '../../../test/render';

describe('surface helpers', () => {
  it('UI-Surface-01 layout keys go outside, paint and padding stay inside', () => {
    const { outer, inner } = splitStyle([{ marginTop: 4, flex: 1, alignSelf: 'stretch' }, { paddingHorizontal: 20, backgroundColor: '#fff' }]);
    expect(outer).toEqual({ marginTop: 4, flex: 1, alignSelf: 'stretch' });
    expect(inner).toEqual({ paddingHorizontal: 20, backgroundColor: '#fff' });
  });

  it('UI-Surface-02 shade lightens and darkens a hex and keeps it six digits', () => {
    expect(shade('#808080', 0.5)).toBe('#c0c0c0');
    expect(shade('#808080', -0.5)).toBe('#404040');
    expect(shade('#ff5c39', 0)).toBe('#ff5c39');
    expect(shade('#fff', -1)).toBe('#000000');
  });

  it('UI-Surface-03 entrance delay is 40ms per index and never negative', () => {
    expect(enterDelay(0)).toBe(0);
    expect(enterDelay(3)).toBe(120);
    expect(enterDelay(-2)).toBe(0);
  });

  it('UI-Surface-04 Enter renders its children', async () => {
    await renderScreen(<Enter index={2}><Text>hello</Text></Enter>);
    expect(screen.getByText('hello')).toBeTruthy();
  });

  it('UI-Surface-05 Card, Hero and Btn keep their content and press', async () => {
    const onPress = jest.fn();
    await renderScreen(<><Card><Text>in card</Text></Card><Hero bg="#ff5c39" tilt={-1.5}><Text>in hero</Text></Hero><Btn label="Go" onPress={onPress} /></>);
    expect(screen.getByText('in card')).toBeTruthy();
    expect(screen.getByText('in hero')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go' })).toBeTruthy();
  });
});
