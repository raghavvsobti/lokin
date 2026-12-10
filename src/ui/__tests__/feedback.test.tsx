import { router } from 'expo-router';
import { useState } from 'react';
import { act, fireEvent, renderScreen, screen } from '../../../test/render';
import { advance, useTestClock } from '../../../test/clock';
import { ConfirmSheet, EmptyState, ToastHost, toast } from '../feedback';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

describe('EmptyState', () => {
  it('FOUND-Feedback-01 the action opens its route by artboard name', async () => {
    await renderScreen(<EmptyState icon="list" title="No routines yet." body="Add one to start your day." action={{ label: 'Add a routine', to: 'Routine' }} />);
    await press('Add a routine');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Routine', params: undefined });
  });

  it('FOUND-Feedback-01 the action passes params, and onPress wins over a route', async () => {
    const onPress = jest.fn();
    await renderScreen(<EmptyState title="Nothing here." action={{ label: 'Open', to: 'Person', params: { id: 'a' } }} />);
    await press('Open');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Person', params: { id: 'a' } });
    await renderScreen(<EmptyState title="Nothing else." action={{ label: 'Do it', onPress }} />);
    await press('Do it');
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Feedback-02 title is a header read before the body and the button, and the button label is its text', async () => {
    await renderScreen(<EmptyState icon="list" title="No habits yet." body="Add your first one." action={{ label: 'Add a habit', onPress: jest.fn() }} />);
    expect(screen.getByRole('header').props.children).toBe('No habits yet.');
    const order = JSON.stringify(screen.toJSON());
    expect(order.indexOf('No habits yet.')).toBeLessThan(order.indexOf('Add your first one.'));
    expect(order.indexOf('Add your first one.')).toBeLessThan(order.indexOf('Add a habit'));
    expect(screen.getByRole('button', { name: 'Add a habit' })).toBeTruthy();
  });

  it('FOUND-Feedback-02 an EmptyState with no action has no button', async () => {
    await renderScreen(<EmptyState title="Quiet week." />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('toast', () => {
  beforeEach(() => { useTestClock('2026-12-10T10:00:00Z'); });

  it('FOUND-Feedback-03 Undo within 5 s calls the action once and hides the toast', async () => {
    const undo = jest.fn();
    await renderScreen(<ToastHost />);
    await act(async () => { toast('Added. ', { action: { label: 'Undo', onPress: undo } }); });
    expect(screen.getByText('Added.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    await act(async () => { advance(4000); });
    await press('Undo');
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Added.')).toBeNull();
    await act(async () => { advance(5000); });
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Feedback-04 after 5 s the toast is gone and the action was not called', async () => {
    const undo = jest.fn();
    await renderScreen(<ToastHost />);
    await act(async () => { toast('Deleted.', { action: { label: 'Undo', onPress: undo } }); });
    await act(async () => { advance(4999); });
    expect(screen.getByText('Deleted.')).toBeTruthy();
    await act(async () => { advance(1); });
    expect(screen.queryByText('Deleted.')).toBeNull();
    expect(undo).not.toHaveBeenCalled();
  });

  it('FOUND-Feedback-04 ms sets how long it stays', async () => {
    await renderScreen(<ToastHost />);
    await act(async () => { toast('Saved.', { ms: 1500 }); });
    await act(async () => { advance(1500); });
    expect(screen.queryByText('Saved.')).toBeNull();
  });

  it('FOUND-Feedback-05 two toasts in a row show only the second, and the first timer does not hide it', async () => {
    await renderScreen(<ToastHost />);
    await act(async () => { toast('First.'); });
    await act(async () => { advance(3000); });
    await act(async () => { toast('Second.'); });
    expect(screen.queryByText('First.')).toBeNull();
    expect(screen.getByText('Second.')).toBeTruthy();
    await act(async () => { advance(3000); });
    expect(screen.getByText('Second.')).toBeTruthy();
    await act(async () => { advance(2000); });
    expect(screen.queryByText('Second.')).toBeNull();
  });

  it('FOUND-Feedback-05 the message is a polite live region and the action is at least 44 high', async () => {
    await renderScreen(<ToastHost />);
    await act(async () => { toast('Added.', { action: { label: 'Undo', onPress: jest.fn() } }); });
    expect(screen.getByLabelText('Added.', { exact: false }).props.accessibilityLiveRegion).toBe('polite');
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(JSON.stringify(undo.props.style)).toContain('"minHeight":44');
  });
});

function Harness({ word, onConfirm, onCancel }: { word?: string; onConfirm: () => void; onCancel: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <ConfirmSheet open={open} title="Delete this?" body="It cannot be undone." confirmLabel="Delete" typeToConfirm={word} danger
      onConfirm={onConfirm} onCancel={() => { setOpen(false); onCancel(); }} />
  );
}

describe('ConfirmSheet', () => {
  beforeEach(() => { useTestClock('2026-12-10T10:00:00Z'); });

  it('FOUND-Feedback-06 confirm stays disabled until the typed word matches, ignoring case and spaces', async () => {
    await renderScreen(<Harness word="delete" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    const input = screen.getByLabelText('Type delete to confirm');
    await fireEvent.changeText(input, 'delet');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await fireEvent.changeText(input, ' Delete ');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it('FOUND-Feedback-06 without typeToConfirm there is no input and confirm is enabled', async () => {
    await renderScreen(<Harness onConfirm={jest.fn()} onCancel={jest.fn()} />);
    expect(screen.queryByLabelText('Type delete to confirm')).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
    expect(screen.getByText('Delete this?')).toBeTruthy();
    expect(screen.getByText('It cannot be undone.')).toBeTruthy();
  });

  it('FOUND-Feedback-07 after 60 s the sheet calls onCancel and closes', async () => {
    const onCancel = jest.fn();
    await renderScreen(<Harness word="delete" onConfirm={jest.fn()} onCancel={onCancel} />);
    await act(async () => { advance(59_000); });
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => { advance(1000); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Delete this?')).toBeNull();
  });

  it('FOUND-Feedback-07 Cancel calls onCancel once, and the timer does not call it again', async () => {
    const onCancel = jest.fn();
    await renderScreen(<Harness onConfirm={jest.fn()} onCancel={onCancel} />);
    await press('Cancel');
    await act(async () => { advance(60_000); });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Feedback-08 two fast taps on an enabled confirm call onConfirm once', async () => {
    const onConfirm = jest.fn();
    await renderScreen(<Harness onConfirm={onConfirm} onCancel={jest.fn()} />);
    const confirm = screen.getByRole('button', { name: 'Delete' });
    await fireEvent.press(confirm);
    await fireEvent.press(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
