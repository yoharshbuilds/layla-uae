'use strict';
/* =========================================================================
   Speed-to-lead for Dubai developers
   1. Read a developer or project page through the free r.jina.ai reader
      (no API key): projects, bedroom ranges, "From AED" prices, payment
      plan, handover, community.
   2. Qualify a new lead across voice and chat and capture a viewing.
   ========================================================================= */

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-US');
function aed(n) {
  if (n >= 1e6) return 'AED ' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e3) return 'AED ' + Math.round(n / 1e3) + 'K';
  return 'AED ' + Math.round(n);
}
function aedAr(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + ' مليون درهم';
  return fmt(n) + ' درهم';
}

let proj = null;

// ---------------------------------------------------------------- reading
const DEVELOPERS = {
  emaar: 'Emaar', sobharealty: 'Sobha Realty', damacproperties: 'DAMAC', damac: 'DAMAC', nakheel: 'Nakheel', meraas: 'Meraas',
  binghatti: 'Binghatti', ellingtonproperties: 'Ellington Properties', aldar: 'Aldar', danubeproperties: 'Danube Properties',
  azizidevelopments: 'Azizi Developments', omniyat: 'Omniyat', dubaiproperties: 'Dubai Properties', select: 'Select Group',
  samanadevelopers: 'Samana Developers', imtiaz: 'Imtiaz', deyaar: 'Deyaar', majidalfuttaim: 'Majid Al Futtaim', arada: 'Arada',
  shapoorjipallonji: 'Shapoorji Pallonji', reportage: 'Reportage Properties', tigerproperties: 'Tiger Properties', object1: 'Object 1',
};
const COMMUNITIES = ['Dubai Hills Estate', 'Downtown Dubai', 'Business Bay', 'Dubai Marina', 'Dubai Creek Harbour', 'Palm Jumeirah', 'Emaar Beachfront',
  'Jumeirah Village Circle', 'JVC', 'Jumeirah Lake Towers', 'JLT', 'Mohammed Bin Rashid City', 'MBR City', 'Sobha Hartland', 'Meydan', 'Dubai South',
  'Arabian Ranches', 'The Valley', 'Damac Hills', 'Damac Lagoons', 'Al Furjan', 'Town Square', 'Dubai Islands', 'Al Barsha', 'Arjan', 'Jumeirah Golf Estates',
  'Expo City', 'Dubai Harbour', 'Bluewaters', 'Tilal Al Ghaf', 'The Oasis', 'Dubailand', 'Motor City', 'Sports City', 'Dubai Production City',
  'Saadiyat Island', 'Yas Island', 'Al Reem Island', 'Ras Al Khaimah', 'Al Marjan Island'];

