// The phone app in the "Control from your phone" section, modelled on the way ORVIBO Home works: a home screen with
// favourite scenes, groups and rooms; scenes, automations and groups; security with arming modes, sensors and a log;
// and an account screen. Everything is a simulation: it drives the rooms on this page and is kept in this browser.
import { icon } from './icons.js';
import { C, LANG, L, esc, tx, sw, clamp, lines, safeUrl, isDark } from './base.js';
import { ACT, catKeys, catName, shopUrl } from './shop.js';
import { fixtureHasColour } from './photo.js';

const T = (ar, en) => ({ ar, en });
const FX = ['down', 'spot', 'strip', 'track', 'pendant', 'washer'];
const each = o => Object.fromEntries(FX.map(f => [f, { ...(typeof o === 'function' ? o(f) : o) }]));
const lit = (bri, cct = 3000) => each({ on: true, bri, cct, rgb: null }), dark = () => each({ on: false });
const mergeInto = (d, s) => { for (const k in s) { if (s[k] && typeof s[k] === 'object') mergeInto(d[k] = d[k] && typeof d[k] === 'object' ? d[k] : {}, s[k]); else d[k] = s[k]; } return d; };

export function makeApp(x) {
  const { S, R, PH, ROOMS, SCENES } = x, old = k => () => SCENES[k].s();

  // ---------- scenes: `all` runs in the whole home, the rest in the room shown in the photo ----------
  const LIST = [
    ['daily', T('كل يوم', 'Every day'), [
      { id: 'morning', ic: 'sun', c: '#ffb020', n: T('صباح الخير', 'Good morning'), d: T('تُفتح الستائر وتُطفأ الأضواء', 'Curtains open, lights go off'), all: 1, s: () => ({ ...SCENES.morning.s(), time: 8.5 }) },
      { id: 'welcome', ic: 'home', c: '#ff7a1a', n: T('وصلت البيت', 'Arriving home'), d: T('إضاءة دافئة، تكييف 24°، وإلغاء الحراسة', 'Warm lights, AC at 24°, security disarmed'), all: 1, arm: 'off', s: old('welcome') },
      { id: 'away', ic: 'door', c: '#5b7cfa', n: T('خارج البيت', 'Leaving home'), d: T('إطفاء كل شيء، قفل الباب، وتفعيل الحراسة', 'Everything off, door locked, security armed'), all: 1, lock: 1, arm: 'away', s: () => ({ ...SCENES.alloff.s(), curtain: 100 }) },
      { id: 'sleep', ic: 'moon', c: '#6a5acd', n: T('وقت النوم', 'Going to bed'), d: T('ضوء خافت، ستائر مغلقة، وحراسة ليلية', 'A faint light, curtains closed, home armed'), all: 1, lock: 1, arm: 'home', s: () => ({ ...SCENES.sleep.s(), time: 23 }) }]],
    ['gather', T('الجلسات', 'Gatherings'), [
      { id: 'guests', ic: 'people', c: '#2bb8a6', n: T('استقبال الضيوف', 'Receiving guests'), d: T('إضاءة كاملة وتكييف 22°', 'Full light and AC at 22°'), s: () => ({ ...lit(100, 3500), tv: { on: false }, ac: { on: true, mode: 'cool', set: 22, fan: 3 } }) },
      { id: 'family', ic: 'tv', c: '#e8743b', n: T('قعدة عائلية', 'Family time'), d: T('إضاءة هادئة والتلفزيون يعمل', 'Gentle light with the TV on'), s: () => ({ ...lit(55, 3000), tv: { on: true, ch: 1 }, ac: { on: true, set: 24, fan: 2 } }) },
      { id: 'dinner', ic: 'plate', c: '#e0528d', n: T('عشاء', 'Dinner'), d: T('ضوء على الطاولة وخلفية دافئة', 'Light on the table, a warm background'), s: () => ({ ...SCENES.dinner.s(), time: 20.5 }) },
      { id: 'movie', ic: 'film', c: '#7a5cff', n: T('سهرة فيلم', 'Movie night'), d: T('ستائر مغلقة وإضاءة زرقاء خافتة', 'Curtains closed, dim blue light'), s: () => ({ ...SCENES.movie.s(), time: 21 }) },
      { id: 'party', ic: 'party', c: '#ff3b8d', n: T('حفلة', 'Party'), d: T('ألوان متعددة في الغرفة', 'Colours around the room'), s: () => ({ ...lit(45, 2700), strip: { on: true, bri: 90, rgb: '#ff3bb0' }, washer: { on: true, bri: 90, rgb: '#a04aff' }, time: 21, ac: { on: true, set: 21, fan: 3 } }) }]],
    ['calm', T('هدوء وتركيز', 'Calm and focus'), [
      { id: 'relax', ic: 'leaf', c: '#35a96b', n: T('استرخاء', 'Relax'), d: T('إضاءة دافئة 35%', 'Warm light at 35%'), s: () => ({ ...lit(35, 2700), tv: { on: false } }) },
      { id: 'read', ic: 'book', c: '#c98a2b', n: T('قراءة', 'Reading'), d: T('ضوء مركّز بلون طبيعي', 'Focused light in a natural tone'), s: () => ({ ...lit(30, 3500), spot: { on: true, bri: 95, cct: 4000 }, pendant: { on: true, bri: 90, cct: 4000 }, tv: { on: false } }) },
      { id: 'study', ic: 'edit', c: '#3b8ef0', n: T('وقت الدراسة', 'Study time'), d: T('إضاءة بيضاء كاملة والتلفزيون مطفأ', 'Full white light, TV off'), s: () => ({ ...lit(100, 5200), tv: { on: false }, ac: { on: true, set: 24, fan: 1 } }) },
      { id: 'prayer', ic: 'dome', c: '#0f9d8a', n: T('وقت الصلاة', 'Prayer time'), d: T('يُطفأ التلفزيون وتهدأ الإضاءة', 'TV off and calmer light'), s: () => ({ ...lit(40, 3500), tv: { on: false }, ac: { fan: 1 } }) }]],
    ['quick', T('أوامر سريعة', 'Quick commands'), [
      { id: 'allon', ic: 'bulb', c: '#f0a500', n: T('تشغيل كل الأضواء', 'All lights on'), d: T('كل غرف البيت', 'Every room'), all: 1, s: () => lit(90, 4000) },
      { id: 'lightsoff', ic: 'power', c: '#8590a0', n: T('إطفاء كل الأضواء', 'All lights off'), d: T('كل غرف البيت', 'Every room'), all: 1, s: dark },
      { id: 'cool', ic: 'ac', c: '#2f9be8', n: T('تبريد سريع', 'Fast cooling'), d: T('المكيّف 18° بأعلى سرعة والستائر مغلقة', 'AC at 18° on high, curtains closed'), all: 1, s: () => ({ curtain: 100, ac: { on: true, mode: 'cool', set: 18, fan: 3 } }) },
      { id: 'gen', ic: 'bolt', c: '#d9622b', n: T('وضع المولّدة', 'Generator mode'), d: T('إطفاء المكيّف والتلفزيون وإبقاء إضاءة خفيفة', 'AC and TV off, a light load of lamps'), all: 1, s: () => ({ ...dark(), down: { on: true, bri: 40, cct: 3500 }, pendant: { on: true, bri: 40 }, tv: { on: false }, ac: { on: false } }) }]],
  ];
  const BUILT = LIST.flatMap(g => g[2]);

  // ---------- automations: "if this, then that" ----------
  const AUTOS = [
    { id: 'door', on: true, n: T('الترحيب عند فتح الباب', 'Welcome when the door opens'), ifs: [['lock', T('فُتح القفل الذكي ببصمة أو رمز', 'The smart lock is opened')]], then: [['home', T('مشهد «وصلت البيت» في الصالة', '“Arriving home” in the living room')]], run: () => { show('living'); room('remote', SCENES.welcome.s()); } },
    { id: 'night', on: true, n: T('إطفاء الأضواء ليلاً', 'Lights off at night'), ifs: [['clock', T('الساعة 23:30 كل يوم', 'Every day at 23:30')]], then: [['bulb', T('إطفاء كل الأضواء', 'Turn all lights off')]], run: () => { home({ time: 23.5, ...dark() }); } },
    { id: 'sunrise', on: true, n: T('فتح الستائر مع الشروق', 'Open curtains at sunrise'), ifs: [['sun', T('عند شروق الشمس', 'At sunrise')]], then: [['curtain', T('فتح كل الستائر', 'Open all curtains')]], run: () => home({ time: 7.2, curtain: 0, ...dark() }) },
    { id: 'sunset', on: true, n: T('إضاءة المساء مع الغروب', 'Evening light at sunset'), ifs: [['moon', T('عند غروب الشمس', 'At sunset')]], then: [['curtain', T('إغلاق الستائر', 'Close the curtains')], ['strip', T('إضاءة دافئة 40%', 'Warm light at 40%')]], run: () => home({ time: 18.8, curtain: 100, ...dark(), strip: { on: true, bri: 40, cct: 2700, rgb: null }, washer: { on: true, bri: 40, cct: 2700, rgb: null }, pendant: { on: true, bri: 40 } }) },
    { id: 'hot', on: true, n: T('تشغيل المكيّف عند الحر', 'AC on when it is hot'), ifs: [['thermo', T('حرارة غرفة الضيوف فوق 26°', 'The guest room goes above 26°')]], then: [['ac', T('تبريد على 24°', 'Cool to 24°')]], run: () => { show('guest'); room('climate', { ac: { on: true, mode: 'cool', set: 24, fan: 2 } }); } },
    { id: 'walk', on: false, n: T('ضوء خافت عند الحركة ليلاً', 'Faint light for night steps'), ifs: [['presence', T('حساس الحركة يكتشف شخصاً', 'The motion sensor sees someone')], ['clock', T('بين 23:00 و05:00', 'Between 23:00 and 05:00')]], then: [['washer', T('الإضاءة الجانبية 8% لدقيقتين', 'Side lights at 8% for two minutes')]], run: () => { show('living'); room('remote', { time: 23.8, ...dark(), washer: { on: true, bri: 8, cct: 2700, rgb: null } }); } },
    { id: 'leave', on: true, n: T('الحراسة عند خروج الجميع', 'Arm when everyone leaves'), ifs: [['people', T('خرج آخر فرد من العائلة', 'The last family member leaves')]], then: [['door', T('تشغيل مشهد «خارج البيت»', 'Run “Leaving home”')]], run: () => run('away', true) },
    { id: 'smoke', on: true, n: T('إخلاء عند الدخان', 'Clear the way on smoke'), ifs: [['flame', T('حساس الدخان يُنذر', 'The smoke sensor goes off')]], then: [['bulb', T('تشغيل كل الأضواء', 'Turn all lights on')], ['ac', T('إيقاف التكييف', 'Stop the AC')], ['bell', T('تنبيه على الهاتف', 'Alert the phone')]], run: () => { home({ ...lit(100, 4500), curtain: 0, ac: { on: false } }); } },
    { id: 'leak', on: true, n: T('تنبيه تسرّب الماء', 'Water leak alert'), ifs: [['drop', T('حساس الماء في الحمام', 'The water sensor in the bathroom')]], then: [['bell', T('تنبيه فوري على الهاتف', 'Alert the phone at once')]], run: () => push('drop', T('تسرّب ماء في الحمام', 'Water leak in the bathroom'), true) },
  ];

  // ---------- groups: devices that move together ----------
  const GROUPS = [
    { id: 'lights', ic: 'bulb', n: T('كل أضواء البيت', 'All the lights'), kind: 'light', pick: d => d.kind === 'light' },
    { id: 'beds', ic: 'moon', n: T('إضاءة غرف النوم', 'Bedroom lights'), kind: 'light', pick: d => d.kind === 'light' && ['mixpad', 'curtain'].includes(d.key) },
    { id: 'spots', ic: 'spot', n: T('السبوتات', 'Spotlights'), kind: 'light', pick: d => ['l:down', 'l:spot', 'l:track'].includes(d.id) },
    { id: 'mood', ic: 'strip', n: T('الإضاءة المخفية والجانبية', 'Hidden and side lights'), kind: 'light', pick: d => ['l:strip', 'l:washer'].includes(d.id) },
    { id: 'curtains', ic: 'curtain', n: T('كل الستائر', 'All the curtains'), kind: 'cur', pick: d => d.kind === 'cur' },
    { id: 'power', ic: 'bolt', n: T('المكيّف والتلفزيون', 'AC and TV'), kind: 'mix', pick: d => d.kind === 'ac' || d.kind === 'tv' },
  ];

  // ---------- what the visitor changes, kept in this browser ----------
  const KEEP = { fav: ['welcome', 'away', 'movie', 'sleep'], autos: {}, scenes: [], groups: [], links: {}, notif: true, sound: false, members: [] };
  try { const v = JSON.parse(localStorage.getItem('dh-app') || 'null'); if (v && typeof v === 'object') for (const k in KEEP) if (typeof v[k] === typeof KEEP[k] && Array.isArray(v[k]) === Array.isArray(KEEP[k])) KEEP[k] = v[k]; } catch (e) { /* ignore */ }
  KEEP.scenes = KEEP.scenes.filter(s => s && s.st && typeof s.n === 'string').slice(0, 20); KEEP.groups = KEEP.groups.filter(g => g && Array.isArray(g.ids) && typeof g.n === 'string').slice(0, 20);
  const save = () => { try { localStorage.setItem('dh-app', JSON.stringify(KEEP)); } catch (e) { /* ignore */ } };
  const own = s => ({ ...s, mine: true, n: T(s.n, s.n) });
  const scenes = () => [...BUILT, ...KEEP.scenes.map(s => ({ ...own(s), d: T('مشهد خاص بك', 'Your own scene') }))], sceneBy = id => scenes().find(s => s.id === id);
  const autoOn = a => KEEP.autos[a.id] ?? a.on;
  const groups = () => [...GROUPS, ...KEEP.groups.map(g => { const ks = new Set(devices().filter(d => g.ids.includes(d.uid)).map(d => d.kind)); return { ...own(g), ic: 'group', kind: ks.size === 1 && (ks.has('light') || ks.has('cur')) ? [...ks][0] : 'mix', pick: d => g.ids.includes(d.uid) }; })], groupBy = id => groups().find(g => g.id === id);

  // ---------- rooms and devices ----------
  const roomKeys = ROOMS.filter(r => r.key !== 'lock').map(r => r.key);
  const stOf = key => key === 'remote' ? (x.phRoom().key === 'remote' && R.remote ? R.remote.st : S.remote.room) : R[key]?.st || S[key]?.room || {};
  const fixturesOf = key => { const z = x.sceneOf(key).zones; return FX.filter(f => z.some(q => q.f === f && ['light', 'line', 'area'].includes(q.t))); };
  const hasZone = (key, t) => x.sceneOf(key).zones.some(z => z.t === t);
  function devices() {
    return ROOMS.filter(r => r.key !== 'lock').flatMap(r => { const st = stOf(r.key), d = (id, kind, ic, n, on, s) => ({ uid: r.key + '/' + id, key: r.key, room: r, id, kind, ic, n, on, s });
      const o = fixturesOf(r.key).map(f => d('l:' + f, 'light', x.fixIcon[f], x.fixName(f), !!st[f]?.on, st[f]?.on ? st[f].bri + '%' : L('مطفأ', 'Off')));
      if (hasZone(r.key, 'window')) { const op = 100 - Math.round(st.curtain || 0); o.push(d('cur', 'cur', 'curtain', L('الستارة', 'Curtain'), op > 1, op >= 99 ? L('مفتوحة', 'Open') : op <= 1 ? L('مغلقة', 'Closed') : op + '%')); }
      if (hasZone(r.key, 'ac')) o.push(d('ac', 'ac', 'ac', L('المكيّف', 'Air conditioner'), !!st.ac?.on, st.ac?.on ? st.ac.set + '°' : L('مطفأ', 'Off')));
      if (hasZone(r.key, 'tv')) o.push(d('tv', 'tv', 'tv', L('التلفزيون', 'TV'), !!st.tv?.on, st.tv?.on ? L('يعمل', 'On') : L('مطفأ', 'Off'))); return o; });
  }
  // change a room, whether or not it is the one in the photo
  function room(key, patch) {
    if (x.phRoom().key === key && R.remote) return x.phApply(patch);
    if (key === 'remote') return mergeInto(S.remote.room, patch);
    if (R[key]?.set) { R[key].set(patch); x.keep(key, R[key]); x.refresh(key); } else if (S[key]?.room) mergeInto(S[key].room, patch);
  }
  const home = patch => { leaveEntrance(); roomKeys.forEach(k => room(k, JSON.parse(JSON.stringify(patch)))); };
  const show = id => { if (PH.at !== id) { PH.at = id; x.mount(); } };
  const leaveEntrance = () => { if (x.phRoom().key === 'lock') show('living'); };   // scenes need a room with lights in the photo
  const setOn = (d, on) => room(d.key, d.kind === 'cur' ? { curtain: on ? 0 : 100 } : d.kind === 'light' ? { [d.id.slice(2)]: { on } } : { [d.kind]: { on } });

  let ranT = 0;
  function run(id, quiet) {
    const s = sceneBy(id); if (!s) return;
    leaveEntrance();
    if (s.mine) { for (const k in s.st) if (roomKeys.includes(k)) room(k, JSON.parse(JSON.stringify(s.st[k]))); } else if (s.all) home(s.s()); else room(x.phRoom().key, s.s());
    if (s.lock && !S.lock.locked) x.lockAct('lock');
    if (s.arm && s.arm !== SEC.mode) arm(s.arm, true);
    if (!quiet) { PH.ran = id; clearTimeout(ranT); ranT = setTimeout(() => { PH.ran = null; x.panel(); }, 1800); }
  }

  // ---------- security ----------
  const SEC = { mode: 'off', count: 0, alarm: null, log: [], msgs: [], unread: 0 };
  { const ago = m => Date.now() - m * 60000; SEC.log = [[14, 'lock', T('أُقفل الباب تلقائياً', 'Door locked automatically')], [15, 'fp', T('فُتح الباب: البصمة', 'Door opened: fingerprint')], [52, 'presence', T('حركة في الصالة', 'Motion in the living room')], [185, 'shield', T('أُلغيت الحراسة', 'Security disarmed')], [188, 'bell', T('زائر عند الباب', 'Visitor at the door')]].map(([m, ic, n]) => ({ ts: ago(m), ic, n })); }
  const note = (ic, n, bad) => { SEC.log.unshift({ ts: Date.now(), ic, n, bad: !!bad }); SEC.log = SEC.log.slice(0, 30); };
  let pushT = 0, armT = 0, alarmT = 0, audio = null;
  function push(ic, n, bad) {
    SEC.msgs.unshift({ ts: Date.now(), ic, n, bad: !!bad }); SEC.msgs = SEC.msgs.slice(0, 20); SEC.unread++;
    if (!KEEP.notif && !bad) return; PH.push = { ic, n, bad: !!bad, fresh: true }; clearTimeout(pushT); pushT = setTimeout(() => { PH.push = null; x.panel(); }, 5200);
  }
  const MODE = { off: T('غير مفعّلة', 'Disarmed'), home: T('داخل البيت', 'Armed: home'), away: T('خارج البيت', 'Armed: away'), wait: T('جارٍ التفعيل', 'Arming') };
  function arm(m, byScene) {
    clearInterval(armT); if (SEC.alarm) stopAlarm();
    if (m === 'away') {
      SEC.mode = 'wait'; SEC.count = 5; note('shield', T('بدأ تفعيل حراسة الخروج', 'Away arming started'));
      armT = setInterval(() => { SEC.count--; if (SEC.count <= 0) { clearInterval(armT); SEC.mode = 'away'; note('shield', T('الحراسة مفعّلة: خارج البيت', 'Security armed: away')); push('shield', T('الحراسة مفعّلة: خارج البيت', 'Security armed: away')); } x.panel(); }, 1000);
    } else { const was = SEC.mode; SEC.mode = m; SEC.count = 0; if (was !== m) note('shield', m === 'home' ? T('الحراسة مفعّلة: داخل البيت', 'Security armed: home') : T('أُلغيت الحراسة', 'Security disarmed')); }
    if (!byScene) x.panel();
  }
  const SENSE = {
    motion: { ic: 'presence', n: T('حركة في الصالة', 'Motion in the living room'), t: T('حركة', 'Motion'), at: 'living', alarm: ['away'] },
    door: { ic: 'contact', n: T('فُتح باب المدخل', 'The front door was opened'), t: T('فتح الباب', 'Door opened'), at: 'entry', alarm: ['home', 'away'] },
    smoke: { ic: 'flame', n: T('دخان في المطبخ', 'Smoke in the kitchen'), t: T('دخان', 'Smoke'), at: 'living', alarm: ['off', 'wait', 'home', 'away'], auto: 'smoke' },
    leak: { ic: 'drop', n: T('تسرّب ماء في الحمام', 'Water leak in the bathroom'), t: T('تسرّب ماء', 'Water leak'), alarm: ['off', 'wait', 'home', 'away'] },
    sos: { ic: 'sos', n: T('زر الطوارئ ضُغط', 'The SOS button was pressed'), t: T('زر الطوارئ', 'SOS'), alarm: ['off', 'wait', 'home', 'away'] },
  };
  function sense(k) {
    const s = SENSE[k], bad = s.alarm.includes(SEC.mode); if (s.at) show(s.at);
    const a = AUTOS.find(y => y.id === s.auto); if (a && autoOn(a)) a.run();
    note(s.ic, s.n, bad); push(s.ic, s.n, bad); if (bad) alarm(k); x.panel();
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function beep() { if (!KEEP.sound) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(660, t + .22); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .45); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .46); } catch (e) { /* no sound here */ } }
  function alarm(k) {
    clearInterval(alarmT); SEC.alarm = { k, n: SENSE[k].n }; let n = 0;
    const beat = () => { if (!calm.matches) R.remote?.flash('#ff3b3b', .7); beep(); if (++n >= 14) clearInterval(alarmT); };   // slow pulses, then only the red frame stays
    beat(); alarmT = setInterval(beat, 1400);
  }
  function stopAlarm() { clearInterval(alarmT); SEC.alarm = null; note('check', T('أوقفتَ الإنذار من الهاتف', 'Alarm stopped from the phone')); }
  // what happens at the real lock on this page reaches the app too
  function event(k) {
    if (k === 'unlock') { if (SEC.mode !== 'off') arm('off', true); const a = AUTOS[0]; if (autoOn(a)) room('remote', SCENES.welcome.s()); push('lock', T('فُتح باب المدخل', 'The front door was opened')); }
    if (k === 'bell') push('bell', T('زائر عند الباب', 'Visitor at the door'));
    if (k === 'tamper') push('lock', T('محاولات فتح خاطئة على القفل', 'Wrong attempts at the lock'), true);
  }

  // ---------- small pieces of the screens ----------
  const tile = (ic, c) => `<span class="sic" style="--c:${esc(c)}">${icon(ic)}</span>`, tm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const top = (t, sub = '', right = '<span></span>') => `<div class="dtop"><button class="back" data-a="ph" data-v="up" aria-label="${L('رجوع', 'Back')}">‹</button><div><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${right}</div>`;
  const row = (v, ic, t, s = '', right = '<i class="chev">›</i>') => `<button class="arow" data-a="ph" data-v="${esc(v)}">${icon(ic)}<span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span>${right}</button>`;
  const swRow = (on, v, ic, t, s = '') => `<div class="arow">${icon(ic)}<span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span>${sw(on, 'ph', esc(v), t)}</div>`;
  const plus = v => `<button class="aplus" data-a="ph" data-v="${v}" aria-label="${L('إضافة', 'Add')}">＋</button>`;
  const scard = s => `<div class="scard ${PH.ran === s.id ? 'ran' : ''}"><button class="sgo" data-a="ph" data-v="scene:${esc(s.id)}">${PH.ran === s.id ? tile('check', '#2ec46d') : tile(s.ic, s.c)}<span><b>${esc(tx(s.n))}</b><small>${PH.ran === s.id ? L('نُفّذ', 'Done') : esc(s.all || s.scope === 'all' ? L('كل البيت', 'All rooms') : s.mine ? L('مشهدك', 'Yours') : x.phRoom().key === 'lock' ? L('الصالة', 'Living room') : L(...x.phRoom().n))}</small></span></button><button class="smore" data-a="ph" data-v="sub:scene:${esc(s.id)}" aria-label="${L('تفاصيل', 'Details')}: ${esc(tx(s.n))}">${icon('more')}</button></div>`;
  const gstate = g => { const ds = devices().filter(g.pick), on = ds.filter(d => d.on).length; return { ds, on, txt: !ds.length ? L('لا أجهزة', 'No devices') : g.kind === 'cur' ? L(`${on} من ${ds.length} مفتوحة`, `${on} of ${ds.length} open`) : L(`${on} من ${ds.length} تعمل`, `${on} of ${ds.length} on`) }; };
  const gcard = g => { const q = gstate(g); return `<div class="arow grow ${q.on ? 'on' : ''}"><button class="sgo" data-a="ph" data-v="sub:group:${esc(g.id)}"><span class="dic">${icon(g.ic)}</span><span><b>${esc(tx(g.n))}</b><small>${q.txt}</small></span></button>${sw(q.on > 0, 'ph', esc('gpow:' + g.id), tx(g.n))}</div>`; };
  const logRows = (a, empty) => a.length ? `<div class="alog">${a.map(l => `<div class="${l.bad ? 'bad' : ''}">${icon(l.ic)}<b>${esc(tx(l.n))}</b><time class="num">${tm(l.ts)}</time></div>`).join('')}</div>` : `<p class="ahint">${empty}</p>`;
  const NAV = [['home', 'home', T('الرئيسية', 'Home')], ['smart', 'spark', T('المشاهد', 'Scenes')], ['sec', 'shield', T('الأمان', 'Security')], ['me', 'user', T('حسابي', 'Me')]];
  const nav = () => `<nav class="tabs" aria-label="${L('أقسام التطبيق', 'App sections')}">${NAV.map(([k, ic, n]) => `<button class="${PH.tab === k ? 'on' : ''}" data-a="ph" data-v="tab:${k}" ${PH.tab === k ? 'aria-current="page"' : ''}>${icon(ic)}${esc(tx(n))}${k === 'sec' && SEC.alarm ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>`;
  const alarmBar = () => SEC.alarm ? `<div class="alarmbar" role="alert">${icon('bell')}<span><b>${L('إنذار', 'Alarm')}</b><small>${esc(tx(SEC.alarm.n))}</small></span><button data-a="ph" data-v="stop">${L('إيقاف', 'Stop')}</button></div>` : '';

  // ---------- home ----------
  function viewHome() {
    const ds = devices(), lon = ds.filter(d => d.kind === 'light' && d.on).length, con = ds.filter(d => d.kind === 'cur' && d.on).length, rm = x.phRoom(), devs = x.phDevices(), t = stOf('climate').temp ?? 27;
    const chip = (v, ic, n, s) => `<button data-a="ph" data-v="${v}">${icon(ic)}<b>${n}</b><span>${s}</span></button>`;
    return `<div class="pg home"><div class="ahead"><h4><button data-a="ph" data-v="sub:family">${L('منزلي', 'My home')} <small>▾</small></button></h4><span class="acts"><button class="aplus" data-a="ph" data-v="sub:msgs" aria-label="${L('الرسائل', 'Messages')}">${icon('bell')}${SEC.unread ? `<i class="cnt num">${Math.min(9, SEC.unread)}</i>` : ''}</button>${plus('sub:add')}</span></div>${alarmBar()}
      <div class="env four">${chip('sub:group:lights', 'bulb', L('الإضاءة', 'Lights'), L(`${lon} تعمل`, `${lon} on`))}${chip('sub:group:curtains', 'curtain', L('الستائر', 'Curtains'), L(`${con} مفتوحة`, `${con} open`))}${chip('dev:climate/ac', 'thermo', L('المناخ', 'Climate'), `<span class="num">${(+t).toFixed(1)}°</span>`)}${chip('tab:sec', 'shield', L('الأمان', 'Security'), esc(tx(MODE[SEC.mode])))}</div>
      ${S.lock.guest ? `<button class="card2 bell" data-a="ph" data-v="entry:cam">${icon('bell')} <b>${L('زائر عند الباب', 'Visitor at the door')}</b><span class="chip">${L('عرض', 'View')}</span></button>` : ''}
      <div class="lbl two">${L('المشاهد الشائعة', 'Common scenes')}<button data-a="ph" data-v="tab:smart">${L('الكل', 'All')}</button></div><div class="sgrid">${KEEP.fav.map(sceneBy).filter(Boolean).slice(0, 6).map(scard).join('') || `<p class="ahint">${L('أضف مشاهد إلى الرئيسية من صفحة المشهد', 'Add scenes to the home screen from a scene’s page')}</p>`}</div>
      <div class="lbl two">${L('المجموعات', 'Groups')}<button data-a="ph" data-v="smart:group">${L('الكل', 'All')}</button></div><div class="alist">${groups().slice(0, 2).map(gcard).join('')}</div>
      <div class="rooms">${ROOMS.map(r => `<button class="${r.id === rm.id ? 'on' : ''}" data-a="ph" data-v="room:${r.id}">${esc(L(...r.n))}</button>`).join('')}</div>
      <div class="dgrid">${devs.map(d => `<div class="dcard ${d.on ? 'on' : ''}" data-a="ph" data-v="open:${d.id}" role="button" tabindex="0" aria-label="${esc(d.n)}"><span class="dic">${icon(d.ic)}</span>${d.pw ? `<button class="dpw ${d.on ? 'on' : ''}" data-a="ph" data-v="pow:${d.id}" aria-label="${L('تشغيل أو إيقاف', 'On or off')}: ${esc(d.n)}">${icon('power')}</button>` : ''}<b>${esc(d.n)}</b><small>${esc(d.s)}</small></div>`).join('')}</div>
      <p class="ahint">${L('اضغط على أي جهاز لفتح شاشة التحكم به', 'Tap any device to open its controls')}</p></div>${nav()}`;
  }

  // ---------- scenes, automations, groups ----------
  function viewSmart() {
    const k = PH.smart, add = { scene: 'sub:newscene', group: 'sub:newgroup' }[k];
    const seg = [['scene', T('المشاهد', 'Scenes')], ['auto', T('الأتمتة', 'Automation')], ['group', T('المجموعات', 'Groups')]];
    const body = k === 'auto' ? `<div class="alist">${AUTOS.map(a => `<div class="acard"><button class="sgo" data-a="ph" data-v="sub:auto:${a.id}"><span><b>${esc(tx(a.n))}</b><span class="chain">${a.ifs.map(i => icon(i[0])).join('')}<em>${LANG === 'ar' ? '←' : '→'}</em>${a.then.map(i => icon(i[0])).join('')}</span></span></button>${sw(autoOn(a), 'ph', 'auto:' + a.id, tx(a.n))}</div>`).join('')}</div><p class="ahint">${L('افتح أي أتمتة وجرّبها لترى النتيجة في الصورة', 'Open an automation and try it to see the result in the photo')}</p>`
      : k === 'group' ? `<div class="alist">${groups().map(gcard).join('')}</div><p class="ahint">${L('المجموعة تشغّل عدة أجهزة بلمسة واحدة، ولو كانت في غرف مختلفة', 'A group runs several devices with one tap, even in different rooms')}</p>`
        : [...(KEEP.scenes.length ? [['mine', T('مشاهدي', 'My scenes'), scenes().filter(s => s.mine)]] : []), ...LIST].map(([, n, a]) => `<div class="lbl">${esc(tx(n))}</div><div class="sgrid">${a.map(scard).join('')}</div>`).join('');
    return `<div class="pg"><div class="ahead"><div class="segt" role="group">${seg.map(([v, n]) => `<button class="${k === v ? 'on' : ''}" data-a="ph" data-v="smart:${v}" aria-pressed="${k === v}">${esc(tx(n))}</button>`).join('')}</div>${add ? plus(add) : '<span></span>'}</div>${alarmBar()}${body}</div>${nav()}`;
  }
  function subScene(id) {
    const s = sceneBy(id); if (!s) return viewSmart(); const fav = KEEP.fav.includes(id), p = s.mine ? null : s.s(), acts = [];
    if (p) { const L1 = FX.map(f => p[f]).filter(Boolean), on = L1.filter(q => q.on); if (L1.length) acts.push(['bulb', on.length ? L(`الإضاءة ${Math.max(...on.map(q => q.bri || 0))}%`, `Lights at ${Math.max(...on.map(q => q.bri || 0))}%`) : L('إطفاء الأضواء', 'Lights off')]);
      if (p.curtain !== undefined) acts.push(['curtain', p.curtain > 50 ? L('إغلاق الستائر', 'Close the curtains') : L('فتح الستائر', 'Open the curtains')]); if (p.ac && p.ac.on !== undefined) acts.push(['ac', p.ac.on ? L(`المكيّف ${p.ac.set ? p.ac.set + '°' : 'يعمل'}`, `AC ${p.ac.set ? 'at ' + p.ac.set + '°' : 'on'}`) : L('إيقاف المكيّف', 'AC off')]); if (p.tv) acts.push(['tv', p.tv.on ? L('تشغيل التلفزيون', 'TV on') : L('إيقاف التلفزيون', 'TV off')]); } else acts.push(['save', L('الوضع الذي حفظته للأجهزة', 'The device settings you saved')]);
    if (s.lock) acts.push(['lock', L('قفل باب المدخل', 'Lock the front door')]); if (s.arm) acts.push(['shield', s.arm === 'off' ? L('إلغاء الحراسة', 'Disarm security') : L(`تفعيل الحراسة: ${tx(MODE[s.arm])}`, tx(MODE[s.arm]))]);
    return `<div class="pg dev">${top(tx(s.n), s.all || s.scope === 'all' ? L('كل البيت', 'Whole home') : L('الغرفة المعروضة', 'The room shown'))}<div class="shero">${tile(s.ic, s.c)}<p>${esc(tx(s.d))}</p><button class="abtn" data-a="ph" data-v="scene:${esc(id)}">${PH.ran === id ? icon('check') + L('نُفّذ', 'Done') : L('تشغيل المشهد', 'Run scene')}</button></div>
      <div class="lbl">${L('ماذا يفعل', 'What it does')}</div><div class="alist">${acts.map(([ic, n]) => `<div class="arow">${icon(ic)}<span><b>${esc(n)}</b></span></div>`).join('')}</div><div class="alist gap">${swRow(fav, 'fav:' + id, 'home', L('عرض في الصفحة الرئيسية', 'Show on the home screen'))}</div>${s.mine ? `<button class="adel" data-a="ph" data-v="delscene:${esc(id)}">${icon('trash')}${L('حذف المشهد', 'Delete this scene')}</button>` : ''}</div>`;
  }
  function subAuto(id) {
    const a = AUTOS.find(q => q.id === id); if (!a) return viewSmart();
    return `<div class="pg dev">${top(tx(a.n), autoOn(a) ? L('مفعّلة', 'On') : L('متوقفة', 'Off'))}<div class="alist">${swRow(autoOn(a), 'auto:' + id, 'auto', L('تفعيل الأتمتة', 'Automation on'))}</div>
      <div class="lbl">${L('إذا', 'If')}</div><div class="alist">${a.ifs.map(([ic, n]) => `<div class="arow">${icon(ic)}<span><b>${esc(tx(n))}</b></span></div>`).join('')}</div><div class="lbl">${L('فإنّ', 'Then')}</div><div class="alist">${a.then.map(([ic, n]) => `<div class="arow">${icon(ic)}<span><b>${esc(tx(n))}</b></span></div>`).join('')}</div>
      <button class="abtn wide" data-a="ph" data-v="try:${id}">${PH.ran === 'a:' + id ? icon('check') + L('نُفّذت', 'Done') : L('جرّبها الآن', 'Try it now')}</button></div>`;
  }
  function subGroup(id) {
    const g = groupBy(id); if (!g) return viewSmart(); const q = gstate(g), pw = `<button class="bigpw ${q.on ? 'on' : ''}" data-a="ph" data-v="gpow:${esc(id)}" aria-label="${L('تشغيل أو إيقاف', 'On or off')}">${icon('power')}</button>`; let ctl = '';
    if (g.kind === 'light') { const on = q.ds.filter(d => d.on).map(d => stOf(d.key)[d.id.slice(2)]), bri = on.length ? Math.round(on.reduce((n, l) => n + l.bri, 0) / on.length) : 0, cct = on.length ? Math.round(on.reduce((n, l) => n + (l.cct || 3000), 0) / on.length / 100) * 100 : 3000;
      ctl = `<div class="vwrap"><div class="vbar ${on.length ? '' : 'off'}" data-drag="bri" style="--v:${bri}%;--lc:${x.kelvinCss(cct)}"><i></i><span class="num" id="ph-bri">${on.length ? bri + '%' : L('مطفأ', 'Off')}</span></div></div><div class="dsec"><label>${L('حرارة اللون', 'Colour temperature')} <b class="num" id="ph-cct">${cct}K</b></label><input class="cctbar" type="range" min="2700" max="6500" step="100" value="${cct}" data-i="gcct" aria-label="${L('حرارة اللون', 'Colour temperature')}"></div>`; }
    if (g.kind === 'cur') { const op = q.ds.length ? Math.round(q.ds.reduce((n, d) => n + 100 - (stOf(d.key).curtain || 0), 0) / q.ds.length) : 0; ctl = `<div class="dsec"><label>${L('نسبة الفتح', 'Open')} <b class="num" id="ph-gcur">${op}%</b></label><input type="range" min="0" max="100" step="1" value="${op}" data-i="gcur" aria-label="${L('نسبة الفتح', 'Open')}"></div><div class="cbtns"><button data-a="ph" data-v="gset:0">${L('فتح', 'Open')}</button><button data-a="ph" data-v="gset:50">${L('نصف', 'Half')}</button><button data-a="ph" data-v="gset:100">${L('إغلاق', 'Close')}</button></div>`; }
    return `<div class="pg dev">${top(tx(g.n), q.txt, pw)}${ctl}<div class="lbl">${L('أجهزة المجموعة', 'Devices in this group')}</div><div class="alist">${q.ds.map(d => `<div class="arow">${icon(d.ic)}<span><b>${esc(d.n)}</b><small>${esc(L(...d.room.n))} · ${esc(d.s)}</small></span>${sw(d.on, 'ph', 'dpow:' + d.uid, d.n)}</div>`).join('')}</div>${g.mine ? `<button class="adel" data-a="ph" data-v="delgroup:${esc(id)}">${icon('trash')}${L('حذف المجموعة', 'Delete this group')}</button>` : ''}</div>`;
  }
  const ICONS = ['spark', 'bulb', 'moon', 'sun', 'film', 'plate', 'leaf', 'people', 'party', 'book'];
  const nameField = ph => `<label class="afld"><span>${L('الاسم', 'Name')}</span><input data-i="apname" value="${esc(PH.draft.n)}" maxlength="28" placeholder="${ph}" autocomplete="off"></label>${PH.draft.err ? `<p class="aerr" role="alert">${esc(PH.draft.err)}</p>` : ''}`;
  const subNewScene = () => `<div class="pg dev">${top(L('مشهد جديد', 'New scene'))}<p class="ahint start">${L('اضبط الأجهزة كما تحب، ثم احفظ الوضع الحالي كمشهد تعيده بلمسة.', 'Set the devices the way you like, then save them as a scene you can bring back with one tap.')}</p>${nameField(L('مثلاً: قهوة الصباح', 'e.g. Morning coffee'))}
    <div class="lbl">${L('الأيقونة', 'Icon')}</div><div class="icons">${ICONS.map(i => `<button class="${PH.draft.ic === i ? 'on' : ''}" data-a="ph" data-v="dic:${i}" aria-label="${i}" aria-pressed="${PH.draft.ic === i}">${icon(i)}</button>`).join('')}</div>
    <div class="lbl">${L('يحفظ وضع', 'Saves')}</div><div class="seg">${[['room', x.phRoom().key === 'lock' ? L('الصالة', 'Living room') : L(...x.phRoom().n)], ['all', L('كل البيت', 'Whole home')]].map(([v, n]) => `<button class="${PH.draft.scope === v ? 'on' : ''}" data-a="ph" data-v="dscope:${v}">${esc(n)}</button>`).join('')}</div><button class="abtn wide" data-a="ph" data-v="savescene">${L('حفظ المشهد', 'Save scene')}</button></div>`;
  const subNewGroup = () => { const ds = devices(); return `<div class="pg dev">${top(L('مجموعة جديدة', 'New group'))}${nameField(L('مثلاً: إضاءة السهرة', 'e.g. Evening lights'))}
    ${ROOMS.filter(r => r.key !== 'lock').map(r => `<div class="lbl">${esc(L(...r.n))}</div><div class="alist">${ds.filter(d => d.key === r.key).map(d => { const on = PH.draft.ids.includes(d.uid); return `<button class="arow" role="checkbox" aria-checked="${on}" data-a="ph" data-v="dpick:${d.uid}">${icon(d.ic)}<span><b>${esc(d.n)}</b></span><i class="ck ${on ? 'on' : ''}">${on ? icon('check') : ''}</i></button>`; }).join('')}</div>`).join('')}
    <button class="abtn wide" data-a="ph" data-v="savegroup">${L('حفظ المجموعة', 'Save group')}${PH.draft.ids.length ? ` (${PH.draft.ids.length})` : ''}</button></div>`; };
  const subAdd = () => `<div class="pg dev">${top(L('إضافة', 'Add'))}<div class="alist">${row('sub:newscene', 'spark', L('مشهد جديد', 'New scene'))}${row('sub:newgroup', 'group', L('مجموعة جديدة', 'New group'))}</div><div class="lbl">${L('جهاز جديد من ديجيتال هوم', 'A new device from Digital Home')}</div><div class="alist">${catKeys().filter(k => k !== '_').map(k => `<a class="arow" href="${esc(shopUrl({ c: k }))}">${icon({ panels: 'panel', lighting: 'bulb', switches: 'switch', doors: 'lock', curtains: 'curtain', sensors: 'presence', cameras: 'camera', hvac: 'ac', link: 'speaker' }[k] || 'box')}<span><b>${esc(catName(k))}</b></span><i class="chev">›</i></a>`).join('')}</div></div>`;

  // ---------- security ----------
  function viewSec() {
    const m = SEC.mode, st = SEC.alarm ? 'bad' : m === 'off' ? 'off' : m === 'wait' ? 'wait' : 'ok', lk = S.lock;
    const mode = (k, ic, n, s) => `<button class="mcard ${m === k || (k === 'away' && m === 'wait') ? 'on' : ''}" data-a="ph" data-v="arm:${k}" aria-pressed="${m === k}">${icon(ic)}<b>${n}</b><small>${s}</small></button>`;
    const dev = [['lock', L('القفل الذكي', 'Smart lock'), lk.locked ? L('مقفل', 'Locked') : L('مفتوح', 'Unlocked'), 'entry:lock'], ['camera', L('كاميرا الباب', 'Door camera'), lk.guest ? L('زائر عند الباب', 'Visitor at the door') : L('مباشر', 'Live'), 'entry:cam']];
    return `<div class="pg"><div class="ahead"><h4>${L('الأمان', 'Security')}</h4></div>${alarmBar()}
      <div class="shieldbox ${st}"><span class="ring">${m === 'wait' ? `<b class="num">${SEC.count}</b>` : icon('shield')}</span><div><b>${SEC.alarm ? L('إنذار', 'Alarm') : esc(tx(MODE[m]))}</b><small>${SEC.alarm ? esc(tx(SEC.alarm.n)) : m === 'away' ? L('كل الحساسات تراقب', 'All sensors are watching') : m === 'home' ? L('الأبواب محروسة، وحركتك داخل البيت طبيعية', 'Doors are guarded, moving inside is fine') : m === 'wait' ? L('اخرج وأغلق الباب', 'Leave and close the door') : L('حساسات الدخان والماء تعمل دائماً', 'Smoke and water sensors always work')}</small></div></div>
      <div class="mgrid">${mode('away', 'door', L('خارج البيت', 'Away'), L('كل الحساسات', 'All sensors'))}${mode('home', 'home', L('داخل البيت', 'Home'), L('الأبواب فقط', 'Doors only'))}${mode('off', 'power', L('إلغاء', 'Disarm'), L('بلا حراسة', 'No guard'))}</div>
      <div class="lbl">${L('الباب والكاميرا', 'Door and camera')}</div><div class="alist">${dev.map(([ic, n, s, v]) => row(v, ic, n, s)).join('')}</div>
      <div class="lbl">${L('جرّب الحساسات', 'Try the sensors')}</div><div class="sens">${Object.entries(SENSE).map(([k, s]) => `<button data-a="ph" data-v="sense:${k}">${icon(s.ic)}<span>${esc(tx(s.t))}</span></button>`).join('')}</div>
      <div class="lbl">${L('السجل', 'Log')}</div>${logRows(SEC.log.slice(0, 12), L('لا توجد أحداث', 'No events'))}</div>${nav()}`;
  }

  // ---------- account ----------
  const ROLE = { owner: T('المالك', 'Owner'), family: T('عضو في العائلة', 'Family member'), guest: T('ضيف', 'Guest'), wait: T('بانتظار القبول', 'Invitation sent') };
  function viewMe() {
    const n = devices().length + 2;
    return `<div class="pg"><div class="aprof"><span class="av">${icon('user')}</span><div><b>${L('حساب العرض', 'Demo account')}</b><small>${L('منزلي · المالك', 'My home · Owner')}</small></div></div>
      <div class="anums"><div><b class="num">${n}</b><span>${L('أجهزة', 'Devices')}</span></div><div><b class="num">${ROOMS.length}</b><span>${L('غرف', 'Rooms')}</span></div><div><b class="num">${scenes().length}</b><span>${L('مشاهد', 'Scenes')}</span></div><div><b class="num">${groups().length}</b><span>${L('مجموعات', 'Groups')}</span></div></div>
      <div class="alist">${row('sub:family', 'people', L('إدارة العائلة', 'Family'), L(`${KEEP.members.length + 3} أفراد`, `${KEEP.members.length + 3} people`))}${row('sub:devices', 'grid', L('الغرف والأجهزة', 'Rooms and devices'))}${row('sub:msgs', 'bell', L('مركز الرسائل', 'Messages'), SEC.unread ? L(`${SEC.unread} جديدة`, `${SEC.unread} new`) : '')}${row('sub:links', 'link', L('المساعدات الصوتية والربط', 'Voice assistants and links'))}</div>
      <div class="alist gap">${row('sub:settings', 'gear', L('الإعدادات', 'Settings'))}<button class="arow" data-a="call">${icon('support')}<span><b>${L('الدعم الفني', 'Support')}</b><small>${L('فروع ديجيتال هوم في العراق', 'Digital Home branches in Iraq')}</small></span><i class="chev">›</i></button>${row('sub:about', 'info', L('حول التطبيق', 'About the app'))}</div></div>${nav()}`;
  }
  const subFamily = () => { const m = [['owner', L('أنت', 'You'), L('كل الصلاحيات', 'Full access')], ['family', L('العائلة', 'Family'), L('كل الأجهزة والمشاهد', 'All devices and scenes')], ['guest', L('ضيف', 'Guest'), L('الباب والإضاءة فقط', 'Door and lights only')]];
    return `<div class="pg dev">${top(L('إدارة العائلة', 'Family'), L('منزلي', 'My home'))}<div class="alist">${m.map(([r, n, p]) => `<div class="arow">${icon('user')}<span><b>${esc(n)}</b><small>${esc(p)}</small></span><em class="role">${esc(tx(ROLE[r]))}</em></div>`).join('')}${KEEP.members.map((c, i) => `<div class="arow">${icon('mail')}<span><b>${L('دعوة', 'Invitation')} <span class="num" dir="ltr">${esc(c)}</span></b><small>${esc(tx(ROLE.wait))}</small></span><button class="lnk" data-a="ph" data-v="uninvite:${i}">${L('إلغاء', 'Cancel')}</button></div>`).join('')}</div>${KEEP.members.length < 4 ? `<button class="abtn wide" data-a="ph" data-v="invite">${L('دعوة عضو', 'Invite someone')}</button>` : ''}<p class="ahint">${L('لكل عضو حسابه وصلاحياته، والمالك يتحكم بمن يرى الكاميرات.', 'Each person has their own account and permissions, and the owner decides who can see the cameras.')}</p></div>`; };
  const subDevices = () => { const ds = devices(); return `<div class="pg dev">${top(L('الغرف والأجهزة', 'Rooms and devices'), L('كل الأجهزة متصلة', 'All devices online'))}${ROOMS.map(r => `<div class="lbl">${esc(L(...r.n))}</div><div class="alist">${r.key === 'lock' ? row('entry:lock', 'lock', L('القفل الذكي', 'Smart lock'), S.lock.locked ? L('مقفل', 'Locked') : L('مفتوح', 'Unlocked')) + row('entry:cam', 'camera', L('جرس وكاميرا الباب', 'Doorbell camera'), L('مباشر', 'Live')) : ds.filter(d => d.key === r.key).map(d => row('dev:' + d.uid, d.ic, d.n, d.s)).join('')}</div>`).join('')}</div>`; };
  const subMsgs = () => `<div class="pg dev">${top(L('مركز الرسائل', 'Messages'))}${logRows(SEC.msgs, L('لا توجد رسائل. جرّب حساساً من صفحة الأمان.', 'No messages yet. Try a sensor on the security page.'))}</div>`;
  const subLinks = () => `<div class="pg dev">${top(L('المساعدات الصوتية والربط', 'Voice assistants and links'))}<div class="alist">${lines(tx(C.orvibo.platforms)).map(p => swRow(!!KEEP.links[p], 'link:' + p, /alexa|google|siri|assistant/i.test(p) ? 'speaker' : 'link', p, KEEP.links[p] ? L('مرتبط', 'Linked') : L('غير مرتبط', 'Not linked'))).join('')}</div><p class="ahint">${L('بعد الربط تتحكم بالبيت بصوتك أو من تطبيق المنصة.', 'Once linked, control the home by voice or from that platform’s app.')}</p></div>`;
  const subSettings = () => `<div class="pg dev">${top(L('الإعدادات', 'Settings'))}<div class="alist">${swRow(KEEP.notif, 'set:notif', 'bell', L('الإشعارات', 'Notifications'), L('الإنذارات تظهر دائماً', 'Alarms always show'))}${swRow(KEEP.sound, 'set:sound', 'speaker', L('صوت الإنذار', 'Alarm sound'))}${swRow(isDark(), 'set:theme', 'moon', L('الوضع الداكن', 'Dark mode'))}</div><div class="alist gap"><button class="arow" data-a="lang">${icon('globe')}<span><b>${L('اللغة', 'Language')}</b><small>${LANG === 'ar' ? 'العربية' : 'English'}</small></span><i class="chev">›</i></button></div><button class="adel" data-a="ph" data-v="reset">${L('إعادة التجربة إلى البداية', 'Start the demo again')}</button></div>`;
  const subAbout = () => `<div class="pg dev">${top(L('حول التطبيق', 'About the app'))}<div class="shero">${tile('home', '#ff7a1a')}<p>${L('هذه محاكاة داخل الموقع لطريقة عمل تطبيق ORVIBO Home، ولا ترتبط ببيت حقيقي. الشكل في التطبيق الرسمي قد يختلف بحسب الإصدار.', 'This is a simulation on our website of how the ORVIBO Home app works. It is not connected to a real home, and the official app may look different in each version.')}</p></div><div class="alist"><a class="arow" href="https://apps.apple.com/app/id1002853448" target="_blank" rel="noopener">${icon('phone')}<span><b>ORVIBO Home</b><small>App Store</small></span><i class="chev">›</i></a></div></div>`;

  const SUB = { scene: subScene, auto: subAuto, group: subGroup, newscene: subNewScene, newgroup: subNewGroup, add: subAdd, family: subFamily, devices: subDevices, msgs: subMsgs, links: subLinks, settings: subSettings, about: subAbout };
  const VIEW = { home: viewHome, smart: viewSmart, sec: viewSec, me: viewMe };
  const view = () => { if (PH.sub.length) { const [k, a] = split(PH.sub.at(-1)); return (SUB[k] || viewHome)(a); } return (VIEW[PH.tab] || viewHome)(); };
  const split = v => { const i = v.indexOf(':'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; };
  const overlay = () => { const p = PH.push; if (!p || (SEC.alarm && p.bad && !PH.dev && !PH.sub.length)) return ''; const h = `<button class="apush ${p.bad ? 'bad' : ''} ${p.fresh ? 'fresh' : ''}" data-a="ph" data-v="tab:sec">${icon(p.ic)}<span><b>ORVIBO Home</b><small>${esc(tx(p.n))}</small></span></button>`; p.fresh = false; return h; };
  const draft = () => ({ n: '', ic: 'spark', scope: 'room', ids: [], err: '' });
  const curGroup = () => { const s = PH.sub.at(-1); return !PH.dev && s?.startsWith('group:') ? groupBy(s.slice(6)) : null; };

  // ---------- actions; returns true when the action belongs to this file ----------
  function act(k, a) {
    const go = (tab, ...sub) => { PH.tab = tab; PH.sub = sub; PH.dev = null; PH.enter = true; };
    const openDev = (at, id) => { PH.dev = id; PH.enter = true; if (PH.at !== at) { PH.at = at; x.mount(); return; } };
    switch (k) {
      case 'tab': go(a); PH.enter = false; break;
      case 'smart': if (PH.tab !== 'smart') go('smart'); PH.sub = []; PH.smart = a; break;
      case 'sub': { const [n] = split(a); if (n.startsWith('new')) PH.draft = draft(); if (n === 'msgs') SEC.unread = 0; PH.sub.push(a); PH.dev = null; PH.enter = true; break; }
      case 'up': PH.sub.pop(); break;
      case 'scene': run(a); break;
      case 'fav': KEEP.fav = KEEP.fav.includes(a) ? KEEP.fav.filter(f => f !== a) : [...KEEP.fav, a].slice(-6); save(); break;
      case 'auto': { const q = AUTOS.find(y => y.id === a); KEEP.autos[a] = !autoOn(q); save(); break; }
      case 'try': { const q = AUTOS.find(y => y.id === a); leaveEntrance(); q.run(); note('auto', T(`أتمتة: ${q.n.ar}`, `Automation: ${q.n.en}`)); PH.ran = 'a:' + a; clearTimeout(ranT); ranT = setTimeout(() => { PH.ran = null; x.panel(); }, 1800); break; }
      case 'gpow': { const q = gstate(groupBy(a)), on = !q.on; q.ds.forEach(d => setOn(d, on)); break; }
      case 'gset': gstate(curGroup()).ds.forEach(d => room(d.key, { curtain: +a })); break;
      case 'dpow': { const d = devices().find(y => y.uid === a); if (d) setOn(d, !d.on); break; }
      case 'dev': { const d = devices().find(y => y.uid === a); if (d) openDev(d.room.id, d.id); break; }
      case 'entry': openDev('entry', a); break;
      case 'dic': PH.draft.ic = a; break;
      case 'dscope': PH.draft.scope = a; break;
      case 'dpick': PH.draft.ids = PH.draft.ids.includes(a) ? PH.draft.ids.filter(i => i !== a) : [...PH.draft.ids, a]; PH.draft.err = ''; break;
      case 'savescene': { const n = PH.draft.n.trim(); if (!n) { PH.draft.err = L('اكتب اسماً للمشهد', 'Give the scene a name'); break; } leaveEntrance(); const keys = PH.draft.scope === 'all' ? roomKeys : [x.phRoom().key], st = {};
        keys.forEach(q => { const o = stOf(q); st[q] = JSON.parse(JSON.stringify(Object.fromEntries([...FX, 'curtain', 'sheer', 'tv', 'ac', 'time'].filter(f => o[f] !== undefined).map(f => [f, o[f]])))); });
        const id = 'c' + Date.now().toString(36); KEEP.scenes.unshift({ id, n: n.slice(0, 28), ic: PH.draft.ic, c: '#ff7a1a', scope: PH.draft.scope, st }); KEEP.scenes = KEEP.scenes.slice(0, 20); save(); PH.smart = 'scene'; go('smart'); break; }
      case 'savegroup': { const n = PH.draft.n.trim(); if (!n || PH.draft.ids.length < 2) { PH.draft.err = !n ? L('اكتب اسماً للمجموعة', 'Give the group a name') : L('اختر جهازين على الأقل', 'Choose at least two devices'); PH.top = true; break; } KEEP.groups.unshift({ id: 'g' + Date.now().toString(36), n: n.slice(0, 28), ids: PH.draft.ids }); KEEP.groups = KEEP.groups.slice(0, 20); save(); PH.smart = 'group'; go('smart'); break; }
      case 'delscene': KEEP.scenes = KEEP.scenes.filter(s => s.id !== a); KEEP.fav = KEEP.fav.filter(f => f !== a); save(); PH.sub.pop(); break;
      case 'delgroup': KEEP.groups = KEEP.groups.filter(s => s.id !== a); save(); PH.sub.pop(); break;
      case 'arm': arm(a, true); break;
      case 'sense': sense(a); return true;
      case 'stop': stopAlarm(); break;
      case 'invite': KEEP.members.push(String(100000 + Math.floor(Math.random() * 900000))); save(); break;
      case 'uninvite': KEEP.members.splice(+a, 1); save(); break;
      case 'link': KEEP.links[a] = !KEEP.links[a]; save(); break;
      case 'set': if (a === 'theme') ACT.theme(); else { KEEP[a] = !KEEP[a]; save(); if (a === 'sound' && KEEP.sound) beep(); } break;
      case 'reset': clearInterval(armT); clearInterval(alarmT); Object.assign(KEEP, { fav: ['welcome', 'away', 'movie', 'sleep'], autos: {}, scenes: [], groups: [], links: {}, notif: true, sound: false, members: [] }); save(); Object.assign(SEC, { mode: 'off', count: 0, alarm: null, msgs: [], unread: 0 }); PH.push = null; go('home'); break;
      default: return false;
    }
    x.panel(); return true;
  }
  const input = {
    apname: v => { PH.draft.n = v; },
    gcct: v => { const g = curGroup(); if (!g) return; gstate(g).ds.forEach(d => room(d.key, { [d.id.slice(2)]: { on: true, cct: +v, rgb: null } })); const t = document.getElementById('ph-cct'); if (t) t.textContent = v + 'K'; },
    gcur: v => { const g = curGroup(); if (!g) return; gstate(g).ds.forEach(d => room(d.key, { curtain: 100 - +v })); const t = document.getElementById('ph-gcur'); if (t) t.textContent = v + '%'; },
  };
  const dragGroup = v => { const g = curGroup(); if (!g) return false; gstate(g).ds.forEach(d => room(d.key, { [d.id.slice(2)]: { on: true, bri: v } })); return true; };
  Object.assign(PH, { tab: 'home', sub: [], smart: 'scene', draft: draft(), ran: null, push: null });
  return { view, overlay, act, input, event, note, dragGroup, alarmed: () => !!SEC.alarm, SEC, KEEP, SCENE_IDS: BUILT.map(s => s.id), AUTOS };
}
