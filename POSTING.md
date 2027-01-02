# How the daily MedioBlog post is written

Used by the daily scheduled task. Everything is published in the name of **Yves · MedioBlog**, © MedioBlog.

## File
`posts/YYYY-MM-DD-short-slug.md` (today's date in Lomé, UTC+0; slug in lowercase ASCII, hyphens):

```markdown
---
title: Titre accrocheur du jour (français)
date: YYYY-MM-DD
author: Yves · MedioBlog
mood: Motivé | Serein | Reconnaissant | Inspiré | Pensif | Fier
tags: [ia, business, création, afrique]   # 2 to 5 lowercase tags
---
```

Optional front matter, all safe to leave out:
- `cover: <scene>` forces the illustration. Scenes: `marche`, `internet`, `livraison`, `mode`, `adresse`, `message`, `monnaie`, `live`, `ia`, `confiance`, `competences`, `foire`, `carnet`. Without it, the site picks one from the title and tags, so put the main subject at the start of the title.
- `image: https://...` with `image_alt:` and `image_credit:` shows a real photo instead. Only use a photo we have the right to publish, and always credit it.
- `photo: /photos/<file>.jpg` with `photo_alt:` and `photo_credit:` places a real photo inside the post and in the home page's photo wall. Files live in `src/assets/photos/` (1080 x 720 JPEG). Use only photos we may publish, such as Pexels, and credit the photographer. Describe what the photo shows, never as if it were the event in the news. Do not pair an identifiable person with bad news.
- `video: https://www.youtube.com/watch?v=...` with `video_title:` adds a YouTube video. Only use a video whose page you opened and that matches the post.

In `## Ce qui se passe aujourd'hui`, start each item with `- **Short headline.**`: the video maker reads those lines.

## Body (French, warm, first person plural "on/nous" as MedioBlog, 350–650 words)
1. Intro: 2–3 sentences on the day's theme.
2. `## Ce qui se passe aujourd'hui`: 2–4 real, current items (AI tools, TikTok/Facebook/WhatsApp changes, economy in Togo and West Africa, holidays and events, creator/e-commerce news). Each with a source link `[source](https://...)`.
3. `## Ce que ça change pour toi`: what it means for creators, small businesses and entrepreneurs in francophone West Africa.
4. `## L'idée du jour`: one concrete idea to try (a build with free AI tools, a design or personalised item, a sales tip). Prices in FCFA.
5. `## Le conseil du jour`: one short, practical tip, as a `> ` quote.
6. Sign off: `*— Yves, MedioBlog*`

## Rules
- Only real, sourced facts. Never invent personal events, numbers, testimonials, clients or results.
- No health promises (no kilo claims), no before/after.
- Original writing: no copied text from sources (short quote under 15 words at most, with a link).
- One post per day: if today's file already exists, do nothing.
- Commit as `MedioBlog <229385863+geniusbrave2-beep@users.noreply.github.com>` with message `Post du jour : <title>`, push to `main`. Cloudflare Pages publishes it automatically.
