// LunchUp — платформа логикасы (демо: деректер тек осы құрылғыда, localStorage)
(() => {
'use strict';
const D = window.LU;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const byId = id => D.menu.find(m => m.id === id);
const uniById = id => D.unis.find(u => u.id === id);
const cityById = id => D.cities.find(c => c.id === id);
const km = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const kmTxt = d => d < 1 ? Math.round(d * 1000) + ' м' : d.toFixed(1).replace('.', ',') + ' км';
const IMG = id => `img/d/${id}.jpg`;
const img = (id, alt = '') => `<img src="${IMG(id)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='img/d/_ph.svg'">`;
const DOOR_FEE = 300, SLOTS = ['11:50', '12:50', '13:40', '15:20', '17:00'];

// ---------- күй ----------
const KEY = 'lunchup.v2';
const S = Object.assign({ user: null, cart: {}, orders: [], stamps: 3, mode: 'pt', slot: null, pay: 'kaspi', addr: null, group: false, notif: true, allergy: false, courierApp: null }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const allPts = () => D.unis.flatMap(u => u.pts.map((p, i) => ({ ...p, uni: u, key: u.id + ':' + i })));
const ptByKey = k => allPts().find(p => p.key === k);
const curPt = () => S.user && ptByKey(S.user.pt);
const nearestPt = (ll, list = allPts()) => list.map(p => ({ p, d: km(ll, p.ll) })).sort((a, b) => a.d - b.d)[0];

// ---------- жалпы UI ----------
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2400); }
function openSheet(html, onMount) { $('#sheetBody').innerHTML = html; $('#ovl').classList.add('on'); $('#sheet').classList.add('on'); $('#sheet').scrollTop = 0; onMount && onMount($('#sheetBody')); }
function closeSheet() { $('#ovl').classList.remove('on'); $('#sheet').classList.remove('on'); }
$('#ovl').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

let cur = 'home';
const R = {};
function go(s, push = true) {
  cur = s;
  $$('.scr').forEach(x => x.classList.toggle('on', x.id === 's-' + s));
  $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.go === s));
  (R[s] || (() => 0))();
  $('#main').scrollTop = 0;
  if (push) history.replaceState(null, '', '#' + s);
}
$$('.nav button').forEach(b => b.onclick = () => go(b.dataset.go));
document.addEventListener('click', e => { const g = e.target.closest('[data-to]'); if (g) { e.preventDefault(); go(g.dataset.to); } });

function updLoc() {
  const p = curPt();
  $('#locTxt').textContent = S.mode === 'door' && S.addr ? 'Есікке дейін' : p ? p.uni.s + ' · ' + p.n : 'Нүкте таңдау';
}
$('#locBtn').onclick = () => pickPointSheet();

// ---------- себет ----------
const cartN = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
function badge() { const n = cartN(), b = $('#badge'); b.hidden = !n; b.textContent = n; }
function add(id, from) {
  S.cart[id] = (S.cart[id] || 0) + 1; save(); badge();
  if (from) flyFrom(from, id);
  toast('Себетке қосылды: ' + byId(id).n);
  if (navigator.vibrate) navigator.vibrate(12);
}
function setQty(id, d) { S.cart[id] = (S.cart[id] || 0) + d; if (S.cart[id] <= 0) delete S.cart[id]; save(); badge(); }
function flyFrom(el, id) {
  const app = $('#app').getBoundingClientRect(), a = el.getBoundingClientRect(), t = $('.nav .mid .c').getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = img(id);
  f.style.left = (a.left - app.left + a.width / 2 - 23) + 'px'; f.style.top = (a.top - app.top + a.height / 2 - 23) + 'px';
  $('#app').appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.left = (t.left - app.left + 7) + 'px'; f.style.top = (t.top - app.top + 7) + 'px'; f.style.transform = 'scale(.4)'; f.style.opacity = '.3'; }));
  setTimeout(() => { f.remove(); const c = $('.nav .mid .c'); c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 350 }); }, 720);
}
function totals() {
  const items = Object.entries(S.cart).map(([id, q]) => ({ m: byId(id), q })).filter(x => x.m);
  const sub = items.reduce((a, x) => a + x.m.p * x.q, 0);
  const boxes = items.filter(x => x.m.c !== 'drink').reduce((a, x) => a + x.q, 0);
  const grp = S.group && boxes >= 5 ? Math.round(sub * .10) : 0;
  const fee = S.mode === 'door' ? DOOR_FEE : 0;
  return { items, sub, grp, fee, boxes, total: sub - grp + fee };
}

// ---------- тағам карточкалары ----------
function card(m, i = 0) {
  return `<div class="dc" style="animation-delay:${Math.min(i, 10) * 40}ms" data-dish="${m.id}" role="button" tabindex="0" aria-label="${esc(m.n)}">
   <div class="ph">${img(m.id, m.n)}${m.t ? `<span class="tg">${esc(m.t)}</span>` : ''}</div>
   <div class="bd"><h4>${esc(m.n)}</h4><span class="k">${m.kc} ккал · ${m.pr} г ақуыз</span>
   <div class="pr"><span class="price">${num(m.p)} ₸${m.old ? `<s>${num(m.old)}</s>` : ''}</span><button class="add" data-add="${m.id}" aria-label="Себетке қосу">+</button></div></div></div>`;
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) { e.stopPropagation(); add(a.dataset.add, a); return; }
  const d = e.target.closest('[data-dish]'); if (d) dish(d.dataset.dish);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-dish]')) dish(e.target.dataset.dish); });

function dish(id) {
  const m = byId(id); let q = 1;
  const parts = m.parts ? `<div class="sec" style="margin-top:14px"><h3>Комбо ішінде</h3></div><div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">${m.parts.map(p => { const x = byId(p); return `<div class="card" style="overflow:hidden"><div class="ph">${img(p, x.n)}</div><div style="padding:8px;font-size:11.5px;font-weight:700;line-height:1.25">${esc(x.n)}</div></div>`; }).join('')}</div>` : '';
  openSheet(`<div class="dimg">${img(id, m.n)}${m.c !== 'drink' && m.c !== 'sand' ? '<i class="steam" style="left:38%"></i><i class="steam" style="left:50%;animation-delay:1s"></i><i class="steam" style="left:62%;animation-delay:2s"></i>' : ''}</div>
   <div class="row sp" style="margin-top:16px;align-items:flex-start"><h2 style="font-size:21px">${esc(m.n)}</h2><span class="price" style="font-size:19px;color:var(--grn)">${num(m.p)} ₸</span></div>
   <div class="macro"><span>🔥 ${m.kc} ккал</span><span>💪 ${m.pr} г ақуыз</span><span>⏱ 12:50 үзілісіне</span>${m.old ? `<span style="color:var(--org)">Үнем ${num(m.old - m.p)} ₸</span>` : ''}</div>
   <p style="color:var(--mut);margin:4px 0">${esc(m.d)}</p>${parts}
   <div class="row" style="margin-top:18px"><div class="qty"><button id="qm" aria-label="Азайту">−</button><b id="qv">1</b><button id="qp" aria-label="Көбейту">+</button></div>
   <button class="btn w" id="qa" style="flex:1">Қосу · <span id="qs">${num(m.p)}</span> ₸</button></div>`, b => {
    const upd = () => { $('#qv', b).textContent = q; $('#qs', b).textContent = num(m.p * q); };
    $('#qm', b).onclick = () => { q = Math.max(1, q - 1); upd(); };
    $('#qp', b).onclick = () => { q = Math.min(20, q + 1); upd(); };
    $('#qa', b).onclick = e => { for (let i = 0; i < q; i++) S.cart[id] = (S.cart[id] || 0) + 1; save(); badge(); flyFrom(e.currentTarget, id); toast(q + ' × ' + m.n + ' — себетте'); closeSheet(); };
  });
}

