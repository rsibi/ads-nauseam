# AdsNauseam

A wall of good and bad billboards and out-of-home ads. Plain static site built with [Astro](https://astro.build): no logins, no database, no server.

## How it's organised

```
src/content/ads/        one .md file per ad (the file name becomes the URL)
public/ads/             the ad images
src/pages/index.astro   the front page (3-column wall)
src/pages/tags/         the Index page with tag filters
src/pages/hall-of-*.astro  Hall of Shame / Hall of Fame
src/pages/ads/[id].astro  the page for a single ad (tall photos get a side-by-side layout automatically)
src/styles/global.css   all the styling
public/_headers         security headers for Cloudflare Pages
```

## Add an ad

1. Put the photo in `public/ads/`, e.g. `public/ads/big-burger.jpg`. Keep it under ~500 KB (a phone photo resized to ~1600 px wide is plenty).
2. Create `src/content/ads/big-burger.md`:

```md
---
title: "Bigger Than Your Problems"
image: /ads/big-burger.jpg
imageAlt: "Billboard of a huge burger next to a motorway"
verdict: bad              # good or bad
hall: shame               # optional: shame or fame, for the standouts only
headline: "A punchier front-page line"   # optional, falls back to title
tags: [food-drink, too-much-text]   # lowercase-with-dashes
summary: "The short deck under the title on the ad page."
location: "A40, westbound"          # required ("Unknown" if not known)
spotted: 2026-12-13                 # optional: date seen in the wild ("Unknown" if blank)
added: 2026-12-15T09:30:00Z         # required: when it was added here; newest shows first
advertiser: "Burger Co"             # required ("Unknown" if not known)
mediaOwner: "Some Outdoor Co"       # required ("Unknown" if not known)
postedBy: "Alex"                    # required
posterComment: "What the person who spotted it thinks. *Asterisks* make italics."  # optional
ownerComment: "Your own note."      # optional
link: "https://…"                   # optional link shown after the comment
linkLabel: "See the campaign"       # optional text for that link
---

Anything written here (optional) shows as longer notes on the ad's page.
```

3. Commit it to the branch Cloudflare publishes from. The site rebuilds in about a minute.

If a required field is missing or a tag has spaces or capitals, the build fails with a message naming the file, so a broken ad never goes live.

**Images elsewhere later:** `image` can also be a full `https://…` URL, so photos can move to Cloudflare R2 without touching anything else. When that happens, add the R2 domain to `img-src` in `public/_headers`.

## Run it on your computer (optional)

Needs Node.js 22.23 or newer.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # builds the site into dist/
```

## Put it online with Cloudflare

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Import a repository**, and pick `rsibi/ads-nauseam`.
2. Fill in the setup screen:
   - **Project name:** `ads-nauseam` (must match `name` in `wrangler.jsonc`)
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Preview command:** `npx wrangler versions upload` (or leave the default)
   - **Enable Preview builds:** on, so other branches get their own preview link.
   - **Protect with Cloudflare Access:** off for a public site; on if only you (or your company) should see it for now.
3. Click **Deploy**. You get a `*.workers.dev` address; a custom domain can be added later under **Settings → Domains & Routes**.

`wrangler.jsonc` tells Cloudflare to serve the built `dist/` folder as a static site. The Node version comes from `.node-version`. Every push to `main` redeploys.
