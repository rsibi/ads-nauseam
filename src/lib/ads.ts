import { getCollection, type CollectionEntry } from 'astro:content';
import { inferRemoteSize } from 'astro:assets';
import { imageMetadata } from 'astro/assets/utils';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type Ad = CollectionEntry<'ads'>;

/** All ads, newest first (ads without a date go last). */
export async function getAds(): Promise<Ad[]> {
  return (await getCollection('ads')).sort(
    (a, b) => (b.data.spotted?.getTime() ?? 0) - (a.data.spotted?.getTime() ?? 0),
  );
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

export const hallLabel = { shame: 'Hall of Shame', fame: 'Hall of Fame' } as const;
