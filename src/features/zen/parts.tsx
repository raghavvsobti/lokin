import Svg, { Path, Rect } from 'react-native-svg';

/** Filled play, pause or done glyph used on the round player buttons. */
export function Glyph({ kind, size, color }: { kind: 'play' | 'pause' | 'done'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'pause' ? (
        <>
          <Rect x={5} y={4} width={5} height={16} rx={1.5} fill={color} />
          <Rect x={14} y={4} width={5} height={16} rx={1.5} fill={color} />
        </>
      ) : kind === 'done' ? (
        <Path d="M5 12.5l4.5 4.5L19 7" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ) : (
        <Path d="M7 4l13 8-13 8z" fill={color} />
      )}
    </Svg>
  );
}