async function reader(url) {
  const res = await fetch('https://r.jina.ai/' + url, { signal: AbortSignal.timeout(25000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('reader ' + res.status);
  const j = await res.json();
  return j.data || {};
}

function cleanLine(l) {
  return l.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`]/g, '').trim();
}
const money = s => {
  const m = s.match(/(?:AED|Dhs?\.?)\s?([\d,]+(?:\.\d+)?)\s*(M|Mn|million|K)?\b/i);
  if (!m) return null;
  let v = parseFloat(m[1].replace(/,/g, ''));
  if (m[2]) v *= /k/i.test(m[2]) ? 1e3 : 1e6;
  return v >= 250000 && v <= 2e8 ? v : null;
};
function bedRange(s) {
  if (/\bstudios?\b/i.test(s) && !/\d\s*(?:–|-|to)?\s*\d?\s*bed/i.test(s)) return { beds: 'Studios', bedMin: 0, bedMax: 0 };
  const m = s.match(/\b(studio|\d)\s*(?:–|-|to)\s*(\d)\s*(?:bed|br)/i) || s.match(/\b(\d)\s*(?:bed|br)/i);
  if (!m) return null;
  const a = /studio/i.test(m[1]) ? 0 : +m[1], b = m[2] ? +m[2] : a;
  return { beds: cleanLine(s).slice(0, 30), bedMin: a, bedMax: b };
}

function parseListings(md) {
  const raw = md.split('\n').map(l => l.trim()).filter(Boolean);
  const out = [];
  let name = null, img = null, beds = null;
  for (const r of raw) {
    const im = r.match(/!\[[^\]]*\]\(([^)\s]+)/);
    if (im) img = im[1];
    const h = r.match(/^#{2,4}\s+(.+)/);
    if (h) { name = cleanLine(h[1]); beds = null; continue; }
    const br = bedRange(r);
    if (br && cleanLine(r).length < 40) { beds = br; continue; }
    const price = money(r);
    if (price && name && name.length < 60 && !out.some(o => o.name === name)) {
      out.push({ name, price, image: img, ...(beds || { beds: '', bedMin: null, bedMax: null }) });
      name = null; beds = null;
    }
  }
  return out.some(o => o.bedMin !== null) ? out.filter(o => o.bedMin !== null) : out;
}

function parsePage(md, title, url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const key = host.split('.')[0].toLowerCase();
  const developer = DEVELOPERS[key] || key.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const text = md.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  const flat = text.replace(/\s+/g, ' ');
  let project = (title || '').split(/\s[|–—:·-]\s/).map(s => s.trim()).filter(Boolean)
    .find(p => !new RegExp(developer, 'i').test(p) && p.split(' ').length <= 6) || (title || '').split(/\s[|–—-]\s/)[0] || developer;
  const listings = parseListings(md).slice(0, 12);
  const community = COMMUNITIES.find(c => new RegExp('\\b' + c.replace(/ /g, '\\s+') + '\\b', 'i').test(project))
    || COMMUNITIES.find(c => new RegExp('\\b' + c.replace(/ /g, '\\s+') + '\\b', 'i').test(flat)) || null;
  const planCtx = flat.match(/payment plan[^.]{0,80}/i);
  let plan = null;
  if (planCtx) { const m = planCtx[0].match(/\b(\d{2})\s?\/\s?(\d{2})\b/); if (m && +m[1] + +m[2] === 100) plan = `${m[1]}/${m[2]}`; }
  if (!plan) { const m = flat.match(/\b(\d{2})\s?\/\s?(\d{2})\s*(?:payment plan|post[- ]handover)/i); if (m && +m[1] + +m[2] === 100) plan = `${m[1]}/${m[2]}`; }
  if (plan && /post[- ]handover/i.test(flat)) plan += ' post-handover';
  const ho = flat.match(/(?:handover|completion|ready by)[^.]{0,30}?\b(Q[1-4]\s?20\d{2}|20[2-3]\d)\b/i);
  let fromPrice = listings.length ? Math.min(...listings.map(l => l.price)) : null;
  if (!fromPrice) {
    const all = [...flat.matchAll(/(?:AED|Dhs?\.?)\s?[\d,]+(?:\.\d+)?\s*(?:M|Mn|million|K)?/gi)].map(m => money(m[0])).filter(Boolean);
    if (all.length) fromPrice = Math.min(...all);
  }
  if (!listings.length && fromPrice) {
    const br = bedRange(flat.match(/\b(?:studio|\d)\s*(?:–|-|to)\s*\d\s*bed\w*/i)?.[0] || flat.match(/\b\d\s*bed\w*/i)?.[0] || '');
    listings.push({ name: project, price: fromPrice, image: null, ...(br || { beds: '', bedMin: null, bedMax: null }) });
  }
  return {
    developer, project, domain: host, community, source: 'page', plan,
    handover: ho ? ho[1].replace(/Q([1-4])(20)/, 'Q$1 $2') : null,
    goldenVisa: /golden visa/i.test(flat), listings,
  };
}

async function readProject(raw) {
  let s = raw.trim();
  if (!s) throw new Error('empty');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  const url = new URL(s).href;
  const target = new URL(url);
  if (!/^https?:$/.test(target.protocol) || target.username || target.password) throw Error('invalid');
  const d = await reader(url);
  if (!d.content) throw new Error('unreadable');
  const p = parsePage(d.content, d.title, url);
  if (!p.listings.length) throw new Error('no prices');
  return p;
}

// ---------------------------------------------------------------- project UI
function median(a) { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }
function fromPrice() { return Math.min(...proj.listings.map(l => l.price)); }

function renderProject(scroll = true) {
  $('#currentProject').textContent = proj.project;
  $('#storeName').textContent = proj.project;
  $('#storeDomain').textContent = `${proj.developer} · ${proj.domain}`;
  $('#storeSource').textContent = { page: 'Read from the live page', sample: 'Sample project (fictional)' }[proj.source];
  const facts = [
    [`${proj.listings.length} ${proj.listings.length === 1 ? 'project' : 'projects'} with prices`, true],
    [`From ${aed(fromPrice())}`, true],
    [proj.community ? proj.community : 'Community not found', !!proj.community],
    [proj.plan ? `${proj.plan} payment plan` : 'Payment plan not found', !!proj.plan],
    [proj.handover ? `Handover ${proj.handover}` : 'Handover date not found', !!proj.handover],
  ];
  $('#storeFacts').innerHTML = facts.map(([t, ok]) => `<li class="${ok ? 'ok' : 'unk'}">${esc(t)}</li>`).join('');
  $('#products').innerHTML = proj.listings.map(p => `
    <div class="product">
      <span class="pt">${esc(p.name)}</span><span class="pb small">${esc(p.beds || '')}</span><span class="pp">From ${aed(p.price)}</span>
    </div>`).join('');
  renderRules();
  resetCall();
  refreshChannel();
  if (scroll) $('#storeSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function dubaiHour() {
  const s = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  return { label: s, h: parseInt(s, 10) };
}
function renderRules() {
  const { label, h } = dubaiHour();
  const open = h >= 9 && h < 18;
  $('#rules').innerHTML = `<span><span class="dot ${open ? '' : 'off'}"></span>Dubai · ${label} GST</span> Browser practice available anytime · No registry check performed`;
}

function setStatus(msg) { $('#status').textContent = msg; }
async function load(raw) {
  if ($('#goBtn').disabled) return;
  document.querySelectorAll('.examples button, #goBtn').forEach(b => b.disabled = true);
  setStatus('Reading the page…');
  try {
    proj = await readProject(raw);
    setStatus(`Built an agent for ${proj.project} (${proj.developer}).`);
    renderProject();
  } catch (err) {
    setStatus(err.message === 'no prices'
      ? "Read the page but found no AED prices. Try a community or project page that lists prices, or a sample."
      : "Couldn't read that page, maybe a typo or the site blocks readers. Try a sample instead.");
  } finally { document.querySelectorAll('.examples button, #goBtn').forEach(b => b.disabled = false); }
}
$('#urlForm').addEventListener('submit', e => { e.preventDefault(); if ($('#url').value.trim()) load($('#url').value); else setStatus('Paste a page URL first, or try a sample.'); });
$('#tryEmaar').addEventListener('click', () => { $('#url').value = 'https://www.emaar.com/en/our-communities/dubai-hills-estate'; load($('#url').value); });
document.querySelectorAll('[data-sample]').forEach(b => b.addEventListener('click', () => {
  proj = structuredClone(window.SAMPLE_PROJECTS[+b.dataset.sample]);
  setStatus(`Loaded sample: ${proj.project}.`);
  renderProject();
}));

// ---------------------------------------------------------------- intents
const RX = {
  human: /\b(human|agent|person|someone|manager|advisor|adviser|real person)\b|موظف|شخص|مسؤول|مندوب|مستشار/i,
  busy: /\b(busy|later|call (me )?back|not now|driving|meeting)\b|مشغول|بعدين|لاحقا|لاحقاً|اتصل.*بعد|سايق/i,
  notint: /\b(not interested|no interest|stop calling|don'?t call|remove me|wrong number)\b|مو مهتم|غير مهتم|مش مهتم|لا تتصل/i,
  yes: /\b(yes|yeah|yep|yup|sure|ok(ay)?|go ahead|fine|please|correct|right|send( it)?|sounds good)\b|نعم|ايوه|أيوه|ايه|إيه|تمام|اكيد|أكيد|موافق|طيب|ماشي|ارسل|أرسل|يناسبني|تفضل/i,
  no: /\b(no|nope|nah|not)\b|^\s*لا\b|لا شكرا|ما ابي|ما أبي|ما ابغى/i,
  invest: /\b(invest\w*|rental|rent (it )?out|roi|yield|return|flip)\b|استثمار|استثماري|ايجار|إيجار|تأجير/i,
  live: /\b(live|living|family|myself|end[- ]user|move in|home|own use)\b|سكن|أسكن|اسكن|العائلة|عائلتي|عيلتي/i,
  cash: /\b(cash|outright|full payment)\b|كاش|نقد|نقدا|نقداً/i,
  mortgage: /\b(mortgage|loan|bank|financ\w*)\b|تمويل|قرض|بنك|رهن/i,
  gallery: /\b(visit|gallery|office|in person|come|show ?room|site)\b|زيارة|ازور|أزور|المعرض|مركز المبيعات|المكتب/i,
  video: /\b(video|zoom|online|virtual|teams|whatsapp call)\b|فيديو|اونلاين|أونلاين|زوم/i,
  paid: /\b(already paid|paid|transferred|sent the money)\b|دفعت|سددت|حولت|حوّلت/i,
  extension: /\b(more time|extension|extend|delay|next month|few (more )?days|can'?t pay (now|yet))\b|تمديد|مهلة|وقت إضافي|وقت اضافي|الشهر الجاي/i,
  dispute: /\b(dispute|wrong amount|not correct|complain\w*|lawyer)\b|شكوى|المبلغ غلط|خطأ/i,
  self: /\b(myself|me|i will|i'?ll (come|attend|be there)|personally)\b|بنفسي|أنا|انا بحضر|بحضر/i,
  rep: /\b(representative|poa|power of attorney|agent will|my (brother|wife|husband|lawyer|friend))\b|وكيل|وكالة|مندوب|أخوي|زوجتي/i,
  // questions
  qPlan: /\b(payment plan|plan|instal?ments?|post[- ]handover)\b|خطة الدفع|الدفعات|أقساط|اقساط/i,
  qHandover: /\b(handover|completion|ready|when (is it|will it be) (ready|done)|delivery date)\b|التسليم|الاستلام|متى يخلص|جاهز/i,
  qVisa: /\b(golden visa|visa|residency)\b|الإقامة الذهبية|الاقامة الذهبية|الفيزا|الإقامة|اقامة/i,
  qFees: /\b(service charges?|fees|dld|4 ?%|registration)\b|رسوم|رسوم الخدمة|التسجيل/i,
  qPrice: /\b(price|how much|cost|starting|cheapest)\b|السعر|كم سعر|بكم|الأسعار/i,
  qWhere: /\b(where|location|located|area|community|metro)\b|وين|أين|الموقع|المنطقة/i,
};
const DAYS_EN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAYS_AR_RX = [/الأحد|الاحد/, /الاثنين|الإثنين/, /الثلاثاء/, /الأربعاء|الاربعاء/, /الخميس/, /الجمعة|الجمعه/, /السبت/];

function parseUnit(t) {
  if (/\bstudio\b|استوديو|ستوديو/i.test(t)) return 0;
  if (/\b(villa)\b|فيلا|فله/i.test(t)) return 4;
  if (/\btown ?house\b|تاون/i.test(t)) return 3;
  const count=t.match(/([1-6])\s*غرف/);
  if(count)return +count[1];
  if (/غرفتين/.test(t)) return 2;
  const ar = [[/خمس/, 5], [/أربع|اربع/, 4], [/ثلاث|تلات/, 3]].find(([r]) => r.test(t));
  if (ar && /غرف/.test(t)) return ar[1];
  if (/غرفة|غرفه/.test(t)) return 1;
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const m = t.match(/\b([1-6]|one|two|three|four|five)\s*-?\s*(?:br|bed|bedroom|bhk)/i);
  if (m) return words[m[1].toLowerCase()] || +m[1];
  return null;
}
function parseBudget(t) {
  if (/مليونين/.test(t)) return 2e6 + (/ونص|ونصف/.test(t) ? 5e5 : 0);
  if (/مليون ونص|مليون ونصف/.test(t)) return 1.5e6;
  let m = t.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(m\b|mn\b|mil\w*|ملايين|مليون)/i);
  if (m) return parseFloat(m[1]) * 1e6;
  if (/\bmillion and a half\b|one and a half million/i.test(t)) return 1.5e6;
  if (/\b(a|one) million\b|^\s*مليون\s*$/i.test(t)) return 1e6;
  if (/\btwo million\b/i.test(t)) return 2e6;
  if (/\bthree million\b/i.test(t)) return 3e6;
  m = t.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(k\b|thousand|ألف|الف)/i);
  if (m) return parseFloat(m[1]) * 1e3;
  m = t.replace(/,/g, '').match(/\b(\d{6,9})\b/);
  if (m) return +m[1];
  return null;
}
function parseSlot(t) {
  let day = null;
  const di = DAYS_EN.findIndex(d => new RegExp('\\b' + d + '\\b', 'i').test(t));
  const dai = DAYS_AR_RX.findIndex(r => r.test(t));
  if (di >= 0) day = di; else if (dai >= 0) day = dai;
  const tomorrow = /\btomorrow\b|بكرة|بكره|غدا|غداً|باكر/i.test(t);
  const today = /\btoday\b|اليوم/i.test(t);
  const weekend = /\bweekend\b|الويكند|نهاية الأسبوع|نهاية الاسبوع/i.test(t);
  const weekday = /\bweekdays?\b|أيام الأسبوع|ايام الاسبوع|وسط الأسبوع/i.test(t);
  const hm = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  const morning = /\bmorning\b|الصبح|الصباح|صباحا|صباحاً/i.test(t), evening = /\b(evening|afternoon)\b|العصر|المساء|مساء|بعد الظهر/i.test(t);
  if (day === null && !tomorrow && !today && !weekend && !weekday && !hm && !morning && !evening) return null;
  return { day, tomorrow, today, weekend, weekday, hour: hm ? +hm[1] + (/pm/i.test(hm[3] || '') && +hm[1] < 12 ? 12 : 0) : null, min: hm && hm[2] ? hm[2] : '00', morning, evening };
}
function slotText(s) {
  let h = s.hour;
  if (h === null) h = s.evening ? 16 : 11;
  if (h < 9 && !s.morning) h += 12;       // "at 4" means 4pm
  if (h < 9) h = 9; if (h > 18) h = 18;    // keep inside gallery hours
  const hh = `${h > 12 ? h - 12 : h}:${s.min} ${h >= 12 ? 'pm' : 'am'}`;
  const hhAr = `الساعة ${h > 12 ? h - 12 : h}${s.min !== '00' ? ':' + s.min : ''} ${h >= 12 ? 'مساءً' : 'صباحًا'}`;
  const dEn = s.day !== null ? DAYS_EN[s.day][0].toUpperCase() + DAYS_EN[s.day].slice(1) : s.today ? 'today' : s.weekend ? 'Saturday' : s.weekday ? 'Monday' : 'tomorrow';
  const dAr = s.day !== null ? DAYS_AR[s.day] : s.today ? 'اليوم' : s.weekend ? 'السبت' : s.weekday ? 'الاثنين' : 'بكرة';
  return L(`${dEn} at ${hh}`, `${dAr} ${hhAr}`);
}

// ---------------------------------------------------------------- call engine
let call = null;
const L = (en, ar) => (call && call.lang === 'ar' ? ar : en);
const ADVISORS = { en: 'Daniel', ar: 'Omar' };      // CRM owner ids
const ADVISOR_SAY = { en: 'Daniel', ar: 'عمر' };    // how the agent says the name
const UNIT_NO = '1204';

function unitName(n) {
  if (n === 0) return L('a studio', 'استوديو');
  if (n === 4 && call.f.unit_raw && /villa|فيلا/i.test(call.f.unit_raw)) return L('a villa', 'فيلا');
  return L(`a ${n}-bedroom`, n === 1 ? 'غرفة وصالة' : n === 2 ? 'غرفتين وصالة' : `${n} غرف`);
}

function newPayload(scn) {
  const l = proj.listings[0];
  return {
    simulation: true, event: 'call.started',
    call_id: 'demo_' + Math.random().toString(36).slice(2, 10),
    developer: proj.developer,
    project: proj.project,
    use_case: { lead: 'new_enquiry_callback', inst: 'instalment_reminder', handover: 'handover_booking' }[scn],
    contact: { name: call.name, language: call.lang === 'ar' ? 'arabic' : 'english', source: scn === 'lead' ? $('#leadSrc').value : 'existing_buyer' },
    compliance: { basis: scn === 'lead' ? 'customer_enquiry' : 'existing_contract', calling_window: '09:00-18:00 GST', dncr_check: 'required_before_dial', dubai_time_at_call: dubaiHour().label },
    outcome: 'in_progress',
    qualification: scn === 'lead' ? {} : undefined,
    actions: [],
    crm_updates: [],
    duration_sec: 0,
    unit: scn === 'lead' ? undefined : { number: UNIT_NO, building: l.name, price_aed: l.price },
  };
}
function crm(t) { if (!call.p.crm_updates.includes(t)) call.p.crm_updates.push(t); }
function act(t) { if (!call.p.actions.includes(t)) call.p.actions.push(t); }
function finish(outcome, line) { call.p.outcome = outcome; return { say: line, next: null, chips: [] }; }
function escalate(who) {
  act('request_advisor');
  crm('owner=' + ADVISORS[call.lang]);
  return finish('transferred', L("I’ve prepared your conversation summary for a sales advisor, including the preferences you shared.", "جهزت ملخص طلبك وتفضيلاتك لمستشار المبيعات."));
}
function unclear(state, soft) {
  call.misses = (call.misses || 0) + 1;
  if (soft && call.misses >= 2) return null;              // qualification: accept and move on
  if (call.misses >= 3) return escalate();
  return { say: L("Sorry, I didn't catch that. Could you say it again?", 'عذرًا، ما سمعتك زين. ممكن تعيد؟'), next: state, chips: call.lastChips };
}
function answerQuestion(t) {
  if (RX.qVisa.test(t)) return L("Please confirm eligibility with the immigration authority.", "يرجى التأكد من شروط الأهلية مع جهة الإقامة المختصة.");
  if (RX.qPlan.test(t)) return proj.plan ? L(`The payment plan is ${proj.plan}.`, `خطة الدفع ${proj.plan}.`) : L("I'll WhatsApp you the payment plan for the unit type you like.", 'برسل لك خطة الدفع على الواتساب حسب نوع الوحدة اللي تعجبك.');
  if (RX.qHandover.test(t)) return proj.handover ? L(`Handover is expected in ${proj.handover}.`, `التسليم المتوقع في ${proj.handover}.`) : L("I'll send you the expected handover date on WhatsApp.", 'برسل لك موعد التسليم المتوقع على الواتساب.');
  if (RX.qFees.test(t)) return L('Fees need confirmation from the developer.', 'الرسوم تحتاج تأكيد من المطور.');
  if (RX.qPrice.test(t)) return L(`Prices start from ${aed(fromPrice())}.`, `الأسعار تبدأ من ${aedAr(fromPrice())}.`);
  if (RX.qWhere.test(t)) return proj.community ? L(`It's in ${proj.community}, Dubai. I'll WhatsApp you the location pin.`, `المشروع في ${proj.community} في دبي، وبرسل لك اللوكيشن على الواتساب.`) : L("I'll WhatsApp you the location pin.", 'برسل لك اللوكيشن على الواتساب.');
  return null;
}

// ---- new enquiry callback
const Q = {
  purpose: () => ({ say: L('Are you buying to live in, or as an investment?', 'الشراء للسكن أو للاستثمار؟'), next: 'purpose', chips: [L('To live in', 'للسكن'), L('Investment', 'للاستثمار'), L('Is it eligible for the Golden Visa?', 'هل يؤهل للإقامة الذهبية؟')] }),
  unit: () => ({ say: L('Which unit type are you looking for: a studio, one, two or three bedrooms, or a villa?', 'أي نوع وحدة تدور؟ استوديو، غرفة، غرفتين، ثلاث غرف أو فيلا؟'), next: 'unit', chips: [L('Studio', 'استوديو'), L('1 bedroom', 'غرفة وصالة'), L('2 bedrooms', 'غرفتين'), L('3 bedrooms', 'ثلاث غرف')] }),
  budget: () => ({ say: L('And roughly what budget are you working with?', 'وكم الميزانية تقريبًا؟'), next: 'budget', chips: [L('Around 1.5 million', 'حوالي مليون ونص'), L('2 to 3 million', 'مليونين إلى ثلاثة'), L('Under 800K', 'أقل من 800 ألف')] }),
  finance: () => ({ say: L('Will you be paying cash, or with a mortgage?', 'الدفع بيكون كاش أو عن طريق تمويل عقاري؟'), next: 'finance', chips: [L('Cash', 'كاش'), L('Mortgage', 'تمويل'), L('Not sure yet', 'ما قررت')] }),
};
function reask(state) { return Q[state] ? Q[state]() : null; }

function recommend() {
  const want = call.f.unit, budget = call.f.budget;
  let pool = proj.listings.filter(l => want === null || want === undefined || l.bedMin === null || (l.bedMin <= want && want <= l.bedMax));
  if (!pool.length) {
    delete call.f.pick; delete call.p.qualification.recommended;
    call.p.qualification.budget_fit = 'no_matching_layout';
    return {say:L("That layout isn't listed. Would you like an advisor to check alternatives by video?", "هذه الوحدة غير مدرجة. تفضل مكالمة فيديو مع مستشار؟"),next:'visit',chips:[L('Video call','مكالمة فيديو'),L('Just send details','أرسل لي التفاصيل')]};
  }
  const fits = budget ? pool.filter(l => l.price <= budget) : pool;
  const pick = (fits.length ? fits : pool).slice().sort((a, b) => a.price - b.price)[0];
  call.f.pick = pick;
  call.p.qualification.recommended = { project: pick.name, from_aed: pick.price };
  const over = budget && pick.price > budget;
  call.p.qualification.budget_fit = budget ? (over ? 'below_entry_price' : 'within_starting_price_range') : 'unknown';
  const unit = want !== null && want !== undefined ? unitName(want) : L('a unit', 'وحدة');
  const planBit = proj.plan ? L(` with a ${proj.plan} payment plan`, ` بخطة دفع ${proj.plan}`) : '';
  const hoBit = proj.handover ? L(`, handover ${proj.handover}`, `، والتسليم ${proj.handover}`) : '';
  const larger = want !== null && want !== undefined && pick.bedMin !== null && want > pick.bedMin;
  const fromBit = larger
    ? L(` (that's the entry price, not a confirmed ${want}-bedroom quote)`, ` (هذا سعر البداية فقط، وسعر الوحدة يحتاج تأكيد)`)
    : '';
  const lead = over
    ? L(`Thanks. To be upfront, ${pick.name} starts from ${aed(pick.price)}, a little above that budget${planBit ? ', but the' + planBit.replace(' with a', '') + ' spreads the payments' : ''}.`,
      `شكرًا. بصراحة، ${pick.name} يبدأ من ${aedAr(pick.price)}، أعلى شوي من الميزانية${proj.plan ? '، بس خطة الدفع ' + proj.plan + ' توزع المبلغ' : ''}.`)
    : L(`Great. For ${unit}, ${pick.name} starts from ${aed(pick.price)}${fromBit}${planBit}${hoBit}.`,
      `ممتاز. لـ${unit}، ${pick.name} يبدأ من ${aedAr(pick.price)}${fromBit}${planBit}${hoBit}.`);
  return { say: lead + ' ' + L('Would you like to visit the sales gallery, or do a video walkthrough with an advisor?', 'تحب تزور مركز المبيعات، أو نسوي جولة فيديو مع مستشار؟'), next: 'visit',
    chips: [L('Visit the gallery', 'زيارة المعرض'), L('Video call', 'مكالمة فيديو'), L('Just send me details', 'بس أرسل لي التفاصيل')] };
}

const FLOWS = {
  lead: {
    start() {
      const src = $('#leadSrc').value;
      const srcAr = { 'Property Finder': 'بروبرتي فايندر', Bayut: 'بيوت', 'Meta ad': 'إعلان إنستغرام', 'website form': 'موقعنا' }[src];
      return { say: L(`Hi ${call.name}, I’m Layla, the AI assistant at ${proj.developer}. You just enquired about ${proj.project} on ${src}. Is now a good time for two minutes?`,
        `مرحبا ${call.name}، معك ليلى، المساعدة الذكية من ${proj.developer}. تواصلت معنا قبل شوي بخصوص ${proj.project} عن طريق ${srcAr}. يناسبك نتكلم دقيقتين؟`),
        next: 'time', chips: [L('Yes, go ahead', 'إيه تفضل'), L("I'm busy, call me later", 'مشغول، اتصل بعدين'), L('Not interested', 'مو مهتم')] };
    },
    time(t) {
      if (RX.human.test(t)) return escalate();
      if (RX.notint.test(t)) return askWhyNot();
      if (RX.busy.test(t)) return { say: L('No problem. When is a better time to call?', 'ولا يهمك. متى يناسبك أتصل؟'), next: 'callback', chips: [L('Tomorrow at 10am', 'بكرة الساعة 10 الصبح'), L('Sunday evening', 'الأحد العصر')] };
      const q = answerQuestion(t); if (q) return { say: q + ' ' + L('Shall I ask you a couple of quick questions to find the right unit?', 'أسألك كم سؤال سريع عشان نلقى الوحدة المناسبة؟'), next: 'time', chips: [L('Sure', 'أكيد')] };
      if (RX.no.test(t)) return askWhyNot();
      if (RX.yes.test(t)) { crm('status=contacted'); call.state='purpose'; return nextQuestion(); }
      return unclear('time');
    },
    callback(t) {
      const s = parseSlot(t);
      if(!s)return unclear('callback');
      const when = slotText(s);
      call.p.qualification.callback_at = when;
      act('callback_scheduled'); crm('status=callback_requested');
      return finish('callback_booked', L(`I’ve noted your callback request for ${when}. Thank you!`, `تمام، بتصل فيك ${when}. شكرًا لك!`));
    },
    purpose(t) {
      if (RX.human.test(t)) return escalate();
      const q = answerQuestion(t); if (q) return { ...Q.purpose(), say: q + ' ' + Q.purpose().say };
      const inv = RX.invest.test(t), live = RX.live.test(t);
      if (inv || live || /\bboth\b|الاثنين|كلهم/i.test(t)) {
        call.p.qualification.purpose = inv && live || /\bboth\b|الاثنين|كلهم/i.test(t) ? 'both' : inv ? 'investment' : 'end_user';
        call.misses = 0; return Q.unit();
      }
      return unclear('purpose', true) || (call.p.qualification.purpose = 'unclear: ' + t, call.misses = 0, Q.unit());
    },
    unit(t) {
      if (RX.human.test(t)) return escalate();
      const u = parseUnit(t);
      if (u !== null) { call.f.unit = u; call.f.unit_raw = t; call.p.qualification.unit_type = u === 0 ? 'studio' : /villa|فيلا/i.test(t) ? 'villa' : /town|تاون/i.test(t) ? 'townhouse' : `${u}BR`; call.misses = 0; return Q.budget(); }
      const q = answerQuestion(t); if (q) return { ...Q.unit(), say: q + ' ' + Q.unit().say };
      return unclear('unit', true) || (call.p.qualification.unit_type = 'unclear: ' + t, call.misses = 0, Q.budget());
    },
    budget(t) {
      if (RX.human.test(t)) return escalate();
      let b = parseBudget(t);
      if (/\b(under|below|less than|max(imum)?|up to)\b|أقل من|اقل من|حد أقصى/i.test(t) && b) b = b; // a ceiling is still the budget
      if (/\b(\d+(?:\.\d+)?)\s*(?:to|-|–)\s*(\d+(?:\.\d+)?)\s*(m|mn|mil)/i.test(t)) { const m = t.match(/(\d+(?:\.\d+)?)\s*(?:to|-|–)\s*(\d+(?:\.\d+)?)/); b = parseFloat(m[2]) * 1e6; }
      if (/مليونين إلى ثلاثة|مليونين الى ثلاث/.test(t)) b = 3e6;
      if (b) { call.f.budget = b; call.p.qualification.budget_aed = Math.round(b); call.misses = 0; return Q.finance(); }
      const q = answerQuestion(t); if (q) return { ...Q.budget(), say: q + ' ' + Q.budget().say };
      return unclear('budget', true) || (call.p.qualification.budget_aed = 'not_shared', call.misses = 0, Q.finance());
    },
    finance(t) {
      if (RX.human.test(t)) return escalate();
      const q = answerQuestion(t); if (q) return { ...Q.finance(), say: q + ' ' + Q.finance().say };
      call.p.qualification.finance = RX.cash.test(t) ? 'cash' : RX.mortgage.test(t) ? 'mortgage' : 'undecided';
      call.misses = 0;
      return recommend();
    },
    visit(t) {
      if (RX.human.test(t)) return escalate();
      const q = answerQuestion(t); if (q) return { say: q + ' ' + L('Would you like to visit the sales gallery, or do a video call?', 'تحب تزور مركز المبيعات، أو مكالمة فيديو؟'), next: 'visit', chips: [L('Visit the gallery', 'زيارة المعرض'), L('Video call', 'مكالمة فيديو')] };
      if (RX.no.test(t))return finish('qualified_nurture',L("No problem. Thank you for your time.","شكرًا لوقتك."));
      return unclear('visit');
    },
    slot(){return unclear('slot');},
    followup(){return {say:L('Would you like project details or help with a viewing?', 'تحب تفاصيل المشروع أو مساعدة في موعد؟'),next:'followup',chips:followups()};},
    whynot(t) {
      const r = RX.qPrice.test(t) || /expensive|budget|غالي|ميزانية/i.test(t) ? 'price' : /bought|already|اشتريت/i.test(t) ? 'already_bought' : /just (looking|browsing)|بس أشوف|اتفرج/i.test(t) ? 'browsing' : /wrong|didn'?t|ما سجلت|غلط/i.test(t) ? 'did_not_enquire' : 'other';
      call.p.qualification.not_interested_reason = r;
      call.p.lead_score = 'cold';
      crm('status=closed_lost'); crm(r === 'did_not_enquire' ? 'add_to_internal_do_not_call' : 'suppress_project_calls');
      return finish('not_interested', L("Thanks for telling me. We won't call you about this project again.", 'شكرًا إنك وضحت. ما راح نتصل فيك بخصوص هذا المشروع مرة ثانية.'));
    },
  },

};
function askWhyNot() { return { say:L("Understood. May I ask why?", "ممكن أعرف السبب؟"),next:'whynot',chips:[L('Too expensive','غالي'),L('Already bought elsewhere','اشتريت من مكان ثاني')] }; }

const synth = window.speechSynthesis;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, timerId = null, recActive = false;

function voiceFor(lang) {
  if (!synth) return null;
  const vs = synth.getVoices();
  if (lang === 'ar') return vs.find(v => v.lang === 'ar-AE') || vs.find(v => v.lang === 'ar-SA') || vs.find(v => /^ar/.test(v.lang)) || null;
  return vs.find(v => v.lang === 'en-GB' && /female|google|serena|kate|martha/i.test(v.name)) || vs.find(v => v.lang === 'en-GB') || vs.find(v => /^en/.test(v.lang)) || null;
}
if (synth) synth.onvoiceschanged = () => { };

function speakable(text,lang) {
  if(lang==='ar')return text.replace(/AED ([\d.]+)M/g,'$1 مليون درهم').replace(/AED ([\d.]+)K/g,'$1 ألف درهم');

  return text
    .replace(/AED ([\d.]+)M/g, '$1 million dirhams').replace(/AED (\d+)K/g, '$1 thousand dirhams')
    .replace(/\bQ([1-4]) (20\d\d)/g, (m, q, y) => ['first', 'second', 'third', 'fourth'][q - 1] + ' quarter of ' + y);
}
function browserSpeech(text, lang) {
  return new Promise(resolve => {
    if (!synth) return resolve();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text,lang));
    const v = voiceFor(lang);
    u.lang = lang === 'ar' ? 'ar-AE' : 'en-GB';
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = 1.0;
    cancelPlay=()=>resolve(false);
    u.onend = () => resolve(true); u.onerror = () => resolve(false);
    synth.speak(u);
  });
}

function bubble(who, text) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.dir = 'auto';
  if (/[؀-ۿ]/.test(text)) d.dir = 'rtl';
  d.innerHTML = `<span class="who">${who === 'agent' ? L('Layla (agent)', 'ليلى (الوكيل)') : esc(call.name)}</span>${esc(text)}`;
  if (!restoring) call.p.timeline.push({channel,speaker:who,text,at:new Date().toISOString()});
  d.dataset.channel = channel;
  d.querySelector('.who').dataset.medium = '· '+({voice:'Call',chat:'Web chat',wa:'WhatsApp'})[channel];
  $('#transcript').appendChild(d);
  $('#transcript').scrollTop = $('#transcript').scrollHeight;
}
function renderChips(chips) {
  if (call?.state && chips.length && !call.p.brochure && call.state !== 'whynot') chips = [...new Set([...chips,L('WhatsApp me the brochure','أرسل البروشور على الواتساب')])];
  call.lastChips = chips;
  $('#chips').innerHTML = (chips || []).map(c => `<button class="chip" type="button" dir="auto">${esc(c)}</button>`).join('');
  $('#chips').querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => userSays(b.textContent)));
}

