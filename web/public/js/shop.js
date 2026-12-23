// The shop side of the website, used by the home page and the products page: product cards and details, the
// visitor's request list, the request form, the call sheet, and the header, footer and quick-contact bar.
// There are no prices on the site: visitors collect what they like and send it as a request for a quotation.
import { icon } from './icons.js';
import { C, LANG, THEME, setLang, setTheme, isDark, tx, L, esc, $, safeUrl, lines, rich, thumb, specs, telHref } from './base.js';
import { UI } from './content.js';
import { getMode, sendLead } from './store.js';

// ---------- addresses ----------
const server = () => getMode() === 'server';
export const homeUrl = () => server() ? './' : 'index.html';
export const shopUrl = q => (server() ? 'products' : 'products.html') + (q ? '?' + new URLSearchParams(q) : '');
let PAGE = 'home', onProduct = () => { }, rerender = () => { };
export function setPage(name, o = {}) { PAGE = name; if (o.onProduct) onProduct = o.onProduct; if (o.render) rerender = o.render; }

// ---------- catalogue ----------
const HOME_CAT = { lighting: 'lighting', mixpad: 'panels', lock: 'doors', curtain: 'curtains', climate: 'hvac', remote: 'link' };   // products that also have a live scene
const SCENE_OF = { lighting: 'lighting', mixpad: 'mixpad', lock: 'lock', curtain: 'curtain', climate: 'climate', remote: 'remote' };
export const DEMO_OF = { lighting: 'lighting', panels: 'mixpad', doors: 'lock', curtains: 'curtain', hvac: 'climate', link: 'remote' };
export const catOf = p => { const g = p.cat === 'other' ? p.group : HOME_CAT[p.cat]; return C.groups[g] ? g : '_'; };
export const catName = g => g === '_' ? L('منتجات أخرى', 'Other products') : tx(C.groups[g]);
export const allProducts = () => C.products.filter(p => p.on !== false);
export const byCat = g => allProducts().filter(p => catOf(p) === g);
export const catKeys = () => [...Object.keys(C.groups), '_'].filter(g => byCat(g).length);
export const findProduct = id => C.products.find(p => p.id === id && p.on !== false);
const forSale = p => p.cat !== 'remote';
export const sectionOn = id => C.sections.some(s => s.id === id && s.on);

// search: Arabic letters are folded (أ/ا, ة/ه, ى/ي), and everyday Iraqi words find the right category
const fold = s => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[-–—_/،,.()]/g, ' ').replace(/\s+/g, ' ').trim();
const WORDS = { panels: 'شاشه شاشات لوحه لوحات تحكم mixpad ميكس باد تابلت panel screen', lighting: 'اضاءه اناره انارات ضوء اضويه لايت لمبه لمبات مصباح سبوت سبوتات ثريا ثريات تراك ليد led light spot', switches: 'سويج سويجات مفتاح مفاتيح كبسه switch', doors: 'قفل اقفال كيلون باب ابواب بصمه lock انتركم intercom جرس',
  curtains: 'ستاره ستائر برده برداي محرك ماطور رول بلايند curtain blind motor', sensors: 'حساس حساسات متحسس حركه دخان ماء غاز انذار امان sensor', cameras: 'كاميرا كاميره كاميرات مراقبه camera', hvac: 'تكييف تبريد تدفئه مكيف سبلت ثرموستات حراره ac thermostat', link: 'ربط صوت سماعه سماعات ريليه relay speaker' };
