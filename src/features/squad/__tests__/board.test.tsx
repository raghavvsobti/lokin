import { colsFor, FaceWall } from '@/features/squad/board';
import { WHATSAPP } from '@/features/squad/brand-marks';
import { ActionKey } from '@/features/squad/keys';
import { buildEntries } from '@/features/squad/roster';
import type { Person } from '@/features/squad/store';
import { act, fireEvent, renderScreen, screen } from '../../../../test/render';

const GAP = 8;
const person = (i: number): Person => ({ id: `p${i}`, name: `Friend ${i}`, rel: 'Friend', createdAt: 1, updatedAt: 1, deletedAt: null } as unknown as Person);
const entries = (n: number) => [...buildEntries(Array.from({ length: n }, (_, i) => person(i)), [], '2026-12-23').values()];
const actions = { onHold: () => undefined, onSpoke: () => undefined };

/** The width each tile takes after the wall has been told how wide it is. */
async function tilesAt(width: number, n = 5): Promise<number[]> {
  await renderScreen(<FaceWall list={entries(n)} actions={actions} />);
  const wall = screen.getByTestId('face-wall');
  await act(async () => { fireEvent(wall, 'layout', { nativeEvent: { layout: { width, height: 400, x: 0, y: 0 } } }); });
  return screen.getByTestId('face-wall').children.map((c) => (typeof c === 'string' ? 0 : (c.props as { style: { width: number } }).style.width));
}
/** How many tiles of `cell` fit on one line of `width` before the row wraps. */
const across = (cell: number, width: number) => Math.floor((width + GAP) / (cell + GAP));

describe('Squad board walls', () => {
  it('SQUAD-Board-01 a width with a fraction never rounds up: three faces fit on a Fold cover (368.76 wide)', async () => {
    // 968 px at 2.625 is 368.76. The page pads 16 a side, so the wall is 336.76 wide.
    const [cell] = await tilesAt(336.76);
    expect(across(cell!, 336.76)).toBe(3);
  });

  it('SQUAD-Board-02 Everyone is never fewer than three across, also on a narrow phone', async () => {
    for (const width of [288, 264, 248]) {
      const [cell] = await tilesAt(width);
      expect(across(cell!, width)).toBe(3);
      await screen.unmount();
    }
  });

  it('SQUAD-Board-03 a wide wall still fits more, and every tile is the same width', async () => {
    const cells = await tilesAt(700, 9);
    expect(new Set(cells).size).toBe(1);
    expect(across(cells[0]!, 700)).toBe(6);
  });

  it('SQUAD-Board-05 an action key is one button: the mark, its name, and what a screen reader hears', async () => {
    const onPress = jest.fn();
    await renderScreen(<ActionKey kind="whatsapp" title="WhatsApp" says="WhatsApp Asha" hint="Opens your chat" onPress={onPress} />);
    expect(screen.getByText('WhatsApp')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText('WhatsApp Asha')); });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('SQUAD-Board-06 the WhatsApp mark is the one from the icon set, in the brand green, not a drawing of ours', () => {
    expect(WHATSAPP.hex).toBe('#25D366');
    expect(WHATSAPP.path.startsWith('M17.472 14.382')).toBe(true);
    expect(WHATSAPP.path).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/);
  });

  it('SQUAD-Board-04 colsFor floors the width, keeps the least and the most', () => {
    expect(colsFor(336.76, 96, 8, 12, 3)).toEqual({ cols: 3, cell: 106 });
    expect(colsFor(288, 96, 8, 12, 3)).toEqual({ cols: 3, cell: 90 });
    expect(colsFor(2000, 96, 8, 6)).toEqual({ cols: 6, cell: 326 });
    const { cols, cell } = colsFor(336.76, 96, 8, 12, 3);
    expect(cols * cell + GAP * (cols - 1)).toBeLessThanOrEqual(336.76);
  });
});
