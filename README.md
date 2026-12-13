# AdsNauseam

A wall of good and bad billboards and out-of-home ads. Plain static site built with [Astro](https://astro.build): no logins, no database, no server.

## How it's organised

```
src/content/ads/        one .md file per ad (the file name becomes the URL)
public/ads/             the ad images
src/pages/index.astro   the home wall + tag filter
src/pages/ads/[id].astro  the page for a single ad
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
tags: [food-drink, too-much-text]   # lowercase-with-dashes
summary: "One line. Shown when you hover the ad on the wall."
location: "A40, westbound"          # optional
spotted: 2026-12-13                 # optional
advertiser: "Burger Co"             # optional
mediaOwner: "Some Outdoor Co"       # optional
postedBy: "Alex"                    # optional
posterComment: "What the person who spotted it thinks."  # optional
ownerComment: "Your own note."      # optional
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

## Put it online with Cloudflare Pages

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick the `ads-nauseam` repository and the branch to publish.
3. Build settings:
   - **Framework preset:** Astro
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Save and deploy. You get a `*.pages.dev` address; a custom domain can be added later under **Custom domains**.

The Node version comes from `.node-version` in this repo, so nothing else needs setting. Every push to the chosen branch redeploys; pushes to other branches get their own preview URLs.