const cache = new WeakMap();
const indexOf = p => { if (!cache.has(p)) { const g = catOf(p); cache.set(p, fold([p.name?.ar, p.name?.en, p.desc?.ar, p.desc?.en, p.specs?.ar, p.specs?.en, p.alias, tx(C.families?.[p.fam]), C.groups[g]?.ar, C.groups[g]?.en, WORDS[g], ...(p.vars || []).flatMap(v => [v.n?.ar, v.n?.en])].join(' '))); } return cache.get(p); };
export function searchProducts(q) {
  const ws = fold(q).split(' ').filter(Boolean); if (!ws.length) return allProducts();
  const strip = w => w.length > 3 ? w.replace(/^(ال|وال|لل)/, '') : w, hit = allProducts().filter(p => ws.every(w => indexOf(p).includes(strip(w))));
  const inName = p => ws.every(w => fold((p.name?.ar || '') + ' ' + (p.name?.en || '')).includes(strip(w))) ? 0 : 1;
  return hit.map((p, i) => [inName(p), i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}

// ---------- cards ----------
const VAR = {};   // the colour chosen on each product
const variant = (p, i = VAR[p.id] || 0) => p.vars?.[i];
const looks = (p, i) => { const v = variant(p, i), n = i ?? VAR[p.id] ?? 0; return v ? { ...p, img: v.img, fit: n ? v.fit || '' : p.fit } : p; };
const swatches = p => p.vars?.length > 1 ? `<div class="vars" role="group" aria-label="${L('الألوان والأشكال', 'Colours and versions')}">${p.vars.map((v, i) => `<button class="vsw ${i === (VAR[p.id] || 0) ? 'on' : ''}" style="--c:${esc(/^[#a-z0-9(),.% -]+$/i.test(v.c || '') ? v.c : '#888')}" data-a="var" data-v="${esc(p.id)}:${i}" aria-pressed="${i === (VAR[p.id] || 0)}" title="${esc(tx(v.n))}" aria-label="${esc(tx(v.n))}"></button>`).join('')}<small>${esc(tx(variant(p)?.n))}</small></div>` : '';
const addBtn = (p, cls = '') => { const n = inList(p.id); return `<button class="btn sm ${n ? 'in' : 'pri'} ${cls}" data-a="add" data-v="${esc(p.id)}" data-add="${esc(p.id)}">${addLabel(n)}</button>`; };
const addLabel = n => n ? `${icon('check')}${L('في طلبك', 'In your list')} <span class="num">(${n})</span>` : `${icon('plus')}${L('أضف إلى طلبي', 'Add to my list')}`;
export const card = p => `<article class="prod pcard shopc" data-pid="${esc(p.id)}">
  <button class="ph" data-a="product" data-v="${esc(p.id)}" aria-label="${esc(tx(p.name))} — ${L('التفاصيل', 'details')}">${thumb(looks(p), p.icon || 'box')}${p.isNew ? `<span class="tagnew">${L('جديد 2026', 'New 2026')}</span>` : ''}</button>
  <div class="in"><h3><button data-a="product" data-v="${esc(p.id)}">${rich(tx(p.name))}</button></h3><p class="desc">${rich(tx(p.desc))}</p>${swatches(p)}
  <div class="pact">${forSale(p) ? addBtn(p) : ''}<button class="btn sm" data-a="product" data-v="${esc(p.id)}">${L('التفاصيل', 'Details')}</button></div></div></article>`;

// ---------- the request list (kept in this browser) ----------
let LIST = []; try { LIST = JSON.parse(localStorage.getItem('dh-request') || '[]').filter(x => x && typeof x.id === 'string').map(x => ({ id: x.id, v: +x.v || 0, q: Math.max(1, Math.min(999, +x.q || 1)) })); } catch (e) { /* ignore */ }
const list = () => LIST.filter(x => findProduct(x.id));
const inList = id => LIST.filter(x => x.id === id).reduce((n, x) => n + x.q, 0);
export const listCount = () => list().reduce((n, x) => n + x.q, 0);
function saveList() {
  try { localStorage.setItem('dh-request', JSON.stringify(LIST)); } catch (e) { /* ignore */ }
  const n = listCount();
  document.querySelectorAll('[data-count]').forEach(e => { e.textContent = n; e.hidden = !n; });
  document.querySelectorAll('[data-add]').forEach(b => { const k = inList(b.dataset.add); b.classList.toggle('in', !!k); b.classList.toggle('pri', !k); b.innerHTML = addLabel(k); });
  document.body.classList.toggle('haslist', !!n);
}
function add(id, v = VAR[id] || 0, q = 1) { const x = LIST.find(y => y.id === id && y.v === v); if (x) x.q = Math.min(999, x.q + q); else LIST.push({ id, v, q }); }
const itemName = x => { const p = findProduct(x.id), v = p.vars?.length > 1 ? tx(p.vars[x.v]?.n) : ''; return tx(p.name) + (v ? ` — ${v}` : ''); };

// ---------- dialogs ----------
let lastFocus = null;
function dialog(html, cls, label) {
  let d = $('#dlg'); if (!d) { d = document.createElement('dialog'); d.id = 'dlg'; document.body.append(d); d.addEventListener('click', e => { if (e.target === d) close(); }); d.addEventListener('close', () => { if (d.dataset.p) onProduct(null); d.dataset.p = ''; d.innerHTML = ''; lastFocus?.isConnected && lastFocus.focus({ preventScroll: true }); }); }
  if (!d.open) lastFocus = document.activeElement;
  d.className = 'dlg ' + cls; d.setAttribute('aria-label', label); d.innerHTML = `<div class="xw"><button class="x" data-a="dclose" aria-label="${L('إغلاق', 'Close')}">✕</button></div>${html}`;
  if (!d.open) d.showModal(); d.scrollTop = 0; return d;
}
export const close = () => $('#dlg')?.close();
export function toast(msg) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } const host = $('#dlg')?.open ? $('#dlg') : document.body; if (t.parentNode !== host) host.append(t); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2400); }