const LABELS = {
  in_progress: ['In progress', ''], appointment_booked: ['Viewing booked · Demo', 'good'], qualified_nurture: ['Qualified lead', 'good'],
  callback_booked: ['Callback requested', 'neutral'], not_interested: ['Not interested: suppressed', 'warn'], transferred: ['Advisor requested', 'neutral'],
  payment_link_sent: ['Payment link sent', 'good'], paid_pending_match: ['Paid: finance to match', 'good'], extension_requested: ['Extension request logged', 'warn'],
  handover_booked: ['Handover booked', 'good'], customer_hung_up: ['Customer hung up', 'warn'],
};
function renderPayload() {
  updateSummary();
  renderInbox();
  savePractice();
  if (!call) { $('#payload').textContent = '{ "status": "waiting for call" }'; $('#tags').innerHTML = ''; return; }
  const p = JSON.parse(JSON.stringify(call.p));
  if (p.qualification && !Object.keys(p.qualification).length) delete p.qualification;
  $('#payload').textContent = JSON.stringify(p, null, 2);
  const [label, kind] = LABELS[p.outcome] || [p.outcome, 'neutral'];
  $('#tags').innerHTML = `<span class="tag ${kind}">${esc(label)}</span>` + p.crm_updates.map(t => `<span class="tag">${esc(t)}</span>`).join('');
}

