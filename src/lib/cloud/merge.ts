type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isRecord = (v: unknown): v is Obj & { id: string } => isObj(v) && typeof v.id === 'string';
const stamp = (v: Obj): number => (typeof v.updatedAt === 'number' ? v.updatedAt : 0);

/**
 * Merge two copies of one store. Lists of records (objects with an `id`) merge record by record:
 * the newer `updatedAt` wins, and a record only one side has is kept (deletes travel as
 * `deletedAt` tombstones, so nothing deleted comes back). A single record merges the same way.
 * Anything else (settings, plain values) takes the side that changed last: `localWins` says
 * whether this phone changed the store since the last sync.
 */
export function mergeStore(local: unknown, remote: unknown, localWins: boolean): unknown {
  if (Array.isArray(local) && Array.isArray(remote) && [...local, ...remote].every(isRecord) && local.length + remote.length > 0) {
    const out = new Map<string, Obj>();
    for (const r of remote as Obj[]) out.set(r.id as string, r);
    for (const l of local as Obj[]) {
      const r = out.get(l.id as string);
      if (!r || stamp(l) > stamp(r) || (stamp(l) === stamp(r) && localWins)) out.set(l.id as string, l);
    }
    // Keep this phone's order first, then anything new from the other side.
    const order = [...(local as Obj[]).map((x) => x.id as string), ...(remote as Obj[]).map((x) => x.id as string)];
    return [...new Set(order)].map((id) => out.get(id)!);
  }
  if (isRecord(local) && isRecord(remote) && local.id === remote.id) {
    return stamp(local) > stamp(remote) || (stamp(local) === stamp(remote) && localWins) ? local : remote;
  }
  if (isObj(local) && isObj(remote) && !isRecord(local) && !isRecord(remote)) {
    const out: Obj = {};
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      if (!(k in local)) out[k] = remote[k];
      else if (!(k in remote)) out[k] = local[k];
      else out[k] = mergeStore(local[k], remote[k], localWins);
    }
    return out;
  }
  return localWins ? local : remote;
}
