// MedioBlog static site builder. No dependencies: `node build.js` -> dist/
// Each post is a Markdown file in posts/ named YYYY-MM-DD-slug.md with front matter.
const fs = require('fs'), path = require('path');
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

function inline(t) {
  return esc(t)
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

const posts = fs.readdirSync(path.join(__dirname, 'posts')).filter(f => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f)).map(f => {
  const { meta, body } = frontMatter(fs.readFileSync(path.join(__dirname, 'posts', f), 'utf8'));
  const date = meta.date || f.slice(0, 10);
  const slug = f.replace(/\.md$/, '');
  const tags = Array.isArray(meta.tags) ? meta.tags : (meta.tags ? String(meta.tags).split(',').map(t => t.trim()) : []);
  return { slug, date, title: meta.title || slug, author: meta.author || SITE.author, mood: meta.mood || '', tags: tags.map(t => t.toLowerCase()), html: markdown(body), excerpt: plain(body).slice(0, 220), draft: meta.draft === 'true' };
}).filter(p => !p.draft).sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));

const css = fs.readFileSync(path.join(__dirname, 'src', 'style.css'), 'utf8');
const page = ({ title, desc, body, canonical }) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta name="author" content="${esc(SITE.author)}"><meta name="copyright" content="© ${SITE.year} MedioBlog">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">
${SITE.url && canonical ? `<link rel="canonical" href="${esc(SITE.url + canonical)}">` : ''}
<link rel="alternate" type="application/rss+xml" title="${SITE.name}" href="/feed.xml">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%232340d8'/><text x='16' y='23' font-size='18' text-anchor='middle' fill='white' font-family='Georgia' font-weight='700'>M</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style></head><body>${body}
<footer>© ${SITE.year} MedioBlog. Tous droits réservés. · Écrit par Yves · <a href="/feed.xml">RSS</a></footer></body></html>`;

const today = new Date(); const pad = n => String(n).padStart(2, '0');
const tagsHtml = p => p.tags.map(t => `<span class="tag">#${esc(t)}</span>`).join('');
const card = p => `<a class="post" href="/posts/${p.slug}/" data-tags="${esc(p.tags.join(' '))}" data-text="${esc((p.title + ' ' + p.excerpt + ' ' + p.tags.join(' ')).toLowerCase())}">
<div class="date"><b>${parseDate(p.date).getUTCDate()}</b><small>${esc(fr(p.date, { month: 'short' }))}</small><small>${p.date.slice(0, 4)}</small></div>
<div><h2>${esc(p.title)}</h2><p>${esc(p.excerpt)}</p><div class="meta">${p.mood ? `<span class="mood">${esc(p.mood)}</span>` : ''}${tagsHtml(p)}</div></div></a>`;

