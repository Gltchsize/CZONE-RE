import { CODE, explain, SHOTS, KEYS, BOARD, TOOLS } from './content.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------- Titre : octets et lettres liés, comme dans une vue Hex ---------- */
{
  const line = $('.hexline'), encoder = new TextEncoder(), pairs = [];
  $$('h1 > span').forEach((row, r) => {
    const words = row.textContent.split(/(\s+)/);
    row.textContent = '';
    if (r) line.append(...hex(' ', null));
    for (const w of words) {
      const box = make('span'); box.style.whiteSpace = 'nowrap';
      for (const ch of w) { const i = make('i', { textContent: ch }); box.append(i); line.append(...hex(ch, i)); }
      row.append(box);
    }
  });
  function hex(ch, letter) {
    return [...encoder.encode(ch)].map(b => { const s = make('span', { textContent: b.toString(16).toUpperCase().padStart(2, '0') }); if (letter) pairs.push([s, letter]); return s; });
  }
  const light = (letter, on) => { letter.classList.toggle('on', on); for (const [s, l] of pairs) if (l === letter) s.classList.toggle('on', on); };
  for (const letter of new Set(pairs.map(p => p[1]))) {
    for (const el of [letter, ...pairs.filter(p => p[1] === letter).map(p => p[0])]) {
      el.addEventListener('pointerenter', () => light(letter, true));
      el.addEventListener('pointerleave', () => light(letter, false));
    }
  }
}

/* ---------- Deux lectures ---------- */
{
  const flip = $('.flip'), asm = $('.asm'), steps = $('.steps'), names = { call: 'Appel', jump: 'Saut', ret: 'Retour' };
  let now = 0;
  CODE.forEach((c, i) => {
    const [m, ...rest] = c[2].split(' ');
    const row = make('div', { className: 'row', id: 'l' + i }, make('span', { className: 'a', textContent: '0x' + c[0] }), make('span', { className: 'b', textContent: c[1] }),
      make('span', {}, make('span', { className: 'm', textContent: m }), rest.join(' ')), make('span', { className: 'f', textContent: names[c[3]] || '' }));
    row.setAttribute('role', 'option'); if (c[3]) row.dataset.f = c[3];
    row.addEventListener('click', () => pick(i));
    asm.append(row);
  });
  // Une lecture guidée s'arrête au prochain saut ou retour, comme dans l'app.
  const ends = l => l[3] === 'ret' || l[3] === 'jump';
  function range(i) {
    let a = i, b = i;
    while (a > 0 && !ends(CODE[a - 1])) a--;
    while (b < CODE.length - 1 && !ends(CODE[b])) b++;
    return [a, b];
  }
  function pick(i, follow = false) {
    now = i;
    const [title, why] = explain(CODE[i]), [a, b] = range(i), n = b - a + 1;
    $$('.row', asm).forEach((r, k) => r.setAttribute('aria-selected', k === i));
    asm.setAttribute('aria-activedescendant', 'l' + i);
    $('.inspect h3').textContent = $('.explain h3').textContent = title;
    $('.inspect p').textContent = $('.explain p').textContent = why;
    $('.inspect code').textContent = CODE[i][2];
    $('.explain code').textContent = `0x${CODE[i][0]}  ${CODE[i][2]}`;
    const calls = CODE.slice(a, b + 1).filter(c => c[3] === 'call').length;
    $('.count').textContent = `Étape ${i - a + 1} sur ${n}, ${calls} appel${calls > 1 ? 's' : ''}`;
    $('.track i').style.transform = `scaleX(${(i - a + 1) / n})`;
    steps.replaceChildren(...CODE.slice(a, b + 1).map((c, k) => {
      const [t, , target] = explain(c);
      const btn = make('button', { type: 'button' }, make('b', { textContent: k + 1 }), make('span', { textContent: t }), make('code', { textContent: target || '' }));
      btn.addEventListener('click', () => { pick(a + k); steps.children[k].firstChild.focus({ preventScroll: true }); });
      const li = make('li', { className: a + k === i ? 'on' : '' }, btn);
      if (a + k === i) btn.setAttribute('aria-current', 'step');
      return li;
    }));
    $('[data-step="-1"]').disabled = i === 0;
    $('[data-step="1"]').textContent = i === CODE.length - 1 ? 'Recommencer' : 'Étape suivante';
    if (follow) {
      const r = asm.children[i]; asm.scrollTop = Math.max(0, r.offsetTop - asm.clientHeight / 2);
      const s = steps.children[i - a]; steps.scrollTop = Math.max(0, s.offsetTop - steps.offsetTop - steps.clientHeight / 2);
    }
  }
  $$('[data-step]').forEach(b => b.addEventListener('click', () => pick((now + +b.dataset.step + CODE.length) % CODE.length, true)));
  asm.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); pick(Math.min(CODE.length - 1, Math.max(0, now + d)), true); }
  });
  $$('.seg button').forEach(b => b.addEventListener('click', () => {
    const mode = b.dataset.mode;
    flip.dataset.mode = mode;
    $$('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('.front').inert = mode !== 'classic'; $('.back').inert = mode === 'classic';
    pick(now, true);
  }));
  if (fine && !still) {
    const st = $('.stage3d');
    st.addEventListener('pointermove', e => { const r = st.getBoundingClientRect(); flip.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 5 + 'deg'); flip.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 3 + 'deg'); });
    st.addEventListener('pointerleave', () => { flip.style.setProperty('--ry', '0deg'); flip.style.setProperty('--rx', '0deg'); });
  }
  pick(0);
}