// ---------- басты бет ----------
function nextSlot() {
  const now = new Date();
  for (const s of SLOTS) { const [h, mi] = s.split(':').map(Number); const t = new Date(now); t.setHours(h, mi, 0, 0); if (t - now > 30 * 60000) return { s, t }; }
  const t = new Date(now); t.setDate(t.getDate() + 1); t.setHours(11, 50, 0, 0); return { s: 'ертең 11:50', t };
}
let cdT;
R.home = () => {
  const u = S.user, p = curPt();
  const pop = ['chicken', 'plov', 'doner', 'chickensand', 'beshbarmak', 'caesar'].map(byId);
  const combos = D.menu.filter(m => m.c === 'combo');
  const catImg = { hot: 'chicken', nat: 'plov', street: 'doner', sand: 'club', combo: 'c_doner', soup: 'borsch', salad: 'bowl', bf: 'syrniki', drink: 'lemonade' };
  $('#s-home').innerHTML = `
  <p class="hello">Сәлем, ${esc(u ? u.name.split(' ')[0] : 'студент')} 👋</p>
  <div class="big">Бүгін не <em>жейміз?</em></div>
  <div class="hero"><i class="blob" style="width:90px;height:90px;left:-20px;top:-20px;background:#ffffff55"></i><i class="blob" style="width:50px;height:50px;left:46%;bottom:30px;background:#ffd36b66;animation-delay:-2s"></i>
   <div class="b3d" style="position:absolute;right:-24px;top:-8px;width:270px;height:270px" aria-label="Айналып тұрған 3D ланч-бокс"></div>
   <div class="cap"><h2>Сау ас.<br>Кезексіз.</h2><p>${p ? esc(p.n) + ' нүктесіне — 0 ₸' : 'Корпусқа тегін жеткізу'}</p><button class="btn o" data-to="menu" style="min-height:44px;padding:0 16px">Мәзірді ашу →</button></div></div>
  <div class="card cd"><div><small>Келесі жеткізу — ${nextSlot().s} үзілісіне</small><span style="font-weight:700;font-size:13px">Тапсырысты үлгеріп бер</span></div><b id="cd">--:--</b></div>
  <div class="car" id="car">
   <div class="slide">${img('_s1', '')}<div class="ov"><b>Агрегатордан ~40% арзан</b><small>Жеткізу 0 ₸ · сервис ақысы жоқ</small></div></div>
   <div class="slide">${img('_s2', '')}<div class="ov"><b>Топпен тапсырыс −10%</b><small>Группаңмен 5+ бокс — жеңілдік</small></div></div>
   <div class="slide">${img('_s3', '')}<div class="ov"><b>Студент-курьер бол</b><small>Сабақ арасында табыс тап</small></div></div>
  </div><div class="dots" id="dots"><i class="on"></i><i></i><i></i></div>
  <div class="sec"><h3>Санаттар</h3><button data-to="menu">Барлығы</button></div>
  <div class="catrow">${D.cats.filter(c => c.id !== 'all' && c.id !== 'salad').slice(0, 8).map(c => `<button class="cat" data-cat="${c.id}"><span>${img(catImg[c.id], c.n)}</span>${esc(c.n)}</button>`).join('')}</div>
  ${whyHTML()}
  <div class="sec"><h3>🔥 Танымал</h3><button data-to="menu">Мәзір</button></div>
  <div class="grid">${pop.map(card).join('')}</div>
  <div class="sec"><h3>Комбо — тиімді</h3><button data-cat="combo">Барлығы</button></div>
  <div class="grid">${combos.slice(0, 4).map(card).join('')}</div>
  <p class="note">Тағам фотолары — Openverse/Wikimedia Commons ашық лицензиялы суреттері (авторлары: <a href="credits.html">тізім</a>). Демо-жоба · СӨЖ №2.</p>`;
  const tick = () => { const ms = nextSlot().t - new Date() - 30 * 60000, el = $('#cd'); if (!el) return; const s = Math.max(0, ms / 1000 | 0); el.textContent = (s / 3600 | 0) + ':' + String((s % 3600) / 60 | 0).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  clearInterval(cdT); tick(); cdT = setInterval(tick, 1000);
  const car = $('#car'); car.onscroll = () => { const i = Math.round(car.scrollLeft / (car.firstElementChild.offsetWidth + 12)); $$('#dots i').forEach((d, k) => d.classList.toggle('on', k === i)); };
  clearInterval(R._ct); R._ct = setInterval(() => { if (cur !== 'home' || !document.body.contains(car)) return; const w = car.firstElementChild.offsetWidth + 12; const i = (Math.round(car.scrollLeft / w) + 1) % 3; car.scrollTo({ left: i * w, behavior: 'smooth' }); }, 4200);
};
function whyHTML() {
  return `<div class="why"><h3>Неге LunchUp, <em>Яндекс Еда емес?</em></h3>
  <p style="margin:6px 0 0;opacity:.85;font-size:13px">Агрегатор әр тапсырысты жеке курьермен жеткізеді. Біз алдын ала жинап, бір рейспен корпусқа әкелеміз — сол үнемді студентке қайтарамыз.</p>
  <div class="vs"><div class="lu"><small>LunchUp</small><b>1 800 ₸</b><span>орташа ас · жеткізу 0 ₸ · сервис 0 ₸</span></div>
  <div><small>Агрегатор (болжам)</small><b>~3 200 ₸</b><span>~2 400 ас + 600 жеткізу + 200 сервис</span></div></div>
  <div class="save"><span style="font-weight:700;font-size:13px">Күніне ~1 400 ₸ үнем → айына (22 күн)</span><b>≈ 30 800 ₸</b></div></div>
  <div class="usp">
   <div><i>🚚</i><span><b>0 ₸ жеткізу</b><small>Бір рейс — жүздеген бокс. Курьер шығыны бір асқа ~40 ₸ қана.</small></span></div>
   <div><i>⏰</i><span><b>Үзіліске дәл уақытта</b><small>Сабақ кестесіне байланған слоттар: 11:50, 12:50, 13:40. Кезек жоқ, күту жоқ.</small></span></div>
   <div><i>🎓</i><span><b>«Стипендия режимі»</b><small>Айлық бюджет 25 000 ₸ — асып кетпейсің. Сессияда жазылымды тоқтатасың.</small></span></div>
   <div><i>👥</i><span><b>Топпен −10%</b><small>Группа 5+ бокс алса — жеңілдік. Бір нүктеге бірге келеді.</small></span></div>
   <div><i>🛵</i><span><b>Курьерлер — студенттер</b><small>Сабақ арасында табыс табады: өз корпусын біледі, тез жеткізеді.</small></span></div>
   <div><i>🥗</i><span><b>Сау және таныс тағам</b><small>Ккал мен ақуыз көрсетілген, аллергия сүзгісі бар.</small></span></div>
  </div>`;
}
document.addEventListener('click', e => { const c = e.target.closest('[data-cat]'); if (c) { R._cat = c.dataset.cat; go('menu'); } });

// ---------- мәзір ----------
R._cat = 'all'; R._q = '';
R.menu = () => {
  $('#s-menu').innerHTML = `<div class="big" style="margin-top:6px">Мәзір</div>
  <label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5F7668" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="q" placeholder="Донер, палау, капучино…" value="${esc(R._q)}" aria-label="Іздеу"></label>
  <div class="chips">${D.cats.map(c => `<button class="chip ${c.id === R._cat ? 'on' : ''}" data-c="${c.id}">${esc(c.n)}</button>`).join('')}</div>
  <div class="grid" id="mg"></div>`;
  const draw = () => {
    const q = R._q.trim().toLowerCase();
    let l = D.menu.filter(m => (R._cat === 'all' || m.c === R._cat) && (!q || (m.n + ' ' + m.d).toLowerCase().includes(q)));
    $('#mg').innerHTML = l.length ? l.map(card).join('') : `<div class="empty" style="grid-column:1/-1">«${esc(R._q)}» табылмады 🤷</div>`;
  };
  $('#q').oninput = e => { R._q = e.target.value; draw(); };
  $$('.chip[data-c]').forEach(b => b.onclick = () => { R._cat = b.dataset.c; $$('.chip[data-c]').forEach(x => x.classList.toggle('on', x === b)); draw(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  draw();
  setTimeout(() => { const on = $('.chip.on'); on && on.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 50);
};

// ---------- себет / рәсімдеу ----------
const PAY = [
  { id: 'kaspi', n: 'Kaspi.kz', s: 'Телефон нөмірі арқылы, қосымшада растау', bg: '#F14635', t: 'K' },
  { id: 'halyk', n: 'Halyk Bank', s: 'Halyk картасы: нөмір, мерзім, CVV', bg: '#0E8A5F', t: 'H' },
  { id: 'card', n: 'Кез келген карта', s: 'Visa · Mastercard', bg: '#0F2A1C', t: '💳' }
];
R.cart = () => {
  const T = totals(), p = curPt();
  if (!T.items.length) { $('#s-cart').innerHTML = `<div class="big" style="margin-top:6px">Себет</div><div class="empty"><div style="font-size:60px">🥡</div><b style="font-size:17px;color:var(--ink)">Себет бос</b><p>Мәзірден бір нәрсе таңда — тауық гриль хит!</p><button class="btn" data-to="menu">Мәзірге өту</button></div>`; return; }
  if (!S.slot) S.slot = nextSlot().s.replace('ертең ', '');
  $('#s-cart').innerHTML = `<div class="big" style="margin-top:6px">Себет</div>
  <div style="margin-top:12px">${T.items.map(({ m, q }) => `<div class="card ci">${img(m.id, m.n)}<div><h4>${esc(m.n)}</h4><span class="k">${num(m.p)} ₸</span></div><div class="qty"><button data-q="${m.id}" data-d="-1" aria-label="Азайту">−</button><b>${q}</b><button data-q="${m.id}" data-d="1" aria-label="Көбейту">+</button></div></div>`).join('')}</div>
  <div class="sec"><h3>Қалай аласың?</h3></div>
  <div class="opt">
   <button class="op ${S.mode === 'pt' ? 'on' : ''}" data-mode="pt"><span class="lg" style="background:var(--grn)">📍</span><span><b>Корпус нүктесінен · 0 ₸</b><small>${p ? esc(p.uni.s + ' — ' + p.n + ', ' + p.a) : 'Нүкте таңдалмаған'}</small></span><span class="rad"></span></button>
   <button class="op ${S.mode === 'door' ? 'on' : ''}" data-mode="door"><span class="lg" style="background:var(--org)">🛵</span><span><b>Курьер есікке дейін · +${DOOR_FEE} ₸</b><small>${S.addr ? esc(S.addr.text) : 'Картадан мекенжайды белгіле'}</small></span><span class="rad"></span></button>
  </div>
  <button class="btn l w" id="chPt" style="margin-top:10px;min-height:44px">${S.mode === 'door' ? 'Мекенжайды картадан таңдау' : 'Нүктені өзгерту'}</button>
  <div class="sec"><h3>Уақыт (үзіліс)</h3></div>
  <div class="chips" style="margin-top:0">${SLOTS.map(s => `<button class="chip ${S.slot === s ? 'on' : ''}" data-slot="${s}">${s}</button>`).join('')}</div>
  <div class="card li"><span><b>Топпен тапсырыс −10%</b><small>${T.boxes >= 5 ? 'Себетте ' + T.boxes + ' бокс — жеңілдік қосылады' : '5+ бокс болғанда іске қосылады (қазір ' + T.boxes + ')'}</small></span><button class="sw ${S.group ? 'on' : ''}" id="grp" role="switch" aria-checked="${S.group}" aria-label="Топпен тапсырыс"></button></div>
  <div class="sec"><h3>Төлем тәсілі</h3></div>
  <div class="opt">${PAY.map(x => `<button class="op ${S.pay === x.id ? 'on' : ''}" data-pay="${x.id}"><span class="lg" style="background:${x.bg}">${x.t}</span><span><b>${x.n}</b><small>${x.s}</small></span><span class="rad"></span></button>`).join('')}</div>
  <div class="card sum"><div><span>Тағамдар</span><b>${fmt(T.sub)}</b></div>${T.grp ? `<div style="color:var(--grn)"><span>Топ жеңілдігі −10%</span><b>−${fmt(T.grp)}</b></div>` : ''}<div><span>Жеткізу</span><b>${T.fee ? fmt(T.fee) : '0 ₸ 🎉'}</b></div><div><span>Сервис ақысы</span><b>0 ₸</b></div><div class="t"><span>Барлығы</span><b>${fmt(T.total)}</b></div></div>
  <button class="btn o w" id="pay" style="margin-top:14px">Төлеу · ${fmt(T.total)}</button>
  <p class="note">Агрегатор арқылы осы себет шамамен ${fmt(T.sub * 1.33 + 800)} болар еді (болжам).</p>`;
  $$('[data-q]').forEach(b => b.onclick = () => { setQty(b.dataset.q, +b.dataset.d); R.cart(); });
  $$('[data-mode]').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; save(); updLoc(); if (S.mode === 'door' && !S.addr) { toast('Картадан мекенжайыңды белгіле'); go('map'); } else R.cart(); });
  $$('[data-slot]').forEach(b => b.onclick = () => { S.slot = b.dataset.slot; save(); R.cart(); });
  $$('[data-pay]').forEach(b => b.onclick = () => { S.pay = b.dataset.pay; save(); R.cart(); });
  $('#grp').onclick = () => { S.group = !S.group; save(); if (S.group && T.boxes < 5) toast('Жеңілдік 5+ бокс болғанда қосылады'); R.cart(); };
  $('#chPt').onclick = () => S.mode === 'door' ? go('map') : pickPointSheet();
  $('#pay').onclick = () => {
    if (!S.user) return onboarding();
    if (S.mode === 'pt' && !curPt()) return pickPointSheet();
    if (S.mode === 'door' && !S.addr) { toast('Алдымен мекенжайды белгіле'); return go('map'); }
    paySheet(T);
  };
};

// ---------- төлем (ДЕМО) ----------
const DEMO = `<div class="card" style="padding:12px 14px;background:#FFF4E5;box-shadow:none;border:1.5px dashed #FF7A1A;font-size:12.5px;font-weight:700;color:#7a3b00;margin-bottom:12px">⚠️ Демо режим: нақты төлем жүрмейді, карта деректері ешқайда жіберілмейді және сақталмайды.</div>`;
const luhn = s => { let t = 0, a = false; for (let i = s.length - 1; i >= 0; i--) { let d = +s[i]; if (a) { d *= 2; if (d > 9) d -= 9; } t += d; a = !a; } return s.length >= 16 && t % 10 === 0; };
function paySheet(T) {
  const P = PAY.find(x => x.id === S.pay);
  if (S.pay === 'kaspi') {
    openSheet(`${DEMO}<div class="row"><span class="op" style="display:contents"><span class="lg" style="background:${P.bg};width:44px;height:44px;border-radius:13px;display:grid;place-items:center;color:#fff;font-weight:900">K</span></span><div><h2 style="font-size:19px">Kaspi.kz арқылы төлеу</h2><small style="color:var(--mut)">Сомасы: <b>${fmt(T.total)}</b></small></div></div>
    <div class="f"><label for="kp">Kaspi-ге тіркелген телефон</label><input class="in" id="kp" inputmode="tel" placeholder="+7 7__ ___ __ __" value="${esc(S.user.phone || '')}" autocomplete="tel"></div>
    <button class="btn w" id="kgo" style="margin-top:14px;background:${P.bg};box-shadow:none">Kaspi-ге сұраныс жіберу</button>
    <div id="kst"></div>`, b => {
      const inp = $('#kp', b); inp.oninput = () => inp.value = fmtPhone(inp.value);
      $('#kgo', b).onclick = () => {
        if (inp.value.replace(/\D/g, '').length !== 11) return toast('Телефон нөмірін толық енгіз');
        $('#kgo', b).disabled = true;
        $('#kst', b).innerHTML = `<div class="spin"></div><p style="text-align:center;font-weight:700">${esc(inp.value)} нөміріне шот жіберілді.<br><span style="color:var(--mut);font-weight:600">Kaspi қосымшасында «Төлеу» батырмасын бас.</span></p><button class="btn w" id="kok">Қосымшада растадым ✓</button>`;
        $('#kok', b).onclick = () => paid(T, 'Kaspi.kz');
      };
    });
    return;
  }
  openSheet(`${DEMO}<h2 style="font-size:19px">${esc(P.n)} картасымен төлеу</h2><small style="color:var(--mut)">Сомасы: <b>${fmt(T.total)}</b></small>
   <div class="card" id="cview" style="margin-top:14px;padding:18px;border-radius:22px;color:#fff;background:linear-gradient(135deg,${P.bg},${S.pay === 'halyk' ? '#2fc28a' : '#17503A'});aspect-ratio:1.7;display:flex;flex-direction:column;justify-content:space-between">
    <div class="row sp"><b style="font-family:Unbounded">${esc(P.n)}</b><span id="cbr" style="font-weight:900">CARD</span></div>
    <div id="cnum" style="font-family:Unbounded;font-size:17px;letter-spacing:1px">•••• •••• •••• ••••</div>
    <div class="row sp" style="font-size:12px;font-weight:700"><span id="cnm">АТЫ-ЖӨНІ</span><span id="cex">MM/YY</span></div></div>
   <div class="f"><label for="cn">Карта нөмірі</label><input class="in" id="cn" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19"></div>
   <div class="g2"><div class="f"><label for="ce">Мерзімі</label><input class="in" id="ce" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"></div><div class="f"><label for="cv">CVV</label><input class="in" id="cv" type="password" inputmode="numeric" autocomplete="cc-csc" placeholder="•••" maxlength="3"></div></div>
   <div class="f"><label for="ch">Карта иесі (латынша)</label><input class="in" id="ch" autocomplete="cc-name" placeholder="DAULET ERLANULY"></div>
   <button class="btn w" id="cgo" style="margin-top:16px">Төлеу ${fmt(T.total)}</button>
   <p class="note">🔒 Тест үшін: 4400 4302 1234 5679 (Luhn тексерісінен өтеді)</p><div id="c3"></div>`, b => {
    const cn = $('#cn', b), ce = $('#ce', b), cv = $('#cv', b), ch = $('#ch', b);
    cn.oninput = () => { const d = cn.value.replace(/\D/g, '').slice(0, 16); cn.value = d.replace(/(.{4})/g, '$1 ').trim(); $('#cnum', b).textContent = (d + '•'.repeat(16 - d.length)).replace(/(.{4})/g, '$1 ').trim(); $('#cbr', b).textContent = d[0] === '4' ? 'VISA' : /^5[1-5]|^2[2-7]/.test(d) ? 'Mastercard' : 'CARD'; };
    ce.oninput = () => { let d = ce.value.replace(/\D/g, '').slice(0, 4); if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2); ce.value = d; $('#cex', b).textContent = d || 'MM/YY'; };
    cv.oninput = () => cv.value = cv.value.replace(/\D/g, '').slice(0, 3);
    ch.oninput = () => { ch.value = ch.value.toUpperCase().replace(/[^A-Z \-]/g, ''); $('#cnm', b).textContent = ch.value || 'АТЫ-ЖӨНІ'; };
    $('#cgo', b).onclick = () => {
      const d = cn.value.replace(/\D/g, ''), [mm, yy] = ce.value.split('/').map(Number), now = new Date(), y = now.getFullYear() % 100;
      if (!luhn(d)) return toast('Карта нөмірі қате');
      if (!(mm >= 1 && mm <= 12) || !(yy > y || (yy === y && mm >= now.getMonth() + 1))) return toast('Мерзімі қате немесе өтіп кеткен');
      if (cv.value.length !== 3) return toast('CVV — 3 сан');
      if (ch.value.trim().length < 3) return toast('Карта иесінің атын жаз');
      $('#cgo', b).disabled = true;
      $('#c3', b).innerHTML = `<div class="card" style="padding:16px;margin-top:12px"><b>3-D Secure растау (демо)</b><p style="color:var(--mut);font-size:13px;margin:4px 0 10px">•••• ${d.slice(-4)} картасына байланған нөмірге SMS-код жіберілді. Демо код: <b>1234</b></p><input class="in" id="otp" inputmode="numeric" maxlength="4" placeholder="Код" autocomplete="one-time-code"><button class="btn w" id="ok3" style="margin-top:10px">Растау</button></div>`;
      $('#otp', b).focus();
      $('#ok3', b).onclick = () => { if ($('#otp', b).value !== '1234') return toast('Код қате (демо: 1234)'); $('#c3', b).innerHTML = '<div class="spin"></div>'; setTimeout(() => paid(T, P.n + ' •••• ' + d.slice(-4)), 900); };
    };
  });
}
function fmtPhone(v) { let d = v.replace(/\D/g, ''); if (d[0] === '8') d = '7' + d.slice(1); if (d && d[0] !== '7') d = '7' + d; d = d.slice(0, 11); const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean); return d ? '+7 ' + p.join(' ') : ''; }

function paid(T, method) {
  const c = D.couriers[Math.random() * D.couriers.length | 0];
  const dest = S.mode === 'door' ? { ll: S.addr.ll, n: S.addr.text } : { ll: curPt().ll, n: curPt().uni.s + ' — ' + curPt().n };
  const city = cityById(S.user.city) || D.cities[0];
  const o = { id: 'LU-' + (Date.now() % 1e6).toString().padStart(6, '0'), at: Date.now(), items: T.items.map(x => [x.m.id, x.q]), total: T.total, saved: Math.round(T.sub * .33 + 800 - T.grp - T.fee), method, mode: S.mode, slot: S.slot, dest, from: city.kitchen, c };
  S.orders.unshift(o); S.cart = {}; S.stamps = Math.min(10, S.stamps + 1); save(); badge(); closeSheet();
  confetti(); toast('Төленді ✓ Тапсырыс ' + o.id);
  R._track = o.id; go('track');
}

// ---------- курьер трекинг ----------
let trMap, trT;
R.track = () => {
  const o = S.orders.find(x => x.id === R._track) || S.orders[0];
  if (!o) return go('home');
  const STEPS = [['Тапсырыс қабылданды', 'Төлем ' + o.method], ['Асханада дайындалып жатыр', 'Шеф жаңа піскен асты қаптап жатыр'], ['Курьер жолда', o.c.n + ', ' + o.c.v], [o.mode === 'door' ? 'Есікке жеткізілді' : 'Нүктеге жеткізілді', o.dest.n]];
  $('#s-track').innerHTML = `<div class="row sp" style="margin-top:6px"><div class="big" style="font-size:22px">Тапсырыс ${esc(o.id)}</div><button class="btn l" data-to="home" style="min-height:40px;padding:0 14px">✕</button></div>
  <div class="mapw" style="height:290px"><div class="map" id="tmap" style="height:100%"></div></div>
  <div class="card cc"><div class="av">${esc(o.c.n[0])}</div><div><b>${esc(o.c.n)} — курьер</b><small style="display:block;color:var(--mut)">${esc(o.c.u)} · ★ ${o.c.r} · ${esc(o.c.v)}</small></div><div style="text-align:right"><div class="eta" id="eta">--</div><small style="color:var(--mut);font-weight:700">мин қалды</small></div></div>
  <div class="row" style="margin-top:10px"><button class="btn l" style="flex:1;min-height:46px" id="call">📞 Қоңырау</button><button class="btn l" style="flex:1;min-height:46px" id="chat">💬 Жазу</button></div>
  <div class="card" style="padding:16px;margin-top:12px"><div class="steps" id="steps">${STEPS.map(s => `<div class="tk"><i></i><span><b>${esc(s[0])}</b><small>${esc(s[1])}</small></span></div>`).join('')}</div></div>
  <div class="card sum"><div><span>Төленді</span><b>${fmt(o.total)}</b></div><div><span>Агрегаторға қарағанда үнем (болжам)</span><b style="color:var(--grn)">≈ ${fmt(Math.max(0, o.saved))}</b></div></div>
  <button class="btn w" style="margin-top:14px" id="dn" hidden>Алдым, рақмет! ⭐</button>`;
  $('#call').onclick = () => toast('Демо: курьер нөмірі жасырын, қоңырау қосымша арқылы');
  $('#chat').onclick = () => toast(o.c.n + ': «5 минутта корпус кіреберісінде боламын!»');
  // анимация: 0..1 прогресс, демо үшін ~60 секунд
  const DUR = 60000, start = o.at, path = [o.from, [(o.from[0] + o.dest.ll[0]) / 2 + .004, (o.from[1] + o.dest.ll[1]) / 2 - .006], o.dest.ll];
  const along = t => { const seg = t < .5 ? 0 : 1, k = seg ? (t - .5) * 2 : t * 2; return [path[seg][0] + (path[seg + 1][0] - path[seg][0]) * k, path[seg][1] + (path[seg + 1][1] - path[seg][1]) * k]; };
  let cm = null;
  if (window.L) {
    if (trMap) trMap.remove();
    trMap = L.map('tmap', { zoomControl: false, attributionControl: true }).fitBounds([o.from, o.dest.ll], { padding: [40, 40] });
    tiles(trMap);
    L.polyline(path, { color: '#17A34A', weight: 5, dashArray: '2 10', lineCap: 'round' }).addTo(trMap);
    L.marker(o.from, { icon: L.divIcon({ className: '', html: '<div class="kit">L</div>', iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(trMap).bindTooltip('LunchUp асханасы');
    L.marker(o.dest.ll, { icon: L.divIcon({ className: '', html: '<div class="pin sel"><i>★</i></div>', iconSize: [42, 42], iconAnchor: [21, 42] }) }).addTo(trMap).bindTooltip(o.dest.n);
    cm = L.marker(o.from, { icon: L.divIcon({ className: '', html: '<div class="cour">🛵</div>', iconSize: [44, 44], iconAnchor: [22, 22] }), zIndexOffset: 1000 }).addTo(trMap);
    setTimeout(() => trMap.invalidateSize(), 200);
  }
  clearInterval(trT);
  const upd = () => {
    if (!$('#steps')) return clearInterval(trT);
    const t = Math.min(1, (Date.now() - start) / DUR), st = t < .08 ? 0 : t < .3 ? 1 : t < 1 ? 2 : 3;
    $$('#steps .tk').forEach((el, i) => { el.className = 'tk' + (i < st || t >= 1 ? ' done' : i === st ? ' now' : ''); el.querySelector('i').textContent = i < st || t >= 1 ? '✓' : i + 1; });
    const mt = t < .3 ? 0 : (t - .3) / .7;
    if (cm) cm.setLatLng(along(mt));
    $('#eta').textContent = t >= 1 ? '0' : Math.max(1, Math.ceil((1 - t) * 18));
    if (t >= 1) { $('#dn').hidden = false; clearInterval(trT); }
  };
  upd(); trT = setInterval(upd, 500);
  $('#dn').onclick = () => { toast('Рақмет! Мөр жинағыңа +1 ⭐'); go('me'); };
};

// ---------- карта ----------
function tiles(m) {
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '© OpenStreetMap, © CARTO' }).addTo(m);
}
let map, meM, addrM, ptLayer;
R.map = () => {
  const city = cityById(S.user?.city) || D.cities[0];
  const uni = uniById(S.user?.uni);
  $('#s-map').innerHTML = `<div class="big" style="margin-top:6px">Карта</div>
  <p style="color:var(--mut);margin:2px 0 0;font-size:13px">Жасыл — оқу корпусы, қызғылт сары — жатақхана. Картаны басып, есікке дейін жеткізу мекенжайын белгіле.</p>
  <div class="chips">${D.cities.map(c => `<button class="chip ${c.id === city.id ? 'on' : ''}" data-city="${c.id}">${esc(c.n)}</button>`).join('')}</div>
  <div class="mapw"><div class="map" id="lmap" style="height:100%"></div><button class="btn fab" id="geo" style="min-height:46px;padding:0 14px">◎ Мен қайдамын</button></div>
  <div id="addrBox"></div>
  <div class="sec"><h3 id="plh">${uni ? esc(uni.s) + ' нүктелері' : 'Жақын нүктелер'}</h3><button id="allp">Қаладағы барлығы</button></div>
  <div class="pl" id="pl"></div>`;
  const pts = () => allPts().filter(p => p.uni.city === city.id);
  let ref = S.addr?.ll || (uni ? uni.pts[0].ll : city.c), onlyUni = !!uni;
  const list = () => {
    const l = (onlyUni && uni ? uni.pts.map((p, i) => ({ ...p, uni, key: uni.id + ':' + i })) : pts()).map(p => ({ p, d: km(ref, p.ll) })).sort((a, b) => a.d - b.d);
    $('#pl').innerHTML = l.map(({ p, d }) => `<button class="pt ${S.user?.pt === p.key && S.mode === 'pt' ? 'on' : ''}" data-pt="${p.key}"><i class="${p.k === 'жатақхана' ? 'd' : ''}">${p.k === 'жатақхана' ? 'Ж' : 'К'}</i><span><b>${esc(p.uni.s)} · ${esc(p.n)}</b><small>${esc(p.a)}</small></span><em>${kmTxt(d)}</em></button>`).join('');
    $$('[data-pt]').forEach(b => b.onclick = () => { choosePt(b.dataset.pt); list(); if (map) map.flyTo(ptByKey(b.dataset.pt).ll, 16); });
  };
  $('#allp').onclick = () => { onlyUni = !onlyUni; $('#allp').textContent = onlyUni ? 'Қаладағы барлығы' : 'Тек менің универім'; $('#plh').textContent = onlyUni && uni ? uni.s + ' нүктелері' : 'Жақын нүктелер'; list(); };
  $$('[data-city]').forEach(b => b.onclick = () => { if (S.user) { S.user.city = b.dataset.city; save(); } else R._city = b.dataset.city; R.map(); });
  list(); addrBox();
  if (!window.L) { $('#lmap').innerHTML = '<div class="empty">Карта жүктелмеді — интернетті тексер</div>'; return; }
  if (map) map.remove();
  map = L.map('lmap', { zoomControl: false }).setView(uni ? uni.pts[0].ll : city.c, uni ? 15 : 12);
  tiles(map);
  L.marker(city.kitchen, { icon: L.divIcon({ className: '', html: '<div class="kit">L</div>', iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(map).bindPopup('<b>LunchUp асханасы</b><br>Барлық бокстар осы жерден шығады');
  pts().forEach(p => L.marker(p.ll, { icon: L.divIcon({ className: '', html: `<div class="pin ${p.k === 'жатақхана' ? 'dorm' : ''}"><i>${p.k === 'жатақхана' ? 'Ж' : 'К'}</i></div>`, iconSize: [34, 34], iconAnchor: [17, 34] }) }).addTo(map)
    .bindPopup(`<b>${esc(p.uni.s)} · ${esc(p.n)}</b><br>${esc(p.a)}<br><button class="btn" style="min-height:36px;margin-top:8px;padding:0 12px" onclick="LUapp.choosePt('${p.key}')">Осы нүктені таңдау</button>`));
  if (S.addr) setAddrMarker(S.addr.ll);
  map.on('click', e => setAddr([e.latlng.lat, e.latlng.lng]));
  $('#geo').onclick = () => {
    if (!navigator.geolocation) return toast('Геолокация қолжетімсіз');
    toast('Орныңды анықтап жатырмын…');
    navigator.geolocation.getCurrentPosition(pos => {
      const ll = [pos.coords.latitude, pos.coords.longitude];
      if (meM) meM.remove();
      meM = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(map);
      ref = ll; onlyUni = false; list();
      const n = nearestPt(ll);
      map.flyTo(ll, 15);
      toast(n.d < 30 ? 'Ең жақын нүкте: ' + n.p.uni.s + ' · ' + n.p.n + ' (' + kmTxt(n.d) + ')' : 'Сен қызмет аймағынан тыссың — қала таңда');
      if (n.d < 30) { const c = cityById(n.p.uni.city); if (S.user && c && S.user.city !== c.id) { S.user.city = c.id; save(); } setAddr(ll); }
    }, err => toast(err.code === 1 ? 'Геолокацияға рұқсат берілмеді' : 'Орынды анықтау мүмкін болмады'), { enableHighAccuracy: true, timeout: 10000 });
  };
  setTimeout(() => map.invalidateSize(), 250);
};
function setAddrMarker(ll) { if (!map) return; if (addrM) addrM.remove(); addrM = L.marker(ll, { draggable: true, icon: L.divIcon({ className: '', html: '<div class="pin sel"><i>⌂</i></div>', iconSize: [42, 42], iconAnchor: [21, 42] }) }).addTo(map); addrM.on('dragend', () => { const p = addrM.getLatLng(); setAddr([p.lat, p.lng]); }); }
function setAddr(ll) {
  S.addr = { ll, text: ll[0].toFixed(5) + ', ' + ll[1].toFixed(5) }; save(); setAddrMarker(ll); addrBox();
  fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${ll[0]}&lon=${ll[1]}&zoom=18&accept-language=kk,ru`).then(r => r.json()).then(j => {
    const a = j.address || {}; const t = [a.road || a.pedestrian || a.neighbourhood, a.house_number].filter(Boolean).join(', ') || (j.display_name || '').split(',').slice(0, 2).join(',');
    if (t && S.addr && S.addr.ll === ll) { S.addr.text = t; save(); addrBox(); updLoc(); }
  }).catch(() => 0);
}
function addrBox() {
  const el = $('#addrBox'); if (!el) return;
  if (!S.addr) { el.innerHTML = ''; return; }
  const n = nearestPt(S.addr.ll);
  el.innerHTML = `<div class="card li"><span><b>⌂ ${esc(S.addr.text)}</b><small>Ең жақын нүкте: ${esc(n.p.uni.s + ' · ' + n.p.n)} — ${kmTxt(n.d)}</small></span></div>
   <div class="g2" style="margin-top:10px"><button class="btn l" id="useNear" style="min-height:46px;font-size:13px">Нүктеден алам · 0 ₸</button><button class="btn o" id="useDoor" style="min-height:46px;font-size:13px">Есікке · +${DOOR_FEE} ₸</button></div>`;
  $('#useNear').onclick = () => { choosePt(n.p.key); };
  $('#useDoor').onclick = () => { S.mode = 'door'; save(); updLoc(); toast('Курьер осы мекенжайға әкеледі'); go(cartN() ? 'cart' : 'menu'); };
}
function choosePt(key) {
  const p = ptByKey(key); if (!p) return;
  if (!S.user) S.user = { name: 'Студент', phone: '', city: p.uni.city, uni: p.uni.id, pt: key, group: '', allergy: [] };
  S.user.pt = key; S.user.uni = p.uni.id; S.user.city = p.uni.city; S.mode = 'pt'; save(); updLoc();
  if (map) map.closePopup();
  toast('Нүкте: ' + p.uni.s + ' · ' + p.n);
  $$('[data-pt]').forEach(b => b.classList.toggle('on', b.dataset.pt === key));
}

// ---------- нүкте таңдау терезесі ----------
function cityUniPicker(st, root, onPt) {
  // st: {city, uni, pt}
  const draw = () => {
    const unis = D.unis.filter(u => u.city === st.city), u = uniById(st.uni);
    $('.cup', root).innerHTML = `<div class="f"><label for="sc">Қала</label><select class="in" id="sc">${D.cities.map(c => `<option value="${c.id}" ${c.id === st.city ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></div>
    <div class="f"><label for="su">Университет</label><select class="in" id="su">${unis.map(x => `<option value="${x.id}" ${x.id === st.uni ? 'selected' : ''}>${esc(x.n)} (${esc(x.s)})</option>`).join('')}</select></div>
    ${u ? `<div class="f"><label>Жеткізу нүктесі — корпус не жатақхана</label><div class="pl" style="margin:0">${u.pts.map((p, i) => { const k = u.id + ':' + i; const d = km(u.pts[0].ll, p.ll); return `<button type="button" class="pt ${st.pt === k ? 'on' : ''}" data-k="${k}"><i class="${p.k === 'жатақхана' ? 'd' : ''}">${p.k === 'жатақхана' ? 'Ж' : 'К'}</i><span><b>${esc(p.n)}</b><small>${esc(p.a)}</small></span><em>${i ? kmTxt(d) : 'негізгі'}</em></button>`; }).join('')}</div></div>` : ''}`;
    $('#sc', root).onchange = e => { st.city = e.target.value; const f = D.unis.find(x => x.city === st.city); st.uni = f.id; st.pt = f.id + ':0'; draw(); onPt && onPt(st); };
    $('#su', root).onchange = e => { st.uni = e.target.value; st.pt = st.uni + ':0'; draw(); onPt && onPt(st); toast('Ең жақын нүкте автоматты таңдалды: ' + uniById(st.uni).pts[0].n); };
    $$('[data-k]', root).forEach(b => b.onclick = () => { st.pt = b.dataset.k; draw(); onPt && onPt(st); });
  };
  draw();
}
function pickPointSheet() {
  const st = { city: S.user?.city || 'ala', uni: S.user?.uni || 'satbayev', pt: S.user?.pt || 'satbayev:0' };
  openSheet(`<h2 style="font-size:20px">Қай жерге әкелейік?</h2><p style="color:var(--mut);margin:4px 0 0;font-size:13px">Қаланы, университетті таңда — ең жақын корпус автоматты таңдалады.</p><div class="cup"></div>
   <button class="btn w" id="ptOk" style="margin-top:16px">Сақтау</button><button class="btn l w" id="ptMap" style="margin-top:10px">Картадан таңдау</button>`, b => {
    cityUniPicker(st, b);
    $('#ptOk', b).onclick = () => { choosePt(st.pt); closeSheet(); R[cur] && R[cur](); };
    $('#ptMap', b).onclick = () => { closeSheet(); go('map'); };
  });
}

// ---------- профиль ----------
R.me = () => {
  const u = S.user;
  if (!u) { $('#s-me').innerHTML = `<div class="big" style="margin-top:6px">Профиль</div><div class="empty"><div style="font-size:56px">🎓</div><b style="color:var(--ink);font-size:17px">Профиль әлі жоқ</b><p>Тіркел — универ мен нүктең сақталады, мөр жинайсың.</p><button class="btn" id="reg">Тіркелу</button></div>`; $('#reg').onclick = onboarding; return; }
  const uni = uniById(u.uni), p = curPt(), spent = S.orders.reduce((a, o) => a + o.total, 0), saved = S.orders.reduce((a, o) => a + Math.max(0, o.saved), 0);
  const ini = u.name.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
  $('#s-me').innerHTML = `<div class="big" style="margin-top:6px">Профиль</div>
  <div class="card prof"><div class="av">${esc(ini)}</div><div><b style="font-size:17px;display:block">${esc(u.name)}</b><small style="color:var(--mut);display:block">${esc(uni ? uni.s : '')}${u.group ? ' · ' + esc(u.group) : ''}</small><small style="color:var(--mut);display:block">${esc(u.phone)}</small><button class="tag" id="edit" style="margin-top:8px">✎ Өңдеу</button></div></div>
  <div class="loy"><b style="font-family:Unbounded;font-size:16px;position:relative;z-index:1">Мөр жинағы: ${S.stamps}/10</b><p style="margin:2px 0 0;font-weight:600;font-size:13px;position:relative;z-index:1">10 мөр — 11-ші түскі ас тегін 🎁</p><div class="stamps">${Array.from({ length: 10 }, (_, i) => `<i class="${i < S.stamps ? 'on' : ''}">${i < S.stamps ? '✓' : i + 1}</i>`).join('')}</div></div>
  <div class="g2" style="margin-top:12px"><div class="card st"><b>${S.orders.length}</b><span>тапсырыс</span></div><div class="card st"><b style="color:var(--grn)">${num(saved)} ₸</b><span>үнемдедің (болжам)</span></div></div>
  <div class="card li" style="cursor:pointer" id="mypt"><span><b>📍 ${p ? esc(p.n) : 'Нүкте таңдалмаған'}</b><small>${p ? esc(p.a) : 'Таңдау үшін бас'}</small></span><span>›</span></div>
  <div class="sec"><h3>Жазылым</h3></div>
  <div class="opt">${D.plans.map(pl => `<button class="op ${u.plan === pl.id ? 'on' : ''}" data-plan="${pl.id}"><span class="lg" style="background:${pl.id === 'budget' ? 'var(--org)' : 'var(--grn)'}">${pl.id === 'week' ? '7' : pl.id === 'month' ? '30' : '🎓'}</span><span><b>${esc(pl.n)} · ${fmt(pl.p)}</b><small>${esc(pl.u)}</small></span><span class="rad"></span></button>`).join('')}</div>
  ${u.plan ? `<div class="card li"><span><b>Сессияда тоқтата тұру</b><small>Емтихан аптасында жазылым кідіреді</small></span><button class="sw ${u.pause ? 'on' : ''}" id="pause" role="switch" aria-checked="${!!u.pause}" aria-label="Тоқтата тұру"></button></div>` : ''}
  <div class="sec"><h3>Тапсырыстар тарихы</h3></div>
  ${S.orders.length ? S.orders.slice(0, 6).map(o => `<button class="card li" style="width:100%;text-align:left" data-ord="${o.id}"><span><b>${esc(o.id)} · ${fmt(o.total)}</b><small>${new Date(o.at).toLocaleDateString('kk-KZ')} · ${o.items.map(([id, q]) => q + '×' + (byId(id)?.n || id)).join(', ').slice(0, 60)}</small></span><span class="tag">Қайталау</span></button>`).join('') : '<p class="note" style="text-align:left">Әзірге тапсырыс жоқ.</p>'}
  <div class="sec"><h3>Баптаулар</h3></div>
  <div class="card li"><span><b>Хабарландырулар</b><small>Тапсырыс дайын болғанда</small></span><button class="sw ${S.notif ? 'on' : ''}" id="sn" role="switch" aria-checked="${S.notif}" aria-label="Хабарландырулар"></button></div>
  <div class="card li"><span><b>Аллергия сүзгісі</b><small>${u.allergy?.length ? esc(u.allergy.join(', ')) : 'Белгіленбеген'}</small></span><button class="tag" id="alg">Өзгерту</button></div>
  <button class="card li" style="width:100%;text-align:left;background:linear-gradient(135deg,#FFF1E3,#fff)" id="cour"><span><b>🛵 Студент-курьер бол</b><small>${S.courierApp ? 'Өтінім жіберілді ✓ — ' + esc(S.courierApp.slots) : 'Сабақ арасында 1–2 сағат · бір рейске ~1 500 ₸'}</small></span><span>›</span></button>
  <div class="sec"><h3>Команда</h3></div>
  <div class="team"><div class="card tm"><div class="av">ДЕ</div><b>Ерланұлы Дәулет</b><small>CEO · қаржы және өнім</small></div><div class="card tm"><div class="av" style="background:var(--org);color:#fff">ЕБ</div><b>Ербосынұлы Бекхан</b><small>COO · операция және маркетинг</small></div></div>
  <button class="btn l w" data-to="biz" style="margin-top:14px">📊 Құрылтайшы режимі: формулалар</button>
  <button class="btn l w" id="out" style="margin-top:10px;color:var(--red)">Шығу және деректерді өшіру</button>
  <p class="note">Барлық деректер тек осы құрылғыда сақталады (localStorage). Сервер жоқ — бұл СӨЖ үшін демо.</p>`;
  $('#edit').onclick = profileSheet;
  $('#mypt').onclick = pickPointSheet;
  $$('[data-plan]').forEach(b => b.onclick = () => { u.plan = u.plan === b.dataset.plan ? null : b.dataset.plan; save(); toast(u.plan ? 'Жазылым таңдалды: ' + D.plans.find(x => x.id === u.plan).n + ' (демо)' : 'Жазылым алынды'); R.me(); });
  $('#pause') && ($('#pause').onclick = () => { u.pause = !u.pause; save(); R.me(); });
  $('#sn').onclick = () => { S.notif = !S.notif; save(); R.me(); };
  $('#alg').onclick = allergySheet;
  $('#cour').onclick = courierSheet;
  $$('[data-ord]').forEach(b => b.onclick = () => { const o = S.orders.find(x => x.id === b.dataset.ord); o.items.forEach(([id, q]) => S.cart[id] = (S.cart[id] || 0) + q); save(); badge(); toast('Себетке қайта қосылды'); go('cart'); });
  $('#out').onclick = () => { if (confirm('Профиль мен тапсырыстар тарихы өшеді. Жалғастырамыз ба?')) { localStorage.removeItem(KEY); location.hash = ''; location.reload(); } };
};
function profileSheet() {
  const u = S.user, st = { city: u.city, uni: u.uni, pt: u.pt };
  openSheet(`<h2 style="font-size:20px">Профильді өңдеу</h2>
   <div class="f"><label for="pn">Аты-жөні</label><input class="in" id="pn" value="${esc(u.name)}" autocomplete="name"></div>
   <div class="f"><label for="pp">Телефон</label><input class="in" id="pp" value="${esc(u.phone)}" inputmode="tel" autocomplete="tel"></div>
   <div class="f"><label for="pg">Топ / курс</label><input class="in" id="pg" value="${esc(u.group || '')}" placeholder="мыс. ВТиПО-23-1"></div>
   <div class="cup"></div><button class="btn w" id="ps" style="margin-top:16px">Сақтау</button>`, b => {
    cityUniPicker(st, b);
    $('#pp', b).oninput = e => e.target.value = fmtPhone(e.target.value);
    $('#ps', b).onclick = () => { const n = $('#pn', b).value.trim(); if (n.length < 2) return toast('Атыңды жаз'); Object.assign(u, { name: n, phone: $('#pp', b).value, group: $('#pg', b).value.trim(), city: st.city, uni: st.uni, pt: st.pt }); save(); updLoc(); closeSheet(); R.me(); toast('Сақталды ✓'); };
  });
}
const ALG = ['Глютен', 'Лактоза', 'Жаңғақ', 'Жұмыртқа', 'Балық', 'Вегетариан'];
function allergySheet() {
  const sel = new Set(S.user.allergy || []);
  openSheet(`<h2 style="font-size:20px">Аллергия және диета</h2><p style="color:var(--mut);font-size:13px">Асханаға ескерту ретінде беріледі.</p><div class="chips" style="flex-wrap:wrap;margin:10px 0">${ALG.map(a => `<button class="chip ${sel.has(a) ? 'on' : ''}" data-a="${a}">${a}</button>`).join('')}</div><button class="btn w" id="as">Сақтау</button>`, b => {
    $$('[data-a]', b).forEach(x => x.onclick = () => { sel.has(x.dataset.a) ? sel.delete(x.dataset.a) : sel.add(x.dataset.a); x.classList.toggle('on'); });
    $('#as', b).onclick = () => { S.user.allergy = [...sel]; save(); closeSheet(); R.me(); };
  });
}
function courierSheet() {
  openSheet(`<h2 style="font-size:20px">🛵 Студент-курьер</h2><p style="color:var(--mut);font-size:13px;margin:4px 0">Бір рейс — 20–40 бокс бір корпусқа. Сабақ кестеңе қарай таңда.</p>
   <div class="g2" style="margin-top:10px"><div class="card st"><b>~1 500 ₸</b><span>бір рейс</span></div><div class="card st"><b>40–60 мин</b><span>бір рейс уақыты</span></div></div>
   <div class="f"><label>Қашан бос боласың?</label><div class="chips" style="flex-wrap:wrap;margin:0">${['11:00–12:00', '12:00–13:00', '13:00–14:00', '15:00–16:00'].map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('')}</div></div>
   <div class="f"><label for="vh">Көлік</label><select class="in" id="vh"><option>Жаяу</option><option>Велосипед</option><option>Электросамокат</option></select></div>
   <button class="btn o w" id="ca" style="margin-top:16px">Өтінім жіберу</button>`, b => {
    $$('[data-s]', b).forEach(x => x.onclick = () => x.classList.toggle('on'));
    $('#ca', b).onclick = () => { const s = $$('[data-s].on', b).map(x => x.dataset.s); if (!s.length) return toast('Кем дегенде бір уақыт таңда'); S.courierApp = { slots: s.join(', '), v: $('#vh', b).value }; save(); closeSheet(); confetti(); toast('Өтінім жіберілді! Бекхан хабарласады (демо)'); R.me(); };
  });
}

// ---------- құрылтайшы калькуляторы ----------
const BZ = { p: 1800, q: 3000, c: 900, f: 1631500, inv: 3000000, tax: .04 };
R.biz = () => {
  const V = { ...BZ, ...(R._bz || {}) };
  $('#s-biz').innerHTML = `<div class="row sp" style="margin-top:6px"><div class="big" style="font-size:22px">Құрылтайшы режимі</div><button class="btn l" data-to="me" style="min-height:40px;padding:0 14px">✕</button></div>
  <p style="color:var(--mut);font-size:13px;margin:2px 0 0">Сырғытпаларды жылжыт — түсім, шығын, пайда және өтелу мерзімі бірден қайта есептеледі.</p>
  <div class="kpi"><span class="tag">Айлық таза пайда</span><div class="v" id="kP">—</div><div class="row" style="flex-wrap:wrap;margin-top:8px;gap:6px"><span class="tag" id="kM"></span><span class="tag" id="kB"></span><span class="tag" id="kO"></span></div></div>
  ${[['p', 'Орташа баға (P)', 1200, 3000, 50, ' ₸'], ['q', 'Айына бокс саны (Q)', 500, 6000, 50, ''], ['c', 'Бір бокс өзіндік құны (c)', 500, 1500, 10, ' ₸'], ['f', 'Тұрақты шығын (F)', 800000, 3000000, 500, ' ₸']].map(([k, n, a, b, s, u]) => `<div class="card sl"><div class="row sp"><label for="r${k}">${n}</label><b id="v${k}"></b></div><input type="range" id="r${k}" min="${a}" max="${b}" step="${s}" value="${V[k]}" data-k="${k}" data-u="${u}"></div>`).join('')}
  <div class="card fx" id="fx"></div>
  <div class="sec"><h3>Шығын құрылымы</h3></div><div class="card bars" id="bars"></div>
  <button class="btn l w" id="rst" style="margin-top:12px">Бастапқы жоспарға қайтару</button>
  <p class="note">F = жалақы 900 000 + ОПВР 31 500 + маркетинг 300 000 + жалға алу 250 000 + басқа 150 000 = 1 631 500 ₸. Салық — ЖК бірыңғай 4% түсімнен. Инвестиция 3 000 000 ₸.</p>`;
  const calc = () => {
    $$('#s-biz input[type=range]').forEach(r => { V[r.dataset.k] = +r.value; r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); $('#v' + r.dataset.k).textContent = num(r.value) + r.dataset.u; });
    R._bz = { p: V.p, q: V.q, c: V.c, f: V.f };
    const Rv = V.p * V.q, VC = V.c * V.q, Tx = Rv * V.tax, TC = VC + Tx + V.f, Pr = Rv - TC, m = Pr / Rv, cm = V.p * (1 - V.tax) - V.c, be = cm > 0 ? Math.ceil(V.f / cm) : Infinity, pb = Pr > 0 ? V.inv / Pr : Infinity;
    $('#kP').textContent = (Pr < 0 ? '−' : '') + fmt(Math.abs(Pr)); $('#kP').classList.toggle('neg', Pr < 0);
    $('#kM').textContent = 'Маржа ' + (m * 100).toFixed(1).replace('.', ',') + '%';
    $('#kB').textContent = 'Шығынсыздық: ' + (isFinite(be) ? num(be) + ' бокс' : '—');
    $('#kO').textContent = 'Өтелу: ' + (isFinite(pb) ? pb.toFixed(1).replace('.', ',') + ' ай' : 'өтелмейді');
    $('#fx').innerHTML = `
     <div><code>Түсім TR = P × Q</code><span>${num(V.p)} × ${num(V.q)} = <b>${fmt(Rv)}</b></span></div>
     <div><code>Шығын TC = c×Q + 4%×TR + F</code><span>${fmt(VC)} + ${fmt(Tx)} + ${fmt(V.f)} = <b>${fmt(TC)}</b></span></div>
     <div><code>Пайда П = TR − TC</code><span><b style="color:${Pr < 0 ? 'var(--red)' : 'var(--grn)'}">${Pr < 0 ? '−' : ''}${fmt(Math.abs(Pr))}</b> · рентабельділік ${(m * 100).toFixed(1).replace('.', ',')}%</span></div>
     <div><code>Шығынсыздық Q* = F ÷ (P×0,96 − c)</code><span>${fmt(V.f)} ÷ ${fmt(cm)} = <b>${isFinite(be) ? num(be) + ' бокс/ай' : '—'}</b> (~${isFinite(be) ? Math.ceil(be / 22) : '—'} бокс/күн)</span></div>
     <div><code>Өтелу = Инвестиция ÷ П</code><span>3 000 000 ÷ ${fmt(Math.max(Pr, 0))} = <b>${isFinite(pb) ? pb.toFixed(1).replace('.', ',') + ' ай' : '—'}</b></span></div>`;
    const parts = [['Шикізат', VC], ['Жалақы+ОПВР', 931500 * V.f / BZ.f], ['Маркетинг', 300000 * V.f / BZ.f], ['Жалға алу', 250000 * V.f / BZ.f], ['Салық 4%', Tx], ['Басқа', 150000 * V.f / BZ.f]], mx = Math.max(...parts.map(x => x[1]));
    $('#bars').innerHTML = parts.map(([n, v]) => `<div class="bar"><span>${n}</span><i style="width:${v / mx * 100}%"></i><span>${num(v / 1000)} мың</span></div>`).join('');
  };
  $$('#s-biz input[type=range]').forEach(r => r.oninput = calc);
  $('#rst').onclick = () => { R._bz = null; R.biz(); };
  calc();
};

// ---------- онбординг / тіркелу ----------
function onboarding() {
  const ob = $('#ob'); ob.classList.remove('hide');
  const st = { step: 0, name: S.user?.name || '', phone: S.user?.phone || '', group: S.user?.group || '', city: S.user?.city || 'ala', uni: S.user?.uni || 'satbayev', pt: S.user?.pt || 'satbayev:0' };
  const prog = () => `<div class="prog">${[0, 1, 2].map(i => `<i class="${i <= st.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const draw = () => {
    if (st.step === 0) {
      ob.innerHTML = `<div class="logo" style="font-size:20px"><i>L</i>LunchUp</div>
       <div class="b3d" style="width:100%;height:300px" aria-label="3D ланч-бокс"></div>
       <h1>Студентке сау түскі ас — <span style="color:var(--grn2)">кезексіз</span></h1>
       <p>Корпусыңа немесе жатақханаңа үзіліс уақытында. Жеткізу 0 ₸, баға 200–2 900 ₸.</p>
       <button class="btn w" id="o1" style="margin-top:auto">Бастау →</button><button class="btn l w" id="oskip" style="margin-top:10px">Алдымен мәзірді көрем</button>`;
      $('#o1').onclick = () => { st.step = 1; draw(); };
      $('#oskip').onclick = () => { ob.classList.add('hide'); sessionStorage.setItem('lu.skip', 1); };
    } else if (st.step === 1) {
      ob.innerHTML = `${prog()}<h1 style="font-size:24px">Танысайық 👋</h1><p>Профиль осы құрылғыда сақталады.</p>
       <div class="obf"><div class="f" style="margin-top:0"><label for="on">Аты-жөнің</label><input class="in" id="on" value="${esc(st.name)}" placeholder="Ерланұлы Дәулет" autocomplete="name"></div>
       <div class="f"><label for="op">Телефон</label><input class="in" id="op" value="${esc(st.phone)}" inputmode="tel" placeholder="+7 7__ ___ __ __" autocomplete="tel"></div>
       <div class="f"><label for="og">Топ / курс (міндетті емес)</label><input class="in" id="og" value="${esc(st.group)}" placeholder="мыс. ВТиПО-23-1"></div></div>
       <button class="btn w" id="o2" style="margin-top:16px">Әрі қарай</button><button class="btn l w" id="ob1" style="margin-top:10px">Артқа</button>`;
      $('#op').oninput = e => e.target.value = fmtPhone(e.target.value);
      $('#o2').onclick = () => { st.name = $('#on').value.trim(); st.phone = $('#op').value; st.group = $('#og').value.trim(); if (st.name.length < 2) return toast('Атыңды жаз'); if (st.phone.replace(/\D/g, '').length !== 11) return toast('Телефонды толық жаз'); st.step = 2; draw(); };
      $('#ob1').onclick = () => { st.step = 0; draw(); };
    } else {
      ob.innerHTML = `${prog()}<h1 style="font-size:24px">Қай универде оқисың?</h1><p>Қаланы, универді таңда — ең жақын нүкте автоматты таңдалады. Жатақхананы да таңдауға болады.</p>
       <div class="obf cup"></div>
       <button class="btn w" id="o3" style="margin-top:16px">Дайын! Мәзірге →</button><button class="btn l w" id="ogeo" style="margin-top:10px">◎ Геолокация арқылы табу</button>`;
      cityUniPicker(st, ob);
      $('#ogeo').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(pos => { const n = nearestPt([pos.coords.latitude, pos.coords.longitude]); if (n.d > 30) return toast('Жақын маңда серіктес универ жоқ'); st.city = n.p.uni.city; st.uni = n.p.uni.id; st.pt = n.p.key; cityUniPicker(st, ob); toast('Ең жақын: ' + n.p.uni.s + ' · ' + n.p.n + ' (' + kmTxt(n.d) + ')'); }, () => toast('Геолокацияға рұқсат жоқ')) : toast('Геолокация жоқ');
      $('#o3').onclick = () => {
        S.user = { ...(S.user || {}), name: st.name, phone: st.phone, group: st.group, city: st.city, uni: st.uni, pt: st.pt, allergy: S.user?.allergy || [] };
        S.mode = 'pt'; save(); updLoc(); ob.classList.add('hide'); confetti(); toast('Қош келдің, ' + st.name.split(' ')[0] + '!'); go('home');
      };
    }
  };
  draw();
}

// ---------- конфетти ----------
function confetti() {
  const cv = $('#cf'), r = $('#app').getBoundingClientRect(); cv.width = r.width; cv.height = r.height; const x = cv.getContext('2d');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#17A34A', '#C8F25A', '#FF7A1A', '#FFC233', '#2B7BFF'];
  const P = Array.from({ length: 140 }, () => ({ x: r.width / 2, y: r.height * .45, vx: (Math.random() - .5) * 14, vy: -Math.random() * 15 - 4, s: Math.random() * 7 + 4, c: cols[Math.random() * 5 | 0], a: Math.random() * 6, va: (Math.random() - .5) * .4 }));
  let f = 0; (function l() { x.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .45; p.vx *= .99; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (++f < 140) requestAnimationFrame(l); else x.clearRect(0, 0, cv.width, cv.height); })();
}

// ---------- іске қосу ----------
window.LUapp = { choosePt, go };
badge(); updLoc();
const h = location.hash.slice(1);
go(['home', 'menu', 'cart', 'map', 'me', 'biz'].includes(h) ? h : 'home', false);
if (!S.user && !sessionStorage.getItem('lu.skip')) onboarding();
})();
