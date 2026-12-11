import type { ViewStyle } from 'react-native';

/**
 * Row layout that survives a large system font. The title block grows to fill the line and never goes under
 * ~150 wide; the value sits to its right when there is room and drops under the title when there is not.
 * Never cap the value with a percentage: that is what squeezed titles into one-word lines.
 */
export const rowWrap: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 0 };
/** The title block of a wrapping row. */
export const rowMain: ViewStyle = { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 };
/** The value (and chevron) block of a wrapping row. */
export const rowTrail: ViewStyle = { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 2 };
