import { quietMem, quietPlan, restorePlan } from '../quiet';

const on = { platform: 'android', hasDndAccess: true, dndOn: false, airplaneOn: false };

describe('quiet plan', () => {
  beforeEach(() => quietMem.clear());

  it('ZEN-Quiet-01 Android with access offers Do Not Disturb and the airplane shortcut', () => {
    expect(quietPlan(on)).toEqual({ show: true, dnd: 'turn-on', airplane: 'offer' });
  });

  it('ZEN-Quiet-02 Android without access asks for access first', () => {
    expect(quietPlan({ ...on, hasDndAccess: false })).toEqual({ show: true, dnd: 'needs-access', airplane: 'offer' });
  });

  it('ZEN-Quiet-03 iPhone and web offer nothing', () => {
    for (const platform of ['ios', 'web', 'other']) expect(quietPlan({ ...on, platform })).toEqual({ show: false, dnd: 'none', airplane: 'none' });
  });

  it('ZEN-Quiet-04 what is already on is not offered, and with both on there is no sheet', () => {
    expect(quietPlan({ ...on, dndOn: true })).toEqual({ show: true, dnd: 'already-on', airplane: 'offer' });
    expect(quietPlan({ ...on, airplaneOn: true })).toEqual({ show: true, dnd: 'turn-on', airplane: 'already-on' });
    expect(quietPlan({ ...on, dndOn: true, airplaneOn: true }).show).toBe(false);
  });

  it('ZEN-Quiet-05 only what Betterish turned on is given back', () => {
    expect(restorePlan({ dndWasOff: true, airplaneWasOff: false }, { dndOn: true, airplaneOn: true })).toEqual({ ask: true, dnd: true, airplane: false });
    expect(restorePlan({ dndWasOff: false, airplaneWasOff: false }, { dndOn: true, airplaneOn: true })).toEqual({ ask: false, dnd: false, airplane: false });
  });

  it('ZEN-Quiet-06 nothing is asked when the person already turned it off, and airplane is offered only when it was flipped for the session', () => {
    expect(restorePlan({ dndWasOff: true, airplaneWasOff: false }, { dndOn: false, airplaneOn: false }).ask).toBe(false);
    expect(restorePlan({ dndWasOff: true, airplaneWasOff: true }, { dndOn: true, airplaneOn: true })).toEqual({ ask: true, dnd: true, airplane: true });
    expect(restorePlan({ dndWasOff: false, airplaneWasOff: true }, { dndOn: false, airplaneOn: true })).toEqual({ ask: true, dnd: false, airplane: true });
    expect(restorePlan({ dndWasOff: false, airplaneWasOff: true }, { dndOn: false, airplaneOn: false }).ask).toBe(false);
  });

  it('ZEN-Quiet-07 memory keeps what an earlier start turned on and clears on request', () => {
    quietMem.note({ dndWasOff: true });
    quietMem.note({ airplaneWasOff: true });
    expect(quietMem.get()).toEqual({ dndWasOff: true, airplaneWasOff: true });
    expect(quietMem.pending()).toBe(true);
    quietMem.clear();
    expect(quietMem.pending()).toBe(false);
  });
});
