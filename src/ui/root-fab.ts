import type { ComponentType } from 'react';

let fab: ComponentType | null = null;

/** A feature hands the page shell one floating button for the tab pages. */
export function setRootFab(c: ComponentType | null): void {
  fab = c;
}

export const rootFab = (): ComponentType | null => fab;