// ---------- contact ----------
export const branches = () => (C.branches || []).filter(b => b.on !== false && (tx(b.address) || lines(b.phones).length));
const intl = n => telHref(n).slice(4).replace('+', '');
const waList = () => [...branches().filter(b => b.whatsapp).map(b => [tx(b.city), b.whatsapp]), ...(C.brand.whatsapp ? [['WhatsApp', C.brand.whatsapp]] : [])];
const waHref = (n, text) => `https://wa.me/${intl(n)}${text ? '?text=' + encodeURIComponent(text) : ''}`;
export const branchCards = () => branches().map(x => `<div class="card">${icon('pin')}<h3>${esc(tx(x.city))}</h3><p>${esc(tx(x.address))}</p><div class="tels">${lines(x.phones).map(n => `<a href="${esc(telHref(n))}" dir="ltr">${icon('phone')}<span class="num">${esc(n)}</span></a>`).join('')}${x.whatsapp ? `<a class="wa" href="${esc(waHref(x.whatsapp))}" target="_blank" rel="noopener">${icon('chat')}${L('واتساب', 'WhatsApp')}</a>` : ''}${safeUrl(x.map) ? `<a href="${esc(safeUrl(x.map))}" target="_blank" rel="noopener">${icon('pin')}${L('الخريطة', 'Map')}</a>` : ''}</div></div>`).join('');
function callSheet() { dialog(`<div class="din"><h2>${L('اتصل بأقرب فرع', 'Call the nearest branch')}</h2><div class="contact branches">${branchCards()}</div>${C.brand.email ? `<p class="desc">${L('أو راسلنا على', 'Or write to')} <a href="mailto:${esc(C.brand.email)}" dir="ltr">${esc(C.brand.email)}</a></p>` : ''}</div>`, 'sheet', L('اتصل بنا', 'Call us')); }

