import { getCollection, type CollectionEntry } from 'astro:content';
import { inferRemoteSize } from 'astro:assets';
import { imageMetadata } from 'astro/assets/utils';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export interface Ad {
  id: string;
  /** Its page. A broken ad has just one, on the Fix-it desk, wherever it's linked from. */
  href: string;
  data: CollectionEntry<'ads'>['data'];
  /** The file it comes from. */
  entry: CollectionEntry<'ads'> | CollectionEntry<'fixes'>;
  /** Set when this is a broken ad from the Fix-it desk that also runs on the front page. */
  fix?: 'open' | 'fixed';
}

/** A Fix-it tip with a frontPage section, in the same shape as any other ad. */
function fromFix(entry: CollectionEntry<'fixes'>): Ad[] {
  const { frontPage: front, ...d } = entry.data;
  if (!front) return [];
  return [{
    id: entry.id, href: `/fix-it/${entry.id}/`, entry, fix: d.fixed ? 'fixed' : 'open',
    data: {
      title: d.title, image: d.image, imageAlt: d.imageAlt, verdict: 'bad', tags: front.tags,
      summary: front.summary ?? '', location: d.location, added: front.added, advertiser: front.advertiser,
      mediaOwner: d.mediaOwner, postedBy: d.spottedBy, posterComment: d.comment,
    },
  }];
}

/** Everything on the front page, most recently added to the site first. */
export async function getAds(): Promise<Ad[]> {
  const ads: Ad[] = (await getCollection('ads')).map((entry) => ({ id: entry.id, href: `/ads/${entry.id}/`, data: entry.data, entry }));
  const all = [...ads, ...(await getCollection('fixes')).flatMap(fromFix)];
  return all.sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
}

/** Image width/height, read at build time, so pages can reserve space and pick a layout. */
export async function imageSize(src: string): Promise<{ width: number; height: number }> {
  if (src.startsWith('https://')) {
    const { width, height } = await inferRemoteSize(src);
    return { width, height };
  }
  const data = await readFile(path.join(process.cwd(), 'public', src));
  const { width, height } = await imageMetadata(new Uint8Array(data), src);
  return { width, height };
}

/** A ready-to-edit email to the advertiser. */
export function noteTo(d: { title: string; advertiser: string; location: string; comment?: string }): string {
  const body = [
    `Hello${d.advertiser !== 'Unknown' ? ` ${d.advertiser} team` : ''},`, '',
    `I saw your ad "${d.title}" in ${d.location}.`, '',
    (d.comment ?? '').replace(/\*/g, ''), '',
    'Thanks,',
  ].join('\n');
  return `mailto:?subject=${encodeURIComponent(`About your ad: ${d.title}`)}&body=${encodeURIComponent(body)}`;
}

export const fixLabel = { open: 'Needs fixing', fixed: 'Fixed' } as const;
export const hallLabel = { fame: 'Hall of Fame' } as const;
