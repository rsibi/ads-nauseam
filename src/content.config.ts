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
    // Optional: put the ad in the Hall of Fame (only the standouts).
    hall: z.enum(['fame']).optional(),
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

// One broken ad = one markdown file in src/content/fixes/, shown on /fix-it/.
// The status is the last step with a date, so moving a tip along = adding a date.
const fixes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/fixes' }),
  schema: z.object({
    title: z.string().min(1),
    image: z.string().refine((v) => v.startsWith('/') || v.startsWith('https://'), {
      message: 'image must start with "/" or "https://"',
    }),
    imageAlt: z.string(),
    problem: z.enum(['typo', 'screen-out', 'damaged', 'outdated', 'other']),
    location: z.string().min(1),
    mediaOwner: z.string().min(1),
    spottedBy: z.string().min(1),
    reported: z.coerce.date(),
    notified: z.coerce.date().optional(),
    acknowledged: z.coerce.date().optional(),
    fixed: z.coerce.date().optional(),
    // Optional. What the person who spotted it said is happening. Shows in a small box
    // on the desk, and on its page if it's on the front page too. *Asterisks* make italics.
    comment: z.string().optional(),
    // Optional. Add this to also run it on the front page, as a Bad ad with its own
    // page at /ads/<file-name>/. Leave it out and it stays on the Fix-it desk only.
    frontPage: z.object({
      // Falls back to the title above.
      title: z.string().optional(),
      // Both optional, and only shown on the front-page version: the line under the
      // headline, and your own commentary (next to the comment above, not instead of it).
      summary: z.string().optional(),
      take: z.string().optional(),
      advertiser: z.string().min(1).default('Unknown'),
      tags: z.array(z.string().regex(/^[a-z0-9-]+$/, 'tags must be lowercase-with-dashes')).default([]),
      added: z.coerce.date(),
    }).optional(),
  }).refine((d) => {
    const dates = [d.reported, d.notified, d.acknowledged, d.fixed].filter((v) => v !== undefined);
    return dates.every((v, i) => i === 0 || v >= dates[i - 1]);
  }, { message: 'dates must be in order: reported, notified, acknowledged, fixed' }),
});

export const collections = { ads, fixes };
