export const PARTS = ['Engine oil', 'Oil filter', 'Wipers', 'Tyres', 'Battery', 'Brake pads', 'AC filter'] as const;
export type Part = (typeof PARTS)[number];
export const JOBS = [...PARTS, 'Full service', 'Wash', 'Other'] as const;
export type Job = (typeof JOBS)[number];
export const isPart = (j: string): j is Part => (PARTS as readonly string[]).includes(j);
