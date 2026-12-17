import { useEffect } from 'react';
import { Platform, View } from 'react-native';

import { HERO, useTheme } from '@/theme';

/**
 * The moving parts of the desktop web layouts, done in plain CSS so nothing runs per frame in JS:
 * pages and tiles rise in when a screen opens, tiles lift under the pointer, colours cross-fade when
 * the theme or the light and dark mode changes, and two soft lights drift behind the page.
 * "Reduce motion" in the system settings turns all of it off.
 */
const CSS = `
@keyframes lk-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes lk-pop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
@keyframes lk-drift-a{0%{transform:translate(-8%,-6%) scale(1)}50%{transform:translate(22%,14%) scale(1.15)}100%{transform:translate(-8%,-6%) scale(1)}}
@keyframes lk-drift-b{0%{transform:translate(10%,8%) scale(1.1)}50%{transform:translate(-24%,-12%) scale(.95)}100%{transform:translate(10%,8%) scale(1.1)}}
[data-testid="web-shell"],[data-testid="web-shell"] *{transition:background-color .28s ease,border-color .28s ease}
[data-testid="web-shell"] [data-testid="page-head"]{animation:lk-rise .42s cubic-bezier(.2,.8,.2,1) backwards}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*{animation:lk-rise .5s cubic-bezier(.2,.8,.2,1) backwards}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(1){animation-delay:.04s}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(2){animation-delay:.09s}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(3){animation-delay:.14s}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(4){animation-delay:.19s}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(5){animation-delay:.24s}
[data-testid="web-shell"] [data-testid="page-scroll"]>div>*:nth-child(n+6){animation-delay:.28s}
[data-testid="web-shell"] [data-testid="bento"]>*{animation:lk-pop .46s cubic-bezier(.2,.8,.2,1) backwards;transition:transform .2s cubic-bezier(.2,.8,.2,1),filter .2s ease,background-color .28s ease,border-color .28s ease}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(1){animation-delay:.05s}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(2){animation-delay:.11s}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(3){animation-delay:.17s}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(4){animation-delay:.23s}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(5){animation-delay:.29s}
[data-testid="web-shell"] [data-testid="bento"]>*:nth-child(n+6){animation-delay:.34s}
[data-testid="web-shell"] [data-testid="bento"]>*:hover{transform:translateY(-4px);filter:drop-shadow(0 14px 18px rgba(23,20,15,.12))}
[data-testid="web-shell"] [data-testid="aura-a"]{animation:lk-drift-a 46s ease-in-out infinite}
[data-testid="web-shell"] [data-testid="aura-b"]{animation:lk-drift-b 58s ease-in-out infinite}
[data-testid="web-shell"] [role="button"],[data-testid="web-shell"] [role="link"],[data-testid="web-shell"] [role="tab"]{transition:transform .16s ease,background-color .2s ease,border-color .2s ease,box-shadow .16s ease,opacity .16s ease}
@media (prefers-reduced-motion: reduce){[data-testid="web-shell"],[data-testid="web-shell"] *{animation:none!important;transition:none!important}}
`;

let mounted = 0;

/** The soft drifting lights behind a desktop page. Also installs the shared motion CSS, once. */
export function WebLife() {
  const { dark, pro } = useTheme();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    mounted += 1;
    let el = document.getElementById('lk-life');
    if (!el) {
      el = document.createElement('style');
      el.id = 'lk-life';
      el.textContent = CSS;
      document.head.appendChild(el);
    }
    return () => {
      mounted -= 1;
      if (mounted === 0) document.getElementById('lk-life')?.remove();
    };
  }, []);
  // Professional themes keep the page still and plain behind the content.
  if (Platform.OS !== 'web' || pro) return null;
  const a = dark ? '1f' : '24';
  const b = dark ? '1c' : '33';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <View testID="aura-a" style={{ position: 'absolute', top: '-20%', left: '-10%', width: '60%', aspectRatio: 1, borderRadius: 9999, backgroundImage: `radial-gradient(closest-side, ${HERO.pop}${a}, ${HERO.pop}00)` } as object} />
      <View testID="aura-b" style={{ position: 'absolute', bottom: '-30%', right: '-10%', width: '55%', aspectRatio: 1, borderRadius: 9999, backgroundImage: `radial-gradient(closest-side, ${HERO.sky}${b}, ${HERO.sky}00)` } as object} />
    </View>
  );
}
