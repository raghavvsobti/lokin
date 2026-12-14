import { defineStat, registerStats } from '@/lib/stats';

declare module '@/lib/stats' {
  interface StatMap {
    /** The ids of the places a person switched off. Other features read this to hide their rows. */
    'discover.off': { arg: void; value: readonly string[] };
  }
}

registerStats([
  defineStat({ id: 'discover.off', needs: ['discover'], fn: (s) => s.discover.off }),
]);
