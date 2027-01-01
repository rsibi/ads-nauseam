import { getCollection, type CollectionEntry } from 'astro:content';
import { inferRemoteSize } from 'astro:assets';
import { imageMetadata } from 'astro/assets/utils';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export interface Ad {
  id: string;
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
    id: entry.id, entry, fix: d.fixed ? 'fixed' : 'open',
    data: {
      title: front.title ?? d.title, image: d.image, imageAlt: d.imageAlt, verdict: 'bad', tags: front.tags,
      summary: front.summary ?? '', location: d.location, added: front.added, advertiser: front.advertiser,
      mediaOwner: d.mediaOwner, postedBy: d.spottedBy, posterComment: d.comment, ownerComment: front.take,
    },
  }];
}

/** Everything on the front page, most recently added to the site first. */
export async function getAds(): Promise<Ad[]> {
  const ads: Ad[] = (await getCollection('ads')).map((entry) => ({ id: entry.id, data: entry.data, entry }));
  const all = [...ads, ...(await getCollection('fixes')).flatMap(fromFix)];
  const twice = all.find((a, i) => all.findIndex((b) => b.id === a.id) !== i);
  if (twice) throw new Error(`"${twice.id}.md" is in both src/content/ads and src/content/fixes. Rename one: they'd share a page.`);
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

export const fixLabel = { open: 'Needs fixing', fixed: 'Fixed' } as const;
export const hallLabel = { fame: 'Hall of Fame' } as const;