async function agentTurn(r,medium=channel) {
  const active = call, turn = ++call.turn;
  // Keep action acknowledgements and calendar results deterministic.
  if (!r.guided && $('#useAI').checked && r.next && !active.busy && turn>1 && !['slot','confirmCancel','followup'].includes(r.next)
      && !/brochure|WhatsApp|بروشور|واتساب/i.test(r.say)) {
    const original=r.say;
    active.writing=true;
    replyRequest=new AbortController();
    active.state=r.next;
    active.prompt=original;
    renderChips(r.chips);
    renderPayload();
    $('#modeHint').textContent=L('Layla is replying…','ليلى تكتب…');
    try{
      const data=await api('reply',{channel:medium,lang:active.lang,project:proj.project,community:proj.community,
        listings:proj.listings.slice(0,10).map(({name,beds,price})=>({name,beds,from_aed:price})),
        payment_plan:proj.plan,handover:proj.handover,profile:active.p.qualification,
        history:active.p.timeline.slice(-16).map(({speaker,text,channel})=>({speaker,text,channel})),draft:original},replyRequest.signal,medium==='voice'?1100:2500);
      if(call!==active || active.turn!==turn || !active.state)return;
      r={...r,say:data.text};$('#modeHint').textContent=data.provider+' · '+medium;
    }catch{
      if(call!==active||active.turn!==turn||!active.state)return;
      $('#modeHint').textContent='Using the guided response. AI unavailable or reply did not pass checks.';
    }finally{if(active.turn===turn)active.writing=false;}
  }
  call.state = r.next;
  if (r.next) call.prompt = r.say;
  const selected=channel;
  channel=medium;
  bubble('agent', r.say);
  channel=selected;
  renderChips(r.chips);
  renderPayload();
  if (!r.next) endCall(true);
  if (medium==='voice' && channel==='voice' && $('#voiceOn').checked) await narrate(r.say,active.lang);
  if (channel !== 'voice') return;
  if (medium==='voice' && call === active && call.turn === turn && call.state && call.listenNext && SR && !recActive) listen();
}
function userSays(text) {
  if (!call || !call.state || call.busy) return;

  const t = text.trim();
  if (!t) return;
  if(call.writing){call.turn++;call.writing=false;replyRequest?.abort();}
  stopListening();
  stopAudio();
  bubble('user', t);
  const request=t.toLowerCase().replace(/[.!?؟،,]/g,'').trim();
  if(/^(?:(?:please |can we |can you )*(?:switch to |speak |talk in |continue in |reply in |in )?arabic(?: please)?|(?:تكلم |نتكلم |خلينا |تحدث )?(?:بال|ال)?عربي[ةه]?|عربي)$/.test(request))return changeLanguage('ar');
  if(/^(?:(?:please |can we |can you )*(?:switch to |speak |talk in |continue in |reply in |in )?english(?: please)?|(?:تكلم |نتكلم |خلينا |تحدث )?(?:بال|ال)?[إا]ن[جق]ليزي[ةه]?)$/.test(request))return changeLanguage('en');
  if (/whatsapp only|only (?:on )?whatsapp|just (?:text|whatsapp|message) me|واتساب فقط|بس واتساب/i.test(t) && !/unsubscribe|stop all|do not contact/i.test(t)){
    call.p.contact.preferred_channel='wa';
    crm('suppress_voice_calls');
    switchChannel('wa');
    if(/brochure|بروشور|كتيب/i.test(t))previewBrochure();
    return replyWithoutLosingPlace(L('We’ll continue here on WhatsApp. I’ve noted your preference for no calls.','بنكمل هنا على الواتساب، وسجلت رغبتك بعدم الاتصال.'));
  }
  if (/do not call|don't call|stop calling|unsubscribe|لا تتصل|لا تتواصل/i.test(t)) {
    crm('do_not_contact=true');
    return agentTurn(finish('not_interested',L("Understood. I’ve recorded your request to stop contact.", "تم تسجيل طلبك بإيقاف التواصل.")));
  }
  const normalized=t.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/٫/g,'.').replace(/٬/g,'').replace(/’/g,"'");
  if (salesReply(normalized) || handleLeadTurn(normalized)) return;
  const r = FLOWS[call.scenario][call.state](normalized);
  if (r.next !== call.state) call.misses = 0;
  agentTurn(r);
}

