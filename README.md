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

Workers ("Create an app" > Import a repository): build command `node build.js`, deploy command `npx wrangler deploy` (uses `wrangler.jsonc`).

Pages (legacy workflow):

- Framework preset: None
- Build command: `node build.js`
- Build output directory: `dist`
- Environment variable (optional): `SITE_URL` = the site's address, e.g. `https://medioblog.pages.dev` (used for RSS and canonical links)
