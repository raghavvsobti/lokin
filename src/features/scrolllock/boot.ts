import { startScrollLock } from './phone';
import { useScrollLock } from './store';

// The service keeps its own copy of the settings, so it works with Betterish closed. Keep that copy fresh.
if (typeof jest === 'undefined') {
  startScrollLock();
  // The GIFs for the covers: fetched at launch and when the lock is switched on, at most once a day.
  const kick = () => {
    const { refreshGifs } = require('./gifs') as typeof import('./gifs');
    void refreshGifs();
  };
  if (useScrollLock.persist.hasHydrated()) kick();
  useScrollLock.persist.onFinishHydration(kick);
  useScrollLock.subscribe((s, p) => { if (s.on && !p.on) kick(); });
}