/* ---------- Captures en 3D ---------- */
{
  const deck = $('.deck'), tabs = $('.shot-tabs');
  let now = 0;
  const cards = SHOTS.map(([file, name], i) => {
    const img = make('img', { src: `assets/img/${file}.webp`, alt: `CZONE RE, vue ${name}`, width: file === 'strings' ? 930 : 1210, height: file === 'strings' ? 625 : 765, loading: 'lazy', decoding: 'async', draggable: false });
    const card = make('button', { type: 'button', className: 'shot', tabIndex: -1 }, img);
    card.addEventListener('click', () => { if (!moved) go(i); });
    deck.append(card);
    const t = make('button', { type: 'button', textContent: name });
    t.addEventListener('click', () => go(i));
    tabs.append(t);
    return card;
  });
  function go(i) {
    const n = SHOTS.length; now = (i + n) % n;
    cards.forEach((c, k) => {
      let o = k - now; if (o > n / 2) o -= n; if (o < -n / 2) o += n;
      const d = Math.abs(o);
      c.style.setProperty('--o', Math.sign(o) * Math.min(d, 2.2)); c.style.setProperty('--d', d); c.style.setProperty('--s', Math.sign(o));
      c.style.zIndex = 10 - d; c.setAttribute('aria-hidden', d > 1); c.setAttribute('aria-label', SHOTS[k][1]);
      tabs.children[k].setAttribute('aria-pressed', k === now);
    });
    $('.shot-text').textContent = SHOTS[now][2];
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => go(now + +b.dataset.go)));
  let x0 = null, moved = false;
  deck.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false; });
  addEventListener('pointerup', e => {
    if (x0 === null) return;
    const d = e.clientX - x0; x0 = null;
    if (Math.abs(d) > 45) { moved = true; go(now - Math.sign(d)); }
  });
  go(0);
}

