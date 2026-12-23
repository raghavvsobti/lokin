/** Photo and file helpers for the care forms. Drafts keep picked files out of the library until Save. */
import { useEffect, useRef } from 'react';

import { newId } from '@/lib/id';
import { commitDraft, discardDraft, uriOf, type MediaFail, type MediaRef } from '@/lib/media';

/** A file the v1 build kept as a plain uri is shown from there. Everything else lives in app storage. */
export const refUri = (ref: MediaRef): string => (/^[a-z][a-z0-9+.-]*:/i.test(ref.path) ? ref.path : uriOf(ref));

/** The words for a pick that did not work, or null when the person only backed out. */
export function failLine(reason: MediaFail, what: 'photo' | 'file' = 'photo'): string | null {
  switch (reason) {
    case 'cancelled': return null;
    case 'denied': return `Betterish needs permission to use your ${what}s. Allow it and try again.`;
    case 'blocked': return `${what === 'photo' ? 'Photos' : 'Files'} are blocked for Betterish. Open settings to allow them.`;
    case 'too-big': return `That ${what} is too big.`;
    case 'no-space': return 'Your phone is full. Free some space and try again.';
    case 'unsupported': return `Betterish cannot use that kind of ${what}.`;
    default: return `Couldn't add the ${what}. Try again.`;
  }
}

/** One draft per form. Files picked into it are kept on `commit` and removed when the form closes unsaved. */
export function useDraft(): { draftId: string; commit: (refs: readonly MediaRef[]) => Promise<MediaRef[]> } {
  const id = useRef(newId());
  const saved = useRef(false);
  useEffect(() => {
    const draftId = id.current;
    return () => { if (!saved.current) void discardDraft(draftId); };
  }, []);
  return {
    draftId: id.current,
    commit: async (refs) => {
      saved.current = true;
      const map = await commitDraft(id.current);
      return refs.map((r) => map[r.id] ?? r);
    },
  };
}

/** `PDF, 2 pages`, `Photo`, `File` from a stored file. */
export function fileLine(ref: MediaRef): string {
  if (ref.mime === 'application/pdf') return 'PDF';
  return ref.kind === 'photo' || ref.mime.startsWith('image/') ? 'Photo' : 'File';
}
