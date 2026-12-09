import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { uid } from '@/lib/store';
import { useTheme } from '@/theme';
import { Btn, Header, Screen, T } from '@/ui';
import { titleOf } from '@/features/notes/format';
import { SketchPad, TOOLS, type Tool } from '@/features/notes/sketch';
import { useNotes } from '@/features/notes/store';

/** Artboard: design/screens/NoteDraw.dc.html */

export default function NoteDraw() {
  const { c } = useTheme();
  const { id: param } = useLocalSearchParams<{ id?: string }>();
  const create = useNotes((s) => s.create);
  const update = useNotes((s) => s.update);
  const [id] = useState(() => param ?? uid());
  const note = useNotes((s) => s.notes.find((n) => n.id === id));
  const [tool, setTool] = useState<Tool>('Pen');

  // A sketch started from scratch gets a title so it reads well in lists.
  useEffect(() => {
    if (param) return;
    if (!useNotes.getState().notes.some((n) => n.id === id)) {
      create(null, id);
      update(id, { title: 'Sketch', blocks: [] });
    }
    router.setParams({ id });
  }, [param, id, create, update]);

  const strokes = note?.sketch ?? [];
  const undo = () => update(id, { sketch: strokes.slice(0, -1) });

  return (
    <Screen scroll={false} gap={12} style={{ paddingBottom: 28 }}
      header={<Header title={note ? titleOf(note) : 'Sketch'} sub="Sketch" back={{ label: 'All notes', to: 'NoteList' }}
        right={<Btn label="Undo" kind="s" onPress={undo} disabled={!strokes.length} />} />}>
      <View style={{ flex: 1, minHeight: 0, backgroundColor: '#ffffff', borderRadius: 28, overflow: 'hidden' }}>
        <SketchPad strokes={strokes} tool={tool} onStroke={(s) => update(id, { sketch: [...strokes, s] })} />
      </View>
      <View accessibilityRole="toolbar" style={{ backgroundColor: c.card, borderRadius: 28, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', gap: 4 }}>
        {TOOLS.map((t) => {
          const on = t === tool;
          return (
            <Pressable key={t} onPress={() => setTool(t)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <T size={15} w={600} color={on ? c.onink : c.ink}>{t}</T>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