function startCall() {
  if (!proj) return;
  stopAudio();
  $('#replyInput').value = '';
  $('#callTimer').textContent = '0:00';
  const scenario = $('#scenario').value, lang = $('#lang').value;
  call = { turn: 0, misses: 0, scenario, lang, name: $('#buyer').value.trim() || (lang === 'ar' ? 'أحمد' : 'Ahmed'), state: 'start', f: {}, t0: Date.now(), listenNext: false };
  call.p = newPayload(scenario);
  call.p.channels = [channel];
  call.p.timeline = [];
  $('#buyer').disabled = true;
  $('#transcript').innerHTML = '';
  $('#startBtn').disabled = true; $('#endBtn').disabled = false;
  ['#replyInput', '#sendBtn'].forEach(s => $(s).disabled = false);
  $('#micBtn').disabled = !SR;
  ['#scenario', '#leadSrc'].forEach(s => $(s).disabled = true);
  startClock();
  beginGreeting(scenario);
}
function startClock(){
  timerId = setInterval(() => {
    const s = Math.round((Date.now() - call.t0) / 1000);
    call.p.duration_sec = s;
    $('#callTimer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 500);
}
function beginGreeting(scenario){
  const opening = FLOWS[scenario].start();
  if (channel !== 'voice' && scenario === 'lead') {
    opening.say = L('Welcome to '+proj.project+'. I’m Layla. Shall we find a home, or would you like to ask about the project?', 'أهلاً بك في '+proj.project+'. أنا ليلى. نبدأ البحث عن وحدة أو عندك سؤال عن المشروع؟');
    opening.chips = [L('Yes, let’s start','نعم'), L('Starting price?','كم السعر؟'), L('Payment plan?','خطة الدفع؟'),L('Where is it?','وين المشروع؟')];
  }
  agentTurn(opening);
  refreshChannel();
}
function endCall(natural) {
  replyRequest?.abort();
  clearInterval(timerId);
  stopListening();
  if (call) {
    call.p.duration_sec = Math.round((Date.now() - call.t0) / 1000);
    if (!natural && call.p.outcome === 'in_progress') call.p.outcome = call.p.brochure ? 'qualified_nurture' : 'customer_hung_up';
    call.state = null; call.p.event = 'call.completed';
    renderPayload();
  }
  $('#buyer').disabled = false;
  $('#startBtn').disabled = false; $('#startBtn').textContent = 'Call again';
  $('#endBtn').disabled = true;
  ['#replyInput', '#sendBtn', '#micBtn'].forEach(s => $(s).disabled = true);
  ['#scenario', '#leadSrc'].forEach(s => $(s).disabled = false);
  $('#leadSrc').disabled = $('#scenario').value !== 'lead';
  if (!natural) { stopAudio(); renderChips([]); }
  refreshChannel();
}
function resetCall() {
  stopAudio();
  if (call && call.state) endCall(false);
  $('#waText').value='';
  call = null;
  $('#transcript').innerHTML = '<p class="muted small empty">Press <b>Start call</b>. The agent opens with this developer\'s project and real prices.</p>';
  $('#chips').innerHTML = '';
  $('#callTimer').textContent = '';
  $('#startBtn').textContent = 'Start call';
  $('#leadSrc').disabled = $('#scenario').value !== 'lead';
  renderPayload();
}
function stopListening(){
  const old=rec;
  rec=null;recActive=false;
  $('#micBtn').classList.remove('live');
  if(old)try{old.abort();}catch{}
}
function listen() {
  if (!SR || !call || !call.state) return;
  stopListening();
  rec = new SR();
  rec.lang = call.lang === 'ar' ? 'ar-AE' : 'en-GB';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  $('#micBtn').classList.add('live'); recActive = true;
  const session = call, current = rec;
  rec.onresult = e => { if (session === call && current === rec){stopListening();userSays(e.results[0][0].transcript);} };
  rec.onend = () => { if(current!==rec)return; recActive = false; $('#micBtn').classList.remove('live'); };
  rec.onerror = () => { if(current!==rec)return; session.listenNext = false; $('#callTimer').title = 'Microphone unavailable'; $('#replyInput').placeholder = 'Mic unavailable. Type here…'; };
  try { rec.start(); } catch { rec.onerror(); rec.onend(); }
}

$('#startBtn').addEventListener('click', startCall);
$('#endBtn').addEventListener('click', () => endCall(false));
$('#micBtn').addEventListener('click', () => { if (call) call.listenNext = true; stopAudio(); listen(); });
$('#replyForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#replyInput').value; $('#replyInput').value = ''; userSays(v); });
['#scenario', '#leadSrc'].forEach(s => $(s).addEventListener('change', resetCall));
function changeLanguage(lang){
  const selector=$('#lang');
  if(call?.busy){selector.value=call.lang;return;}
  selector.value=lang;
  $('#replyInput').placeholder=lang==='ar'?'اكتب ردك…':'Type a reply…';
  if(!call?.state)return;
  const previous=call.lang;
  call.turn++;call.writing=false;replyRequest?.abort();
  stopAudio();stopListening();
  call.lang=lang;
  call.p.contact.language=L('english','arabic');
  renderModel(previous);
  const state=call.state;
  let r=reask(state);
  if(state==='time')r=nextQuestion();
  if(state==='slot')r={say:L('Which time works for you?','أي موعد يناسبك؟'),chips:call.slots.slice(0,4).map(slotLabel)};
  if(state==='confirmCancel')r={say:L('Cancel your viewing?','هل تريد إلغاء الزيارة؟'),chips:[L('Yes','نعم'),L('No','لا')]};
  if(state==='visit')r={say:L('Gallery visit or video call?','زيارة المعرض أو مكالمة فيديو؟'),chips:[L('Visit the gallery','زيارة المعرض'),L('Video call','مكالمة فيديو')]};
  if(state==='callback')r={say:L('When should we call you?','متى يناسبك الاتصال؟'),chips:[]};
  if(!r)r={say:L('How can I help?','كيف أقدر أساعدك؟'),chips:state==='followup'?followups():[]};
  return agentTurn({...r,next:state,guided:true});
}
$('#lang').addEventListener('change',()=>changeLanguage($('#lang').value));
