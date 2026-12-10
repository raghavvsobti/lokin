/** True when persisted data is already in the v3 record shape (rows carry createdAt), so a v3 migration must pass it through. */
export function isV3(old: Record<string, unknown>): boolean {
  return Object.values(old).some((v) => Array.isArray(v) && v.some((r) => r && typeof r === 'object' && typeof (r as { createdAt?: unknown }).createdAt === 'number'));
}
