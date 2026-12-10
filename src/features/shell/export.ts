// Contract gap: @/lib/media has no "write text to a shareable file". Remove the disable when it has.
// eslint-disable-next-line no-restricted-imports
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { registry } from '@/lib/registry';
import { setSettings } from '@/lib/settings';
import { dayKey, now } from '@/lib/time';

/** The JSON the "Export everything" button writes. No photos, recordings or files (D28). */
export function buildExport(at = now()): { manifest: { app: 'lokin'; exportedAt: number; schema: Record<string, number>; media: false }; data: Record<string, unknown> } {
  const schema: Record<string, number> = {};
  for (const e of registry.list()) schema[e.name] = e.version;
  return { manifest: { app: 'lokin', exportedAt: at, schema, media: false }, data: registry.snapshotAll() };
}

/** File name for today, `lokin-export-2026-12-10.json`. */
export const exportName = (at = now()): string => `lokin-export-${dayKey(at)}.json`;

/** Write the export and open the share sheet. Records the time on success. */
export async function exportEverything(): Promise<void> {
  const at = now();
  const text = JSON.stringify(buildExport(at));
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = exportName(at);
    a.click();
  } else {
    const file = new File(Paths.cache, exportName(at));
    if (file.exists) file.delete();
    file.create({ intermediates: true });
    file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export lokin' });
  }
  setSettings({ lastExportAt: at });
}
