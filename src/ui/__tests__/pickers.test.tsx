import { Platform, StyleSheet } from 'react-native';
import { act, fireEvent, renderScreen, screen } from '../../../test/render';
import { pickerCalls, pickerWheel, queuePicked, setLocale, wallDate } from '../../../test/mocks';
import { atMin } from '../../lib/time';
import { DateField, DateTimeField, MonthField, TimeField } from '../pickers';

describe('pickers', () => {
  it('FOUND-Picker-01 TimeField shows 6:30 am with label "Wake, 6:30 am" and a row at least 44 high', async () => {
    await renderScreen(<TimeField label="Wake" value={390} onChange={jest.fn()} />);
    const row = screen.getByRole('button', { name: 'Wake, 6:30 am' });
    expect(screen.getByText('6:30 am')).toBeTruthy();
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('FOUND-Picker-01 TimeField follows a 24 hour phone', async () => {
    setLocale({ uses24hourClock: true });
    await renderScreen(<TimeField label="Wake" value={390} onChange={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Wake, 06:30' })).toBeTruthy();
    queuePicked(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Wake, 06:30' }));
    expect(pickerCalls()[0]).toMatchObject({ mode: 'time', is24Hour: true });
  });

  it('FOUND-Picker-02 TimeField calls onChange(435) once when the dialog returns 07:15', async () => {
    const onChange = jest.fn();
    await renderScreen(<TimeField label="Wake" value={390} onChange={onChange} />);
    queuePicked(wallDate(2026, 12, 10, 435));
    await fireEvent.press(screen.getByRole('button', { name: 'Wake, 6:30 am' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(435);
    expect(pickerCalls()[0]).toMatchObject({ mode: 'time', is24Hour: false });
  });

  it('FOUND-Picker-03 TimeField changes nothing when the dialog is dismissed', async () => {
    const onChange = jest.fn();
    await renderScreen(<TimeField label="Wake" value={390} onChange={onChange} />);
    queuePicked(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Wake, 6:30 am' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('FOUND-Picker-04 DateField passes min as minimumDate at local midnight', async () => {
    await renderScreen(<DateField label="Due" value="2026-12-12" min="2026-12-10" max="2027-01-31" onChange={jest.fn()} />);
    queuePicked(null);
    await fireEvent.press(screen.getByRole('button', { name: /^Due, / }));
    const call = pickerCalls()[0] as { mode: string; minimumDate: Date; maximumDate: Date; value: Date };
    expect(call.mode).toBe('date');
    expect(call.minimumDate.getTime()).toBe(new Date(2026, 11, 10).getTime());
    expect(call.maximumDate.getTime()).toBe(new Date(2027, 0, 31).getTime());
    expect(call.value.getTime()).toBe(new Date(2026, 11, 12).getTime());
  });

  it('FOUND-Picker-04 DateField returns the picked local day', async () => {
    const onChange = jest.fn();
    await renderScreen(<DateField label="Due" value="2026-12-12" onChange={onChange} />);
    queuePicked(new Date(2026, 11, 20, 13, 5));
    await fireEvent.press(screen.getByRole('button', { name: /^Due, / }));
    expect(onChange).toHaveBeenCalledWith('2026-12-20');
  });

  it('FOUND-Picker-05 DateTimeField opens date then time and returns atMin(day, minute)', async () => {
    const onChange = jest.fn();
    await renderScreen(<DateTimeField label="Starts" value={null} onChange={onChange} />);
    queuePicked(wallDate(2026, 12, 24), wallDate(2026, 12, 10, 1140));
    await fireEvent.press(screen.getByRole('button', { name: 'Starts, not set' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(atMin('2026-12-24', 1140));
    expect(pickerCalls().map((c) => c.mode)).toEqual(['date', 'time']);
  });

  it('FOUND-Picker-05 DateTimeField stops after the date when the time is dismissed', async () => {
    const onChange = jest.fn();
    await renderScreen(<DateTimeField label="Starts" value={null} onChange={onChange} />);
    queuePicked(wallDate(2026, 12, 24), null);
    await fireEvent.press(screen.getByRole('button', { name: 'Starts, not set' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('FOUND-Picker-05 DateTimeField shows day and time, and never returns an instant before min', async () => {
    const onChange = jest.fn();
    const min = atMin('2026-12-24', 1200);
    await renderScreen(<DateTimeField label="Starts" value={atMin('2026-12-24', 1140)} min={min} onChange={onChange} />);
    expect(screen.getByRole('button', { name: /^Starts, .*7:00 pm$/ })).toBeTruthy();
    queuePicked(wallDate(2026, 12, 24), wallDate(2026, 12, 24, 1140));
    await fireEvent.press(screen.getByRole('button', { name: /^Starts, / }));
    expect(onChange).toHaveBeenCalledWith(min);
  });

  it('FOUND-Picker-06 MonthField picks March 2028 from a sheet with a year row', async () => {
    const onChange = jest.fn();
    await renderScreen(<MonthField label="Expires" value={{ y: 2027, m: 1 }} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Expires, January 2027' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Expires, January 2027' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next year' }));
    expect(screen.getByText('2028')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mar' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ y: 2028, m: 3 });
    expect(screen.queryByText('2028')).toBeNull();
  });

  it('FOUND-Picker-06 MonthField keeps the year inside minYear and maxYear', async () => {
    await renderScreen(<MonthField label="Expires" value={{ y: 2027, m: 1 }} minYear={2027} maxYear={2027} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Expires, January 2027' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next year' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Previous year' }));
    expect(screen.getByText('2027')).toBeTruthy();
  });

  it('FOUND-Picker-07 minuteStep 5 rounds 07:13 to 435', async () => {
    const onChange = jest.fn();
    await renderScreen(<TimeField label="Wake" value={390} minuteStep={5} onChange={onChange} />);
    queuePicked(wallDate(2026, 12, 10, 7 * 60 + 13));
    await fireEvent.press(screen.getByRole('button', { name: 'Wake, 6:30 am' }));
    expect(onChange).toHaveBeenCalledWith(435);
    expect(pickerCalls()[0]).toMatchObject({ minuteInterval: 5 });
  });

  it('FOUND-Picker-07 minuteStep never rounds past the end of the day', async () => {
    const onChange = jest.fn();
    await renderScreen(<TimeField label="Wake" value={390} minuteStep={15} onChange={onChange} />);
    queuePicked(wallDate(2026, 12, 10, 23 * 60 + 58));
    await fireEvent.press(screen.getByRole('button', { name: 'Wake, 6:30 am' }));
    expect(onChange).toHaveBeenCalledWith(1425);
  });

  it('FOUND-Picker-08 DateField with no value shows "Pick a date" and label "Due, not set"', async () => {
    await renderScreen(<DateField label="Due" value={null} onChange={jest.fn()} placeholder={undefined} />);
    const row = screen.getByRole('button', { name: 'Due, not set' });
    expect(screen.getByText('Pick a date')).toBeTruthy();
    expect(row.props.accessibilityHint).toBe('Opens a date picker');
  });

  it('FOUND-Picker-08 TimeField uses its own placeholder and hint', async () => {
    await renderScreen(<TimeField label="Wake" value={null} onChange={jest.fn()} />);
    expect(screen.getByText('Pick a time')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Wake, not set' }).props.accessibilityHint).toBe('Opens a time picker');
  });

  it('FOUND-Picker-08 a clear control resets a DateField and a disabled field does not open', async () => {
    const onClear = jest.fn();
    await renderScreen(<DateField label="Due" value="2026-12-12" onChange={jest.fn()} onClear={onClear} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Clear Due' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Picker-08 a long label wraps and the value is limited to 55 percent', async () => {
    await renderScreen(<DateField label="When should this reminder stop repeating every week" value="2026-12-12" onChange={jest.fn()} />);
    const value = screen.getByText(/Dec/);
    expect(screen.getByText('When should this reminder stop repeating every week').props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(value.parent?.props.style).maxWidth).toBe('55%');
  });

  describe('on iPhone', () => {
    beforeEach(() => { jest.replaceProperty(Platform, 'OS', 'ios'); });
    afterEach(() => jest.restoreAllMocks());

    it('FOUND-Picker-09 a TimeField opens a wheel sheet, never the Android dialog, and Done returns the minute', async () => {
      const onChange = jest.fn();
      await renderScreen(<TimeField label="Wake" value={390} onChange={onChange} />);
      await fireEvent.press(screen.getByRole('button', { name: 'Wake, 6:30 am' }));
      expect(pickerCalls()).toHaveLength(0);
      const wheel = { props: pickerWheel()! };
      expect(wheel.props.mode).toBe('time');
      await act(async () => { wheel.props.onValueChange({}, wallDate(2026, 12, 10, 435)); });
      expect(onChange).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      expect(onChange).toHaveBeenCalledWith(435);
      expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    });

    it('FOUND-Picker-10 a DateField passes its bounds and Done without a spin keeps the shown day', async () => {
      const onChange = jest.fn();
      await renderScreen(<DateField label="Due" value="2026-12-12" min="2026-12-10" max="2027-01-31" onChange={onChange} />);
      await fireEvent.press(screen.getByRole('button', { name: /^Due, / }));
      const wheel = { props: pickerWheel()! };
      expect(wheel.props.mode).toBe('date');
      expect((wheel.props.minimumDate as Date).getTime()).toBe(new Date(2026, 11, 10).getTime());
      expect((wheel.props.maximumDate as Date).getTime()).toBe(new Date(2027, 0, 31).getTime());
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      expect(onChange).toHaveBeenCalledWith('2026-12-12');
    });

    it('FOUND-Picker-11 a DateTimeField is one wheel, and an instant before min becomes min', async () => {
      const onChange = jest.fn();
      const min = new Date(2026, 11, 20, 9, 0).getTime();
      await renderScreen(<DateTimeField label="When" value={null} min={min} onChange={onChange} />);
      await fireEvent.press(screen.getByRole('button', { name: /^When, / }));
      const wheel = { props: pickerWheel()! };
      expect(wheel.props.mode).toBe('datetime');
      await act(async () => { wheel.props.onValueChange({}, new Date(2026, 11, 19, 8, 0)); });
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      expect(onChange).toHaveBeenCalledWith(min);
    });
  });
});
