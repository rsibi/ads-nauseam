# AdsNauseam

A wall of good and bad billboards and out-of-home ads. Plain static site built with [Astro](https://astro.build): no logins, no database, no server.

## How it's organised

```
src/content/ads/        one .md file per ad (the file name becomes the URL)
public/ads/             the ad images
src/pages/index.astro   the front page (3-column wall)
src/pages/tags/         the Index page with tag filters
src/pages/hall-of-fame.astro  Hall of Fame
src/content/fixes/       one .md file per broken ad on the Fix-it desk
src/pages/fix-it/       the Fix-it desk, and a page for each broken ad
src/pages/ads/[id].astro  the page for a single ad (tall photos get a side-by-side layout automatically)
admin/                  the private admin page (its own Worker)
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
verdict: good             # good or bad
hall: fame                # optional: only for the standouts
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
link: "https://…"                   # optional link shown after the comment
linkLabel: "See the campaign"       # optional text for that link
---

Anything written here (optional) shows as longer notes on the ad's page.
```

3. Commit it to the branch Cloudflare publishes from. The site rebuilds in about a minute.

If a required field is missing or a tag has spaces or capitals, the build fails with a message naming the file, so a broken ad never goes live.

## Add or update a broken ad on the Fix-it desk

Only things that can be fixed go here; good and bad ads stay in `src/content/ads/`. Put the photo in `public/ads/`, then create `src/content/fixes/grand-opneing.md`:

```md
---
title: "Mattress store celebrates its grand opneing"
image: /ads/grand-opneing.jpg
imageAlt: "Yellow billboard reading Grand Opneing"
problem: typo                   # typo, screen-out, damaged, outdated or other
location: "Route 9, northbound"
mediaOwner: "Some Outdoor Co"   # the vendor ("Unknown" if not known)
spottedBy: "Alex"
reported: 2026-12-28
notified: 2026-12-29            # optional: add when you've told the vendor
acknowledged: 2026-12-30        # optional: add when they reply
fixed: 2027-01-04               # optional: add when it's fixed
comment: "Half the letters fell off."   # optional: what the person who spotted it said
update: "Emailed them on Monday."       # optional: your own comment about the fixing
photos:                         # optional: more photos, shown on its own page
  - image: /ads/grand-opneing-2.jpg
    caption: "All fixed."         # optional
    added: 2027-01-04
frontPage:                      # optional: also run it on the front page, as a Bad ad
  summary: "The subheadline."       # optional
  advertiser: "Mattress Co"         # optional
  tags: [typo]                      # optional
  added: 2026-12-28T09:30:00Z       # when it went on the front page
---
```

Every broken ad gets its own page at `/fix-it/grand-opneing/`. Without `frontPage` it's listed on the Fix-it desk only. With it, it's on the front page too, linking to that same page, with a "Needs fixing" label that turns to "Fixed" by itself.

To move a tip along, add the next date. The page works out the status, the filter counts and the number of days.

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

## Tips from visitors

The **Tip us off** page (`/tip/`) lets anyone send a photo, where they saw it, what they think, and optionally tick a problem (typo, screen out, damaged, outdated, other). A ticked problem marks the tip `"needsFixing": true`.

Tips never appear on the site by themselves. Each one is saved privately in the R2 bucket `ads-nauseam-tips` under `pending/<date-and-id>/`, as `photo.jpg` (or png/webp/heic) plus `tip.json`. Review them on the admin page (below).

The code is `worker/index.js` (the only server code) and `src/pages/tip/`.

### One-time setup

1. **R2 bucket.** Cloudflare dashboard → R2 → Create bucket → name it `ads-nauseam-tips`. Keep it private (no public access).
2. **Turnstile (spam check).** Cloudflare dashboard → Turnstile → Add widget. Add your site's hostname (e.g. `ads-nauseam.<you>.workers.dev`, plus any custom domain). Mode: Managed.
3. Put the **site key** in `src/config.ts` (`TURNSTILE_SITE_KEY`).
4. Put the **secret key** in Workers → ads-nauseam → Settings → Variables and Secrets → Add → type *Secret*, name `TURNSTILE_SECRET`.

Until steps 3 and 4 are done, every tip is rejected with "spam check failed". Nothing is saved.

## The admin page

`https://ads-nauseam-admin.rsibi93.workers.dev` lists new tips, the Fix-it desk and published ads. Publishing or editing there commits to `main`, and the public site rebuilds in a minute or two. Published tips move to `done/` in the bucket, binned ones to `binned/`.

It is a separate Worker (`admin/`) with its own address, so Cloudflare Access can lock all of it. It has two locks: Access only lets in your Cloudflare account, and the page itself checks that the email is `ADMIN_EMAIL`. Until both are set up, everyone gets "This page is private."

### One-time setup

1. **Create the Worker.** Cloudflare dashboard → Workers & Pages → Create → Import a repository → `ads-nauseam`. Project name `ads-nauseam-admin`, build command empty, deploy command `npx wrangler deploy -c admin/wrangler.jsonc`. Turn off builds for other branches.
2. **Lock it.** Open `ads-nauseam-admin` → Access → Protect this Worker behind Access → All traffic → Cloudflare account → Apply Access.
3. **GitHub token.** GitHub → Settings → Developer settings → Fine-grained tokens → Generate. Only the `ads-nauseam` repository, permission Contents: Read and write, nothing else.
4. **Secrets.** `ads-nauseam-admin` → Settings → Variables and Secrets → add two of type *Secret*: `GITHUB_TOKEN` (the token) and `ADMIN_EMAIL` (the email of your Cloudflare login).
