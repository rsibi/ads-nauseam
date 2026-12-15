import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One ad = one markdown file in src/content/ads/.
// The file name (without .md) becomes the ad's URL: /ads/<file-name>/
const ads = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ads' }),
  schema: z.object({
    title: z.string(),
    // Either a path inside /public (e.g. "/ads/foo.jpg") or a full https:// URL,
    // so images can later move to Cloudflare R2 without changing anything else.
    image: z.string().refine((v) => v.startsWith('/') || v.startsWith('https://'), {
      message: 'image must start with "/" or "https://"',
    }),
    imageAlt: z.string(),
    verdict: z.enum(['good', 'bad']),
    // Optional: put the ad in the Hall of Shame or Hall of Fame (only the standouts).
    hall: z.enum(['shame', 'fame']).optional(),
    // Optional punchier line for the front page; falls back to the title.
    headline: z.string().optional(),
    // Lowercase words joined by dashes, e.g. "too-much-text".
    tags: z.array(z.string().regex(/^[a-z0-9-]+$/, 'tags must be lowercase-with-dashes')).default([]),
    // The short deck under the title on the ad's page.
    summary: z.string(),
    // These four always show under the photo. Write "Unknown" if you don't know.
    location: z.string().min(1),
    // When the ad was spotted in the wild. Optional; shows "Unknown" if blank.
    spotted: z.coerce.date().optional(),
    // When the ad was added to this site. Required; lists are sorted newest first by this.
    added: z.coerce.date(),
    advertiser: z.string().min(1),
    mediaOwner: z.string().min(1),
    postedBy: z.string().min(1),
    // Words wrapped in *asterisks* show in italics.
    posterComment: z.string().optional(),
    // Optional link to more about the ad (campaign page, social post). Must be https://.
    link: z.string().url().startsWith('https://').optional(),
    linkLabel: z.string().optional(),
    ownerComment: z.string().optional(),
  }),
});

export const collections = { ads };
