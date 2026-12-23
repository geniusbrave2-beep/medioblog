// Fabrique les vidéos et les images de partage. À lancer sur un poste avec Playwright et ffmpeg :
//   node tools/media.js og            images de partage (src/assets/og)
//   node tools/media.js noel          vidéo de Noël
//   node tools/media.js <nom-du-post> vidéo d'un post, ex. 2026-12-22-poulet-couture-juste-prix
// Le site se construit sans ce script : un post sans vidéo garde simplement son illustration.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { chromium } = require('playwright');
const scenes = require('../src/scenes.js');
const ROOT = path.join(__dirname, '..'), ASSETS = path.join(ROOT, 'src', 'assets');
const FPS = 24, FONT = '<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Inter:wght@600&display=block" rel="stylesheet">';
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function read(slug) {
  const src = fs.readFileSync(path.join(ROOT, 'posts', slug + '.md'), 'utf8');
  const title = src.match(/^title:\s*(.+)$/m)[1].replace(/^["']|["']$/g, '');
  const tags = ((src.match(/^tags:\s*\[(.*)\]/m) || [])[1] || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const cover = (src.match(/^cover:\s*(\S+)/m) || [])[1] || '';
  const items = [...src.matchAll(/^- \*\*([^*]+)\*\*/gm)].map(m => m[1].trim());
  const day = new Date(slug.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  return { day, title, tags, cover, items };
}
function slides(name) {
  const list = [], add = (scene, text, small, sec) => list.push({ scene, text, small, sec });
  if (name === 'noel') {
    add('hero', 'Joyeux Noël !', 'MedioBlog', 3.4);
    add('marche', 'Le marché des fêtes', 'Décembre à Lomé', 2.6); add('mode', 'Les tenues qui sortent des ateliers', 'Décembre à Lomé', 2.6);
    add('livraison', 'Les livreurs sur toutes les routes', 'Décembre à Lomé', 2.6); add('foire', 'La foire et ses lumières', 'Décembre à Lomé', 2.6);
    add('hero', 'Un post chaque jour, même pendant les fêtes.', 'medioblog.pages.dev', 3.4);
    return list;
  }
  const p = read(name), main = scenes.pick(p); let used = [main];
  add(main, p.title, 'MedioBlog', 4);
  p.items.slice(0, 4).forEach(t => { const s = scenes.pick({ title: t, tags: [] }, used); used = [s, ...used]; add(s, t, p.day, 3); });
  add('hero', 'La suite est dans le post.', 'medioblog.pages.dev', 2.6);
  return list;
}
// Petit air de clochettes : « Jingle Bells » (J. Pierpont, 1857, domaine public), synthétisé ici.
function bells(sec, file) {
  const sr = 44100, n = Math.round(sec * sr), buf = new Float32Array(n), beat = .3;
  const E5 = 659.25, G5 = 783.99, C5 = 523.25, D5 = 587.33, F5 = 698.46;
  const tune = [[E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2], [E5, 1], [G5, 1], [C5, 1.5], [D5, .5], [E5, 4], [F5, 1], [F5, 1], [F5, 1.5], [F5, .5], [F5, 1], [E5, 1], [E5, 1], [E5, .5], [E5, .5], [G5, 1], [G5, 1], [F5, 1], [D5, 1], [C5, 4]];
  const hit = (t, f, v, len) => { const s = Math.round(t * sr); for (let i = 0; i < len * sr && s + i < n; i++) { const x = i / sr; buf[s + i] += v * Math.exp(-x * 4.5) * (Math.sin(6.2832 * f * x) + .45 * Math.exp(-x * 5) * Math.sin(6.2832 * f * 2.76 * x) + .2 * Math.exp(-x * 9) * Math.sin(6.2832 * f * 5.4 * x)); } };
  for (let t = 0; t < sec;) for (const [f, d] of tune) { if (t < sec) hit(t, f, .2, 1.2); t += d * beat; }
  const roots = [C5 / 4, C5 / 4, C5 / 4, C5 / 4, F5 / 4, C5 / 4, G5 / 8 * 1, C5 / 4]; for (let t = 0, i = 0; t < sec; t += beat * 4, i++) hit(t, roots[i % 8], .16, 1.4);
  const out = Buffer.alloc(44 + n * 2); out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(sr, 24); out.writeUInt32LE(sr * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const fade = Math.min(1, (n - i) / (sr * 1.2)); out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * fade * 26000), 44 + i * 2); }
  fs.writeFileSync(file, out);
}
const art = s => s === 'hero' ? scenes.hero(true) : scenes.svg(s, { noel: true });

async function video(browser, name) {
  const list = slides(name); let at = 0; for (const s of list) { s.at = at; at += s.sec; }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.setContent(`${FONT}<style>*{box-sizing:border-box}body{margin:0;background:#101a4f;width:1280px;height:720px;overflow:hidden;position:relative}.s{position:absolute;inset:0;visibility:hidden}.a{position:absolute;inset:0 0 170px;overflow:hidden}.a svg{width:100%;height:100%}.c{position:absolute;left:0;right:0;bottom:0;height:200px;background:#101a4f;color:#fff1d6;padding:26px 56px;display:flex;flex-direction:column;justify-content:center}.c small{font:600 22px Inter;color:#ffc24b}.c b{font:700 46px/1.12 Fraunces,serif;margin-top:8px}.c b.l{font-size:36px}.bulb{opacity:1}</style>${list.map(s => `<div class="s"><div class="a">${art(s.scene)}</div><div class="c"><small>${esc(s.small)}</small><b class="${s.text.length > 62 ? 'l' : ''}">${esc(s.text)}</b></div></div>`).join('')}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(list => {
    const S = [...document.querySelectorAll('.s')], ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3), B = [0, 1, 2].map(i => document.querySelectorAll('.b' + i));
    window.seek = t => {
      B.forEach((b, i) => { const o = .72 + .28 * Math.sin(t * 3.4 + i * 2.1); b.forEach(e => e.style.opacity = o); });
      S.forEach((el, i) => {
        const k = t - list[i].at, on = k >= 0 && k < list[i].sec + .45; el.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
        el.style.zIndex = i; el.style.clipPath = i && k < .45 ? `inset(0 0 0 ${(100 - 100 * ease(k / .45)).toFixed(2)}%)` : 'none';
        el.querySelector('.a svg').style.transform = `scale(${(1.02 + .05 * k / list[i].sec).toFixed(4)})`;
        const c = el.querySelector('b'); c.style.transform = `translateY(${(26 * (1 - ease((k - .15) / .5))).toFixed(1)}px)`; c.style.opacity = i || k > 0 ? ease((k - .1) / .4) : 1;
      });
    };
  }, list);
  const dir = path.join(ASSETS, 'videos'), wav = path.join(os.tmpdir(), name + '.wav'), out = path.join(dir, name + '.mp4'); bells(at, wav);
  await page.evaluate(() => seek(1.6)); await page.screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 80 });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', wav, '-c:v', 'libx264', '-crf', '25', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', c => c ? no(new Error('ffmpeg ' + c)) : ok()));
  for (let f = 0; f < Math.round(at * FPS); f++) { await page.evaluate(t => seek(t), f / FPS); if (!ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 90 }))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await done; await page.close(); fs.rmSync(wav);
  console.log(`${name}: ${at.toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(2)} Mo`);
}
async function og(browser) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const n of ['accueil', ...scenes.names]) { await page.setContent(`<style>body{margin:0}svg{width:1200px;height:630px;display:block}</style>${art(n === 'accueil' ? 'hero' : n)}`); await page.screenshot({ path: path.join(ASSETS, 'og', n + '.jpg'), type: 'jpeg', quality: 78 }); }
}
(async () => {
  const args = process.argv.slice(2); if (!args.length) return console.log('Usage : node tools/media.js og | noel | <nom-du-post>');
  for (const d of ['videos', 'og']) fs.mkdirSync(path.join(ASSETS, d), { recursive: true });
  const browser = await chromium.launch(); for (const a of args) await (a === 'og' ? og(browser) : video(browser, a)); await browser.close();
})();
