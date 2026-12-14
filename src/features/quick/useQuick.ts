import { go } from '@/lib/routes';
import { toast } from '@/ui/feedback';

import { type QuickAction } from './actions';

/** Run an action from inside the app: write, say so (with Undo), and go there. */
export function perform(a: QuickAction): void {
  const r = a.run();
  if (r.toast) toast(r.toast, r.undo ? { action: { label: 'Undo', onPress: r.undo } } : {});
  go(r.to, r.params);
}
