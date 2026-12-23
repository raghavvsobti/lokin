import '@/features';
import { useState } from 'react';
import { View } from 'react-native';

import { daysIn, LEGEND, LENSES, tally, type Lens, type Level } from '@/features/pixels/logic';
import { plural } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Card, Header, Note, Pills, Screen, T, TextBtn, useWide } from '@/ui';

/** Artboard: design/screens/Pixels.dc.html */

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export default function Pixels() {
  const { c } = useTheme();
  const today = useDayKey();
  const thisYear = Number(today.slice(0, 4));
  const [lens, setLens] = useState<Lens>('Mood');
  const [year, setYear] = useState(thisYear);
  const px = useStat('pixels.year', { lens, year }) ?? {};
  const t = tally(px);
  const tone: Record<Level, string> = { 3: HERO.mint, 2: HERO.butter, 1: HERO.pop };
  const legend = LEGEND[lens];
  // On a desktop a square as wide as its column is 60 px and the year runs three screens tall. There the grid keeps phone-sized squares and the key sits beside it.
  const wide = useWide();

  const grid = (
      <Card padH={12} padV={14} style={wide ? { width: 340 } : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <TextBtn label={`‹ ${year - 1}`} onPress={() => setYear((y) => y - 1)} />
          <T w={700} title size={20} lh={26}>{year}</T>
          {year < thisYear ? <TextBtn label={`${year + 1} ›`} onPress={() => setYear((y) => y + 1)} /> : <View style={{ minWidth: 64 }} />}
        </View>
        <View accessible accessibilityRole="image" accessibilityLabel={`${year}, ${lens}. ${legend[0]}: ${t.counts[0]}. ${legend[1]}: ${t.counts[1]}. ${legend[2]}: ${t.counts[2]}.`}
          style={{ flexDirection: 'row', gap: 3 }}>
          {MONTHS.map((m, mi) => (
            <View key={mi} style={{ flex: 1, gap: 3, alignItems: 'stretch' }}>
              <T size={11} lh={14} color="sub" center>{m}</T>
              {Array.from({ length: 31 }, (_, di) => {
                const exists = di < daysIn(year, mi + 1);
                const day = `${year}-${String(mi + 1).padStart(2, '0')}-${String(di + 1).padStart(2, '0')}`;
                const lvl = px[day];
                return <View key={di} style={{ aspectRatio: 1, borderRadius: 4, backgroundColor: !exists ? 'transparent' : lvl ? tone[lvl] : c.fill, borderWidth: day === today ? 1.5 : 0, borderColor: c.ink }} />;
              })}
            </View>
          ))}
        </View>
      </Card>
  );
  const key = (
      <Card padH={16} padV={12}>
        {([3, 2, 1] as Level[]).map((lvl, i) => (
          <View key={lvl} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
            <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: tone[lvl] }} />
            <T style={{ flex: 1 }}>{legend[i]}</T>
            <T w={600}>{plural(t.counts[i]!, 'day')}</T>
          </View>
        ))}
      </Card>
  );
  const note = t.logged === 0

        ? <Note>{`Nothing logged for ${lens.toLowerCase()} in ${year}. Squares fill in as you use Betterish.`}</Note>
        : <Note>{t.bestRun > 1 ? `Best run: ${t.bestRun} green days in a row. ${plural(t.logged, 'day')} logged.` : `${plural(t.logged, 'day')} logged.`}</Note>;

  return (
    <Screen header={<Header title="Year in pixels" sub="Every day you logged, one square each" back={{ label: 'Today', to: 'Main' }} />} gap={16}>
      <Pills options={LENSES} value={lens} onChange={setLens} wrap />
      {wide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
          {grid}
          <View style={{ flex: 1, gap: 16 }}>{key}{note}</View>
        </View>
      ) : <>{grid}{key}{note}</>}
    </Screen>
  );
}