/* ---------- Atelier ---------- */
{
  const input = $('#bytes'), out = $('.out'), err = $('.err');
  const chunk = (b, n) => Array.from({ length: Math.floor(b.length / n) }, (_, i) => new DataView(b.buffer, i * n, n));
  const list = (b, n, f) => chunk(b, n).slice(0, 4).map(f).join('   ') || `Il faut au moins ${n} octets.`;
  const num = x => Number.isFinite(x) ? String(+x.toPrecision(7)) : String(x);
  const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return (~c >>> 0).toString(16).toUpperCase().padStart(8, '0'); };
  const entropy = b => { const n = {}; for (const v of b) n[v] = (n[v] || 0) + 1; return Object.values(n).reduce((s, c) => s - c / b.length * Math.log2(c / b.length), 0); };
  const LIVE = {
    'Entier non signé · 16 bits LE': b => list(b, 2, v => v.getUint16(0, true)),
    'Entier signé · 32 bits LE': b => list(b, 4, v => v.getInt32(0, true)),
    'Flottant IEEE 754 · 32 bits LE': b => list(b, 4, v => num(v.getFloat32(0, true))),
    'Adresses IPv4': b => list(b, 4, v => [0, 1, 2, 3].map(i => v.getUint8(i)).join('.')),
    'Entropie de Shannon': b => entropy(b).toFixed(5).replace('.', ',') + ' bits par octet sur 8',
    'CRC-32 · IEEE': crc,
    'Dump hexadécimal et ASCII': b => [...b.slice(0, 32)].map(v => v > 31 && v < 127 ? String.fromCharCode(v) : '.').join(''),
    'Retourner le bloc': b => [...b.slice(0, 24)].reverse().map(v => v.toString(16).toUpperCase().padStart(2, '0')).join(' '),
  };
  const all = []; TOOLS.forEach(([fam, names]) => names.forEach(name => all.push({ fam, name, id: String(all.length + 1).padStart(3, '0') })));
  const rows = Object.entries(LIVE).map(([name, run]) => {
    const dd = make('dd');
    out.append(make('div', {}, make('b', { textContent: all.find(t => t.name === name).id }), make('dt', { textContent: name }), dd));
    return [dd, run];
  });
  function compute() {
    const clean = input.value.replace(/0x|\\x/gi, '').replace(/[\s,:_-]/g, '');
    const bad = !clean || clean.length % 2 || /[^0-9a-f]/i.test(clean);
    input.setAttribute('aria-invalid', bad);
    err.textContent = bad ? 'Utilise des paires hexadécimales, par exemple 4D 5A 00 FF.' : '';
    if (bad) return;
    const b = Uint8Array.from(clean.match(/../g), h => parseInt(h, 16));
    for (const [dd, run] of rows) dd.textContent = run(b);
  }
  input.addEventListener('input', compute);
  $$('[data-bytes]').forEach(b => b.addEventListener('click', () => { input.value = b.dataset.bytes; compute(); }));
  compute();

  const fam = $('.fam'), tools = $('.tools'), find = $('#find');
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let chosen = 'Interpréter';
  const chips = [['Toutes', 290], ...TOOLS.map(([n, l]) => [n, l.length])].map(([n, c]) => {
    const b = make('button', { type: 'button' }, n, make('small', { textContent: c }));
    b.addEventListener('click', () => { chosen = n; find.value = ''; show(); });
    fam.append(b); return [n, b];
  });
  function show() {
    const q = plain(find.value.trim());
    const hits = all.filter(t => q ? plain(t.name + ' ' + t.fam + ' ' + t.id).includes(q) : chosen === 'Toutes' || t.fam === chosen);
    chips.forEach(([n, b]) => b.setAttribute('aria-pressed', q ? n === 'Toutes' : n === chosen));
    tools.replaceChildren(...hits.map(t => make('li', {}, make('code', { textContent: t.id }), make('span', { textContent: t.name }))));
    tools.scrollTop = 0;
    $('.found').textContent = hits.length ? `${hits.length} outil${hits.length > 1 ? 's' : ''}` : 'Aucun outil ne porte ce nom. Essaie un mot plus court.';
  }
  find.addEventListener('input', show); show();
}

