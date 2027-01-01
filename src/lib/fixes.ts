import { getCollection, type CollectionEntry } from 'astro:content';

export type Fix = CollectionEntry<'fixes'>;

/** The steps a broken ad goes through, in order. Each one is a date field in the tip's file. */
export const STEPS = [
  { id: 'reported', label: 'Reported' },
  { id: 'notified', label: 'Vendor notified' },
  { id: 'acknowledged', label: 'Vendor acknowledged' },
  { id: 'fixed', label: 'Fixed' },
] as const;
export type Status = (typeof STEPS)[number]['id'];

/** Same problem types as the tip form (src/pages/tip/index.astro). */
export const PROBLEMS = {
  typo: 'Typo',
  'screen-out': 'Screen out',
  damaged: 'Damaged',
  outdated: 'Outdated',
  other: 'Other',
} as const;

/** Every broken-ad tip, most recently reported first. */
export async function getFixes(): Promise<Fix[]> {
  return (await getCollection('fixes')).sort((a, b) => b.data.reported.getTime() - a.data.reported.getTime());
}

/** How far a tip has got: the last step that has a date. */
export function statusIndex(fix: Fix): number {
  return STEPS.findLastIndex((s) => fix.data[s.id]);
}
