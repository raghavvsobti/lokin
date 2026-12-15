/** The Spark jar: Spark you do not spend grows 2% a week, up to +50 a week. */
export const JAR_RATE = 0.02;
export const JAR_MAX = 50;

/** What a week adds to a balance of `unspent` Spark. */
export const jarGrowth = (unspent: number): number => Math.min(JAR_MAX, Math.floor(Math.max(0, unspent) * JAR_RATE));