const allTags = [...new Set(posts.flatMap(p => p.tags))].sort();
const dates = JSON.stringify(posts.map(p => p.date));
const home = page({
  title: `${SITE.name} · le quotidien, une page à la fois`, desc: SITE.desc, canonical: '/',
  body: `<header class="band"><div class="wrap">
<div class="top"><a class="logo" href="/">Medio<b>Blog</b></a><span class="count">${posts.length} post${posts.length > 1 ? 's' : ''}</span></div>
<div class="hero"><div><h1>Le quotidien, une page à la fois.</h1>
<p>Chaque jour, ce qui s'est passé : les petites victoires, les rencontres, les idées et les leçons. Le carnet de bord de MedioBlog.</p>
${posts[0] ? `<a class="btn" href="/posts/${posts[0].slug}/">Lire le dernier post</a>` : ''}</div>
<div class="cal" aria-label="Calendrier du jour"><div class="rings"><i></i><i></i></div><div class="sheet">
<div class="mon" id="cMon"></div><div class="day" id="cDay"></div><div class="wd" id="cWd"></div><div class="week" id="week"></div></div></div>
</div></div></header>
<main class="band"><div class="wrap">
<div class="tools"><input id="q" type="search" placeholder="Rechercher un post…" aria-label="Rechercher">
<div class="chips"><button class="chip on" data-t="">Tous</button>${allTags.map(t => `<button class="chip" data-t="${esc(t)}">#${esc(t)}</button>`).join('')}</div></div>
<div class="feed" id="feed">${posts.length ? posts.map(card).join('\n') : '<div class="empty">Aucun post pour l\'instant. Reviens bientôt.</div>'}</div>
<div class="empty" id="none" hidden>Aucun post ne correspond à ta recherche.</div>
</div></main>
<script>{
const dates=new Set(${dates}),t=new Date(),pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const $=s=>document.querySelector(s);
$('#cMon').textContent=t.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});$('#cDay').textContent=t.getDate();$('#cWd').textContent=t.toLocaleDateString('fr-FR',{weekday:'long'});
const s=new Date(t);s.setDate(t.getDate()-((t.getDay()+6)%7));let h='';
for(let i=0;i<7;i++){const d=new Date(s);d.setDate(s.getDate()+i);const k=iso(d);h+='<span class="'+(k===iso(t)?'today ':'')+(dates.has(k)?'has':'')+'">'+d.toLocaleDateString('fr-FR',{weekday:'narrow'})+'<b>'+d.getDate()+'</b></span>'}
$('#week').innerHTML=h;
let tag='';const cards=[...document.querySelectorAll('.post')];
const apply=()=>{const q=$('#q').value.toLowerCase().trim();let n=0;cards.forEach(c=>{const ok=(!tag||c.dataset.tags.split(' ').includes(tag))&&(!q||c.dataset.text.includes(q));c.hidden=!ok;if(ok)n++});$('#none').hidden=n>0||!cards.length};
$('#q').addEventListener('input',apply);
document.querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{tag=b.dataset.t;document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));apply()}));
}</script>`
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'posts'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), home);

posts.forEach((p, i) => {
  const newer = posts[i - 1], older = posts[i + 1];
  const html = page({
    title: `${p.title} · ${SITE.name}`, desc: p.excerpt, canonical: `/posts/${p.slug}/`,
    body: `<header class="band slim"><div class="wrap top"><a class="logo" href="/">Medio<b>Blog</b></a></div></header>
<main class="band"><article class="full"><a class="back" href="/">← Tous les posts</a>
<div class="meta first"><span class="cap">${esc(fr(p.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span>${p.mood ? `<span class="mood">· ${esc(p.mood)}</span>` : ''}</div>
<h1>${esc(p.title)}</h1><div class="byline">Par ${esc(p.author)}</div><div class="body">${p.html}</div>
<p class="rights">© ${p.date.slice(0, 4)} MedioBlog. Tous droits réservés. Reproduction interdite sans autorisation.</p><div class="meta">${tagsHtml(p)}</div>
<nav class="nav2">${older ? `<a href="/posts/${older.slug}/">← ${esc(older.title)}</a>` : '<span></span>'}${newer ? `<a class="r" href="/posts/${newer.slug}/">${esc(newer.title)} →</a>` : ''}</nav>
</article></main>`
  });
  fs.mkdirSync(path.join(OUT, 'posts', p.slug), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'posts', p.slug, 'index.html'), html);
});

fs.writeFileSync(path.join(OUT, '404.html'), page({ title: `Page introuvable · ${SITE.name}`, desc: SITE.desc, body: `<header class="band slim"><div class="wrap top"><a class="logo" href="/">Medio<b>Blog</b></a></div></header><main class="band"><div class="wrap"><div class="empty">Cette page n'existe pas. <a href="/">Retour aux posts</a></div></div></main>` }));

const rssDate = s => parseDate(s).toUTCString();
fs.writeFileSync(path.join(OUT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${SITE.name}</title><link>${esc(SITE.url || '/')}</link><description>${esc(SITE.desc)}</description><language>fr</language><copyright>© ${SITE.year} MedioBlog</copyright>
${posts.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${esc(SITE.url)}/posts/${p.slug}/</link><guid>${esc(SITE.url)}/posts/${p.slug}/</guid><pubDate>${rssDate(p.date)}</pubDate><author>${esc(p.author)}</author><description>${esc(p.excerpt)}</description></item>`).join('\n')}
</channel></rss>`);
console.log(`Built ${posts.length} posts into dist/`);
