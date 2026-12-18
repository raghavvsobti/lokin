import '@/features';
import { registry } from '@/lib/registry';
import { useSquad } from '../store';

/**
 * Squad did not declare `media` on its `persisted()` spec, so a person's photo never showed up in
 * `mediaRefs()`. `sweepMedia` (run at launch) treats anything missing from every store's
 * `mediaRefs()` as an orphan and deletes it — so a person's photo file could vanish from under
 * them the next time the app started, even though the person record still pointed at it.
 */
describe('SQUAD-MediaRefs', () => {
  it('a photo saved on a person shows up in squad\'s mediaRefs, so sweepMedia keeps it', () => {
    const photo = { id: 'p1', path: 'media/squad/p1.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 1, createdAt: 1 };
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', photo } as never);
    const refs = registry.get('squad')!.mediaRefs();
    expect(refs).toContainEqual(photo);
  });

  it('a person with no photo contributes nothing', () => {
    useSquad.getState().addPerson({ name: 'Rohit', rel: 'Friend' } as never);
    const refs = registry.get('squad')!.mediaRefs();
    expect(refs.every((r) => r.path !== undefined)).toBe(true);
  });
});
