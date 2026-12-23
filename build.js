// MedioBlog static site builder. No dependencies: `node build.js` -> dist/
// Each post is a Markdown file in posts/ named YYYY-MM-DD-slug.md with front matter.
const fs = require('fs'), path = require('path');
const scenes = require('./src/scenes.js');
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.config.json'), 'utf8'));
const SITE = { name: 'MedioBlog', author: 'Yves · MedioBlog', year: new Date().getFullYear(), url: process.env.SITE_URL || 'https://medioblog.pages.dev', desc: "Le quotidien, une page à la fois. Le carnet de bord de MedioBlog." };
const OUT = path.join(__dirname, 'dist');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fr = (s, o) => parseDate(s).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...o });

function frontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':'); if (i < 0) continue;
    const k = line.slice(0, i).trim(); let v = line.slice(i + 1).trim();
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1).split(',').map(t => t.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    else v = v.replace(/^["']|["']$/g, '');
    meta[k] = v;
  }
  return { meta, body: m[2] };
}

// Espaces insécables de la ponctuation française, pour ne jamais commencer une ligne par « : »
const typo = s => String(s).replace(/ ([:;!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
function inline(t) {
  return esc(typo(t))
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => /^(https:\/\/|\/)/.test(u) ? `<img src="${u}" alt="${a}" loading="lazy">` : '')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => /^(https?:\/\/|\/|#)/.test(u) ? `<a href="${u}">${a}</a>` : a)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
}
function markdown(src) {
  const blocks = src.trim().split(/\n\s*\n/);
  return blocks.map(b => {
    const lines = b.split('\n');
    if (/^#{2,4} /.test(b)) { const n = b.match(/^#+/)[0].length; return `<h${n}>${inline(b.replace(/^#+ /, ''))}</h${n}>`; }
    if (lines.every(l => /^[-*] /.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (lines.every(l => /^\d+\. /.test(l))) return `<ol>${lines.map(l => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    if (lines.every(l => /^> ?/.test(l))) return `<blockquote>${inline(lines.map(l => l.replace(/^> ?/, '')).join(' '))}</blockquote>`;
    return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('\n');
}
const plain = s => s.replace(/[#*>\[\]!`_-]/g, '').replace(/\(([^)]*)\)/g, '').replace(/\s+/g, ' ').trim();

const VIDEOS = path.join(__dirname, 'src', 'assets', 'videos');
const hasVideo = n => fs.existsSync(path.join(VIDEOS, n + '.mp4'));
const youtubeId = v => (String(v || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|^)([\w-]{11})(?:$|[?&#])/) || [])[1] || '';
const httpsUrl = u => /^(https:\/\/|\/)[^\s"']+$/.test(u || '') ? u : '';

const posts = fs.readdirSync(path.join(__dirname, 'posts')).filter(f => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f)).map(f => {
  const { meta, body } = frontMatter(fs.readFileSync(path.join(__dirname, 'posts', f), 'utf8'));
  const date = meta.date || f.slice(0, 10);
  const slug = f.replace(/\.md$/, '');
  const tags = [...new Set((Array.isArray(meta.tags) ? meta.tags : (meta.tags ? String(meta.tags).split(',').map(t => t.trim()) : [])).map(t => t.toLowerCase().replace(/\s+/g, '-')))];
  const text = typo(plain(body));
  return { slug, date, title: typo(meta.title || slug), author: meta.author || SITE.author, mood: meta.mood || '', tags, html: markdown(body), text,
    excerpt: text.length > 220 ? text.slice(0, 220).replace(/\s+\S*$/, '') + '…' : text, minutes: Math.max(1, Math.round(text.split(' ').length / 200)),
    cover: meta.cover || '', image: httpsUrl(meta.image), imageAlt: meta.image_alt || '', imageCredit: meta.image_credit || '',
    photo: httpsUrl(meta.photo), photoAlt: typo(meta.photo_alt || ''), photoCredit: meta.photo_credit || '',
    youtube: youtubeId(meta.video), videoTitle: meta.video_title || '', clip: hasVideo(slug), draft: meta.draft === 'true' };
}).filter(p => !p.draft).sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));
// Une scène par post, en évitant de répéter celle des deux posts précédents.
[...posts].reverse().reduce((recent, p) => { p.scene = scenes.pick(p, recent); return [p.scene, ...recent].slice(0, 2); }, []);

// Habillage de Noël : actif entre season.from et season.to (MM-JJ), sans rien à retirer à la main.
// Le site est reconstruit à chaque post du jour, donc la date de construction suffit.
const now = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10), md = now.slice(5);
const NOEL = CONFIG.season.from > CONFIG.season.to ? md >= CONFIG.season.from || md <= CONFIG.season.to : md >= CONFIG.season.from && md <= CONFIG.season.to;
const year = +now.slice(0, 4);

const picture = (p, eager) => p.image ? `<img src="${esc(p.image)}" alt="${esc(p.imageAlt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>` : scenes.svg(p.scene, { noel: NOEL });
const PLAY = '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>';

// Publicités : rien ne s'affiche tant que ads.enabled est false. Ajouter ?pub à l'adresse montre les emplacements.
const ad = where => {
  const slot = CONFIG.ads.slots[where] || '';
  if (CONFIG.ads.enabled && CONFIG.ads.client && slot) return `<aside class="ad on" aria-label="Publicité"><small>Publicité</small><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(CONFIG.ads.client)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script></aside>`;
  return `<aside class="ad" data-ad="${where}" aria-label="Publicité" hidden><small>Publicité</small><span>Emplacement réservé</span></aside>`;
};

const videos = [
  ...(NOEL && hasVideo('noel') ? [{ src: '/videos/noel.mp4', poster: '/videos/noel.jpg', title: 'Joyeux Noël de la part de MedioBlog', note: 'Le mois de décembre en images', href: '' }] : []),
  ...posts.filter(p => p.clip || p.youtube).slice(0, 6).map(p => p.clip
    ? { src: `/videos/${p.slug}.mp4`, poster: `/videos/${p.slug}.jpg`, title: p.title, note: fr(p.date, { day: 'numeric', month: 'long' }), href: `/posts/${p.slug}/` }
    : { yt: p.youtube, scene: p.scene, title: p.videoTitle || p.title, note: fr(p.date, { day: 'numeric', month: 'long' }), href: `/posts/${p.slug}/` })
].slice(0, 4);
const vAttrs = v => `data-video="${esc(v.src || '')}" data-yt="${esc(v.yt || '')}" data-title="${esc(v.title)}" data-href="${esc(v.href)}"`;
const vThumb = v => v.poster ? `<img src="${esc(v.poster)}" alt="" loading="lazy" width="1280" height="720">` : scenes.svg(v.scene, { alt: false });
const videoCard = v => `<button class="vid" type="button" ${vAttrs(v)}><span class="frame">${vThumb(v)}${PLAY}</span><strong>${esc(v.title)}</strong><small>${esc(v.note)}</small></button>`;
const pop = videos[0];

const css = fs.readFileSync(path.join(__dirname, 'src', 'style.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'src', 'site.js'), 'utf8');
const AVENT = NOEL && posts.some(p => p.date >= `${year}-12-01` && p.date <= `${year}-12-24`);
const masthead = `<header class="mast"><div class="wrap"><a class="logo" href="/">Medio<b>Blog</b></a><nav aria-label="Navigation principale">${AVENT ? '<a href="/#avent">Calendrier</a>' : ''}${videos.length ? '<a href="/#videos">Vidéos</a>' : ''}<a href="/#posts">Tous les posts</a></nav></div></header>`;
const page = ({ title, desc, body, canonical, image = 'accueil', type = 'website' }) => `<!DOCTYPE html>
<html lang="fr"${NOEL ? ' class="noel"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta name="author" content="${esc(SITE.author)}"><meta name="copyright" content="© ${SITE.year} MedioBlog">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="${type}">
<meta property="og:image" content="${esc(/^https:/.test(image) ? image : `${SITE.url}/og/${image}.jpg`)}"><meta name="twitter:card" content="summary_large_image">
${SITE.url && canonical ? `<link rel="canonical" href="${esc(SITE.url + canonical)}">` : ''}
<link rel="alternate" type="application/rss+xml" title="${SITE.name}" href="/feed.xml">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%23101a4f'/><text x='16' y='23' font-size='18' text-anchor='middle' fill='%23ffc24b' font-family='Georgia' font-weight='700'>M</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
${CONFIG.ads.enabled && CONFIG.ads.client ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(CONFIG.ads.client)}" crossorigin="anonymous"></script>` : ''}
<style>${css}</style></head><body>${masthead}
${body}
<footer><div class="wrap"><a class="logo" href="/">Medio<b>Blog</b></a><p>${NOEL ? 'Joyeuses fêtes à toi et aux tiens. ' : ''}Un post par jour, écrit par Yves.</p><p>© ${SITE.year} MedioBlog. Tous droits réservés. <a href="/feed.xml">RSS</a></p></div></footer>
<dialog id="player" aria-label="Lecteur vidéo"><div class="screen"></div><div class="bar"><strong></strong><a class="btn" hidden>Lire le post</a><button class="btn ghost" type="button" data-close>Fermer</button></div></dialog>
${pop ? `<aside class="pop" id="pop" hidden aria-label="Vidéo du moment"><button class="x" type="button" aria-label="Fermer la vidéo">×</button><button class="open" type="button" ${vAttrs(pop)}><span class="frame">${pop.src ? `<video muted loop playsinline preload="none" poster="${esc(pop.poster)}" data-src="${esc(pop.src)}"></video>` : vThumb(pop)}${PLAY}</span><strong>${esc(pop.title)}</strong></button></aside>` : ''}
<script>${js}</script></body></html>`;

const topTags = Object.entries(posts.flatMap(p => p.tags).reduce((n, t) => (n[t] = (n[t] || 0) + 1, n), {})).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([t]) => t);
const tagName = t => t.replace(/-/g, ' ').replace('e commerce', 'e-commerce').replace('bien être', 'bien-être').replace(/^ia$/, 'IA').replace('whatsapp', 'WhatsApp').replace('tiktok', 'TikTok');
const when = p => `<span class="when">${esc(fr(p.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${p.minutes} min</span>`;
const card = p => `<a class="post" href="/posts/${p.slug}/" data-tags="${esc(p.tags.join(' '))}" data-text="${esc((p.title + ' ' + p.excerpt + ' ' + p.tags.map(tagName).join(' ')).toLowerCase())}"><span class="pic">${picture(p)}${p.clip || p.youtube ? '<span class="flag">Vidéo</span>' : ''}</span><span class="txt">${when(p)}<h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p></span></a>`;

// Calendrier de l'avent : une case par jour, du premier post de décembre au 24. Chaque case ouvre le post du jour.
const avent = () => {
  const byDay = new Map(posts.filter(p => p.date.startsWith(`${year}-12-`)).map(p => [+p.date.slice(8), p]));
  if (!AVENT) return '';
  const first = Math.min(...byDay.keys());
  let h = '';
  for (let d = first; d <= 24; d++) {
    const p = byDay.get(d);
    h += p ? `<a class="door" href="/posts/${p.slug}/" title="${esc(p.title)}" aria-label="${d} décembre : ${esc(p.title)}">${p.image ? picture(p) : scenes.svg(p.scene, { alt: false })}<b>${d}</b></a>` : `<div class="door shut" aria-label="${d} décembre : à venir"><b>${d}</b></div>`;
  }
  return `<section class="avent" id="avent"><div class="wrap"><div class="sec"><h2>Le calendrier de l'avent</h2><p>Chaque jour ouvre une case, chaque case ouvre un post.</p></div><div class="doors">${h}</div></div></section>`;
};

// Vraies photos, une par post au plus (front matter `photo:`).
const shots = posts.filter(p => p.photo).slice(0, 5);
const gallery = shots.length < 3 ? '' : `<section class="shots" id="photos"><div class="wrap"><div class="sec"><h2>En photos</h2><p>Photos d'illustration. Touche une image pour lire le post.</p></div><div class="wall">${shots.map(p => `<a href="/posts/${p.slug}/"><img src="${esc(p.photo)}" alt="${esc(p.photoAlt)}" loading="lazy" width="1080" height="720"><span>${esc(p.title.split(/\s:\s/)[0])}</span></a>`).join('')}</div></div></section>`;
const [lead, ...others] = posts, side = others.slice(0, 3);
const home = page({
  title: `${SITE.name} · le quotidien, une page à la fois`, desc: SITE.desc, canonical: '/',
  body: `<section class="hero">${scenes.hero(NOEL)}<div class="wrap"><div class="say"><h1>${NOEL ? 'Noël au quotidien, une page à la fois.' : 'Le quotidien, une page à la fois.'}</h1>
<p>Les nouvelles qui comptent au Togo et en Afrique de l'Ouest, et une idée à essayer chaque jour pour ton activité.</p>
<div class="acts">${lead ? `<a class="btn" href="/posts/${lead.slug}/">Lire le post du jour</a>` : ''}${NOEL ? '<span class="count" id="count" hidden></span>' : ''}</div></div></div></section>
<main>${lead ? `<section class="top"><div class="wrap"><div class="sec"><h2>À la une</h2></div><div class="lead">
<a class="big" href="/posts/${lead.slug}/"><span class="pic">${picture(lead, true)}</span><span class="txt">${when(lead)}<h3>${esc(lead.title)}</h3><p>${esc(lead.excerpt)}</p></span></a>
<div class="side">${side.map(p => `<a href="/posts/${p.slug}/"><span class="pic">${picture(p)}</span><span class="txt">${when(p)}<h3>${esc(p.title)}</h3></span></a>`).join('')}</div></div></div></section>` : ''}
<div class="wrap">${ad('accueil')}</div>
${videos.length ? `<section class="videos" id="videos"><div class="wrap"><div class="sec"><h2>En vidéo</h2><p>L'essentiel d'un post en moins de vingt secondes.</p></div><div class="reel">${videos.map(videoCard).join('')}</div></div></section>` : ''}
${gallery}
${avent()}
<section id="posts"><div class="wrap"><div class="sec"><h2>Tous les posts</h2></div>
<div class="tools"><input id="q" type="search" placeholder="Rechercher un post" aria-label="Rechercher un post">
<div class="chips"><button class="chip on" type="button" aria-pressed="true" data-t="">Tous</button>${topTags.map(t => `<button class="chip" type="button" aria-pressed="false" data-t="${esc(t)}">${esc(tagName(t))}</button>`).join('')}</div></div>
<div class="feed" id="feed">${posts.length ? posts.map((p, i) => card(p) + (i === 5 ? ad('liste') : '')).join('\n') : '<div class="empty">Aucun post pour l\'instant. Reviens bientôt.</div>'}</div>
<div class="empty" id="none" hidden>Aucun post ne correspond. Essaie un autre mot ou choisis « Tous ».</div></div></section></main>`
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'posts'), { recursive: true });
fs.cpSync(path.join(__dirname, 'src', 'assets'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), home);

// Place la publicité de l'article avant la deuxième grande partie du texte.
const withAd = html => { const i = html.indexOf('<h2>', html.indexOf('<h2>') + 4); return i > 0 ? html.slice(0, i) + ad('article') + html.slice(i) : html; };
// La photo se place après la première liste de nouvelles, sinon en tête du texte.
const withPhoto = p => {
  if (!p.photo) return p.html;
  const fig = `<figure class="photo"><img src="${esc(p.photo)}" alt="${esc(p.photoAlt)}" loading="lazy" width="1080" height="720"><figcaption>${p.photoAlt ? esc(p.photoAlt) + '. ' : ''}Photo d'illustration${p.photoCredit ? ` : ${esc(p.photoCredit)}` : ''}</figcaption></figure>`;
  const i = p.html.indexOf('</ul>');
  return i < 0 ? fig + p.html : p.html.slice(0, i + 5) + fig + p.html.slice(i + 5);
};
posts.forEach((p, i) => {
  const newer = posts[i - 1], older = posts[i + 1];
  const near = posts.filter(o => o !== p).map(o => [o.tags.filter(t => p.tags.includes(t)).length, o]).sort((a, b) => b[0] - a[0] || b[1].date.localeCompare(a[1].date)).slice(0, 3).map(x => x[1]);
  const v = p.clip ? { src: `/videos/${p.slug}.mp4`, poster: `/videos/${p.slug}.jpg`, title: p.title, note: "L'essentiel en vidéo", href: '' } : p.youtube ? { yt: p.youtube, scene: p.scene, title: p.videoTitle || p.title, note: 'Voir la vidéo', href: '' } : null;
  const html = page({
    title: `${p.title} · ${SITE.name}`, desc: p.excerpt, canonical: `/posts/${p.slug}/`, image: /^https:/.test(p.image) ? p.image : p.scene, type: 'article',
    body: `<main><article class="full"><div class="intro"><a class="back" href="/#posts">← Tous les posts</a>${when(p)}<h1>${esc(p.title)}</h1><div class="byline">Par ${esc(p.author)}${p.mood ? ` · Humeur : ${esc(p.mood.toLowerCase())}` : ''}</div></div>
<figure class="cover">${picture(p, true)}${p.image && p.imageCredit ? `<figcaption>Photo : ${esc(p.imageCredit)}</figcaption>` : ''}</figure>
<div class="body">${v ? videoCard(v).replace('class="vid"', 'class="vid inline"') : ''}${withAd(withPhoto(p))}</div>
<div class="end"><div class="meta">${p.tags.map(t => `<span class="tag">${esc(tagName(t))}</span>`).join('')}</div>
<p class="rights">© ${p.date.slice(0, 4)} MedioBlog. Tous droits réservés. Reproduction interdite sans autorisation.</p>
<nav class="nav2" aria-label="Posts voisins">${older ? `<a href="/posts/${older.slug}/">← ${esc(older.title)}</a>` : '<span></span>'}${newer ? `<a class="r" href="/posts/${newer.slug}/">${esc(newer.title)} →</a>` : ''}</nav></div></article>
<div class="wrap">${ad('bas')}</div>
${near.length ? `<section><div class="wrap"><div class="sec"><h2>À lire aussi</h2></div><div class="feed">${near.map(card).join('')}</div></div></section>` : ''}</main>`
  });
  fs.mkdirSync(path.join(OUT, 'posts', p.slug), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'posts', p.slug, 'index.html'), html);
});

fs.writeFileSync(path.join(OUT, '404.html'), page({ title: `Page introuvable · ${SITE.name}`, desc: SITE.desc, body: `<main><div class="wrap"><div class="empty">Cette page n'existe pas. <a href="/">Retour aux posts</a></div></div></main>` }));

const rssDate = s => parseDate(s).toUTCString();
fs.writeFileSync(path.join(OUT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${SITE.name}</title><link>${esc(SITE.url || '/')}</link><description>${esc(SITE.desc)}</description><language>fr</language><copyright>© ${SITE.year} MedioBlog</copyright>
${posts.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${esc(SITE.url)}/posts/${p.slug}/</link><guid>${esc(SITE.url)}/posts/${p.slug}/</guid><pubDate>${rssDate(p.date)}</pubDate><author>${esc(p.author)}</author><description>${esc(p.excerpt)}</description></item>`).join('\n')}
</channel></rss>`);
console.log(`Built ${posts.length} posts into dist/`);