/* ---------- Clavier ---------- */
{
  const kb = $('.kb'), read = $('.readout'), tabs = $('.kb-tabs'), list = $('.kb-list');
  const mods = { CTRL: 'ctrl', MAJ: 'maj', ALT: 'alt' }, nice = { '': '', ctrl: 'Ctrl', maj: 'Maj', alt: 'Alt' };
  let layer = ''; const keys = new Map();
  for (const line of BOARD) kb.append(make('div', {}, ...line.map(def => {
    const p = def.length > 1 ? def.split(':') : [def, def.toUpperCase()], [id, label, w] = p;
    const k = make('button', { type: 'button', className: 'key', textContent: label || '' });
    if (w) k.style.setProperty('--w', w);
    if (mods[id]) { k.classList.add('mod'); k.addEventListener('click', () => set(layer === mods[id] ? '' : mods[id])); }
    else k.addEventListener('click', () => say(id));
    k.addEventListener('pointerenter', () => { if (k.classList.contains('live')) say(id); });
    k.addEventListener('focus', () => { if (k.classList.contains('live')) say(id); });
    keys.set(id, k); return k;
  })));
  const combo = id => (layer ? nice[layer] + ' + ' : '') + keys.get(id).textContent;
  function say(id) {
    const what = KEYS[layer][id]; if (!what) return;
    keys.forEach((k, i) => k.classList.toggle('pick', i === id));
    read.firstChild.textContent = combo(id); read.lastChild.textContent = what;
  }
  function set(l) {
    layer = l;
    keys.forEach((k, id) => {
      const what = KEYS[l][id], mod = mods[id];
      k.classList.toggle('live', !!what);
      if (mod) k.setAttribute('aria-pressed', mod === l); else { k.disabled = !what; what ? k.setAttribute('aria-label', `${combo(id)} : ${what}`) : k.removeAttribute('aria-label'); }
    });
    [...tabs.children].forEach((t, i) => t.setAttribute('aria-pressed', Object.keys(KEYS)[i] === l));
    list.replaceChildren(...Object.entries(KEYS[l]).map(([id, what]) => make('div', {}, make('dt', {}, make('kbd', { textContent: combo(id) })), make('dd', { textContent: what }))));
    say(Object.keys(KEYS[l])[l === 'ctrl' ? 14 : l ? 0 : 6]);
  }
  for (const l of Object.keys(KEYS)) { const b = make('button', { type: 'button', textContent: nice[l] || 'Touche seule' }); b.addEventListener('click', () => set(l)); tabs.append(b); }
  set('');
  // Les touches du vrai clavier s'enfoncent aussi, tant que la section est à l'écran.
  let seen = false; new IntersectionObserver(([e]) => seen = e.isIntersecting, { threshold: .3 }).observe($('.keys'));
  const map = { ' ': 'space', Enter: 'enter', Control: 'CTRL', Shift: 'MAJ', Alt: 'ALT', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'esc' };
  addEventListener('keydown', e => {
    if (!seen || e.repeat || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const id = map[e.key] || e.key.toLowerCase(), k = keys.get(id); if (!k) return;
    k.classList.add('down');
    if (!e.ctrlKey && !e.altKey && !e.metaKey && id.length === 1 && KEYS[''][id]) { if (layer) set(''); say(id); }
  });
  addEventListener('keyup', e => keys.get(map[e.key] || e.key.toLowerCase())?.classList.remove('down'));
  addEventListener('blur', () => keys.forEach(k => k.classList.remove('down')));
}

/* ---------- Téléchargement ---------- */
$$('.js-download').forEach(a => a.addEventListener('click', () => {
  $('.started').textContent = 'Le téléchargement a démarré. Suis ces étapes pendant ce temps.';
  if (!a.closest('#installer')) setTimeout(() => $('#installer').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }), 350);
}));
$('.hash button').addEventListener('click', async e => {
  const b = e.currentTarget, use = $('use', b), code = $('.hash code');
  try { await navigator.clipboard.writeText(code.textContent); use.setAttribute('href', '#i-check'); b.setAttribute('aria-label', 'Empreinte copiée'); }
  catch { getSelection().selectAllChildren(code); }
  setTimeout(() => { use.setAttribute('href', '#i-copy'); b.setAttribute('aria-label', 'Copier l’empreinte SHA-256'); }, 2200);
});

