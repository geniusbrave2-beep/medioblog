# MedioBlog

Le quotidien, une page à la fois. A daily-happenings blog, built as a static site and hosted on Cloudflare Pages.

## How it works

- Every post is one Markdown file in `posts/`, named `YYYY-MM-DD-short-title.md`.
- `node build.js` turns them into a static site in `dist/` (home feed, one page per post, RSS feed, 404). No dependencies.
- Cloudflare Pages is connected to this repo: every push to `main` rebuilds and publishes the site.

## Add a daily post

Create `posts/2026-12-10-mon-titre.md`:

```markdown
---
title: Mon titre du jour
date: 2026-12-10
mood: Motivé
tags: [business, famille]
---
Le récit de la journée. Une ligne vide entre les paragraphes.

**Gras**, *italique*, [liens](https://exemple.com), listes avec `- `, citations avec `> `.
```

Commit and push to `main`. Cloudflare publishes it in about a minute. Add `draft: true` to keep a post unpublished.

## Cloudflare settings

Hosted on Cloudflare Pages (https://medioblog.pages.dev):

- Framework preset: None
- Build command: `node build.js`
- Build output directory: `dist`
- Environment variable (optional): `SITE_URL` = the site's address, e.g. `https://medioblog.pages.dev` (used for RSS and canonical links)

## Look, videos and ads

- `src/scenes.js`: the illustrations. Every post gets one automatically (see `POSTING.md`).
- `site.config.json`, `season`: the Christmas look switches on and off by itself between these dates (MM-DD).
- `node tools/media.js <post-name>`: makes a short video of a post (needs Playwright and ffmpeg). Commit the files it writes in `src/assets/videos/`; the site picks them up. `noel` and `og` rebuild the Christmas video and the share images.
- `site.config.json`, `ads`: ad spaces are built in but invisible. Add `?pub` to any address to see them. Once Google AdSense approves the site, fill in `client` (`ca-pub-...`) and the slot numbers, then set `enabled` to `true`.
