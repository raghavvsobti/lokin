import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ChunkyArc } from '../ChunkyArc';
import { FlameGlow } from '../FlameGlow';
import { CountText, Rise } from '../fx';
import { Orb } from '../../zen/Orb';
import { Tank } from '../../water/Tank';

describe('Glow motion parts', () => {
  it('ChunkyArc keeps its label and children', async () => {
    await render(<ChunkyArc size={80} pct={0.4} color="#f00" label="Water, 40% of the goal"><Text>40%</Text></ChunkyArc>);
    expect(screen.getByLabelText('Water, 40% of the goal')).toBeTruthy();
    expect(screen.getByText('40%')).toBeTruthy();
  });
  it('CountText shows the value it is given on first render', async () => {
    await render(<CountText value={1250} format={(n) => `${Math.round(n)} ml`} />);
    expect(screen.getByText('1250 ml')).toBeTruthy();
  });
  it('Rise renders its children', async () => {
    await render(<Rise i={2}><Text>hi</Text></Rise>);
    expect(screen.getByText('hi')).toBeTruthy();
  });
  it('Tank keeps the spoken label', async () => {
    await render(<Tank pct={0.5} w={124} h={250} label="Water bottle, 50% full" />);
    expect(screen.getByLabelText('Water bottle, 50% full')).toBeTruthy();
  });
  it('Orb and FlameGlow render', async () => {
    await render(<><Orb scale={1} /><FlameGlow size={30} /><FlameGlow size={30} lit={false} /></>);
    expect(screen.toJSON()).toBeTruthy();
  });
});
