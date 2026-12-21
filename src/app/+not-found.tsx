import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect } from 'react';

import { resolveAddress } from '@/lib/routes';
import { EmptyState, Header, Screen } from '@/ui';

/**
 * A web address no screen matches: an old bookmark, a typed `/People` or `/Squad`, a wrong case.
 * Known names open their screen with the same params. Anything else says so and offers Today,
 * never a blank page.
 */
export default function NotFound() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const to = resolveAddress(pathname);
  useEffect(() => {
    if (!to) return;
    const kept = Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] !== 'not-found'));
    router.replace({ pathname: to, params: kept } as never);
  }, [to, params]);
  if (to) return null;
  return (
    <Screen header={<Header title="Not found" />}>
      <EmptyState title="This page isn't here." body="The link may be old or mistyped." action={{ label: 'Open Today', onPress: () => router.replace('/') }} />
    </Screen>
  );
}