// ---------- product details ----------
export function openProduct(id) {
  const p = findProduct(id); if (!p) return;
  const g = catOf(p), rel = allProducts().filter(x => x.id !== id && x.fam === p.fam && forSale(x)).slice(0, 4), scene = SCENE_OF[p.cat], wa = waList()[0];
  const d = dialog(`<div class="pd" data-pid="${esc(id)}"><div class="pdimg"><div class="ph">${thumb(looks(p), p.icon || 'box')}</div>${swatches(p)}</div>
    <div class="pdin"><a class="kind" href="${esc(shopUrl({ c: g }))}">${esc(catName(g))}</a>${p.isNew ? `<span class="kind new">${L('جديد 2026', 'New 2026')}</span>` : ''}<h2>${rich(tx(p.name))}</h2><p class="desc">${rich(tx(p.desc))}</p>
    ${lines(tx(p.specs)).length ? `<h3>${L('المواصفات', 'Specifications')}</h3>${specs(p)}` : ''}
    <div class="pact">${forSale(p) ? addBtn(p) + `<button class="btn sm" data-a="ask" data-v="${esc(p.id)}">${L('اطلب عرض السعر', 'Ask for a quotation')}</button>` : ''}${wa ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${esc(waHref(wa[1], L('مرحباً، أريد معرفة سعر وتوفر: ', 'Hello, I would like the price and availability of: ') + tx(p.name)))}">${icon('chat')}${L('واتساب', 'WhatsApp')}</a>` : ''}<button class="btn sm" data-a="share" data-v="${esc(id)}">${icon('share')}${L('مشاركة', 'Share')}</button></div>
    ${scene && sectionOn(scene) ? `<p><a class="more" href="${PAGE === 'home' ? '' : homeUrl()}#${scene}" data-a="gosec">${icon('spark')}${L('شاهده يعمل في المشهد الحي', 'See it working in the live scene')}</a></p>` : ''}
    <p class="note">${L('السعر والتوفر من أقرب فرع. الضمان ضمان الوكيل الرسمي.', 'Ask your nearest branch for price and availability. Covered by the official agent’s warranty.')}</p></div></div>
    ${rel.length ? `<div class="din rel"><h3>${L('من نفس المجموعة', 'From the same family')}</h3><div class="relrow">${rel.map(x => `<button class="pc" data-a="product" data-v="${esc(x.id)}"><span class="thumb">${thumb(looks(x), x.icon || 'box')}</span><b>${rich(tx(x.name))}</b></button>`).join('')}</div></div>` : ''}`, 'wide', tx(p.name));
  d.dataset.p = id; onProduct(id);
}

// ---------- the request form ----------
const T = (ar, en) => ({ ar, en });
const KINDS = [['quote', T('عرض سعر', 'Quotation')], ['design', T('استشارة وتصميم مجاني', 'Free consultation')], ['visit', T('زيارة صالة العرض', 'Showroom visit')], ['verify', T('التحقق من جهاز', 'Check a device')]];
const CITIES = [T('بغداد', 'Baghdad'), T('الموصل', 'Mosul'), T('أربيل', 'Erbil'), T('دهوك', 'Duhok'), T('البصرة', 'Basra'), T('محافظة أخرى', 'Another city')];
const PLACES = [T('بيت أو فيلا', 'House or villa'), T('شقة', 'Apartment'), T('فندق أو ضيافة', 'Hotel or hospitality'), T('مكتب أو محل', 'Office or shop'), T('مجمّع أو مشروع', 'Development or project')];
const STAGES = [T('قيد البناء', 'Under construction'), T('قبل التشطيب', 'Before finishing'), T('جاهز ومسكون', 'Finished and lived in')];
const F = { kind: 'quote', name: '', phone: '', city: '', place: '', stage: '', serial: '', msg: '' };
const opt = (arr, cur) => `<option value="">${L('اختر', 'Choose')}</option>` + arr.map(o => `<option value="${esc(o.ar)}" ${o.ar === cur ? 'selected' : ''}>${esc(tx(o))}</option>`).join('');
const rowsHtml = () => list().map(x => { const p = findProduct(x.id), i = LIST.indexOf(x); return `<li><span class="thumb">${thumb(looks(p, x.v), p.icon || 'box')}</span><b>${rich(itemName(x))}</b><span class="qty"><button data-a="qty" data-v="${i}:-1" aria-label="${L('أقل', 'Less')}">−</button><span class="num">${x.q}</span><button data-a="qty" data-v="${i}:1" aria-label="${L('أكثر', 'More')}">+</button></span><button class="rm" data-a="rmitem" data-v="${i}" aria-label="${L('حذف', 'Remove')} ${esc(tx(p.name))}">${icon('trash')}</button></li>`; }).join('');
function requestText() {
  const k = KINDS.find(x => x[0] === F.kind)[1], o = [];
  o.push(L('طلب من موقع ديجيتال هوم: ', 'Request from the Digital Home website: ') + tx(k));
  if (F.kind === 'verify') { if (F.serial) o.push(L('الرقم التسلسلي: ', 'Serial number: ') + F.serial); } else list().forEach(x => o.push(`• ${itemName(x)} × ${x.q}`));
  const pick = (arr, v) => tx(arr.find(y => y.ar === v)) || v;
  if (F.name) o.push(L('الاسم: ', 'Name: ') + F.name); if (F.phone) o.push(L('الهاتف: ', 'Phone: ') + F.phone); if (F.city) o.push(L('المدينة: ', 'City: ') + pick(CITIES, F.city)); if (F.place) o.push(L('المكان: ', 'Place: ') + pick(PLACES, F.place)); if (F.stage) o.push(L('المرحلة: ', 'Stage: ') + pick(STAGES, F.stage)); if (F.msg) o.push(F.msg);
  return o.join('\n');
}
export function openRequest(kind) {
  if (kind) F.kind = kind; const v = F.kind === 'verify', n = listCount(), sv = server();
  dialog(`<form class="din rq" id="rqform" novalidate><h2>${L('أرسل طلبك', 'Send your request')}</h2>
    <div class="chips" role="group" aria-label="${L('نوع الطلب', 'Kind of request')}">${KINDS.map(([k, l]) => `<button type="button" class="chip ${k === F.kind ? 'on' : ''}" data-a="rqkind" data-v="${k}" aria-pressed="${k === F.kind}">${esc(tx(l))}</button>`).join('')}</div>
    ${v ? `<label class="fl"><span>${L('الرقم التسلسلي المكتوب على الجهاز أو العلبة', 'Serial number on the device or its box')}</span><input name="serial" value="${esc(F.serial)}" dir="ltr" maxlength="60" autocomplete="off"></label>`
      : n ? `<ul class="rqlist">${rowsHtml()}</ul>` : `<p class="empty">${L('لم تضف منتجات بعد. يمكنك إرسال الطلب كما هو، أو', 'No products yet. You can send the request as it is, or')} <a href="${esc(shopUrl())}">${L('تصفّح المنتجات', 'browse the products')}</a>.</p>`}
    <div class="two"><label class="fl"><span>${L('الاسم', 'Name')} *</span><input name="name" value="${esc(F.name)}" maxlength="80" autocomplete="name"></label>
      <label class="fl"><span>${L('رقم الهاتف', 'Phone number')} *</span><input name="phone" value="${esc(F.phone)}" type="tel" inputmode="tel" dir="ltr" maxlength="20" autocomplete="tel" placeholder="07xx xxx xxxx"></label>
      <label class="fl"><span>${L('المدينة', 'City')}</span><select name="city">${opt(CITIES, F.city)}</select></label>
      ${v ? '' : `<label class="fl"><span>${L('نوع المكان', 'Kind of place')}</span><select name="place">${opt(PLACES, F.place)}</select></label><label class="fl"><span>${L('مرحلة البناء', 'Building stage')}</span><select name="stage">${opt(STAGES, F.stage)}</select></label>`}</div>
    <label class="fl"><span>${L('ملاحظات (اختياري)', 'Notes (optional)')}</span><textarea name="msg" rows="3" maxlength="1000" placeholder="${v ? '' : L('مثلاً: بيت طابقين، 4 غرف نوم', 'e.g. two floors, 4 bedrooms')}">${esc(F.msg)}</textarea></label>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <p class="err" id="rqerr" role="alert"></p>
    <div class="pact">${sv ? `<button class="btn pri" type="submit">${L('أرسل الطلب', 'Send the request')}</button>` : ''}${waList().map(([nm, num]) => `<button class="btn wa" type="button" data-a="rqwa" data-v="${esc(num)}">${icon('chat')}${L('أرسل عبر واتساب', 'Send on WhatsApp')}${waList().length > 1 ? ' · ' + esc(nm) : ''}</button>`).join('')}${!sv && C.brand.email ? `<button class="btn pri" type="button" data-a="rqmail">${icon('mail')}${L('أرسل بالبريد', 'Send by email')}</button>` : ''}<button class="btn" type="button" data-a="call">${icon('phone')}${L('أو اتصل بنا', 'Or call us')}</button></div>
    <p class="note">${L('نستخدم اسمك ورقمك للرد على هذا الطلب فقط.', 'We use your name and number only to answer this request.')}</p></form>`, 'mid', L('أرسل طلبك', 'Send your request'));
}
const readForm = () => { const f = $('#rqform'); if (f) for (const k in F) if (f.elements[k]) F[k] = f.elements[k].value.trim(); };
const digits = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
async function submit(form) {
  readForm(); F.phone = digits(F.phone); const err = m => { const e = $('#rqerr'); if (e) e.textContent = m; };
  const bad = !F.name ? ['name', L('اكتب اسمك حتى نعرف مع من نتحدث.', 'Please write your name so we know who to ask for.')] : (F.phone.replace(/\D/g, '').length < 8 || /[^\d+\s()-]/.test(F.phone)) ? ['phone', L('رقم الهاتف غير مكتمل. مثال: ‎0770 123 4567', 'The phone number looks incomplete. Example: 0770 123 4567')] : F.kind === 'verify' && !F.serial ? ['serial', L('اكتب الرقم التسلسلي للجهاز.', 'Please enter the device’s serial number.')] : null;
  if (bad) { err(bad[1]); form.elements[bad[0]]?.focus(); return; }
  const b = form.querySelector('[type=submit]'); b.disabled = true; b.textContent = L('يُرسل…', 'Sending…'); err('');
  try {
    const items = F.kind === 'verify' ? [] : list().map(x => ({ id: x.id, n: itemName(x), q: x.q }));
    const r = await sendLead({ ...F, items, lang: LANG, website: form.elements.website.value });
    const phone = F.phone; LIST = F.kind === 'verify' ? LIST : []; F.msg = F.serial = ''; saveList();
    dialog(`<div class="din done">${icon('check')}<h2>${L('وصلنا طلبك', 'We have your request')}</h2><p>${L('سنتواصل معك على الرقم', 'We will contact you on')} <bdi dir="ltr" class="num">${esc(phone)}</bdi>.</p>${r.ref ? `<p class="desc">${L('رقم الطلب', 'Request number')}: <b dir="ltr" class="num">${esc(r.ref)}</b></p>` : ''}<div class="pact"><button class="btn pri" data-a="dclose">${L('تم', 'Done')}</button><button class="btn" data-a="call">${icon('phone')}${L('اتصل الآن', 'Call now')}</button></div></div>`, 'mid', L('وصلنا طلبك', 'We have your request'));
  } catch (e) { b.disabled = false; b.textContent = L('أرسل الطلب', 'Send the request'); err(e.message === 'busy' ? L('أرسلت عدة طلبات خلال وقت قصير. انتظر قليلاً أو اتصل بنا.', 'You have sent several requests in a short time. Please wait a little, or call us.') : L('لم يُرسل الطلب. تحقّق من الاتصال وحاول مرة أخرى، أو اتصل بنا.', 'The request was not sent. Check your connection and try again, or call us.')); }
}

// ---------- header, footer and the quick-contact bar ----------
const NAV = ['live', 'solutions', 'orvibo', 'official', 'projects', 'faq', 'contact'];
const navLinks = () => [[shopUrl(), tx(UI.nav.catalog)], ...NAV.filter(sectionOn).map(id => [(PAGE === 'home' ? '' : homeUrl()) + '#' + id, tx(UI.nav[id])])];
export const header = () => `<header class="top"><div class="wrap"><a class="logo" href="${homeUrl()}"><b>${esc(C.brand.name)}</b><small>${esc(tx(C.brand.tagline))}</small></a>
  <nav aria-label="${L('أقسام الموقع', 'Site sections')}">${navLinks().map(([u, n], i) => `<a href="${esc(u)}"${!i && PAGE === 'products' ? ' class="on" aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</nav>
  <button class="tbtn" data-a="lang">${icon('globe')}<span class="lg">${LANG === 'ar' ? 'English' : 'العربية'}</span><span class="sm" aria-hidden="true">${LANG === 'ar' ? 'EN' : 'ع'}</span></button>
  <button class="tbtn" data-a="theme" aria-label="${L('الوضع الليلي أو النهاري', 'Dark or light mode')}">${icon(isDark() ? 'sun' : 'moon')}</button>
  <button class="tbtn cta" data-a="request">${icon('cart')}<span>${L('طلبي', 'My list')}</span><b class="badge num" data-count ${listCount() ? '' : 'hidden'}>${listCount()}</b></button>
  <button class="tbtn menu" data-a="menu" aria-label="${L('القائمة', 'Menu')}">${icon('menu')}</button></div></header>`;
export const bar = () => `<nav class="qbar" aria-label="${L('تواصل سريع', 'Quick contact')}"><a href="${esc(shopUrl())}">${icon('grid')}<span>${esc(tx(UI.nav.catalog))}</span></a><button data-a="call">${icon('phone')}<span>${L('اتصل بنا', 'Call us')}</span></button>${waList().length ? `<a href="${esc(waHref(waList()[0][1]))}" target="_blank" rel="noopener">${icon('chat')}<span>${L('واتساب', 'WhatsApp')}</span></a>` : ''}<button class="main" data-a="request">${icon('cart')}<span>${L('اطلب عرض سعر', 'Get a quote')}</span><b class="badge num" data-count ${listCount() ? '' : 'hidden'}>${listCount()}</b></button></nav>
  <button class="fab" data-a="request">${icon('cart')}${L('طلبي', 'My list')} <b class="badge num" data-count>${listCount()}</b></button>`;
export const band = () => `<section class="band"><div class="wrap"><div><h2>${L('جاهز لبيت أذكى؟', 'Ready for a smarter home?')}</h2><p>${L('أرسل لنا المخطط أو عدد الغرف، ونقترح المنظومة المناسبة مع عرض سعر مفصّل. الاستشارة والتصميم مجانيان.', 'Send us your plans or the number of rooms and we will suggest the right system with an itemised quotation. The consultation and design are free.')}</p></div><div class="ctas"><button class="btn pri" data-a="request" data-v="design">${L('اطلب استشارة مجانية', 'Get a free consultation')}</button><button class="btn" data-a="call">${icon('phone')}${L('اتصل بنا', 'Call us')}</button></div></div></section>`;
export const footer = () => { const b = C.brand, soc = [['instagram', 'Instagram', b.instagram], ['facebook', 'Facebook', b.facebook]].filter(x => safeUrl(x[2])); return `<footer><div class="wrap fcols"><div><b class="flogo">${esc(b.name)}</b><p>${esc(tx(b.tagline))}</p>${b.email ? `<p><a href="mailto:${esc(b.email)}" dir="ltr">${esc(b.email)}</a></p>` : ''}${soc.length ? `<p class="soc">${soc.map(([, n, u]) => `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${n}</a>`).join('')}</p>` : ''}</div>
  <div><b>${esc(tx(UI.nav.catalog))}</b><ul>${catKeys().map(g => `<li><a href="${esc(shopUrl({ c: g }))}">${esc(catName(g))}</a></li>`).join('')}</ul></div>
  <div><b>${L('فروعنا', 'Our branches')}</b><ul>${branches().map(x => `<li>${esc(tx(x.city))}<br>${lines(x.phones).map(n => `<a class="num" href="${esc(telHref(n))}" dir="ltr">${esc(n)}</a>`).join(' · ')}</li>`).join('')}</ul></div></div>
  <div class="wrap fend"><span>© ${new Date().getFullYear()} ${esc(b.name)}</span><a href="admin.html">${L('لوحة الإدارة', 'Admin')}</a></div></footer>`; };
export const chrome = () => { document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr'; document.body.classList.toggle('haslist', !!listCount()); const st = document.documentElement.style, m = /^#([0-9a-f]{6})$/i.exec(C.brand.accent || '');
  if (!m) { for (const k of ['--accent', '--accent-ink', '--accent-light']) st.removeProperty(k); return; }
  // the button text turns dark on a light accent colour, so it stays readable whatever colour the admin picks
  const [r, g, b] = [0, 2, 4].map(i => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), lum = .2126 * r + .7152 * g + .0722 * b;
  st.setProperty('--accent', C.brand.accent); st.setProperty('--accent-ink', lum > .3 ? '#17130a' : '#ffffff'); };

// ---------- actions shared by both pages ----------
export const ACT = {
  lang: () => { setLang(LANG === 'ar' ? 'en' : 'ar'); const y = scrollY; close(); rerender(); scrollTo(0, y); },
  theme: () => { setTheme(isDark() ? 'light' : 'dark'); const b = $('[data-a=theme]'); if (b) b.innerHTML = icon(isDark() ? 'sun' : 'moon'); },
  product: v => openProduct(v), dclose: () => close(), call: () => callSheet(), request: v => openRequest(v || (F.kind === 'verify' ? 'quote' : F.kind)), gosec: () => close(),
  add: v => { const was = inList(v); add(v); saveList(); toast(was ? L('زدنا الكمية في طلبك', 'Quantity increased') : L('أُضيف إلى طلبك', 'Added to your list')); },
  ask: v => { if (!inList(v)) { add(v); saveList(); } openRequest('quote'); },
  menu: () => dialog(`<div class="din"><h2>${esc(C.brand.name)}</h2><ul class="mlist">${navLinks().map(([u, n]) => `<li><a href="${esc(u)}" data-a="gosec">${esc(n)}</a></li>`).join('')}</ul></div>`, 'sheet', L('القائمة', 'Menu')),
  addset: v => { const s = C.solutions.find(x => x.id === v); if (!s) return; let n = 0; String(s.items || '').split(/[\s,]+/).filter(findProduct).forEach(id => { if (!inList(id)) { add(id); n++; } }); saveList(); toast(n ? L('أُضيفت المجموعة إلى طلبك', 'The set was added to your list') : L('هذه المجموعة في طلبك أصلاً', 'This set is already in your list')); openRequest('quote'); },
  var: v => { const [id, i] = v.split(':'), p = findProduct(id); if (!p) return; VAR[id] = +i; document.querySelectorAll(`[data-pid="${CSS.escape(id)}"]`).forEach(el => { const ph = el.querySelector('.ph'), old = ph.querySelector('img,svg'); old.insertAdjacentHTML('beforebegin', thumb(looks(p))); old.remove(); const vs = el.querySelector('.vars'), had = vs.contains(document.activeElement); vs.outerHTML = swatches(p); if (had) el.querySelector('.vsw.on')?.focus(); }); },
  share: async v => { const url = new URL(shopUrl({ p: v }), location.href).href, p = findProduct(v); try { if (navigator.share) { await navigator.share({ title: tx(p.name), url }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); toast(L('نُسخ رابط المنتج', 'Product link copied')); } catch (e) { toast(url); } },
  rqkind: v => { readForm(); openRequest(v); },
  qty: v => { const [i, d] = v.split(':').map(Number), x = LIST[i]; if (!x) return; readForm(); x.q += d; if (x.q < 1) LIST.splice(i, 1); saveList(); openRequest(); $(`#dlg [data-a=qty][data-v="${v}"]`)?.focus(); },
  rmitem: v => { readForm(); LIST.splice(+v, 1); saveList(); openRequest(); },
  rqwa: v => { readForm(); open(waHref(v, requestText()), '_blank', 'noopener'); },
  rqmail: () => { readForm(); location.href = `mailto:${C.brand.email}?subject=${encodeURIComponent(L('طلب من الموقع', 'Website request'))}&body=${encodeURIComponent(requestText())}`; },
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) ACT[t.dataset.a]?.(t.dataset.v, t); });
document.addEventListener('submit', e => { if (e.target.id === 'rqform') { e.preventDefault(); submit(e.target); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { const b = $('[data-a=theme]'); if (b && !THEME) b.innerHTML = icon(isDark() ? 'sun' : 'moon'); });