/* ---------- Titres et navigation ---------- */
{
  const heads = $$('main section:not(.hero) h2');
  heads.forEach(h => h.classList.add('rise'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  heads.forEach(h => io.observe(h));
  const links = $$('.links a');
  const spy = new IntersectionObserver(es => es.forEach(e => { const l = links.find(a => a.hash === '#' + e.target.id); if (l) e.isIntersecting ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); }), { rootMargin: '-50% 0px -49% 0px' });
  links.forEach(l => spy.observe($(l.hash)));
}

/* ---------- Scène 3D ---------- */
import('./scene.js').then(start).catch(e => { console.warn('Scène 3D indisponible', e); fallback(); });

// Sans WebGL, la liste des sections et la page restent complètes.
function fallback() {
  $$('.exploded,.graph').forEach(s => { s.style.height = 'auto'; });
  $$('.sections li').forEach((li, i) => { li.style.setProperty('--c', ['#9aa2c4', '#8b6bff', '#2fc7cd', '#c98bff', '#58a8ff', '#ff7ec3', '#5fdcb2'][i]); li.classList.add('on'); });
}

function start({ createScene, SECTIONS, clamp, smooth, mix }) {
  const S = createScene($('#scene'), { still });
  const U = S.uniforms;
  const rows = $$('.sections li'), tagBox = $('.tags'), gBox = $('.gtags');
  const tags = SECTIONS.map((s, i) => { rows[i].style.setProperty('--c', s.color); const t = make('span', { textContent: s.name }); t.style.setProperty('--c', s.color); tagBox.append(t); return t; });
  const gtags = S.data.nodes.map(n => { const t = make('span', { textContent: n.name }); gBox.append(t); return t; });

  let W = 0, H = 0, wide = true, k = 1, holds = [], pinned = null;
  // Chaque section tient une forme ; entre deux sections, les cubes passent de l'une à l'autre.
  const LOOK = {
    hero: { state: 0, dim: 1, c1: [.20, .07, .55], c2: [.05, .10, .42], wave: [2.3, 2.05, -1.5, .05, -.24, -.02, .92] },
    stack: { state: 1, dim: 1, c1: [.13, .07, .48], c2: [.02, .20, .32] },
    reading: { state: 0, dim: .3, c1: [.17, .07, .46], c2: [.02, .16, .24], wave: [0, 5.2, -7, .4, .2, .06, 1.15] },
    graph: { state: 2, dim: 1, c1: [.08, .07, .40], c2: [.02, .26, .24] },
    shots: { state: 0, dim: .5, c1: [.24, .06, .52], c2: [.06, .06, .40], wave: [0, -2.6, -6, -.25, -.2, -.04, 1.2] },
    lab: { state: 0, dim: .24, c1: [.10, .07, .36], c2: [.02, .16, .26], wave: [0, 5, -7, .4, .15, .05, 1.2] },
    keys: { state: 0, dim: .3, c1: [.17, .05, .50], c2: [.03, .20, .26], wave: [-1.5, 4.6, -8, .3, .25, .1, 1.2] },
    logo: { state: 3, dim: 1, c1: [.26, .07, .62], c2: [.18, .05, .42] },
  };
  function measure() {
    W = innerWidth; H = $('#scene').clientHeight || innerHeight; wide = W > 860; k = wide ? clamp(W / H / 1.65, .62, 1.05) : clamp(W / H / .462, .85, 1.15);
    S.resize(W, H);
    const top = e => e.getBoundingClientRect().top + scrollY;
    const V = innerHeight;
    holds = $$('[data-scene]').map(e => {
      const y = top(e), h = e.offsetHeight, id = e.dataset.scene;
      const pin = id === 'stack' || id === 'graph';
      return { id, ...LOOK[id], a: id === 'hero' ? -1 : pin ? y - V * .12 : y - V * .35, b: id === 'hero' ? V * .12 : pin ? y + h - V : id === 'logo' ? 1e9 : y + h - V * .8, y, h };
    });
    for (let i = 1; i < holds.length; i++) if (holds[i].a < holds[i - 1].b + V * .2) holds[i].a = holds[i - 1].b + V * .2;
  }

  let sy = scrollY, mx = 0, my = 0, px = 0, py = 0, hot = new Float32Array(7).fill(1), over = -1, active = -1, need = true;
  const pose = (g, x, y, z, rx, ry, rz, s) => { g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); };
  rows.forEach((li, i) => {
    const b = $('button', li);
    b.addEventListener('pointermove', () => { over = i; need = true; }); b.addEventListener('pointerleave', () => { over = -1; need = true; });
    b.addEventListener('focus', () => { over = i; need = true; }); b.addEventListener('blur', () => { over = -1; need = true; });
    b.addEventListener('click', () => { const s = holds.find(x => x.id === 'stack'), V = innerHeight; scrollTo({ top: s.y + (s.h - V) * (.24 + (i + .5) / 7 * .72), behavior: still ? 'auto' : 'smooth' }); });
  });
  if (fine && !still) addEventListener('pointermove', e => { mx = e.clientX / W - .5; my = e.clientY / H - .5; }, { passive: true });

  function frame(dt) {
    const ease = still ? 1 : 1 - Math.exp(-dt * 7);
    sy += (scrollY - sy) * ease; if (Math.abs(scrollY - sy) < .2) sy = scrollY;
    px += (mx - px) * ease * .5; py += (my - py) * ease * .5;
    if (!still) { U.uTime.value += dt; U.uIntro.value = Math.min(1, U.uIntro.value + dt / 2.6); }
    const t = U.uTime.value;

    let i = 0; while (i < holds.length - 1 && sy > holds[i + 1].a) i++;
    const from = holds[i], next = holds[i + 1], p = next ? clamp((sy - from.b) / (next.a - from.b)) : 0, q = smooth(p), to = next || from;
    U.uFrom.value = from.state; U.uTo.value = to.state; U.uP.value = from.state === to.state ? 0 : p;
    U.uDim.value = mix(from.dim, to.dim, q);
    S.fog.uC1.value.fromArray(from.c1).lerp({ x: to.c1[0], y: to.c1[1], z: to.c1[2] }, q);
    S.fog.uC2.value.fromArray(from.c2).lerp({ x: to.c2[0], y: to.c2[1], z: to.c2[2] }, q);
    S.fog.uScroll.value = sy / H * .5; S.fog.uMouse.value.set(px, -py);

    // Onde
    const w0 = from.wave || to.wave, w1 = to.wave || from.wave;
    // Fenêtre haute : l'onde remonte et se resserre pour laisser le titre lisible.
    const tall = wide && from.id === 'hero' ? clamp((1.35 - W / H) / .5) * (1 - q) : 0;
    if (w0) { const w = w0.map((v, n) => mix(v, w1[n], q)); pose(S.spots[0], w[0], w[1] + (from.id === 'hero' ? Math.min(sy / H, 1) * 1.5 + (wide ? clamp(W / H - 1.6, 0, .5) * 2 * (1 - q) : 0) : 0) + tall * 1.15, w[2], w[3] + py * .12, w[4] + px * .22, w[5], w[6] * (wide ? 1 - tall * .3 : .72)); }

    // Fichier
    const st = holds.find(h => h.id === 'stack'), sp = clamp((sy - st.y) / (st.h - innerHeight));
    U.uExplode.value = mix(0, wide ? .74 : .6, smooth((sp - .03) / .2));
    const cur = sp < .22 ? -1 : Math.min(6, Math.floor((sp - .24) / .72 * 7)), want = over >= 0 ? over : Math.max(cur, sp < .22 ? -1 : 0);
    if (want !== active) { active = want; rows.forEach((r, n) => r.classList.toggle('on', n === want)); }
    for (let n = 0; n < 7; n++) { const goal = want < 0 ? .75 : n === want ? 1 : 0; hot[n] += (goal - hot[n]) * (still ? 1 : 1 - Math.exp(-dt * 8)); U.uHot.value[n] = hot[n]; }
    const snug = wide ? 1 - clamp((1.35 - W / H) / .5) * .13 : 1;
    pose(S.spots[1], wide ? 3.6 * k * (1 - (1 - snug) * .7) : 0, wide ? -.15 : 2.5, wide ? 0 : -2, .44 + py * .16, -.48 - sp * .62 + px * .45 + (still ? 0 : Math.sin(t * .25) * .06), 0, (wide ? .86 * snug : .56) * k);

    // Graphe : la caméra descend de l'entrée jusqu'à la sortie.
    const gr = holds.find(h => h.id === 'graph'), gp = clamp((sy - gr.y) / (gr.h - innerHeight));
    const gs = (wide ? .92 : .37) * k, travel = mix(-9.2, 9.8, smooth(gp) * .5 + gp * .5) * gs;
    pose(S.spots[2], wide ? 3 * k : -.1, travel * (wide ? 1 : .55) + (wide ? 0 : 1.9), -.5, -.1 + py * .14, mix(-.62, .5, gp) + px * .4, 0, gs);

    // Logo
    const lg = holds[holds.length - 1], lp = clamp((sy - lg.a) / H);
    pose(S.spots[3], wide ? 4.1 * k * (1 - (1 - snug) * .4) : 0, wide ? .35 + Math.max(0, (sy - lg.y - lg.h + innerHeight) / H) * 9 : 2.2 + Math.max(0, (sy - lg.y) / H) * 9.75, 1, -.08 + py * .3, (still ? -.35 : Math.sin(t * .5) * .5) + px * .8 + (1 - lp) * .8, 0, (wide ? 1.02 * snug : .6) * k);

    S.render();

    const vis = n => (from.state === n ? 1 - q : 0) + (to.state === n ? q : 0);
    const showS = wide ? clamp((vis(1) - .8) * 5) * smooth((sp - .1) / .12) : 0;
    tagBox.style.visibility = showS > .01 ? 'visible' : 'hidden';
    if (showS > .01) tags.forEach((el, n) => {
      const top = S.data.tops[n], y = S.data.base[n] + top.h / 2 - .1 + (3 - n) * U.uExplode.value;
      // Du bord de la plaque jusqu'à une colonne commune à droite.
      const corner = (w, d) => { let best = { x: -1e9 }; for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = S.project(1, a * w * .1, y, b * d * .1); if (s.x > best.x) best = s; } return best; };
      const c = corner(top.w, top.d), x1 = Math.min(W - 92, corner(24, 24).x + 34);
      el.style.setProperty('--l', Math.max(20, x1 - c.x - 18) + 'px');
      el.style.transform = `translate(${(c.x + 8).toFixed(1)}px,${(c.y - 6).toFixed(1)}px)`; el.style.opacity = showS * mix(.5, 1, hot[n]);
    });
    const showG = clamp((vis(2) - .85) * 7);
    gBox.style.visibility = showG > .01 ? 'visible' : 'hidden';
    if (showG > .01) S.data.nodes.forEach((n, j) => {
      const s = S.project(2, n.x - n.w / 2, n.y + n.h / 2 + .1, n.z), edge = clamp((s.y / H - .06) * 9) * clamp((wide ? .97 : .56) * 9 - s.y / H * 9);
      gtags[j].style.transform = `translate(${s.x.toFixed(1)}px,${(s.y - 13).toFixed(1)}px)`; gtags[j].style.opacity = (wide || n.bytes > 9 ? 1 : 0) * showG * edge;
    });
  }

  // Le clavier se couche à mesure qu'on avance.
  const kb = $('.kb'), stage = $('.kb-stage');
  function tilt() { if (still || !wide) return; const r = stage.getBoundingClientRect(), a = clamp(1 - (r.top + r.height / 2) / innerHeight * .9); kb.style.setProperty('--tilt', mix(58, 20, a) + 'deg'); kb.style.setProperty('--roll', mix(-7, 1.5, a) + 'deg'); }

  let last = performance.now(), slow = 0, count = -60, strikes = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const raw = now - last, dt = Math.min(raw / 1000, .05); last = now;
    if (still) { if (!need && sy === scrollY) return; need = false; }
    frame(dt);
    // Si le GPU peine, la définition baisse avant la fluidité.
    if (!still && raw < 400 && document.hasFocus()) { if (count >= 0) slow += raw; if (++count === 60) { strikes = slow / count > 25 ? strikes + 1 : 0; if (strikes === 2) { S.lower(); strikes = 0; } slow = count = 0; } }
  }
  measure(); tilt();
  addEventListener('resize', () => { measure(); need = true; });
  new ResizeObserver(() => { measure(); need = true; }).observe(document.body);
  addEventListener('scroll', () => { over = -1; need = true; tilt(); }, { passive: true });
  document.fonts?.ready.then(measure);
  requestAnimationFrame(loop);
}
