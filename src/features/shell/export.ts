// Contract gap: @/lib/media has no "write text to a shareable file". Remove the disable when it has.
// eslint-disable-next-line no-restricted-imports
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { registry } from '@/lib/registry';
import { setSettings } from '@/lib/settings';
import { dayKey, now } from '@/lib/time';

/** The JSON the "Export everything" button writes. No photos, recordings or files (D28). */
export function buildExport(at = now()): { manifest: { app: 'betterish'; exportedAt: number; schema: Record<string, number>; media: false }; data: Record<string, unknown> } {
  const schema: Record<string, number> = {};
  for (const e of registry.list()) schema[e.name] = e.version;
  return { manifest: { app: 'betterish', exportedAt: at, schema, media: false }, data: redact(registry.snapshotAll()) };
}

/**
 * Take what must never sit in a plain file out of a copy of the snapshot: the vault index keeps a
 * legacy plain copy of a document until its first unlock, and a document name while "Show names in
 * alerts" is on. The encrypted list and the key are not in any store, so they are not exported.
 */
function redact(data: Record<string, unknown>): Record<string, unknown> {
  const vault = data.vault as { docs?: Record<string, unknown>[] } | undefined;
  if (!vault || !Array.isArray(vault.docs)) return data;
  return { ...data, vault: { ...vault, docs: vault.docs.map(({ plain: _plain, name: _name, ...rest }) => rest) } };
}

/** File name for today, `betterish-export-2026-12-10.json`. */
export const exportName = (at = now()): string => `betterish-export-${dayKey(at)}.json`;

/** Delete export files an earlier run left in the cache. The file holds everything in plain text, so it must not linger. */
export function sweepExports(): void {
  try {
    for (const f of Paths.cache.list()) if (f instanceof File && /^(?:betterish|lokin)-export-.*\.json$/.test(f.name)) f.delete();
  } catch {
    // Nothing to sweep, or the cache is not listable. The next export tries again.
  }
}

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
    sweepExports();
    const file = new File(Paths.cache, exportName(at));
    if (file.exists) file.delete();
    file.create({ intermediates: true });
    file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Betterish' });
  }
  setSettings({ lastExportAt: at });
}
