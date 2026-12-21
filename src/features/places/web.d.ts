/** The web map's two outside pieces that ship without types the phone build knows about. */
declare module 'maplibre-gl/dist/maplibre-gl.css';
declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react';
  export function createPortal(children: ReactNode, container: Element, key?: string | null): ReactPortal;
}
