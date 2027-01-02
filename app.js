/* Auto Wealth OS v9.0.6 — generated from 02_Apps_Script/FoldApp.html by 07_Build_Tools/build_pages.py. Edit the source, not this file. */

(function(){
  const IS_GAS = typeof google !== 'undefined' && google.script && google.script.run;
  const HOME_EQUITY_EST = 12500000;
  let STATE = null;
  let ACTIVE_TAB = 'month';
  const TAB_SCROLL_Y = Object.create(null);

  function humanErrorMsg(err){
    const raw = String((err && err.message) || err || '').trim();
    if (!navigator.onLine || /NetworkError|Failed to fetch|Load failed|offline/i.test(raw)) {
      return 'You appear offline — check Wi-Fi/mobile data and retry.';
    }
    if (/timed out|AbortError|timeout/i.test(raw)) {
      return 'Server took too long — wait a few seconds and tap Retry.';
    }
    if (/unauthorized|401|session expired/i.test(raw)) {
      return 'Session expired — please unlock the vault again.';
    }
    if (/429|quota|rate limit/i.test(raw)) {
      return 'Rate limit hit — wait ~1 minute and try again.';
    }
    if (/503|502|500|temporarily busy/i.test(raw)) {
      return 'Service temporarily busy — please retry in a moment.';
    }
    return raw ? 'Action failed: ' + raw.slice(0, 120) : 'Something went wrong — please retry.';
  }

  function setFieldErr(inpId, errId, msg){
    const inp = $(inpId), errEl = $(errId);
    if (inp) {
      inp.classList.toggle('input-invalid', Boolean(msg));
      if (msg) inp.setAttribute('aria-invalid', 'true');
      else inp.removeAttribute('aria-invalid');
    }
    if (errEl) {
      errEl.textContent = msg || '';
      errEl.classList.toggle('show', Boolean(msg));
    }
  }

  // UI/UX #10 (B2): Recent Searches & Recent Quick-Log Merchants (query/name strings only — no amounts or secrets)
  function getRecentList_(key){
    try {
      const a = JSON.parse(safeGet(key) || '[]');
      return Array.isArray(a) ? a.map(x => String(x || '').trim()).filter(Boolean).slice(0, 5) : [];
    } catch (_) { return []; }
  }
  function pushRecentList_(key, val){
    const clean = String(val || '').trim().slice(0, 48);
    if (clean.length < 2) return;
    const prev = getRecentList_(key).filter(x => x.toLowerCase() !== clean.toLowerCase());
    safeSet(key, JSON.stringify([clean, ...prev].slice(0, 5)));
  }

  // UI/UX #5 (B2): Forgiving Ledger Search (separator normalizer + domain synonyms + 1-edit Damerau-Levenshtein typo tolerance)
  const SEARCH_SYNONYMS = {
    petrol: ['fuel', 'bpcl', 'hpcl', 'iocl', 'shell'],
    diesel: ['fuel', 'bpcl', 'hpcl', 'iocl', 'shell'],
    gas: ['fuel', 'mahanagar', 'mgl', 'utilities'],
    flight: ['travel', 'indigo', 'air india', 'makemytrip'],
    hotel: ['travel', 'marriott', 'makemytrip'],
    trip: ['travel', 'makemytrip', 'indigo', 'irctc'],
    train: ['travel', 'irctc'],
    hospital: ['medical', 'saraogi', 'cordlife'],
    doctor: ['medical', 'hospital', 'pharmacy'],
    medicine: ['medical', 'pharmacy', 'pharmeasy', '1mg', 'apollo', 'netmeds'],
    pharma: ['medical', 'pharmacy', 'pharmeasy', '1mg', 'apollo', 'netmeds'],
    lic: ['insurance', 'lic of india'],
    policy: ['insurance', 'ergo', 'aig', 'acko', 'max life', 'hdfc life', 'sbi life'],
    chai: ['food', 'tea', 'coffee'],
    coffee: ['food', 'starbucks', 'cafe'],
    lunch: ['food', 'swiggy', 'zomato'],
    dinner: ['food', 'swiggy', 'zomato'],
    restaurant: ['food', 'dining', 'swiggy', 'zomato'],
    society: ['home', 'nobrokerhood', 'mygate'],
    maintenance: ['home', 'nobrokerhood', 'mygate'],
    rent: ['home', 'cred rent'],
    wifi: ['utilities', 'jio', 'airtel', 'broadband'],
    broadband: ['utilities', 'jio', 'airtel'],
    electricity: ['utilities', 'msedcl', 'mahavitaran', 'tata power', 'adani'],
    emi: ['loans', 'home loan', 'car loan']
  };
  function normSearchStr_(s){
    return String(s || '').toLowerCase().replace(/[_./\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function editDist1_(a, b){
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a === b) return true;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      edits++;
      if (edits > 1) return false;
      if (i + 1 < a.length && j + 1 < b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) {
        i += 2; j += 2; continue;
      }
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }
  function fuzzyTokenMatch_(hayRaw, hayNorm, hayWords, tk){
    const tn = normSearchStr_(tk);
    if (!tn) return true;
    if (hayRaw.includes(tk) || hayNorm.includes(tn)) return true;
    const syns = SEARCH_SYNONYMS[tn];
    if (syns && syns.some(sy => hayNorm.includes(sy))) return true;
    if (tn.length >= 4 && !/\d/.test(tn)) {
      for (let wi = 0; wi < hayWords.length; wi++) {
        const w = hayWords[wi];
        if (w.length >= 4 && editDist1_(tn, w)) return true;
      }
    }
    return false;
  }

  let SELECTED_YM = '';
  let AVAILABLE_YMS = [];
  let SHOW_ALL_BUDGETS = false;
  let DATE_RANGE = 'all';
  let HORIZON = 'wow';
  let FILTER_TAG = '';
  let TX_LIMIT = 100;
  let HOLD_LIMIT = 60;
  let IS_SYNCING = false;
  let TREND_CHART = null;
  let ALLOC_CHART = null;
  let VEL_CHART = null;
  let NW_ATTR_CHART = null;
  let CF_CHART = null;
  let FIRE_CHART = null;
  let SANKEY_PERIOD = 'month';
  let WRAPPED_SCOPE = 'month';
  let WRAPPED_SLIDE = 0;
  let AI_CHAT_HISTORY = [];
  let AI_LAST_CONTEXT = null;
  let AI_MIC_REC = null;
  let TREEMAP_MODE = 'pl';
  let DISMISSED_ANOMALIES = new Set();
  let SHOW_CLEARED_ANOMALIES = false;
  let PENDING_RECEIPT = null;
  let IS_FLUSHING_OUTBOX = false;
  let ACTIVE_TX = null;
  let ACTIVE_SPEND_CAT = safeGet('fold_last_card_cat') || 'swiggy';
  let EXCL_LOANS = false;
  let UNREC_ONLY = false;
  let BULK_MODE = false;
  let BULK_SELECTED = new Set();
  let SHOW_ARCHIVED_CARDS = false;
  let RUNWAY_INCL_LOANS = true;
  let POLL_TIMER = null;
  let IDLE_TIMER = null;
  let LOCK_COUNTDOWN = null;
  let HIDDEN_AT = 0;
  let AC_ITEMS = [];
  let AC_HL = -1;
  let BIOMETRIC_SUPPORTED = false;
  let IS_BIO_BUSY = false;
  const APP_VERSION = '9.0.6'; // v8.8: single source of truth (tools/stamp_version.py keeps sw.js, Code.gs and docs in step)
  // v8.8.2 FIX (lock-screen regression): shared state used by functions that run DURING script start-up must be declared
  // here, before any start-up code. applyCardLayout() runs at start-up and calls flushDeferredRenders(); when this Map was
  // declared further down, that call hit the 'const' temporal dead zone, threw a ReferenceError and aborted the whole
  // script — so boot() never ran: no Server Connection gear, no password Show/Hide. (Same class of bug as v7.6 DEF-08.)
  // Note: 'typeof fn === "function"' guards do NOT protect against this — function declarations are hoisted, consts are not.
  const DEFERRED_RENDERS = new Map();
  const MONTH_CMP_MEMO = new Map(); // v8.9.3: memo for computeMonthComparison (declared early — start-up safe)
  let SW_UPDATE_PENDING = false; // v8.9.1: a new app version is waiting; applied on the lock screen, never mid-task
  const MEM = { token: '', apiUrl: '', apiSecret: '', expiresAt: 0, prfKey: null };
  // v8.0 render bookkeeping: STATE_REV changes whenever STATE changes (memo key); hooks replace monkey-patching
  let STATE_REV = 0;
  const MONTH_STATS_MEMO = new Map();
  let RECONCILE_TIMER = null;
  let TAB_CHANGE_HOOK = null;   // (tab) => void — dock pill + collapsing title
  let ENTER_APP_GATE = null;    // (data, isCached) => true if it will call enterAppNow itself (Face ID animation)
  let LOCK_MSG_HOOK = null;     // (type, text) => void — Dynamic Island + shake feedback

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const inr = n => {
    const v = Number(n) || 0;
    const sign = v < 0 ? '-' : '';
    return sign + '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN');
  };
  const inrShort = n => {
    const v = Number(n) || 0, a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 10000000) return s + '₹' + (a/10000000).toFixed(2) + ' Cr';
    if (a >= 100000) return s + '₹' + (a/100000).toFixed(2) + ' L';
    return inr(v);
  };
  const fmtLocalISO = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const lastDayOfMonthISO = ym => {
    if (!ym || ym.length < 7) return fmtLocalISO(new Date());
    const y = Number(ym.slice(0,4)), m = Number(ym.slice(5,7));
    if (!y || !m) return fmtLocalISO(new Date());
    const lastD = new Date(y, m, 0).getDate();
    return `${y}-${String(m).padStart(2,'0')}-${String(lastD).padStart(2,'0')}`;
  };
  const fmtMonthPretty = ym => {
    if (!ym || ym.length < 7) return ym || '';
    const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return `${names[Math.max(0, Number(ym.slice(5,7)) - 1)] || ''} ${ym.slice(0,4)}`;
  };
  const effAmt = t => {
    const raw = Number(t.amount) || 0;
    const rec = Math.min(Math.max(0, Number(t.recovered) || 0), Math.max(0, raw));
    return raw - rec;
  };
  // v8.1 toast: status icon, plain text, optional action (e.g. Undo). Leading emoji in old messages pick the icon.
  const TOAST_KIND_ICON = { ok: ['checkCircle', '#34C759'], err: ['alert', '#FF6B60'], warn: ['alert', '#FFB340'], pend: ['clock', '#9CC3FF'], info: ['info', '#9CC3FF'] };
  function inferToastKind(msg){
    const s = String(msg || '');
    if (/^\s*(\u23F3|\u2601)/u.test(s) || /\b(queued|offline|syncing|saving)\b/i.test(s)) return 'pend';
    if (/\u26A0/u.test(s) || /\b(not saved|not deleted|failed|error|could not|cannot|can't|unavailable|rejected|expired|invalid|denied|blocked)\b/i.test(s)) return 'err';
    if (/\u2705|\u2713/u.test(s) || /\b(saved|logged|synced|updated|deleted|restored|undone|enabled|marked|added|copied|exported|cleared|dismissed|resolved|reset|archived|paid|sealed)\b/i.test(s)) return 'ok';
    return 'info';
  }
  function hideToast(){ const el = $('toast'); if (el) el.style.display = 'none'; }
  function toast(msg, opts){
    const o = opts || {};
    const el = $('toast');
    const kind = o.kind || inferToastKind(msg);
    const pair = TOAST_KIND_ICON[kind] || TOAST_KIND_ICON.info;
    el.innerHTML = `<span class="t-ic" style="color:${pair[1]}">${ic(pair[0])}</span><span class="t-msg">${esc(stripPicto(msg))}</span>` +
      (o.action ? `<button type="button" class="t-act">${esc(o.action.label)}</button>` : '');
    el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    el.style.display = 'flex';
    if (o.action) {
      el.querySelector('.t-act').addEventListener('click', e => { e.stopPropagation(); hideToast(); triggerHaptic(10); try { o.action.run(); } catch (_) {} }, { once: true });
    }
    clearTimeout(el._t);
    el._t = setTimeout(hideToast, o.duration || (o.action ? 6500 : 2600));
  }
  function getDeviceLabel(){
    const ua = navigator.userAgent || '';
    if (/iPhone/i.test(ua)) return 'iPhone Safari PWA';
    if (/iPad/i.test(ua)) return 'iPad Safari';
    if (/Macintosh/i.test(ua)) return 'macOS Browser';
    if (/Android/i.test(ua)) return 'Android Browser';
    return 'Desktop Browser';
  }
  // ==================== OPTION 1: ZERO-KEY TINTED GLASS SVG ICON ENGINE (v7.1) ====================
  // v8.1 brand-mark glyphs (generic shapes, not company logos)
  const UI_BRAND_PATHS = {
    play: '<rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".18"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>',
    signal: '<path d="M5 18v-2M9 18v-5M13 18v-8M17 18V6"/><circle cx="20" cy="5" r="1.2" fill="currentColor" stroke="none"/>',
    coffee: '<path d="M4.5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="currentColor" fill-opacity=".18"/><path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.8M8 3.5v2M11 3.5v2"/>',
    dumbbell: '<path d="M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11"/>',
    baby: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".18"/><path d="M9.3 11v.1M14.7 11v.1M9.5 14.6a3.5 3.5 0 0 0 5 0M12 3.5c-1 1.2-1 2.3 0 3"/>',
    cash: '<rect x="3" y="6.5" width="18" height="11" rx="2.2" fill="currentColor" fill-opacity=".18"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.1M17.5 14.5v.1"/>',
    book: '<path d="M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z" fill="currentColor" fill-opacity=".18"/><path d="M5 17a3 3 0 0 1 3-3h9.5"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" fill="currentColor" fill-opacity=".18"/><path d="M9.5 20.5v-5h5v5"/>'
  };
  const ICON_SVGS = {
    cred: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5L4.5 5.6v6.1c0 4.7 3.2 8.6 7.5 9.8 4.3-1.2 7.5-5.1 7.5-9.8V5.6L12 2.5z" fill="currentColor" fill-opacity=".20"/><path d="M12 6.8l-3.8 1.5v3.3c0 2.5 1.6 4.7 3.8 5.5 2.2-.8 3.8-3 3.8-5.5V8.3L12 6.8z"/></svg>',
    carLoan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11l1.6-4.5A2 2 0 0 1 8.5 5.2h7a2 2 0 0 1 1.9 1.3L19 11" fill="currentColor" fill-opacity=".16"/><rect x="3" y="11" width="18" height="6" rx="2.2" fill="currentColor" fill-opacity=".22"/><circle cx="7" cy="14" r="1.1" fill="currentColor" stroke="none"/><circle cx="17" cy="14" r="1.1" fill="currentColor" stroke="none"/><path d="M5.5 17v2M18.5 17v2"/></svg>',
    homeLoan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9.8L12 3.5l7 6.3V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9.8z" fill="currentColor" fill-opacity=".20"/><path d="M3 10.5L12 3l9 7.5"/><path d="M9.5 21v-5.8a2.5 2.5 0 0 1 5 0V21" fill="currentColor" fill-opacity=".28"/></svg>',
    loan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5.5H3L12 3z" fill="currentColor" fill-opacity=".25"/><path d="M5 9.5v8.5M9.7 9.5v8.5M14.3 9.5v8.5M19 9.5v8.5M3 18h18M2 21h20"/></svg>',
    hdfc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" fill="currentColor" fill-opacity=".18"/><path d="M12 3.5v4.5M12 16v4.5M3.5 12h4.5M16 12h4.5"/><rect x="9.3" y="9.3" width="5.4" height="5.4" fill="currentColor" stroke="none" rx="1.1"/></svg>',
    sbi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".20"/><circle cx="12" cy="10.4" r="2.2" fill="currentColor" stroke="none"/><path d="M12 12.6v7.8"/></svg>',
    unionBank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 5v8.5a5.5 5.5 0 0 0 11 0V5" fill="currentColor" fill-opacity=".18"/><path d="M10 5v8a2 2 0 0 0 4 0V5"/></svg>',
    icici: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.2" r="2" fill="currentColor" stroke="none"/><path d="M12 10.5v8.5"/><path d="M6.8 11.8c2.2-2 8.2-2 10.4 0"/><path d="M8.5 19h7"/></svg>',
    amex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="3.5" fill="currentColor" fill-opacity=".20"/><path d="M6.5 15l2.3-6 2.3 6M7.2 13.3h3.2M13.5 15V9l2.2 3.2L17.8 9v6"/></svg>',
    axis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4L4.5 19h4.2l3.3-6.8L15.3 19h4.2L12 4z" fill="currentColor" fill-opacity=".22"/></svg>',
    indusind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19V9a5 5 0 0 1 10 0v10H7z" fill="currentColor" fill-opacity=".20"/><path d="M5 19h14M12 4v3M10 13h4"/></svg>',
    kotak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 8.5a3.5 3.5 0 1 0 0 7c2.5 0 6.5-7 9-7a3.5 3.5 0 1 1 0 7c-2.5 0-6.5-7-9-7z" fill="currentColor" fill-opacity=".20"/></svg>',
    idfc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor" fill-opacity=".20"/><path d="M8.5 9h7M8.5 12.5h5M8.5 16h3.5"/></svg>',
    marriott: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 18.5L8.2 6l3.8 8.5L15.8 6l3.7 12.5"/><path d="M4 18.5h3.5M16.5 18.5H20"/></svg>',
    swiggy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s6.5-5.6 6.5-11.2a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21z" fill="currentColor" fill-opacity=".22"/><path d="M9.5 10.5c0-1.1 1-1.8 2.5-1.8s2.5.7 2.5 1.8c0 1.4-2.5 1.7-2.5 3.2"/></svg>',
    zomato: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="4" fill="currentColor" fill-opacity=".22"/><path d="M8.5 9.5h7l-7 5h7"/></svg>',
    amazon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 15.5c4.2 3.2 10.8 3.2 15 0"/><path d="M17.2 14.3l2.6.8-.9 2.6"/><path d="M9 11.5c0-2.5 1.2-4.2 3.2-4.2 1.8 0 2.8 1.1 2.8 3v2.5M15 11c-2.2 0-4 .4-4 1.6s1.1 1.4 2 1.4c1.1 0 2-.7 2-1.7"/></svg>',
    flipkart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1.2 12.5a1.5 1.5 0 0 1-1.5 1.5H8.7a1.5 1.5 0 0 1-1.5-1.5L6 7z" fill="currentColor" fill-opacity=".22"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/><path d="M10.5 12h3.5M10.5 12v4.5M10.5 14.3h2.8"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4z" fill="currentColor" fill-opacity=".20"/><path d="M3 20h13"/><rect x="7" y="7" width="5" height="4" rx="1" fill="currentColor" fill-opacity=".28"/><path d="M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8.5L19.5 6"/></svg>',
    fastag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16M6 18V9l12-4"/><path d="M9 14h6M12 11v7"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3.2" fill="currentColor" fill-opacity=".22"/><path d="M2.5 10h19M6.5 15h4"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5L12 4l9 5.5H3z" fill="currentColor" fill-opacity=".24"/><path d="M5 9.5v8.5M9.7 9.5v8.5M14.3 9.5v8.5M19 9.5v8.5M3 18h18M2 21h20"/></svg>',
    food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18"/><path d="M17 3v18"/><path d="M17 3a4 4 0 0 1 0 8V3z" fill="currentColor" fill-opacity=".24"/></svg>',
    groceries: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16l-1.5 9a2 2 0 0 1-2 1.7h-9a2 2 0 0 1-2-1.7L4 10z" fill="currentColor" fill-opacity=".22"/><path d="M8.5 10L12 4l3.5 6"/><path d="M10 14v3M14 14v3"/></svg>',
    shopping: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20L6 7z" fill="currentColor" fill-opacity=".22"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>',
    transport: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="13" rx="3.5" fill="currentColor" fill-opacity=".22"/><path d="M4 11h16M8 17v3M16 17v3"/><circle cx="8" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="14" r="1" fill="currentColor" stroke="none"/></svg>',
    travel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" fill="currentColor" fill-opacity=".22"/></svg>',
    entertainment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3.5" fill="currentColor" fill-opacity=".20"/><polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none"/></svg>',
    utilities: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="currentColor" fill-opacity=".24"/></svg>',
    medical: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4.5" fill="currentColor" fill-opacity=".22"/><path d="M12 8v8M8 12h8"/></svg>',
    upi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".15" stroke="none"/><path d="M7.5 8h9.5l-2.6-2.6M16.5 16H7l2.6 2.6"/><path d="M17 8l-2.6 2.6M7 16l2.6-2.6"/></svg>',
    invest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2 17l6.5-6.5 5 5L22 7v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1z" fill="currentColor" fill-opacity=".18" stroke="none"/><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
    retirement: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5L4.5 6v5.5c0 5 3.4 9.1 7.5 10 4.1-.9 7.5-5 7.5-10V6L12 2.5z" fill="currentColor" fill-opacity=".22"/><path d="M9 12.2l2 2 4-4.2"/></svg>',
    globalStock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".18"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>',
    tax: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6V3z" fill="currentColor" fill-opacity=".20"/><path d="M14 3v5h5M9.5 13h5M9.5 16.5h3.5"/></svg>',
    income: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".20"/><path d="M12 8v8M8.5 12.5L12 16l3.5-3.5"/></svg>',
    refund: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".16" stroke="none"/><path d="M4.5 10h10a4.5 4.5 0 0 1 0 9H9.5"/><polyline points="8 6.5 4.5 10 8 13.5"/></svg>',
    insurance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L4.5 6.5v5.2c0 4.7 3.2 8.6 7.5 9.8 4.3-1.2 7.5-5.1 7.5-9.8V6.5L12 3z" fill="currentColor" fill-opacity=".22"/><path d="M9 12l2 2 4-4"/></svg>',
    grooming: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="6.5" r="2.5" fill="currentColor" fill-opacity=".24"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" fill-opacity=".24"/><path d="M20 4.5L8.5 16M8.5 8l11.5 11.5"/></svg>',
    sub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="4" fill="currentColor" fill-opacity=".15" stroke="none"/><path d="M17 2.5l3.5 3.5-3.5 3.5"/><path d="M3.5 11V9a3.5 3.5 0 0 1 3.5-3.5h13.5"/><path d="M7 21.5L3.5 18 7 14.5"/><path d="M20.5 13v2a3.5 3.5 0 0 1-3.5 3.5H3.5"/></svg>',
    misc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity=".24"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity=".16"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity=".16"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity=".24"/></svg>'
  };

  // Tier 1: Signature Brands, Loans & Banks (mapped directly from your CardMap, Rules & Holdings!)
  Object.keys(UI_BRAND_PATHS).forEach(k => { ICON_SVGS['b_' + k] = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + UI_BRAND_PATHS[k] + '</svg>'; });
  const BRAND_ICON_RULES = [
    { re: /\b(car\s*loan|racpc\s*borivali|taigun|volkswagen|auto\s*loan)\b/i, icon: 'carLoan', cls: 'ib-amber' },
    { re: /\b(home\s*loan|housing\s*loan|259016650000082|mortgage)\b/i, icon: 'homeLoan', cls: 'ib-indigo' },
    { re: /\b(cred|razpcredclub|dreamplug)\b/i, icon: 'cred', cls: 'ib-cred' },
    { re: /\b(swiggy\s*instamart|instamart|bigbasket|innovative_retail|blinkit|zepto|dmart)\b/i, icon: 'groceries', cls: 'ib-emerald' },
    { re: /\b(swiggy|bundl)\b/i, icon: 'swiggy', cls: 'ib-orange' },
    { re: /\b(zomato|eternal\s*ltd)\b/i, icon: 'zomato', cls: 'ib-rose' },
    { re: /\b(amazon|asspl)\b/i, icon: 'amazon', cls: 'ib-amber' },
    { re: /\b(flipkart)\b/i, icon: 'flipkart', cls: 'ib-blue' },
    { re: /\b(marriott|bonvoy|sheraton|courtyard)\b/i, icon: 'marriott', cls: 'ib-purple' },
    { re: /\b(shell|bpcl|octane|hpcl|iocl|indian\s*oil|vishwanath|petrol|fuel)\b/i, icon: 'fuel', cls: 'ib-cyan' },
    { re: /\b(fastag|ihmcl|nhai|toll)\b/i, icon: 'fastag', cls: 'ib-teal' },
    { re: /\b(uber|ola|cityflo|blusmart|rapido|metro|irctc)\b/i, icon: 'transport', cls: 'ib-sky' },
    { re: /\b(loungeone|indigo|air\s*india|vistara|akasa|makemytrip|mmt|radisson|hotel|flight)\b/i, icon: 'travel', cls: 'ib-sky' },
    { re: /\b(saraogi|cordlife|apollo|pharmeasy|1mg|hospital|clinic|medical|pharmacy)\b/i, icon: 'medical', cls: 'ib-rose' },
    { re: /\b(tata\s*aig|lic|hdfc\s*ergo|icici\s*lombard|acko|insurance)\b/i, icon: 'insurance', cls: 'ib-teal' },
    { re: /\b(mango\s*6|salon|urban\s*company)\b/i, icon: 'grooming', cls: 'ib-purple' },
    { re: /\b(netflix|spotify|youtube\s*premium|prime\s*video|hotstar|jiohotstar|jiocinema|sonyliv|zee5|apple\s*music|disney)\b/i, icon: 'b_play', cls: 'ib-rose' },
    { re: /\b(starbucks|third\s*wave|blue\s*tokai|chaayos|cafe\s*coffee\s*day|ccd|tim\s*hortons|coffee)\b/i, icon: 'b_coffee', cls: 'ib-amber' },
    { re: /\b(cult\.?\s*fit|cultfit|gold'?s\s*gym|anytime\s*fitness|gym|yoga)\b/i, icon: 'b_dumbbell', cls: 'ib-emerald' },
    { re: /\b(firstcry|hopscotch|pampers|huggies|mamaearth\s*baby|babyhug)\b/i, icon: 'b_baby', cls: 'ib-purple' },
    { re: /\b(atm|cash\s*withdrawal|cwdr|nwd)\b/i, icon: 'b_cash', cls: 'ib-emerald' },
    { re: /\b(school|tuition|udemy|coursera|byju|unacademy|kindle|audible)\b/i, icon: 'b_book', cls: 'ib-indigo' },
    { re: /\b(rent|nobroker|society\s*maintenance|housing\s*society|mygate)\b/i, icon: 'b_home', cls: 'ib-slate' },
    { re: /\b(jio|airtel|vodafone|vi\s*postpaid|bsnl|act\s*fibernet|hathway|ion\s*internet|broadband)\b/i, icon: 'b_signal', cls: 'ib-sky' },
    { re: /\b(netflix|spotify|youtube|prime\s*video|hotstar|jiohotstar|playstation|ps5|steam|bookmyshow|pvr|inox|cinepolis)\b/i, icon: 'entertainment', cls: 'ib-purple' },
    { re: /\b(cbdt|income\s*tax|challan|property\s*tax)\b/i, icon: 'tax', cls: 'ib-slate' },
    { re: /\b(epf|epfo|nps|pran|ppf|provident)\b/i, icon: 'retirement', cls: 'ib-purple' },
    { re: /\b(accenture\s*(espp|rsu|stock)|espp|nyse:acn|rsu|us\s*stock|us\s*equity|nasdaq|s&p\s*500|world\s*gold|overseas)\b/i, icon: 'globalStock', cls: 'ib-indigo' },
    { re: /\b(zerodha|coin|groww|paytm\s*money|kuvera|cams|kfintech|sip|mutual\s*fund|sbi_funds|elss|nifty|mid\s*cap|multicap)\b/i, icon: 'invest', cls: 'ib-emerald' },
    { re: /\b(hdfc|diners)\b/i, icon: 'hdfc', cls: 'ib-blue' },
    { re: /\b(sbi|state\s*bank)\b/i, icon: 'sbi', cls: 'ib-sky' },
    { re: /\b(union\s*bank|ubi)\b/i, icon: 'unionBank', cls: 'ib-indigo' },
    { re: /\b(icici)\b/i, icon: 'icici', cls: 'ib-orange' },
    { re: /\b(amex|american\s*express)\b/i, icon: 'amex', cls: 'ib-cyan' },
    { re: /\b(axis)\b/i, icon: 'axis', cls: 'ib-rose' },
    { re: /\b(indusind)\b/i, icon: 'indusind', cls: 'ib-amber' },
    { re: /\b(kotak)\b/i, icon: 'kotak', cls: 'ib-rose' },
    { re: /\b(idfc)\b/i, icon: 'idfc', cls: 'ib-rose' },
    { re: /\b(jio|airtel|ion\s*internet|tata\s*play|mahavitaran|adani\s*elec|mgl|mahanagar|broadband|electricity)\b/i, icon: 'utilities', cls: 'ib-amber' }
  ];

  // Tier 2: Semantic Category & Type Fallback Map
  const CAT_ICON_MAP = {
    Food: ['food', 'ib-orange'],
    Groceries: ['groceries', 'ib-emerald'],
    Shopping: ['shopping', 'ib-purple'],
    Transport: ['transport', 'ib-sky'],
    Fuel: ['fuel', 'ib-cyan'],
    Travel: ['travel', 'ib-sky'],
    Entertainment: ['entertainment', 'ib-purple'],
    Home: ['homeLoan', 'ib-indigo'],
    Utilities: ['utilities', 'ib-amber'],
    Medical: ['medical', 'ib-rose'],
    Insurance: ['insurance', 'ib-teal'],
    UPI: ['upi', 'ib-cyan'],
    Loans: ['loan', 'ib-indigo'],
    CreditCardBill: ['card', 'ib-blue'],
    SelfTransfer: ['bank', 'ib-slate'],
    Investment: ['invest', 'ib-emerald'],
    Tax: ['tax', 'ib-slate'],
    Salary: ['income', 'ib-emerald'],
    Dividend: ['invest', 'ib-emerald'],
    Interest: ['income', 'ib-teal'],
    Bonus: ['income', 'ib-emerald'],
    OtherIncome: ['income', 'ib-emerald']
  };

  function getMonogram(text){
    const words = String(text || '').replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '₹';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  function renderIconBadge(opts){
    const o = opts || {};
    const sizeCls = o.size ? (' ' + o.size) : '';
    const text = `${o.merchant || ''} ${o.raw || ''} ${o.name || ''}`.trim();
    const cat = String(o.category || '').trim();
    const ty = String(o.type || '').trim();

    // 0. Income inflows always show crisp emerald income/dividend badge (prevents Salary employer names colliding with stock/bank rules)
    if (ty === 'Income') {
      const incIcon = cat === 'Dividend' ? 'invest' : 'income';
      return `<div class="li-ico ib-emerald${sizeCls}">${ICON_SVGS[incIcon]}</div>`;
    }

    // 1. Check Tier 1 Brand / Loan / Bank rules first
    if (!o.categoryOnly && text) {
      for (let i = 0; i < BRAND_ICON_RULES.length; i++) {
        if (BRAND_ICON_RULES[i].re.test(text)) {
          const hit = BRAND_ICON_RULES[i];
          return `<div class="li-ico ${hit.cls}${sizeCls}">${ICON_SVGS[hit.icon]}</div>`;
        }
      }
    }

    // 2. Check explicit type overrides (Refund, Transfer, Investment, Tax)
    if (ty === 'Refund') return `<div class="li-ico ib-emerald${sizeCls}">${ICON_SVGS.refund}</div>`;
    if (ty === 'Transfer' && cat === 'CreditCardBill') return `<div class="li-ico ib-blue${sizeCls}">${ICON_SVGS.card}</div>`;
    if (ty === 'Transfer') return `<div class="li-ico ib-cyan${sizeCls}">${ICON_SVGS.upi}</div>`;
    if (ty === 'Investment') return `<div class="li-ico ib-emerald${sizeCls}">${ICON_SVGS.invest}</div>`;
    if (ty === 'Tax') return `<div class="li-ico ib-slate${sizeCls}">${ICON_SVGS.tax}</div>`;

    // 3. Semantic Category SVG
    if (cat && CAT_ICON_MAP[cat]) {
      const [ic, cls] = CAT_ICON_MAP[cat];
      return `<div class="li-ico ${cls}${sizeCls}">${ICON_SVGS[ic]}</div>`;
    }
    if (o.categoryOnly && cat === 'Misc') {
      return `<div class="li-ico ib-slate${sizeCls}">${ICON_SVGS.misc}</div>`;
    }

    // 4. Explicit fallback icon key (e.g. 'card', 'bank', 'sub', 'loan')
    if (o.fallbackIcon && ICON_SVGS[o.fallbackIcon]) {
      return `<div class="li-ico ${o.fallbackCls || 'ib-slate'}${sizeCls}">${ICON_SVGS[o.fallbackIcon]}</div>`;
    }

    // 5. Tier 3 Smart 2-Letter Monogram Fallback
    return `<div class="li-ico ib-slate${sizeCls}"><span class="ico-mono">${esc(getMonogram(text || cat))}</span></div>`;
  }


  // ==================== v8.1 UI ICON SET (outline + soft fill, matches the tinted badge icons) ====================
  const UI_ICON_PATHS = {
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7.2"/>',
    checkCircle: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".16"/><path d="M8 12.4l2.7 2.7L16.2 9.5"/>',
    chevR: '<path d="M9.5 6l6 6-6 6"/>',
    chevL: '<path d="M14.5 6l-6 6 6 6"/>',
    arrowUp: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>',
    arrowDown: '<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/>',
    arrowUpRight: '<path d="M7 17L17 7M9 7h8v8"/>',
    save: '<path d="M12 4v10M7.5 9.5L12 14l4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" fill-opacity=".18"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    camera: '<path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="currentColor" fill-opacity=".16"/><circle cx="12" cy="13" r="3.5"/>',
    scissors: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4L19 17M8.6 15.6L19 7"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" fill="currentColor" fill-opacity=".2"/>',
    alert: '<path d="M12 3.8L2.9 19.5h18.2z" fill="currentColor" fill-opacity=".16"/><path d="M12 9.8v4.2M12 16.9v.1"/>',
    info: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".14"/><path d="M12 11v5.5M12 7.9v.1"/>',
    sparkle: '<path d="M11 3.5l1.8 5.2 5.2 1.8-5.2 1.8L11 17.5l-1.8-5.2L4 10.5l5.2-1.8z" fill="currentColor" fill-opacity=".2"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7"/><path d="M6.5 7l.8 12.2a1.8 1.8 0 0 0 1.8 1.8h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7" fill="currentColor" fill-opacity=".14"/><path d="M10 11v6M14 11v6"/>',
    clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".14"/><path d="M12 7v5l3.2 2"/>',
    undo: '<path d="M9 14L4.5 9.5 9 5"/><path d="M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
    redo: '<path d="M15 14l4.5-4.5L15 5"/><path d="M19.5 9.5H10a5.5 5.5 0 0 0 0 11h3"/>',
    pencil: '<path d="M4 20l1-4.2L15.8 5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19z" fill="currentColor" fill-opacity=".16"/><path d="M13.5 7.3l3.2 3.2"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" fill-opacity=".18"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5V17"/>',
    clip: '<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.5 9.5 4.5 4.5 0 0 0 7 18.5z" fill="currentColor" fill-opacity=".16"/>',
    shield: '<path d="M12 3L5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z" fill="currentColor" fill-opacity=".16"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5" fill="currentColor" fill-opacity=".14"/><path d="M8.5 7h7M8.5 11.5v.1M12 11.5v.1M15.5 11.5v.1M8.5 15v.1M12 15v.1M15.5 15v3"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5" fill="currentColor" fill-opacity=".12"/><path d="M15.5 15.5L20 20"/>',
    inbox: '<path d="M4 13.5l2.2-7.2A2 2 0 0 1 8.1 5h7.8a2 2 0 0 1 1.9 1.3L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="currentColor" fill-opacity=".12"/><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3l1.5 2.4 2.8-.5.6 2.8 2.4 1.5-1.1 2.6 1.1 2.6-2.4 1.5-.6 2.8-2.8-.5L12 21l-1.5-2.4-2.8.5-.6-2.8-2.4-1.5 1.1-2.6-1.1-2.6 2.4-1.5.6-2.8 2.8.5z" fill="currentColor" fill-opacity=".12"/>',
    flame: '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-3.5-2.5-6-4-8.5-.5 2-1.5 3.2-3 3.8C11 7 10 5 8.5 3c-.5 3.5-3 6-3 11.5A6.5 6.5 0 0 0 12 21z" fill="currentColor" fill-opacity=".18"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="currentColor" fill-opacity=".14"/><path d="M11 18.5h2"/>',
    dining: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16.5 3c-1.7 0-3 2.2-3 5s1.3 4 3 4z" fill="currentColor" fill-opacity=".16"/><path d="M16.5 12v9"/>',
    globe: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".12"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    store: '<path d="M5.5 12v8h13v-8" fill="currentColor" fill-opacity=".14"/><path d="M4 9.5L5.5 4.5h13L20 9.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.3 0zM10 20v-4.5h4V20"/>',
    tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.6 6.6a1.5 1.5 0 0 1-2.1 0z" fill="currentColor" fill-opacity=".16"/><circle cx="8" cy="8" r="1.4"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor" fill-opacity=".18"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.2M17 6h2.5a2.5 2.5 0 0 1-2.6 3.2M12 14v3.5M8.5 20.5h7"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" fill="currentColor" fill-opacity=".16"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    flag: '<path d="M5.5 21V4"/><path d="M5.5 4.5c4-2 6.5 2 11 0V13c-4.5 2-7-2-11 0z" fill="currentColor" fill-opacity=".18"/>',
    people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M15.5 14.2a4.5 4.5 0 0 1 5 4.8"/>',
    upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    briefcase: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5" fill="currentColor" fill-opacity=".14"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17"/>',
    coffee: '<path d="M4.5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="currentColor" fill-opacity=".16"/><path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.8M8 3.5v2M11 3.5v2"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".14"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>',
    signal: '<path d="M5 18v-2M9 18v-5M13 18v-8M17 18V6"/>',
    dumbbell: '<path d="M6.5 7.5v9M17.5 7.5v9M3.5 10v4M20.5 10v4M6.5 12h11"/>',
    baby: '<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".14"/><path d="M9.3 11v.1M14.7 11v.1M9.5 14.6a3.5 3.5 0 0 0 5 0M12 3.5c-1 1.2-1 2.3 0 3"/>',
    cash: '<rect x="3" y="6.5" width="18" height="11" rx="2.2" fill="currentColor" fill-opacity=".14"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.1M17.5 14.5v.1"/>',
    book: '<path d="M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z" fill="currentColor" fill-opacity=".14"/><path d="M5 17a3 3 0 0 1 3-3h9.5"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" fill="currentColor" fill-opacity=".14"/><path d="M9.5 20.5v-5h5v5"/>'
  };
  // Emoji / symbol → icon name. Pictographs map to the line set; existing tinted badge icons are reused where they exist.
  const EMOJI_ICON = { '✕': 'x', '✓': 'check', '✅': 'checkCircle', '→': 'chevR', '←': 'chevL', '↑': 'arrowUp', '↓': 'arrowDown', '↗': 'arrowUpRight',
    '💾': 'save', '🎙': 'mic', '📷': 'camera', '✂': 'scissors', '⚡': 'bolt', '⚠': 'alert', '✨': 'sparkle', '🗑': 'trash', '⏳': 'clock', '↩': 'undo', '↪': 'redo',
    '✏': 'pencil', '🔐': 'lock', '📎': 'clip', '☁': 'cloud', '🛡': 'shield', '🧮': 'calc', '🔍': 'search', '🤖': 'sparkle', '📥': 'inbox', '⚙': 'gear', '🔥': 'flame',
    '↻': 'refresh', '🍔': 'food', '⛽': 'fuel', '✈': 'travel', '🛒': 'shopping', '📱': 'phone', '🍽': 'dining', '🌍': 'globe', '🏥': 'medical', '🏪': 'store', '🏷': 'tag',
    '💳': 'card', '🏆': 'trophy', '🎯': 'target', '🏁': 'flag', '👥': 'people', '📤': 'upload', '🏦': 'bank', '💼': 'briefcase', '🎉': 'sparkle' };
  // Inline SVG icon (inherits text colour and size). Works in innerHTML templates and in exported standalone HTML.
  function ic(name, extraCls){
    const cls = 'ui-ic' + (extraCls ? ' ' + extraCls : '');
    if (UI_ICON_PATHS[name]) {
      return `<svg class="${cls}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${UI_ICON_PATHS[name]}</svg>`;
    }
    if (ICON_SVGS[name]) {
      return ICON_SVGS[name].replace('<svg ', `<svg class="${cls}" width="1em" height="1em" aria-hidden="true" focusable="false" `);
    }
    return '';
  }
  const PICTO_RE = /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{231A}\u{231B}])\u{FE0F}?/gu;
  function stripPicto(s){ return String(s == null ? '' : s).replace(PICTO_RE, '').replace(/\s{2,}/g, ' ').trim(); }

  // ==================== SAFE STORAGE + AES-GCM INDEXEDDB BIOMETRIC VAULT ====================
  function safeGet(k){ try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }
  function safeSet(k, v){ try { localStorage.setItem(k, v); } catch (_) {} }
  function safeDel(k){ try { localStorage.removeItem(k); } catch (_) {} try { sessionStorage.removeItem(k); } catch (_) {} }

  function b64uEncode(buf){
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function b64uDecode(str){
    const pad = str.replace(/-/g,'+').replace(/_/g,'/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(pad);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  const VaultDB = {
    open(){
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
        const req = indexedDB.open('FoldVaultDB_v6', 3);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('keys')) db.createObjectStore('keys');
          if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache');
          if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async saveOutboxEntry(entry){
      try {
        const db = await this.open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('outbox', 'readwrite');
          tx.objectStore('outbox').put(entry);
          tx.oncomplete = () => res(true);
          tx.onerror = () => rej(tx.error);
        });
      } catch (_) { return false; }
    },
    async loadOutboxEntries(){
      try {
        const db = await this.open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('outbox', 'readonly');
          const req = tx.objectStore('outbox').getAll();
          req.onsuccess = () => res(req.result || []);
          req.onerror = () => rej(req.error);
        });
      } catch (_) { return []; }
    },
    async deleteOutboxEntry(id){
      try {
        const db = await this.open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('outbox', 'readwrite');
          tx.objectStore('outbox').delete(id);
          tx.oncomplete = () => res(true);
          tx.onerror = () => rej(tx.error);
        });
      } catch (_) { return false; }
    },
    async saveKey(key){
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('keys', 'readwrite');
        tx.objectStore('keys').put(key, 'aes_vault_key');
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error);
      });
    },
    async loadKey(){
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('keys', 'readonly');
        const req = tx.objectStore('keys').get('aes_vault_key');
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => rej(req.error);
      });
    },
    async saveCacheBlob(blob){
      try {
        const db = await this.open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('cache', 'readwrite');
          tx.objectStore('cache').put(blob, 'enc_state_v63');
          tx.oncomplete = () => res(true);
          tx.onerror = () => rej(tx.error);
        });
      } catch (_) { return false; }
    },
    async loadCacheBlob(){
      try {
        const db = await this.open();
        return await new Promise((res, rej) => {
          const tx = db.transaction('cache', 'readonly');
          const req = tx.objectStore('cache').get('enc_state_v63');
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => rej(req.error);
        });
      } catch (_) { return null; }
    },
    async clearCache(){
      try {
        const db = await this.open();
        const tx = db.transaction('cache', 'readwrite');
        tx.objectStore('cache').delete('enc_state_v63');
      } catch (_) {}
    },
    async clear(){
      try {
        const db = await this.open();
        const stores = ['keys', 'cache', 'outbox'].filter(s => db.objectStoreNames.contains(s));
        const tx = db.transaction(stores, 'readwrite');
        if (db.objectStoreNames.contains('keys')) tx.objectStore('keys').delete('aes_vault_key');
        if (db.objectStoreNames.contains('cache')) tx.objectStore('cache').delete('enc_state_v63');
        if (db.objectStoreNames.contains('outbox')) tx.objectStore('outbox').clear();
      } catch (_) {}
    }
  };

  let LAST_SEALED_FP = '';
  async function saveEncryptedStateCache(dataObj){
    try {
      if (!window.crypto || !crypto.subtle || !dataObj || dataObj.status !== 'ok') return;
      // v8.8: skip re-encrypting identical data (same server version + no local edits since the last write)
      const fp = (dataObj.dataVersion || '') + '|' + STATE_REV + '|' + (MEM.prfKey ? 'prf' : 'dev');
      if (dataObj.dataVersion && fp === LAST_SEALED_FP) return;
      LAST_SEALED_FP = fp;
      const sealed = await sealJson(dataObj);
      await VaultDB.saveCacheBlob(Object.assign(sealed, { cachedAt: Date.now() }));
    } catch (_) {}
  }

  async function loadEncryptedStateCache(){
    try {
      const blob = await VaultDB.loadCacheBlob();
      if (!blob || !blob.iv || !blob.ct) return null;
      const data = await openJson(blob);
      return (data && data.status === 'ok') ? data : null;
    } catch (_) { return null; }
  }

  async function enqueueOfflineWrite(fnName, postPayload, label){
    const id = 'OFF_' + Date.now() + '_' + Math.floor(100 + Math.random() * 900);
    const clean = Object.assign({}, postPayload, { clientId: postPayload.clientId || id });
    delete clean.token; delete clean.sessionToken; // the live token is attached at flush time
    const record = { id, fnName, postPayload: clean, label: label || fnName, queuedAt: Date.now() };
    try {
      if (!window.crypto || !crypto.subtle) return '';
      const sealed = await sealJson(record);
      await VaultDB.saveOutboxEntry(Object.assign({ id, enc: true, queuedAt: record.queuedAt }, sealed));
      await updateOutboxBadge();
      return id;
    } catch (_) { return ''; }
  }

  async function decodeOutboxEntry(raw){
    if (!raw || !raw.enc) return raw;
    try {
      const out = await openJson(raw);
      return out === undefined ? 'LOCKED' : out;
    } catch (_) { return null; }
  }

  async function updateOutboxBadge(){
    const list = await VaultDB.loadOutboxEntries();
    const n = list.length;
    if ($('outboxCount')) $('outboxCount').textContent = String(n);
    if ($('outboxPill')) $('outboxPill').classList.toggle('show', n > 0);
  }

  async function flushOfflineOutbox(silent){
    if (IS_FLUSHING_OUTBOX || !navigator.onLine) return 0;
    const tok = getActiveToken();
    if (!tok) return 0;
    const rawList = await VaultDB.loadOutboxEntries();
    if (!rawList.length) { await updateOutboxBadge(); return 0; }
    IS_FLUSHING_OUTBOX = true;
    let flushed = 0;
    try {
      rawList.sort((a, b) => (a.queuedAt || 0) - (b.queuedAt || 0));
      for (let i = 0; i < rawList.length; i++) {
        const item = await decodeOutboxEntry(rawList[i]);
        if (item === 'LOCKED') continue; // sealed with the Face ID key; flushes after the next Face ID unlock
        if (!item) {
          // Orphaned encrypted entry (e.g. vault key rotated/cleared) -> purge so badge never jams
          await VaultDB.deleteOutboxEntry(rawList[i].id);
          continue;
        }
        const p = Object.assign({}, item.postPayload, { token: tok });
        try {
          const res = await callServer(item.fnName, [tok, p], p);
          if (res && res.status === 'ok') {
            await VaultDB.deleteOutboxEntry(rawList[i].id);
            flushed++;
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Unlock to sync queued entries.');
            return flushed;
          } else if (res && /busy|retry|timeout|limit|exceeded/i.test(String(res.message || ''))) {
            // [V67R2-06] Transient lock/server busy -> KEEP in outbox & retry next cycle!
            if (!silent) toast('Sheet busy — queued entry kept for automatic retry');
            break;
          } else {
            // Permanent validation/row-shift rejection: drop stuck item & notify user
            await VaultDB.deleteOutboxEntry(rawList[i].id);
            if (!silent) toast('Queued entry skipped: ' + ((res && res.message) || 'conflict'));
          }
        } catch (_) {
          // Still offline -> stop trying rest of queue until connection returns
          break;
        }
      }
      await updateOutboxBadge();
      if (flushed > 0) {
        toast(`☁️ Synced ${flushed} queued offline entr${flushed === 1 ? 'y' : 'ies'}!`);
        await refreshLiveData(true);
      }
      return flushed;
    } finally {
      IS_FLUSHING_OUTBOX = false;
    }
  }
  window.addEventListener('online', () => { if (STATE) flushOfflineOutbox(false); });

  async function detectBiometrics(){
    if (IS_GAS || !window.PublicKeyCredential || !navigator.credentials || !window.crypto || !crypto.subtle) return false;
    try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
    catch (_) { return false; }
  }

  function hasBioVault(){
    return Boolean(safeGet('fold_bio_cred') && safeGet('fold_vault_blob'));
  }

  // ---- v8.0 Face ID key sealing -------------------------------------------------------------
  // 'prf'    = the AES key is derived from the passkey's PRF secret, released by the Secure Enclave only after
  //            Face ID succeeds. Without Face ID the vault cannot be decrypted, even with full access to storage.
  // 'device' = fallback for browsers without WebAuthn PRF: the key lives in IndexedDB and Face ID gates the UI.
  function getBioMode(){ return safeGet('fold_bio_mode') || (hasBioVault() ? 'device' : ''); }
  function getPrfSalt(){
    let s = safeGet('fold_bio_prf_salt');
    if (!s) { s = b64uEncode(crypto.getRandomValues(new Uint8Array(32))); safeSet('fold_bio_prf_salt', s); }
    return b64uDecode(s);
  }
  function prfOutputOf(cred){
    try {
      const ext = cred && typeof cred.getClientExtensionResults === 'function' ? cred.getClientExtensionResults() : {};
      const f = ext && ext.prf && ext.prf.results && ext.prf.results.first;
      if (!f) return null;
      return f instanceof ArrayBuffer ? new Uint8Array(f) : new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
    } catch (_) { return null; }
  }
  function prfEnabledOf(cred){
    try { const ext = cred.getClientExtensionResults(); return ext && ext.prf ? ext.prf.enabled : undefined; } catch (_) { return undefined; }
  }
  async function keyFromPrf(bytes){
    const ikm = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('AutoWealthOS/v8/prf'), info: new TextEncoder().encode('vault-aes-gcm-256') },
      ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function getDeviceKey(){
    let key = await VaultDB.loadKey();
    if (!key) {
      key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await VaultDB.saveKey(key);
    }
    return key;
  }
  // Data at rest (vault, state cache, outbox) uses the Face ID-sealed key whenever it is unlocked in memory.
  async function getDataKey(){
    if (MEM.prfKey) return { key: MEM.prfKey, kid: 'prf' };
    return { key: await getDeviceKey(), kid: 'dev' };
  }
  async function keyForKid(kid){
    if (kid === 'prf') return MEM.prfKey || null;
    return VaultDB.loadKey();
  }
  async function sealJson(obj){
    const { key, kid } = await getDataKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { iv: b64uEncode(iv), ct: b64uEncode(ct), kid };
  }
  async function openJson(blob){
    const key = await keyForKid(blob.kid || 'dev');
    if (!key) return undefined; // sealed with Face ID key that is not unlocked right now
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uDecode(blob.iv) }, key, b64uDecode(blob.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function bioAssert(withPrf){
    const credB64 = safeGet('fold_bio_cred');
    if (!credB64) throw new Error('Face ID is not enrolled on this device.');
    const rpId = safeGet('fold_bio_rp') || window.location.hostname;
    let transports = ['internal'];
    try {
      const parsedT = JSON.parse(safeGet('fold_bio_transports') || '[]');
      if (Array.isArray(parsedT) && parsedT.length) transports = parsedT;
    } catch (_) {}
    const publicKey = {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: rpId,
      allowCredentials: [{ id: b64uDecode(credB64), type: 'public-key', transports: transports }],
      userVerification: 'required',
      timeout: 60000
    };
    if (withPrf) publicKey.extensions = { prf: { eval: { first: getPrfSalt() } } };
    const assertion = await navigator.credentials.get({ publicKey });
    if (!assertion) throw new Error('Biometric verification failed.');
    return assertion;
  }
  // Re-derive the sealed key with one Face ID glance (used after a password unlock in 'prf' mode).
  async function resealPrfKey(){
    IS_BIO_BUSY = true;
    try {
      const out = prfOutputOf(await bioAssert(true));
      if (!out) return false;
      MEM.prfKey = await keyFromPrf(out);
      return true;
    } catch (_) { return false; }
    finally { IS_BIO_BUSY = false; }
  }

  async function encryptAndStoreVault(payloadObj){
    if (getBioMode() === 'prf' && !MEM.prfKey) {
      const ok = await resealPrfKey();
      if (!ok) return false; // keep the previous vault; the next Face ID unlock falls back to password if stale
    }
    const sealed = await sealJson(payloadObj);
    safeSet('fold_vault_blob', JSON.stringify(sealed));
    safeDel('fold_token');
    // With a Face ID-sealed vault the app key lives only inside the vault, never in plain storage
    if (sealed.kid === 'prf') { try { localStorage.removeItem('fold_api_secret'); } catch (_) {} }
    return true;
  }

  async function decryptVault(){
    const raw = safeGet('fold_vault_blob');
    if (!raw) return null;
    const out = await openJson(JSON.parse(raw));
    return out || null;
  }

  async function enrollBiometricFaceId(){
    if (!BIOMETRIC_SUPPORTED) throw new Error('Face ID / Touch ID requires hosting the app on HTTPS (Cloudflare / GitHub Pages).');
    IS_BIO_BUSY = true;
    try {
      const rpId = window.location.hostname;
      safeDel('fold_bio_prf_salt');
      const salt = getPrfSalt();
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rp: { name: 'Auto Wealth OS', id: rpId },
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Auto Wealth OS Vault', displayName: 'Auto Wealth OS Vault' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'required', requireResidentKey: true },
          attestation: 'none',
          timeout: 60000,
          extensions: { prf: { eval: { first: salt } } }
        }
      });
      if (!cred || !cred.rawId) throw new Error('Biometric registration cancelled.');
      const transports = (cred.response && typeof cred.response.getTransports === 'function') ? cred.response.getTransports() : ['internal'];
      safeSet('fold_bio_cred', b64uEncode(cred.rawId));
      safeSet('fold_bio_rp', rpId);
      safeSet('fold_bio_transports', JSON.stringify(transports && transports.length ? transports : ['internal']));
      let out = prfOutputOf(cred);
      if (!out && prfEnabledOf(cred) === true) {
        // Some platforms only evaluate PRF during sign-in: one more Face ID glance seals the key
        try { out = prfOutputOf(await bioAssert(true)); } catch (_) { out = null; }
      }
      MEM.prfKey = out ? await keyFromPrf(out) : null;
      safeSet('fold_bio_mode', MEM.prfKey ? 'prf' : 'device');
      await encryptAndStoreVault({ token: MEM.token, apiUrl: MEM.apiUrl, apiSecret: MEM.apiSecret, expiresAt: MEM.expiresAt });
      safeSet('fold_bio_dismissed', '1');
      if (STATE && STATE.status === 'ok') saveEncryptedStateCache(STATE);
      return getBioMode();
    } finally {
      IS_BIO_BUSY = false;
    }
  }

  async function verifyBiometricAndUnwrap(){
    if (!safeGet('fold_bio_cred')) throw new Error('Face ID is not enrolled on this device.');
    IS_BIO_BUSY = true;
    try {
      const mode = getBioMode();
      // Always ask for the PRF secret: in 'device' mode this silently upgrades the vault when the platform supports it
      const out = prfOutputOf(await bioAssert(true));
      if (out) MEM.prfKey = await keyFromPrf(out);
      if (mode === 'prf' && !MEM.prfKey) throw new Error('Face ID did not release the vault key. Unlock with your password.');
      const vault = await decryptVault();
      if (!vault || !vault.token) throw new Error('Vault unreadable — please unlock once with your password.');
      MEM.token = vault.token;
      if (vault.apiUrl) MEM.apiUrl = vault.apiUrl;
      if (vault.apiSecret) MEM.apiSecret = vault.apiSecret;
      MEM.expiresAt = vault.expiresAt || 0;
      if (mode !== 'prf' && MEM.prfKey) {
        safeSet('fold_bio_mode', 'prf');
        await encryptAndStoreVault({ token: MEM.token, apiUrl: MEM.apiUrl, apiSecret: MEM.apiSecret, expiresAt: MEM.expiresAt });
      }
      return vault;
    } finally {
      IS_BIO_BUSY = false;
    }
  }

  async function clearBiometricVaultOnly(){
    MEM.prfKey = null;
    safeDel('fold_bio_mode');
    safeDel('fold_bio_prf_salt');
    safeDel('fold_bio_cred');
    safeDel('fold_bio_rp');
    safeDel('fold_bio_transports');
    safeDel('fold_vault_blob');
    safeDel('fold_token');
    MEM.token = '';
    await VaultDB.clear();
  }

  async function disableBiometrics(keepSession, wipeConn){
    MEM.prfKey = null;
    safeDel('fold_bio_mode');
    safeDel('fold_bio_prf_salt');
    safeDel('fold_bio_cred');
    safeDel('fold_bio_rp');
    safeDel('fold_bio_transports');
    safeDel('fold_vault_blob');
    await VaultDB.clear();
    if (!keepSession) {
      safeDel('fold_token');
      MEM.token = '';
    }
    if (wipeConn) {
      safeDel('fold_api_url');
      safeDel('fold_api_secret');
      MEM.apiUrl = ''; MEM.apiSecret = '';
      if ($('apiUrlInput')) $('apiUrlInput').value = '';
      if ($('apiSecretInput')) $('apiSecretInput').value = '';
    }
  }

  function getActiveToken(){
    if (MEM.token) return MEM.token;
    try { return localStorage.getItem('fold_token') || sessionStorage.getItem('fold_token') || ''; }
    catch (_) { return ''; }
  }
  function savePlainSession(tok, remember, expiresAt){
    MEM.token = tok;
    MEM.expiresAt = expiresAt || 0;
    if (hasBioVault()) {
      encryptAndStoreVault({ token: MEM.token, apiUrl: MEM.apiUrl, apiSecret: MEM.apiSecret, expiresAt: MEM.expiresAt }).catch(() => {});
      return;
    }
    safeDel('fold_token');
    try {
      if (remember) localStorage.setItem('fold_token', tok);
      else sessionStorage.setItem('fold_token', tok);
    } catch (_) {}
  }

  // Auto-lock & Inactivity Guard
  function getAutoLockMinutes(){
    const v = safeGet('fold_autolock_min');
    return v === '' ? 5 : Number(v);
  }
  function resetIdleTimer(){
    clearTimeout(IDLE_TIMER);
    if (!STATE) return;
    const mins = getAutoLockMinutes();
    if (mins > 0) {
      IDLE_TIMER = setTimeout(() => softLockVault('Auto-locked after inactivity. Unlock to resume.'), mins * 60 * 1000);
    }
  }
  ['pointerdown','keydown','scroll'].forEach(ev => window.addEventListener(ev, resetIdleTimer, { passive: true }));

  // App-switcher privacy shield + background auto-lock (never triggers on native <select>/date pickers or Face ID modal!)
  document.addEventListener('visibilitychange', () => {
    if (IS_BIO_BUSY) return;
    if (document.hidden) {
      HIDDEN_AT = Date.now();
      if (STATE) $('privacyCurtain').classList.add('show');
    } else {
      $('privacyCurtain').classList.remove('show');
      if (!STATE) return;
      const mins = getAutoLockMinutes();
      const awayMs = HIDDEN_AT ? (Date.now() - HIDDEN_AT) : 0;
      if (mins === 0 || (mins > 0 && awayMs >= mins * 60 * 1000)) {
        softLockVault('Vault auto-locked while in background.');
      } else if (getActiveToken()) {
        flushOfflineOutbox(true).then(() => { if (awayMs >= 2 * 60 * 1000) refreshLiveData(true); });
      }
    }
  });

  // ==================== SERVER BRIDGE ====================
  function callServer(fnName, args, postPayload, fetchOpts){
    return new Promise((resolve, reject) => {
      if (IS_GAS) {
        const runner = google.script.run.withSuccessHandler(resolve).withFailureHandler(reject);
        // v8.0: hosted mode uses the same server router as HTTPS (TxnID resolution, cache invalidation, patches)
        if (postPayload && postPayload.action) runner.runFoldAction(postPayload.action, Object.assign({ deviceLabel: getDeviceLabel() }, postPayload));
        else runner[fnName].apply(runner, args || []);
      } else {
        const url = (MEM.apiUrl || $('apiUrlInput').value || safeGet('fold_api_url')).trim();
        const secret = (MEM.apiSecret || $('apiSecretInput').value || safeGet('fold_api_secret')).trim();
        if (!url || !secret) return reject(new Error('Enter your Apps Script /exec URL and Dedicated Fold App Key under Standalone Server Connection.'));
        if (/\/dev(\?|$)/i.test(url)) return reject(new Error('You pasted a /dev test URL. Use your deployed /exec URL from Manage deployments.'));
        if (!/^https:\/\/script\.google\.com\//i.test(url)) return reject(new Error('Server URL must start with https://script.google.com/'));
        MEM.apiUrl = url; MEM.apiSecret = secret;
        safeSet('fold_api_url', url);
        if (getBioMode() !== 'prf') safeSet('fold_api_secret', secret); // Face ID-sealed vault keeps the key encrypted
        const actionName = String((postPayload && postPayload.action) || '');
        const isSafeRead = actionName === 'fold_data' || actionName === 'fold_auth_status' || actionName === 'auth_status';
        const timeoutMs = (fetchOpts && Number(fetchOpts.timeoutMs)) || (actionName === 'ask_fold_ledger' || actionName === 'scan_fold_receipt' ? 35000 : 15000);
        const extSig = fetchOpts && fetchOpts.signal;
        const bodyStr = JSON.stringify(Object.assign({ secret, deviceLabel: getDeviceLabel() }, postPayload));

        const attemptFetch = (attempt) => {
          const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
          let timedOut = false;
          let onExtAbort = null;
          if (ctrl && extSig) {
            if (extSig.aborted) { ctrl.abort(); }
            else {
              onExtAbort = () => ctrl.abort();
              extSig.addEventListener('abort', onExtAbort, { once: true });
            }
          }
          const tId = ctrl ? setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs) : null;
          const init = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: bodyStr };
          if (ctrl) init.signal = ctrl.signal;
          return fetch(url, init).then(async r => {
            if (tId) clearTimeout(tId);
            if (onExtAbort && extSig) extSig.removeEventListener('abort', onExtAbort);
            const text = await r.text();
            if (!r.ok) {
              if (isSafeRead && attempt === 0 && (r.status === 502 || r.status === 503 || r.status === 504)) {
                await new Promise(ok => setTimeout(ok, 900));
                return attemptFetch(1);
              }
              throw new Error(`Server HTTP ${r.status}`);
            }
            let data;
            try { data = JSON.parse(text); }
            catch (_) { throw new Error('Unexpected non-JSON response from Apps Script. Check your /exec URL.'); }
            if (data && (data.code === 'webhook_secret_rejected' || data.code === 'app_key_required' || data.code === 'bad_app_key')) {
              const cf = $('connFields'); if (cf && $('lockScreen').style.display !== 'none') cf.style.display = 'flex';
            }
            return data;
          }).catch(async err => {
            if (tId) clearTimeout(tId);
            if (onExtAbort && extSig) extSig.removeEventListener('abort', onExtAbort);
            if (timedOut) err = new Error('Server timed out — tap Refresh to retry');
            if (isSafeRead && attempt === 0 && (!extSig || !extSig.aborted) && navigator.onLine) {
              await new Promise(ok => setTimeout(ok, 900));
              return attemptFetch(1);
            }
            throw err;
          });
        };
        attemptFetch(0).then(resolve).catch(reject);
      }
    });
  }

  // ==================== METRIC DEFINITIONS (23 FOLD-STYLE EXPLAINERS) ====================
  const METRIC_GUIDE = {
    personal_net_spend: {
      title: 'Personal Net Spend',
      cat: 'This Month',
      short: 'Living spend minus refunds and recoveries.',
      desc: 'Living expenses minus refunds and work/split recoveries. Excludes card bill payments, investments, and tax.',
      formula: 'SUM(Expenses) − SUM(Refunds) − SUM(Recovered Splits/Claims)',
      tip: '',
      related: ['baseline_burn', 'safe_daily_pace', 'budget_health'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        return `${fmtMonthPretty(SELECTED_YM)} (${m.livingCount} txns): <b>${inr(m.netLiving)}</b><br>Baseline: <b>${inr(m.baseline)}</b> | Life Events: <b>${inr(m.netLiving - m.baseline)}</b>`;
      }
    },
    baseline_burn: {
      title: 'Baseline Burn',
      cat: 'This Month',
      short: 'Everyday living spend without one-off spikes.',
      desc: 'Core day-to-day living spend excluding travel, baby, home setup, and one-off events.',
      formula: 'SUM(Expenses − Refunds − Recovered) WHERE EventTag = "Baseline"',
      tip: '',
      related: ['personal_net_spend', 'life_tags', 'trends_horizon'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        const share = m.netLiving > 0 ? Math.round((m.baseline / m.netLiving) * 100) : 0;
        return `${fmtMonthPretty(SELECTED_YM)} Baseline Burn: <b>${inr(m.baseline)}</b> (${share}% of Personal Net Spend)`;
      }
    },
    safe_daily_pace: {
      title: 'Safe Daily Pace',
      cat: 'This Month',
      short: 'Remaining budget divided by days left.',
      desc: 'Remaining headroom across under-budget categories divided by days left in the month.',
      formula: 'SUM(MAX(0, Category Budget − Month Spend)) ÷ Days Remaining in Month',
      tip: '',
      related: ['budget_health', 'personal_net_spend'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        return m.isCurrentMonth
          ? `Remaining Budget Headroom: <b>${inr(m.headroom)}</b> across <b>${m.daysLeft}</b> day(s) left = <b>${inr(m.safeDailyPace)}/day</b>`
          : `${fmtMonthPretty(SELECTED_YM)} is a closed month (Total Budget: <b>${inr(m.totalBudget)}</b> vs Spend: <b>${inr(m.netLiving)}</b>).`;
      }
    },
    income_logged: {
      title: 'Income Logged',
      cat: 'This Month',
      short: 'Salary, dividends, interest, and inflows.',
      desc: 'Total bank inflows from salary, dividends, interest, and bonuses. Refunds reduce spend instead.',
      formula: 'SUM(Transactions) WHERE Type = "Income"',
      tip: '',
      related: ['personal_net_spend', 'investments_flow'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        const sr = m.income > 0 ? Math.round(((m.income - m.netLiving) / m.income) * 100) + '%' : 'N/A';
        return `${fmtMonthPretty(SELECTED_YM)} Income: <b>${inr(m.income)}</b> • Savings Rate: <b>${sr}</b>`;
      }
    },
    investments_flow: {
      title: 'Investments',
      cat: 'Cashflow',
      short: 'Capital moved into SIPs, equity, or retirement.',
      desc: 'Money invested into mutual funds, stocks, EPF, or NPS. Excluded from living spend.',
      formula: 'SUM(Transactions) WHERE Type = "Investment"',
      tip: '',
      related: ['income_logged', 'gross_assets'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        return `${fmtMonthPretty(SELECTED_YM)} Investment Outflow: <b>${inr(m.invest)}</b>`;
      }
    },
    budget_health: {
      title: 'Budgets',
      cat: 'This Month',
      short: 'Category spend vs. monthly caps.',
      desc: 'Category spending compared against your monthly caps, sorted by highest usage first.',
      formula: '% Used = (Month Category Net Spend ÷ Dashboard!B10:B21 Cap) × 100',
      tip: '',
      related: ['safe_daily_pace', 'personal_net_spend'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        return `Total Monthly Budget: <b>${inr(m.totalBudget)}</b> • ${fmtMonthPretty(SELECTED_YM)} Spend: <b>${inr(m.netLiving)}</b>`;
      }
    },
    life_tags: {
      title: 'Life Tags',
      cat: 'This Month',
      short: 'Separates Baseline spend from major events.',
      desc: 'Groups expenses into everyday Baseline vs. Travel, Baby, Car, and Home projects.',
      formula: 'SUM(Personal Net Spend) grouped by EventTag',
      tip: '',
      related: ['baseline_burn', 'personal_net_spend'],
      live: () => `Showing tag distribution for <b>${fmtMonthPretty(SELECTED_YM)}</b>.`
    },
    upcoming_bills: {
      title: 'Upcoming Bills',
      cat: 'This Month',
      short: 'Open card statements and fixed monthly EMIs.',
      desc: 'Unpaid credit card statements combined with fixed Home and Car loan EMIs.',
      formula: 'Open CardBills (Total Due) + Active Monthly Loan EMIs',
      tip: '',
      related: ['card_transfers', 'liabilities'],
      live: () => {
        const bills = ((STATE && STATE.bills) || []).filter(b => !/^paid$/i.test(b.status || ''));
        const emis = ((STATE && STATE.liabilities) || []).filter(l => (l.emi || 0) > 0);
        return `Open Card Bills (${bills.length}): <b>${inr(bills.reduce((a,b)=>a+(b.totalDue||0),0))}</b><br>Monthly Loan EMIs (${emis.length}): <b>${inr(emis.reduce((a,l)=>a+(l.emi||0),0))}</b>`;
      }
    },
    card_transfers: {
      title: 'Card Payments',
      cat: 'Transactions',
      short: 'Bank-to-card settlements excluded from spend.',
      desc: 'Credit card bill repayments marked as transfers so swipes are never double-counted.',
      formula: 'SUM(Transactions) WHERE Type = "Transfer" AND Category = "CreditCardBill"',
      tip: '',
      related: ['personal_net_spend', 'upcoming_bills'],
      live: () => {
        const trfs = ((STATE && STATE.transactions) || []).filter(t => t.type === 'Transfer' && t.category === 'CreditCardBill');
        return `Total CC Bill Transfers logged: <b>${inr(trfs.reduce((a,t)=>a+(t.amount||0),0))}</b> (${trfs.length} payments)`;
      }
    },
    trends_horizon: {
      title: 'Spend Trends',
      cat: 'Trends',
      short: 'Net Spend vs. Baseline over time.',
      desc: 'Rolling weekly, monthly, or quarterly spend comparing total living spend against Baseline.',
      formula: 'Period Δ % = (Current − Previous) ÷ Previous × 100',
      tip: '',
      related: ['baseline_burn', 'budget_health'],
      live: () => `Active Horizon: <b>${HORIZON.toUpperCase()}</b> • Filters: <b>${$('trendCatFilter').value || 'All Categories'}</b> / <b>${$('trendTagFilter').value || 'All Tags'}</b>`
    },
    subscriptions: {
      title: 'Subscriptions',
      cat: 'Trends',
      short: 'Recurring bills normalized to monthly cost.',
      desc: 'Detected recurring memberships and bills, with annual plans divided by 12.',
      formula: 'SUM(Monthly Plans) + SUM(Annual Plans ÷ 12)',
      tip: '',
      related: ['baseline_burn', 'upcoming_bills'],
      live: () => {
        const subs = ((STATE && STATE.subscriptions) || []).filter(x => !/cancel|inactive/i.test(x.status || ''));
        const mo = subs.reduce((a,x) => a + (/annual/i.test(x.cycle) ? x.amount/12 : x.amount), 0);
        return `<b>${subs.length}</b> active subscriptions averaging <b>${inr(mo)}/mo</b> (<b>${inr(mo*12)}/yr</b>).`;
      }
    },
    fees_at_risk: {
      title: 'Fees at Risk',
      cat: 'Cards',
      short: 'Renewal fees not yet waived.',
      desc: 'Upcoming card annual fees (with GST) where waiver spend targets are not yet met.',
      formula: 'SUM(Fee incl. 18% GST) WHERE Fee > 0 AND Target > 0 AND Spend < Target',
      tip: '',
      related: ['fees_saved', 'waiver_spend_left', 'prior_adj'],
      live: () => `Waivable Fees at Risk: <b>${inr(((STATE && STATE.summary) || {}).waivableFeesAtRisk || 0)}</b>`
    },
    fees_saved: {
      title: 'Fees Waived',
      cat: 'Cards',
      short: 'Annual fees already waived via spend.',
      desc: 'Card renewal fees already waived after crossing the annual spend threshold.',
      formula: 'SUM(Fee incl. 18% GST) WHERE Target > 0 AND Qualifying Spend ≥ Target',
      tip: '',
      related: ['fees_at_risk', 'waiver_spend_left'],
      live: () => `Fees Waived This Cycle: <b>${inr(((STATE && STATE.summary) || {}).feesWaived || 0)}</b>`
    },
    waiver_spend_left: {
      title: 'Waiver Gap',
      cat: 'Cards',
      short: 'Remaining spend needed to waive fees.',
      desc: 'Additional qualifying spend needed across fee-bearing waivable cards only.',
      formula: 'SUM(MAX(0, Waiver Target − Qualifying Spend)) across waivable cards',
      tip: '',
      related: ['fees_at_risk', 'prior_adj'],
      live: () => {
        const cards = ((STATE && STATE.cards) || []).filter(c => (c.remainingSpend || 0) > 0 && (c.feeInclGst || 0) > 0);
        return cards.length ? cards.map(c => `${esc(c.name)}: <b>${inr(c.remainingSpend)}</b> left (saves ${inr(c.feeInclGst)})`).join('<br>') : 'All waivable cards have hit target!';
      }
    },
    prior_adj: {
      title: 'Fee Waivers',
      cat: 'Cards',
      short: 'Spend progress plus pre-tracking adjustments.',
      desc: 'Cycle spend plus any manual prior-spend adjustment for the current card anniversary year.',
      formula: 'Qualifying Spend = Logged Spend in Cycle + Prior / Manual Spend Adj',
      tip: '',
      related: ['waiver_spend_left', 'fees_at_risk'],
      live: () => `Tracking <b>${((STATE && STATE.cards) || []).length}</b> credit cards with two-way Google Sheet sync.`
    },
    rewards_vault: {
      title: 'Rewards Vault',
      cat: 'Cards',
      short: 'Estimated rupee value of points and miles.',
      desc: 'Verified loyalty balances plus estimated points earned since the last sync.',
      formula: '(Verified Points + Est. New Points − Redeemed) × Est. Value / Point (₹)',
      tip: '',
      related: ['fees_at_risk', 'prior_adj'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        return `Total Points: <b>${(s.totalVerifiedPoints || 0).toLocaleString('en-IN')} pts</b> • Est. Value: <b>${inr(s.totalRewardValue || 0)}</b>`;
      }
    },
    net_worth: {
      title: 'Net Worth',
      cat: 'Wealth',
      short: 'Cash and investments minus all debt.',
      desc: 'Total bank cash plus investments minus loans and unpaid or unbilled card balances.',
      formula: 'Liquid Cash + Portfolio Holdings (+ Est. Home if toggled) − Total Liabilities',
      tip: '',
      related: ['gross_assets', 'liabilities', 'unrealized_pl'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        const inc = $('homeEquityToggle') && $('homeEquityToggle').checked;
        const homeAdd = inc ? HOME_EQUITY_EST : 0;
        const nw = (s.grossAssets || 0) + homeAdd - (s.totalLiabilities || 0);
        return `Cash <b>${inrShort(s.liquidCash || 0)}</b> + Portfolio <b>${inrShort(s.investmentsTotal || 0)}</b>${inc ? ` + Home <b>${inrShort(homeAdd)}</b>` : ''} − Liabilities <b>${inrShort(s.totalLiabilities || 0)}</b> = <b>${inrShort(nw)}</b>`;
      }
    },
    gross_assets: {
      title: 'Gross Assets',
      cat: 'Wealth',
      short: 'Bank balances plus portfolio market value.',
      desc: 'Total cash, mutual funds, Indian stocks, global stock, and retirement balances.',
      formula: 'Bank Balances (Accounts) + Current Market Value (Holdings)',
      tip: '',
      related: ['net_worth', 'asset_allocation', 'portfolio_holdings'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        return `Liquid Cash: <b>${inrShort(s.liquidCash || 0)}</b><br>Investments: <b>${inrShort(s.investmentsTotal || 0)}</b><br>Gross Assets: <b>${inrShort(s.grossAssets || 0)}</b>`;
      }
    },
    liabilities: {
      title: 'Loans & Dues',
      cat: 'Wealth',
      short: 'Loan principals plus card balances.',
      desc: 'Home and car loan principals plus billed unpaid and current unbilled card spend.',
      formula: 'Loan Principals + Unpaid Card Bills + Unbilled Card Cycle Spend',
      tip: '',
      related: ['net_worth', 'upcoming_bills'],
      live: () => {
        const liabs = (STATE && STATE.liabilities) || [];
        return liabs.length ? liabs.map(l => `${esc(l.name)}: <b>${inrShort(l.outstanding)}</b>`).join('<br>') : 'No liabilities logged.';
      }
    },
    unrealized_pl: {
      title: 'Unrealized P/L',
      cat: 'Wealth',
      short: 'Current market gain or loss vs. cost.',
      desc: 'Paper profit or loss across your current holdings relative to invested cost.',
      formula: 'Current Portfolio Value − Total Invested Cost',
      tip: '',
      related: ['gross_assets', 'portfolio_holdings'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        const pct = (s.investedTotal || 0) > 0 ? ((s.unrealizedPL / s.investedTotal) * 100).toFixed(1) : '0.0';
        return `Current: <b>${inrShort(s.investmentsTotal || 0)}</b> • Cost: <b>${inrShort(s.investedTotal || 0)}</b><br>P/L: <b>${(s.unrealizedPL >= 0 ? '+' : '') + inrShort(s.unrealizedPL || 0)} (${pct}%)</b>`;
      }
    },
    asset_allocation: {
      title: 'Asset Allocation',
      cat: 'Wealth',
      short: 'Portfolio mix by asset class.',
      desc: 'Split of gross assets across Indian equity, global stock, retirement, fixed income, and cash.',
      formula: 'Asset Class % = (Class Current Value ÷ Total Gross Assets) × 100',
      tip: '',
      related: ['rebalance_guardrails', 'gross_assets'],
      live: () => ((STATE && STATE.allocation) || []).map(a => `${esc(a.assetClass)}: <b>${a.currentPct}%</b> (${inrShort(a.currentValue)})`).join('<br>') || 'No allocation data.'
    },
    rebalance_guardrails: {
      title: 'Rebalance',
      cat: 'Wealth',
      short: 'Flags asset classes drifting over ±5%.',
      desc: 'Compares current allocation against your target weights to flag ±5% drift.',
      formula: 'Variance % = Actual % − Target % | Rebalance ₹ = Target Value − Current Value',
      tip: '',
      related: ['asset_allocation', 'portfolio_holdings'],
      live: () => {
        const alerts = ((STATE && STATE.allocation) || []).filter(a => !/within/i.test(a.status || ''));
        return alerts.length ? `<b>${alerts.length}</b> class(es) outside guardrail:<br>` + alerts.map(a => `${esc(a.assetClass)}: <b>${a.currentPct}%</b> vs <b>${a.targetPct}%</b>`).join('<br>') : 'All classes within guardrails!';
      }
    },
    portfolio_holdings: {
      title: 'Holdings',
      cat: 'Wealth',
      short: 'Live-priced funds, stocks, and retirement.',
      desc: 'All mutual funds, equities, global stock, and retirement accounts at latest NAV/price.',
      formula: 'Current Value = Units × Live NAV / Price | P/L = Current Value − Invested',
      tip: '',
      related: ['unrealized_pl', 'asset_allocation'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        return `<b>${((STATE && STATE.holdings) || []).length}</b> holdings totaling <b>${inrShort(s.investmentsTotal || 0)}</b>`;
      }
    },
    spend_velocity: {
      title: 'Spend Pace',
      cat: 'This Month',
      short: 'Cumulative spend vs. ideal monthly pace.',
      desc: 'Day-by-day cumulative spend plotted against linear budget pace and last month.',
      formula: 'Running Day Total = SUM(Personal Net Spend from Day 1..D) vs. (Budget ÷ Days) × D',
      tip: '',
      related: ['safe_daily_pace', 'budget_health', 'personal_net_spend'],
      live: () => {
        const m = getMonthStats(SELECTED_YM);
        const idealToday = m.totalBudget > 0 ? Math.round((m.totalBudget / m.daysInMonth) * m.curDay) : 0;
        const diff = idealToday - m.netLiving;
        return `Day ${m.curDay}/${m.daysInMonth}: Spent <b>${inr(m.netLiving)}</b> vs Ideal Pace <b>${inr(idealToday)}</b> (${diff >= 0 ? '<b>' + inr(diff) + ' below pace</b>' : '<b>' + inr(Math.abs(diff)) + ' ahead of pace</b>'})`;
      }
    },
    free_cash_30d: {
      title: '30-Day Free Cash',
      cat: 'Wealth',
      short: 'Liquid cash minus next 30-day obligations.',
      desc: 'Bank cash minus open card statements, upcoming EMIs, bank/UPI subscriptions, and fixed bills over 30 days.',
      formula: 'Liquid Cash − Open Card Bills − Monthly Loan EMIs − Bank/UPI Subs & Fixed Bills',
      tip: '',
      related: ['upcoming_bills', 'liabilities', 'subscriptions'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        return `Liquid Cash <b>${inrShort(s.liquidCash || 0)}</b> − Open Bills <b>${inr(s.openBillsTotal || 0)}</b> − EMIs <b>${inr(s.monthlyEmisTotal || 0)}</b> − Subs/Fixed <b>${inr((s.monthlySubsTotal || 0) + (s.fixedBillsTotal || 0))}</b> = <b>${inrShort(s.next30dFreeCash || 0)}</b>`;
      }
    },
    card_checkout: {
      title: 'Best Card',
      cat: 'Cards',
      short: 'Ranks cards by earn, cap, float, and waiver.',
      desc: 'Scores active cards in real time by category earn rate, monthly cap splits, waiver progress, float days, and utilization.',
      formula: 'Score = Category Earn Fit + Monthly Cap Guard + Waiver/Milestone Urgency + Interest-Free Float − Utilization Penalty',
      tip: '',
      related: ['card_float', 'waiver_spend_left', 'fees_at_risk', 'rewards_vault'],
      live: () => {
        const openW = ((STATE && STATE.cards) || []).filter(c => !c.archived && (c.feeInclGst || 0) > 0 && (c.remainingSpend || 0) > 0);
        const activeC = ((STATE && STATE.cards) || []).filter(c => !c.archived).length;
        return `Scoring <b>${activeC}</b> active card(s) • <b>${openW.length}</b> still working toward annual fee waiver.`;
      }
    },
    sinking_funds: {
      title: 'Sinking Funds',
      cat: 'Trends',
      short: 'Monthly set-asides for irregular costs.',
      desc: 'Monthly reserve pots for predictable lumpy bills like insurance, travel, or home upkeep.',
      formula: 'Progress % = (Saved in Pot ÷ Target Goal) × 100',
      tip: '',
      related: ['baseline_burn', 'free_cash_30d'],
      live: () => {
        const sf = (STATE && STATE.sinkingFunds) || [];
        const totMo = sf.reduce((a, f) => a + (Number(f.monthly) || 0), 0);
        const totSaved = sf.reduce((a, f) => a + (Number(f.saved) || 0), 0);
        return `<b>${sf.length}</b> active pots • Saved <b>${inr(totSaved)}</b> • Target Allocation <b>${inr(totMo)}/mo</b>`;
      }
    },
    nw_attribution: {
      title: 'Net Worth Growth',
      cat: 'Wealth',
      short: 'Splits monthly change into savings vs. markets.',
      desc: 'Separates monthly net worth gains into new capital saved versus market returns.',
      formula: 'Δ Net Worth = New Capital Added + Market Gains',
      tip: '',
      related: ['net_worth', 'unrealized_pl'],
      live: () => {
        const mc = (STATE && STATE.monthlyClose) || [];
        return mc.length ? `Tracking <b>${mc.length}</b> closed month(s) from Monthly_Close.` : 'First automated monthly snapshot logs on the 1st of next month at 7:00 AM IST.';
      }
    },
    cashflow_timeline: {
      title: '30-Day Cash Flow',
      cat: 'Wealth',
      short: 'Projected daily bank balance and lowest dip.',
      desc: 'Plots scheduled bills, EMIs, fixed costs, and salary inflows across the next 30 days to surface the lowest balance day.',
      formula: 'Daily Balance(d) = Liquid Cash + Inflows(1..d) − Outflows(1..d) | Trough = MIN(Daily Balance)',
      tip: '',
      related: ['free_cash_30d', 'upcoming_bills'],
      live: () => {
        const proj = build30DayCashflowProjection();
        return `Starting Cash: <b>${inrShort(proj.startCash)}</b><br>Lowest Trough: <b>${inrShort(proj.minBal)}</b> on <b>${esc(proj.minDate)}</b> (${proj.events.length} scheduled events)`;
      }
    },
    claims_hub: {
      title: 'Claims & Splits',
      cat: 'Transactions',
      short: 'Work reimbursements and shared expense splits.',
      desc: 'Tracks reimbursable work claims and friend splits from unclaimed to recovered.',
      formula: 'Owed Back = SUM(MAX(0, Amount − Recovered)) WHERE ClaimStatus IN ("Unclaimed","Submitted")',
      tip: '',
      related: ['personal_net_spend', 'receipt_scanner'],
      live: () => {
        const items = getClaimTransactions();
        const owed = items.filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted').reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)), 0);
        return `Open Claims: <b>${items.filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted').length}</b> totaling <b>${inr(owed)}</b> owed back.`;
      }
    },
    loan_simulator: {
      title: 'Loan Payoff Simulator',
      cat: 'Wealth',
      short: 'Interest and months saved from prepayments.',
      desc: 'Simulates exact reducing-balance amortization for lump sums or annual EMI step-ups.',
      formula: 'Monthly Interest = Principal × (Rate ÷ 12) | Principal Reduction = EMI − Interest',
      tip: '',
      related: ['liabilities', 'net_worth'],
      live: () => {
        const loans = ((STATE && STATE.liabilities) || []).filter(l => (l.emi || 0) > 0 && (l.outstanding || 0) > 0);
        return `Simulating across <b>${loans.length}</b> active amortizing loan(s) with total EMI <b>${inr(loans.reduce((a,l)=>a+(l.emi||0),0))}/mo</b>.`;
      }
    },
    receipt_scanner: {
      title: 'Receipt Scanner',
      cat: 'Transactions',
      short: 'Auto-fills expenses from a bill photo.',
      desc: 'Extracts date, merchant, total, and category from a receipt photo and optionally archives it to Drive.',
      formula: 'Compressed JPEG (~200 KB) -> Gemini Multimodal JSON -> Wealth_OS_Receipts Drive URL',
      tip: '',
      related: ['claims_hub', 'offline_queue'],
      live: () => 'Available inside the <b>+ Log</b> modal via the <b>' + ic('camera') + 'Scan</b> button.'
    },
    offline_queue: {
      title: 'Offline Outbox',
      cat: 'Security',
      short: 'Queues offline edits and syncs on reconnect.',
      desc: 'Stores entries created offline in encrypted local storage and syncs automatically once back online.',
      formula: 'Offline Write -> AES-GCM IndexedDB Outbox -> Auto-Flush on online event (RefID deduped)',
      tip: '',
      related: ['receipt_scanner', 'personal_net_spend'],
      live: () => `Pending offline writes right now: <b>${$('outboxCount') ? $('outboxCount').textContent : '0'}</b>`
    },
    emergency_runway: {
      title: 'Emergency Runway',
      cat: 'Wealth',
      short: 'Months of core expenses covered by cash.',
      desc: 'Liquid bank and fund cash divided by your 6-month average Baseline spend (toggleable with EMIs).',
      formula: 'Runway (Months) = Total Liquid Cash ÷ 6-Month Avg Monthly Baseline Burn',
      tip: '',
      related: ['free_cash_30d', 'baseline_burn', 'net_worth'],
      live: () => {
        const s = (STATE && STATE.summary) || {};
        return `Liquid Cash: <b>${inrShort(s.liquidCash || 0)}</b><br>Runway (Incl. EMIs): <b>${s.runwayMonthsInclLoans || 0} mo</b> • (Excl. EMIs): <b>${s.runwayMonthsExclLoans || 0} mo</b>`;
      }
    },
    top_merchants: {
      title: 'Top Merchants',
      cat: 'Trends',
      short: 'Highest-spend merchants in the current view.',
      desc: 'Ranks where spending concentrated most under your active date and category filters.',
      formula: 'SUM(Personal Net Spend) grouped by Merchant, sorted descending',
      tip: '',
      related: ['trends_horizon', 'personal_net_spend'],
      live: () => `Showing top merchants for <b>${$('trendCatFilter').value || 'All Categories'}</b> / <b>${$('trendTagFilter').value || 'All Tags'}</b>.`
    },
    fixed_bills: {
      title: 'Fixed Bills',
      cat: 'This Month',
      short: 'Recurring household outflows off-card.',
      desc: 'Monthly non-card obligations like society maintenance, staff, and broadband included in 30-day cash flow.',
      formula: 'Total Monthly Fixed Bills = SUM(Active rows in Config!D2:G)',
      tip: '',
      related: ['cashflow_timeline', 'free_cash_30d'],
      live: () => `<b>${((STATE && STATE.fixedBills) || []).filter(b => b.active).length}</b> active fixed bill(s) totaling <b>${inr(((STATE && STATE.summary) || {}).fixedBillsTotal || 0)}/mo</b>.`
    },
    card_float: {
      title: 'Interest-Free Float',
      cat: 'Cards',
      short: 'Credit days left before payment is due.',
      desc: 'Days until statement close plus grace period, alongside live credit utilization.',
      formula: 'Interest-Free Days = Days to Next Statement Close + 20 Grace Days | Utilization = (Unbilled + Open Bill) ÷ Limit',
      tip: '',
      related: ['card_checkout', 'waiver_spend_left'],
      live: () => `Active cards with Billing Day configured: <b>${((STATE && STATE.cards) || []).filter(c => !c.archived && c.billingDay).length}</b>.`
    },
    fire_simulator: {
      title: 'FIRE Forecast',
      cat: 'Wealth',
      short: 'Multi-year corpus and independence estimate.',
      desc: 'Projects investable net worth with SIP step-ups, expected return, and inflation against a 25× annual Baseline target.',
      formula: 'Real Corpus = Nominal Corpus ÷ (1 + Inflation)^Years | FIRE Target = 25 × Annual Baseline Burn',
      tip: '',
      related: ['net_worth', 'xirr_benchmark', 'emergency_runway'],
      live: () => `Starting Investable NW: <b>${inrShort(((STATE && STATE.summary) || {}).netWorth || 0)}</b>`
    },
    cashflow_sankey: {
      title: 'Cash Flow',
      cat: 'Trends',
      short: 'How inflows split into spend, EMIs, and savings.',
      desc: 'Traces total inflows across taxes, EMIs, Baseline spend, life events, investments, and surplus.',
      formula: 'Inflows = Taxes + Loan EMIs + Baseline Living + Life Events + Investments + Net Cash Surplus',
      tip: '',
      related: ['personal_net_spend', 'baseline_burn', 'income_logged'],
      live: () => `Viewing <b>${SANKEY_PERIOD.toUpperCase()}</b> money flow.`
    },
    spend_heatmap: {
      title: 'Month Activity',
      cat: 'This Month',
      short: 'Daily spend intensity and zero-spend days.',
      desc: 'Calendar view of daily spend intensity highlighting ₹0 no-spend days and spike days.',
      formula: 'Tile Intensity = Daily Net Living Spend ÷ (Monthly Budget ÷ Days in Month)',
      tip: '',
      related: ['spend_velocity', 'safe_daily_pace'],
      live: () => `Showing daily rhythm for <b>${fmtMonthPretty(SELECTED_YM)}</b>.`
    },
    xirr_benchmark: {
      title: 'XIRR vs. Nifty 50',
      cat: 'Wealth',
      short: 'Cashflow-weighted return vs. Nifty 50.',
      desc: 'Annualized portfolio return weighted by buy and SIP dates, compared against Nifty 50.',
      formula: 'NPV(XIRR) = Σ Cashflow_i ÷ (1 + XIRR)^((Date_i − Date_0)/365.25) = 0 | Alpha = Indian Equity XIRR − Nifty 50',
      tip: '',
      related: ['unrealized_pl', 'portfolio_holdings', 'fire_simulator'],
      live: () => {
        const b = (STATE && STATE.benchmark) || {};
        return `Portfolio: <b>${b.portfolioXirr != null ? b.portfolioXirr + '%' : '—'}</b> • Indian Equity: <b>${b.indianEquityXirr != null ? b.indianEquityXirr + '%' : '—'}</b> • Nifty 50: <b>${b.nifty1Y || 12.8}%</b>`;
      }
    },
    anomaly_radar: {
      title: 'Spend Alerts',
      cat: 'This Month',
      short: 'Flags bill hikes and unusually fast spend.',
      desc: 'Surfaces recurring bill increases over 10%, fast-burning categories, and outlier charges.',
      formula: 'Creep: Latest ≥ 1.10× Prior Median | Velocity: Day-Normalized Cat Spend ≥ 1.25× 3-Mo Avg',
      tip: '',
      related: ['subscriptions', 'budget_health'],
      live: () => `Active radar alerts right now: <b>${((STATE && STATE.anomalies) || []).length}</b>`
    },
    ice_vault: {
      title: 'Emergency Brief',
      cat: 'Security',
      short: 'Offline family directory of accounts and loans.',
      desc: 'Compiles active banks, loans, cards, and holdings into a printable or encrypted offline brief without passwords.',
      formula: 'PBKDF2 (250k rounds SHA-256) + AES-GCM-256 Zero-Dependency Offline Decryptor',
      tip: '',
      related: ['net_worth', 'liabilities'],
      live: () => `Ready across <b>${((STATE && STATE.accounts) || []).filter(a => !a.archived).length}</b> accounts & <b>${((STATE && STATE.holdings) || []).length}</b> holdings.`
    },
    year_in_pixels: {
      title: 'Year Activity',
      cat: 'Trends',
      short: '52-week map of daily spending rhythm.',
      desc: 'Trailing 52-week grid of daily spend intensity and your longest zero-spend streak.',
      formula: 'Cell Intensity = Daily Personal Net Spend vs. Daily Budget Pace',
      tip: '',
      related: ['spend_heatmap', 'spend_rhythm'],
      live: () => `Scanning trailing 52 weeks across <b>${((STATE && STATE.transactions) || []).length}</b> logged transactions.`
    },
    spend_rhythm: {
      title: 'Spend Rhythm',
      cat: 'Trends',
      short: 'Weekday vs. weekend and payday spend patterns.',
      desc: 'Compares average spend across Mon–Sun and Weeks 1–4 of the month.',
      formula: 'Avg Spend per Day-of-Week & Month-Week Bucket (within active Trends filters)',
      tip: '',
      related: ['year_in_pixels', 'trends_horizon'],
      live: () => `Filtered by <b>${$('trendCatFilter').value || 'All Categories'}</b> / <b>${$('trendTagFilter').value || 'All Tags'}</b>.`
    },
    card_gantt: {
      title: 'Interest-Free Float',
      cat: 'Cards',
      short: 'Visual float window for each active card.',
      desc: 'Shows interest-free credit days available if you swipe each card today, sorted longest first.',
      formula: 'Float Days = (Next Statement Close − Today) + 20 Grace Days',
      tip: '',
      related: ['card_float', 'card_checkout'],
      live: () => `Tracking billing cycles for <b>${((STATE && STATE.cards) || []).filter(c => !c.archived && c.billingDay).length}</b> active card(s).`
    },
    portfolio_treemap: {
      title: 'Holdings Heatmap',
      cat: 'Wealth',
      short: 'Holdings sized by value, shaded by return.',
      desc: 'Proportional tiles sized by current value and shaded by P/L % or XIRR.',
      formula: 'Tile Weight = Holding Current Value ÷ Top Holdings Sum | Color = P/L % or XIRR %',
      tip: '',
      related: ['portfolio_holdings', 'xirr_benchmark'],
      live: () => `Displaying top holdings out of <b>${((STATE && STATE.holdings) || []).length}</b> total positions.`
    }
  };

  function openMetricSheet(key){
    const m = METRIC_GUIDE[key];
    if (!m) return;
    hideHoverTip();
    $('msTitle').textContent = m.title;
    $('msBadge').textContent = m.cat;
    const liveHtml = STATE && typeof m.live === 'function' ? m.live() : '';
    const relHtml = (m.related || []).filter(k => METRIC_GUIDE[k]).map(k =>
      `<button type="button" class="ms-chip" data-open-metric="${esc(k)}">${esc(METRIC_GUIDE[k].title)}</button>`
    ).join('');
    $('msContent').innerHTML = `
      <p class="ms-desc">${esc(m.desc)}</p>
      ${liveHtml ? `<div class="ms-box"><div class="ms-box-title">Live Figures</div><div class="ms-live num secret-num">${liveHtml}</div></div>` : ''}
      ${relHtml ? `<div class="ms-box-title u6">Related</div><div class="ms-related">${relHtml}</div>` : ''}
      <button type="button" class="btn-outline u8" id="msAllGlossaryBtn">All Metric Definitions</button>`;
    $('metricSheet').classList.add('show');
  }

  function openGlossarySheet(){
    hideHoverTip();
    $('msTitle').textContent = 'Metric Glossary';
    $('msBadge').textContent = Object.keys(METRIC_GUIDE).length + ' Metrics';
    const items = Object.entries(METRIC_GUIDE).map(([k, m]) => `
      <div class="glossary-item" data-open-metric="${esc(k)}">
        <div class="u24">
          <span class="li-title">${esc(m.title)}</span>
          <span class="badge b-gray">${esc(m.cat)}</span>
        </div>
        <div class="li-meta u20">${esc(m.short)}</div>
      </div>`).join('');
    $('msContent').innerHTML = `<p class="sec-sub u21">Tap any metric for its exact formula, live breakdown & insight.</p>${items}`;
    $('metricSheet').classList.add('show');
  }

  const hoverTip = $('hoverTip');
  function hideHoverTip(){ hoverTip.style.display = 'none'; }
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const trigger = e.target.closest('[data-metric]');
    if (!trigger) return;
    const m = METRIC_GUIDE[trigger.dataset.metric];
    if (!m) return;
    hoverTip.innerHTML = `<strong>${esc(m.title)}</strong>${esc(m.short)}<span class="tip-hint">Click for formula & live breakdown</span>`;
    hoverTip.style.display = 'block';
    const rect = trigger.getBoundingClientRect();
    const tw = hoverTip.offsetWidth || 250;
    const left = Math.min(window.innerWidth - tw - 12, Math.max(12, rect.left));
    const top = rect.bottom + 8 + hoverTip.offsetHeight > window.innerHeight ? Math.max(12, rect.top - hoverTip.offsetHeight - 8) : rect.bottom + 8;
    hoverTip.style.left = left + 'px';
    hoverTip.style.top = top + 'px';
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse') return;
    if (e.target.closest('[data-metric]')) hideHoverTip();
  });
  document.addEventListener('click', e => {
    const insideSheet = e.target.closest('[data-open-metric]');
    if (insideSheet) { e.stopPropagation(); openMetricSheet(insideSheet.dataset.openMetric); return; }
    if (e.target.id === 'msAllGlossaryBtn') { openGlossarySheet(); return; }
    const trigger = e.target.closest('[data-metric]');
    if (trigger && !e.target.closest('a, input, select')) {
      e.stopPropagation();
      openMetricSheet(trigger.dataset.metric);
    }
  });
  $('msClose').addEventListener('click', () => $('metricSheet').classList.remove('show'));
  $('metricSheet').addEventListener('click', e => { if (e.target === $('metricSheet')) $('metricSheet').classList.remove('show'); });
  $('glossaryBtn').addEventListener('click', openGlossarySheet);

  // ==================== SECURITY & FACE ID SETTINGS SHEET ====================
  function openSecuritySheet(){
    const bioOn = hasBioVault();
    const curMin = getAutoLockMinutes();
    const curGlass = safeGet('fold_glass_mode') || 'balanced';
    const expStr = MEM.expiresAt ? new Date(MEM.expiresAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : 'Active';
    $('secModeBadge').textContent = bioOn ? 'Face ID' : (IS_GAS ? 'Hosted' : 'Locked');
    $('secSheetBody').innerHTML = `
      <div class="ms-box">
        <div class="ms-box-title">Vault Status</div>
        <div class="kv-row"><span class="kv-k">Face ID</span><span class="kv-v">${bioOn ? (getBioMode() === 'prf' ? 'Active — key sealed by Face ID' : 'Active — device lock') : (BIOMETRIC_SUPPORTED ? 'Available' : 'HTTPS Only')}</span></div>
        ${bioOn && getBioMode() !== 'prf' ? '<div class="ms-tip u10">This browser cannot seal the vault key with Face ID yet, so Face ID guards the screen only. It upgrades automatically on a Face ID unlock once supported.</div>' : ''}
        <div class="kv-row"><span class="kv-k">Session</span><span class="kv-v">Until ${esc(expStr)}</span></div>
        <div class="kv-row"><span class="kv-k">Privacy Curtain</span><span class="kv-v">Active</span></div>
        <div class="kv-row"><span class="kv-k">Offline Outbox</span><span class="kv-v">${Number($('outboxCount').textContent || 0)} queued</span></div>
      </div>

      ${(() => {
        const sh = (STATE && STATE.systemHealth) || {};
        const pingStr = sh.lastPingAt ? new Date(sh.lastPingAt).toLocaleString('en-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '—';
        const chatM = (sh.lastOkChatModel || sh.lastOkModel || 'Auto').replace(/^gemini-/, '');
        const batchM = (sh.lastOkModel || 'Auto').replace(/^gemini-/, '');
        return `<div class="ms-box">
          <div class="ms-box-title">System Health (App v${APP_VERSION} · Server v${esc(sh.version || '?')})</div>
          <div class="kv-row"><span class="kv-k">AI Models</span><span class="kv-v">${esc(chatM)}${batchM !== chatM ? ' · ' + esc(batchM) : ''}${sh.cooldownCount ? ' (' + sh.cooldownCount + ' cooling)' : ''}</span></div>
          <div class="kv-row"><span class="kv-k">Payload Cache</span><span class="kv-v">${sh.cacheChunks ? sh.cacheChunks + ' chunk' + (sh.cacheChunks === 1 ? '' : 's') + ' (' + sh.cacheKb + ' KB)' : 'Warm on sync'}</span></div>
          <div class="kv-row"><span class="kv-k">Email Quota Left</span><span class="kv-v">${sh.mailQuotaLeft != null ? sh.mailQuotaLeft + ' / day' : '—'}</span></div>
          <div class="kv-row"><span class="kv-k">Last SMS Heartbeat</span><span class="kv-v">${esc(pingStr)}</span></div>
          ${sh.perf && sh.perf.requests ? `<div class="kv-row"><span class="kv-k">Server Speed</span><span class="kv-v">${sh.perf.cacheHitPct}% instant · build ${esc(String(sh.perf.buildMedianMs || '—'))} ms</span></div>` : ''}
          <div class="kv-row"><span class="kv-k">Sheet Backup</span><span class="kv-v">${sh.lastBackup ? esc(sh.lastBackup) : 'Weekly (Sunday)'}</span></div>
          ${sh.emailAuthMode ? `<div class="kv-row"><span class="kv-k">Email Sender Check</span><span class="kv-v">${esc(sh.emailAuthMode === 'quarantine' ? 'Quarantine' : (sh.emailAuthMode === 'off' ? 'Off' : 'Monitoring'))}</span></div>` : ''}
        </div>`;
      })()}

      <div class="ms-box">
        <div class="ms-box-title">Appearance & Liquid Glass</div>
        <div class="lg-seg" id="secGlassSeg" role="radiogroup" aria-label="Liquid Glass Intensity">
          <button type="button" data-glass-opt="clear" class="${curGlass==='clear'?'active':''}">Clear</button>
          <button type="button" data-glass-opt="balanced" class="${curGlass==='balanced'?'active':''}">Balanced</button>
          <button type="button" data-glass-opt="frosted" class="${curGlass==='frosted'?'active':''}">Frosted</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
          <button type="button" class="btn-outline u25" id="secThemeBtn">Theme: ${themeLabel()}</button>
          <button type="button" class="btn-outline u25" id="secGlossaryBtn">Metric Guide</button>
        </div>
      </div>

      <div class="ms-box">
        <div class="ms-box-title">Auto-Lock</div>
        <select id="autoLockSel" class="input-box" style="padding:10px 12px;font-size:15px;">
          <option value="0" ${curMin===0?'selected':''}>Immediately</option>
          <option value="2" ${curMin===2?'selected':''}>After 2 minutes</option>
          <option value="5" ${curMin===5?'selected':''}>After 5 minutes</option>
          <option value="15" ${curMin===15?'selected':''}>After 15 minutes</option>
        </select>
      </div>

      ${BIOMETRIC_SUPPORTED ? (bioOn
        ? `<button type="button" class="btn-primary btn-faceid u6" id="secReenrollBioBtn">Re-register Face ID</button><button type="button" class="btn-outline" id="secDisableBioBtn">Disable Face ID</button>`
        : `<button type="button" class="btn-primary btn-faceid u6" id="secEnableBioBtn">Enable Face ID</button>`
      ) : `<div class="ms-tip u6">Host on HTTPS (GitHub Pages or Cloudflare Pages) to enable Face ID and persistent sessions.</div>`}

      <div class="ms-box u8">
        <div class="ms-box-title">Home Layout</div>
        <button type="button" class="btn-outline u21" id="secLayoutBtn">Customize layout…</button>
        <div class="sec-trust-row">
          <button type="button" class="btn-outline" id="secHealthBtn">Data health</button>
          <button type="button" class="btn-outline" id="secAutoRulesBtn">Learned rules (${((STATE && STATE.dataHealth && STATE.dataHealth.autoRules) || {}).total || 0})</button>
          <button type="button" class="btn-outline" id="secUsageBtn">Usage insights</button>
        </div>
        <label class="ios-switch-row"><span>Haptic feedback</span><input type="checkbox" switch id="secHapticsChk" ${safeGet('fold_haptics') !== '0' ? 'checked' : ''}></label>
        <label class="ios-switch-row"><span>Compact density</span><input type="checkbox" switch id="secCompactChk" ${document.body.classList.contains('compact-mode') ? 'checked' : ''}></label>
        <label class="ios-switch-row"><span>Route alerts to Bell only</span><input type="checkbox" switch id="secUnifiedBellChk" ${getHomeLayoutPrefs().hideBanners ? 'checked' : ''}></label>
        <div class="hw-toggle-grid">
          <label class="ios-switch-row sm"><span>Spend Pace</span><input type="checkbox" switch data-hw-chk="velocity" ${getHomeLayoutPrefs().velocity !== false ? 'checked' : ''}></label>
          <label class="ios-switch-row sm"><span>Month Activity</span><input type="checkbox" switch data-hw-chk="heatmap" ${getHomeLayoutPrefs().heatmap !== false ? 'checked' : ''}></label>
          <label class="ios-switch-row sm"><span>Budgets</span><input type="checkbox" switch data-hw-chk="budgets" ${getHomeLayoutPrefs().budgets !== false ? 'checked' : ''}></label>
          <label class="ios-switch-row sm"><span>Tags & Bills</span><input type="checkbox" switch data-hw-chk="tags_bills" ${getHomeLayoutPrefs().tags_bills !== false ? 'checked' : ''}></label>
          <label class="ios-switch-row sm"><span>Recent Spends</span><input type="checkbox" switch data-hw-chk="recent" ${getHomeLayoutPrefs().recent !== false ? 'checked' : ''}></label>
        </div>
      </div>

      <div class="ms-box u8">
        <div class="ms-box-title">Sync Now</div>
        <div class="cloud-grid">
          <button type="button" class="btn-outline" data-cloud-task="sync_emails">Bank Emails</button>
          <button type="button" class="btn-outline" data-cloud-task="sync_navs">AMFI NAVs</button>
          <button type="button" class="btn-outline" data-cloud-task="sync_statements">Statements</button>
          <button type="button" class="btn-outline" data-cloud-task="sync_rewards">Rewards</button>
          <button type="button" class="btn-outline" data-cloud-task="nightly_maint">Maintenance</button>
          <button type="button" class="btn-outline" data-cloud-task="anomaly_radar">Spend Alerts</button>
          <button type="button" class="btn-outline" data-cloud-task="self_test">Self-Test</button>
          <button type="button" class="btn-outline" data-cloud-task="cfo_brief">CFO Brief</button>
        </div>
      </div>
      <button type="button" class="btn-outline" id="secIceBriefBtn">Emergency Brief</button>
      <button type="button" class="btn-outline" id="secAuditBtn">Audit Trail (${((STATE && STATE.auditLog) || []).length})</button>
      <button type="button" class="btn-outline" id="secSoftLockBtn">Lock Vault Now</button>
      <div class="danger-zone">
        ${safeGet(ICE_SEALED_KEY) && getBioMode() === 'prf' ? '<div class="ms-tip u10" style="color:var(--amber);">Emergency notes are sealed with Face ID. Use <strong>Lock Vault Now</strong> instead of Sign Out to keep them readable.</div>' : ''}
        <button type="button" class="btn-danger u5" id="secSignOutBtn">Sign Out</button>
        <button type="button" class="btn-danger u5" id="secWipeBtn">Forget This Device</button>
      </div>`;

    $('secGlassSeg').querySelectorAll('[data-glass-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.glassOpt;
        document.documentElement.setAttribute('data-glass', mode);
        safeSet('fold_glass_mode', mode);
        $('secGlassSeg').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
        triggerHaptic(6);
      });
    });
    $('autoLockSel').addEventListener('change', e => {
      safeSet('fold_autolock_min', e.target.value);
      resetIdleTimer();
      toast('Auto-lock updated');
    });
    if ($('secEnableBioBtn')) {
      $('secEnableBioBtn').addEventListener('click', async () => {
        try {
          await enrollBiometricFaceId();
          $('faceIdPromptBanner').classList.remove('show');
          toast('Face ID enabled');
          openSecuritySheet();
        } catch (err) { toast(err.message || 'Face ID setup cancelled'); }
      });
    }
    if ($('secReenrollBioBtn')) {
      $('secReenrollBioBtn').addEventListener('click', async () => {
        try {
          const mode = await enrollBiometricFaceId();
          toast(mode === 'prf' ? 'Face ID updated — vault key sealed' : 'Face ID updated (device lock)');
          openSecuritySheet();
        } catch (err) { toast(err.message || 'Face ID update cancelled'); }
      });
    }
    if ($('secDisableBioBtn')) {
      $('secDisableBioBtn').addEventListener('click', async () => {
        await disableBiometrics(true);
        savePlainSession(MEM.token, true, MEM.expiresAt);
        toast('Face ID disabled');
        openSecuritySheet();
      });
    }
    $('secHapticsChk').addEventListener('change', e => { safeSet('fold_haptics', e.target.checked ? '1' : '0'); triggerHaptic(10); });
    $('secCompactChk').addEventListener('change', e => {
      document.body.classList.toggle('compact-mode', e.target.checked);
      safeSet('fold_compact', e.target.checked ? '1' : '0');
      triggerHaptic(8);
    });
    $('secUnifiedBellChk').addEventListener('change', e => {
      const p = getHomeLayoutPrefs();
      p.hideBanners = e.target.checked;
      saveHomeLayoutPrefs(p);
      applyHomeLayoutPrefs();
      if (STATE) renderThisMonth();
      triggerHaptic(8);
    });
    $('secSheetBody').querySelectorAll('[data-hw-chk]').forEach(chk => {
      chk.addEventListener('change', () => {
        const p = getHomeLayoutPrefs();
        p[chk.dataset.hwChk] = chk.checked;
        saveHomeLayoutPrefs(p);
        applyHomeLayoutPrefs();
        triggerHaptic(8);
      });
    });
    $('secThemeBtn').addEventListener('click', () => {
      const order = ['auto', 'light', 'dark'];
      safeSet('fold_theme', order[(order.indexOf(getThemePref()) + 1) % order.length]);
      applyThemePref();
      $('secThemeBtn').textContent = 'Theme: ' + themeLabel();
      if (STATE) renderTab(ACTIVE_TAB);
      triggerHaptic(8);
    });
    $('secLayoutBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openLayoutSheet(ACTIVE_TAB); });
    $('secHealthBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openHealthSheet(); });
    $('secAutoRulesBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openAutoRulesSheet(); });
    $('secUsageBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openUsageSheet(); });
    $('secGlossaryBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openGlossarySheet(); });
    $('secAuditBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openAuditSheet(); });
    if ($('secIceBriefBtn')) $('secIceBriefBtn').addEventListener('click', () => { $('securitySheet').classList.remove('show'); openIceBriefSheet(); });
    $('secSheetBody').querySelectorAll('[data-cloud-task]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const task = btn.dataset.cloudTask;
        const origLbl = btn.textContent;
        btn.disabled = true; btn.textContent = 'Running…';
        try {
          const tok = getActiveToken();
          const res = await callServer('runFoldCloudAction', [tok, { task, deviceLabel: getDeviceLabel() }], { action: 'run_cloud_action', token: tok, task });
          if (res && res.status === 'ok') {
            if (task === 'cfo_brief' && res.briefText) {
              $('securitySheet').classList.remove('show');
              $('aiChatSheet').classList.add('show');
              const log = $('aiChatLog');
              if (log) {
                const div = document.createElement('div');
                div.className = 'ai-msg bot';
                div.innerHTML = '<strong>Weekly CFO Brief</strong><div class="u10">' + formatAiMarkdown(res.briefText) + '</div><div class="ai-msg-meta">' + esc(res.model || 'Gemini') + '</div>';
                log.appendChild(div);
                log.scrollTop = log.scrollHeight;
              }
              toast('Weekly CFO Brief ready');
            } else {
              toast(res.summary || 'Sync complete');
              if (task !== 'self_test') await refreshLiveData(true);
            }
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Unlock again.');
          } else toast((res && res.message) || 'Action failed');
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); }
        finally { btn.disabled = false; btn.textContent = origLbl; }
      });
    });
    $('secSoftLockBtn').addEventListener('click', () => {
      $('securitySheet').classList.remove('show');
      softLockVault('Vault locked');
    });
    $('secSignOutBtn').addEventListener('click', async () => {
      $('securitySheet').classList.remove('show');
      await fullSignOut('Signed out.');
    });
    $('secWipeBtn').addEventListener('click', async () => {
      $('securitySheet').classList.remove('show');
      await fullSignOut('Device keys removed.', true);
    });
    $('securitySheet').classList.add('show');
  }
  $('securityBtn').addEventListener('click', openSecuritySheet);
  $('secClose').addEventListener('click', () => $('securitySheet').classList.remove('show'));
  $('securitySheet').addEventListener('click', e => { if (e.target === $('securitySheet')) $('securitySheet').classList.remove('show'); });

  // ==================== LOCK / UNLOCK FLOW ====================
  function showLockMsg(type, text){
    const el = $('lockMsg');
    el.className = 'lock-msg ' + type;
    el.textContent = text;
    if (LOCK_MSG_HOOK) LOCK_MSG_HOOK(type, text);
  }
  function startLockCountdown(secs){
    clearInterval(LOCK_COUNTDOWN);
    LOCK_COUNTDOWN = null;
    let rem = Math.max(0, Number(secs) || 0);
    const tick = () => {
      if (rem <= 0) {
        clearInterval(LOCK_COUNTDOWN);
        LOCK_COUNTDOWN = null;
        $('unlockBtn').disabled = false;
        showLockMsg('info', 'Lockout expired. You can try your password again.');
        return;
      }
      const m = Math.floor(rem / 60), s = rem % 60;
      $('unlockBtn').disabled = true;
      showLockMsg('err', `Vault locked after 5 failed attempts. Try again in ${m}m ${String(s).padStart(2,'0')}s.`);
      rem--;
    };
    tick();
    LOCK_COUNTDOWN = setInterval(tick, 1000);
  }

  function wipeSensitiveDom(){
    if (TREND_CHART) { TREND_CHART.destroy(); TREND_CHART = null; }
    if (ALLOC_CHART) { ALLOC_CHART.destroy(); ALLOC_CHART = null; }
    if (VEL_CHART) { VEL_CHART.destroy(); VEL_CHART = null; }
    if (NW_ATTR_CHART) { NW_ATTR_CHART.destroy(); NW_ATTR_CHART = null; }
    if (CF_CHART) { CF_CHART.destroy(); CF_CHART = null; }
    if (FIRE_CHART) { FIRE_CHART.destroy(); FIRE_CHART = null; }
    AI_CHAT_HISTORY = []; AI_LAST_CONTEXT = null;
    if (typeof abortAiRequest === 'function') abortAiRequest(true);
    if (typeof stopAiDictation === 'function') stopAiDictation(true);
    if (typeof stopAiSpeech === 'function') stopAiSpeech();
    if (typeof resetAiChatDom === 'function') resetAiChatDom();
    if ($('fireSipRange')) $('fireSipRange')._seeded = false;
    if ($('cardSwipeMerch')) $('cardSwipeMerch').value = '';
    if ($('cardSwipeAmt')) $('cardSwipeAmt').value = '5000';
    PENDING_RECEIPT = null;
    ['mBudgetGrid','mTagsList','mBillsList','mRecentList','txSummaryBar','txTimeline','trendCardsList','sinkingFundsGrid','trendsSubsList','cardsKpis','cardPickerResult','waiverGrid','rewardsGrid','allocList','liabGrid','holdingsList','txModalBody','reviewSheetBody','sfSheetBody','auditSheetBody','secSheetBody','msContent','claimsSheetBody','budgetEditBody','cashflowBody','loanSimBody','outboxSheetBody','balancesSheetBody','bulkEditBody','payBillBody','topMerchantsList','runwayGaugeBody','heatmapGrid','sankeySvgWrap','redemptionCalcBody','xirrBenchmarkBody','fireKpiStrip','anomalySheetBody','iceBriefBody','wrappedStageWrap','notifSheetBody','txQuickCats','yipMatrixWrap','rhythmCardBody','cardGanttBody','treemapWrap','whyBody','healthBody','autoRulesBody','usageBody'].forEach(id => {
      const el = $(id); if (el) el.innerHTML = '';
    });
    ['mHeroSpend','mHeroBase','mHeroPace','mHeroIncome','nwGlanceVal','heroNW','heroAssets','heroLiab','heroPL'].forEach(id => {
      const el = $(id); if (el) el.textContent = '₹0';
    });
    ['txModal','layoutSheet','metricSheet','securitySheet','quickLogSheet','reviewSheet','sfSheet','auditSheet','claimsSheet','budgetEditSheet','cashflowSheet','loanSimSheet','outboxSheet','balancesSheet','bulkEditSheet','payBillSheet','aiChatSheet','wrappedSheet','anomalySheet','iceBriefSheet','notifSheet','whySheet','healthSheet','autoRulesSheet','usageSheet'].forEach(id => {
      const el = $(id); if (el) el.classList.remove('show');
    });
  }

  function renderLockUiMode(preferBio){
    const bioReady = hasBioVault() && BIOMETRIC_SUPPORTED;
    $('faceIdPanel').style.display = bioReady ? 'block' : 'none';
    $('unlockForm').style.display = (bioReady && preferBio) ? 'none' : 'block';
    $('lockShieldBadge').textContent = bioReady ? 'Face ID Vault' : 'Private Finance Vault';
  }

  // Soft lock: wipes memory & DOM, keeps encrypted Face ID vault ready for 1-tap Face ID wake
  function softLockVault(msg){
    if (SW_UPDATE_PENDING) { SW_UPDATE_PENDING = false; setTimeout(() => window.location.reload(), 60); } // apply waiting update on lock
    clearInterval(POLL_TIMER); POLL_TIMER = null;
    clearTimeout(IDLE_TIMER); IDLE_TIMER = null;
    STATE = null;
    MEM.token = '';
    MEM.prfKey = null;
    clearTimeout(RECONCILE_TIMER); RECONCILE_TIMER = null;
    wipeSensitiveDom();
    $('appShell').style.display = 'none';
    $('lockScreen').style.display = 'flex';
    $('foldPassword').value = '';
    renderLockUiMode(true);
    if (msg) showLockMsg('info', msg);
  }

  // Full sign-out: revokes server session token too
  async function fullSignOut(msg, wipeDevice){
    const tok = getActiveToken();
    LAST_SEALED_FP = '';
    safeDel('fold_recent_searches'); safeDel('fold_recent_merchants'); if (typeof clearUsageCounter_ === 'function') clearUsageCounter_(); else safeDel('fold_usage_v1'); // v9.0.1: plain-text recents & local usage counts never outlive a sign-out
    if (wipeDevice) { safeDel('fold_ice_notes'); safeDel(ICE_SEALED_KEY); }
    clearInterval(POLL_TIMER); POLL_TIMER = null;
    clearTimeout(IDLE_TIMER); IDLE_TIMER = null;
    STATE = null;
    wipeSensitiveDom();
    if (wipeDevice) await disableBiometrics(false, true);
    else await clearBiometricVaultOnly();
    MEM.token = '';
    $('appShell').style.display = 'none';
    $('lockScreen').style.display = 'flex';
    $('foldPassword').value = '';
    renderLockUiMode(false);
    if (msg) showLockMsg('info', msg);
    if (tok) {
      try { await callServer('lockFoldSession', [tok], { action: 'fold_lock', token: tok }); } catch (_) {}
    }
  }

  function enterApp(data, isCached){
    if (ENTER_APP_GATE && ENTER_APP_GATE(data, isCached)) return;
    enterAppNow(data, isCached);
  }
  function enterAppNow(data, isCached){
    document.querySelectorAll('.boot-skel').forEach(el => el.classList.remove('boot-skel'));
    STATE = data;
    bumpStateRev();
    mergeServerDismissedAnomalies(data.dismissedAnomalies || []);
    BULK_SELECTED.clear();
    if ($('skelLoader')) $('skelLoader').classList.remove('show');
    $('lockScreen').style.display = 'none';
    $('appShell').style.display = 'block';
    if (window.__syncTopbarH) window.__syncTopbarH();
    applyHomeLayoutPrefs();
    const fullSyncLbl = isCached ? 'Cached • Syncing…' : ('Live • ' + (data.syncedLabel || 'Synced'));
    $('syncText').textContent = isCached ? 'Cached' : 'Live';
    if ($('syncPill')) $('syncPill').title = fullSyncLbl + ' (tap to refresh)';
    if (!isCached && hasBioVault()) saveEncryptedStateCache(data);

    // Compute available months sorted ascending
    const ymSet = new Set();
    (STATE.transactions || []).forEach(t => { if (t.date && t.date.length >= 7) ymSet.add(t.date.slice(0,7)); });
    AVAILABLE_YMS = [...ymSet].sort();
    if (!SELECTED_YM || !ymSet.has(SELECTED_YM)) {
      SELECTED_YM = AVAILABLE_YMS.length ? AVAILABLE_YMS[AVAILABLE_YMS.length - 1] : fmtLocalISO(new Date()).slice(0,7);
    }

    // Show Face ID enrollment banner if supported & not yet enrolled/dismissed
    const shouldPromptBio = BIOMETRIC_SUPPORTED && !hasBioVault() && safeGet('fold_bio_dismissed') !== '1';
    $('faceIdPromptBanner').classList.toggle('show', shouldPromptBio);

    populateFilters();
    buildAutocompleteIndex();
    renderAll();
    updateOutboxBadge();
    if (!isCached && navigator.onLine) flushOfflineOutbox(true);
    resetIdleTimer();
    clearInterval(POLL_TIMER);
    POLL_TIMER = setInterval(() => { if (!document.hidden && navigator.onLine) refreshLiveData(true); }, 5 * 60 * 1000);
    handleDeepLinkHash();
  }

  function handleDeepLinkHash(){
    if (!STATE) return;
    const h = String(window.location.hash || '').replace(/^#/, '').toLowerCase();
    if (!h) return;
    if (h === 'log') { openQuickLogSheet(); }
    else if (h === 'ask') { openAskSheet(); }
    else if (['month','txns','trends','cards','wealth'].includes(h)) { setTab(h); }
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (_) {}
  }
  window.addEventListener('hashchange', handleDeepLinkHash);

  async function refreshLiveData(silent){
    if (IS_SYNCING) return;
    const tok = getActiveToken();
    if (!tok) return softLockVault('Vault locked. Please verify to continue.');
    IS_SYNCING = true;
    if (!silent) { $('syncText').textContent = 'Syncing…'; if (!STATE && $('skelLoader')) $('skelLoader').classList.add('show'); }
    try {
      const knownVersion = (STATE && STATE.dataVersion) || '';
      const res = await callServer('getFoldAppData', [tok], { action: 'fold_data', token: tok, knownVersion, force: !silent });
      if (res && res.status === 'not_modified' && STATE) {
        $('syncText').textContent = 'Live'; if ($('syncPill')) $('syncPill').title = 'Live • ' + (STATE.syncedLabel || 'Up to date') + ' (tap to refresh)';
        if ($('skelLoader')) $('skelLoader').classList.remove('show');
      } else if (res && res.status === 'ok') {
        enterApp(res);
        if (!silent) toast('Synced live from Google Sheet');
      } else if (res && res.status === 'unauthorized') {
        await clearBiometricVaultOnly();
        softLockVault('Session expired or revoked. Please unlock with your Vault Password.');
        renderLockUiMode(false);
      } else if (res && res.status === 'not_configured') {
        softLockVault('Set a Fold App password in Google Sheets (Auto Wealth OS → Set / Change Fold App Password).');
        renderLockUiMode(false);
      }
    } catch (err) {
      if (STATE && STATE.syncedLabel) {
        $('syncText').textContent = 'Offline'; if ($('syncPill')) $('syncPill').title = 'Offline • ' + STATE.syncedLabel;
        if (!silent) toast('Offline — showing encrypted cache');
      } else if (!silent) {
        toast('Sync failed: ' + err.message);
      }
    } finally {
      IS_SYNCING = false;
    }
  }

  // ==================== v8.0 NEEDS ATTENTION ====================
  function renderAttention(){
    const list = $('attnList');
    if (!list || !STATE) return;
    const items = [];
    const revQ = STATE.reviewQueue || [];
    if (revQ.length) items.push({ dot: 'var(--amber)', title: `${revQ.length} item${revQ.length === 1 ? '' : 's'} to review`, sub: 'Imported with low confidence — confirm or dismiss', go: openReviewSheet });
    const todayIso = fmtLocalISO(new Date());
    const in7 = fmtLocalISO(new Date(Date.now() + 7 * 86400000));
    (STATE.bills || []).filter(b => /^(Unpaid|Pending|Mismatch Review)$/i.test(String(b.status || '').trim()) && b.dueDate && b.dueDate <= in7)
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))).slice(0, 3)
      .forEach(b => {
        const days = Math.round((new Date(b.dueDate + 'T12:00:00') - new Date(todayIso + 'T12:00:00')) / 86400000);
        const when = days < 0 ? `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue` : (days === 0 ? 'due today' : `due in ${days} day${days === 1 ? '' : 's'}`);
        items.push({ dot: days < 0 ? 'var(--red)' : 'var(--accent)', title: `${b.cardName || b.name || 'Card'} bill ${inr(Math.max(0, (b.totalDue || b.due || 0) - (b.paidSoFar || 0)))}`, sub: when[0].toUpperCase() + when.slice(1), go: () => openPayBillSheet(b) });
      });
    const anoms = getActiveAnomalies();
    if (anoms.length) items.push({ dot: 'var(--red)', title: `${anoms.length} spend alert${anoms.length === 1 ? '' : 's'}`, sub: anoms[0].title + (anoms.length > 1 ? ` + ${anoms.length - 1} more` : ''), go: openAnomalySheet });
    const openClaims = getClaimTransactions().filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted');
    const owed = openClaims.reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)), 0);
    if (owed > 0) items.push({ dot: 'var(--purple)', title: `${inr(owed)} owed to you`, sub: `${openClaims.length} open claim${openClaims.length === 1 ? '' : 's'} — submit or settle`, go: () => openClaimsSheet() });
    const queued = Number(($('outboxCount') && $('outboxCount').textContent) || 0);
    const dhv = computeDataHealth();
    if (dhv.status === 'check') {
      const first = dhv.issues.find(i => i.sev === 'warn') || dhv.issues[0];
      items.push({ dot: 'var(--amber)', title: 'Data needs a check', sub: first ? first.title : 'Open Data health', go: openHealthSheet });
    }
    if (queued > 0) items.push({ dot: 'var(--muted)', title: `${queued} offline change${queued === 1 ? '' : 's'} waiting to sync`, sub: 'Syncs automatically when you are back online', go: openOutboxSheet });
    $('attnSub').textContent = items.length ? `${items.length} item${items.length === 1 ? '' : 's'}` : '';
    list.innerHTML = items.length
      ? items.map((it, i) => `<button type="button" class="attn-row" data-attn="${i}"><span class="attn-dot" style="background:${it.dot}"></span><span class="attn-main"><div class="attn-title num secret-num">${esc(it.title)}</div><div class="attn-sub">${esc(it.sub)}</div></span><span class="attn-go" aria-hidden="true">›</span></button>`).join('')
      : '<div class="attn-clear">Nothing needs you right now.</div>';
    list.querySelectorAll('[data-attn]').forEach(btn => btn.addEventListener('click', () => { triggerHaptic(8); items[Number(btn.dataset.attn)].go(); }));
  }

  // ==================== v8.0 CUSTOM LAYOUT (show / hide / reorder cards on every tab) ====================
  const LAYOUT_KEY = 'fold_card_layout_v8';
  const LAYOUT_TABS = [['month', 'This Month'], ['trends', 'Trends'], ['cards', 'Cards'], ['wealth', 'Wealth']];
  const LAYOUT_LABELS = { cardsKpis: 'Card summary', freeCashStrip: '30-day free cash', nwGlanceBar: 'Net worth glance' };
  let LAYOUT_TAB = 'month';
  function getCardLayout(){ try { return JSON.parse(safeGet(LAYOUT_KEY) || '{}') || {}; } catch (_) { return {}; } }
  function saveCardLayout(l){ safeSet(LAYOUT_KEY, JSON.stringify(l || {})); }
  function cardLabelFor(el){
    if (LAYOUT_LABELS[el.id]) return LAYOUT_LABELS[el.id];
    const hs = [...el.querySelectorAll('h2')].slice(0, 2).map(h => h.textContent.trim()).filter(Boolean);
    return hs.length ? hs.join(' & ') : (el.id || 'Card');
  }
  function cardKeyFor(el){
    if (el.dataset.cardKey) return el.dataset.cardKey;
    el.dataset.cardLabel = cardLabelFor(el); // captured before first render, so dynamic titles don't leak in
    const base = el.id || ((el.querySelector('h2') || {}).textContent || '');
    const k = String(base).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || ('card-' + Math.random().toString(36).slice(2, 7));
    el.dataset.cardKey = k;
    return k;
  }
  function getMovableCards(tab){
    const view = $('view-' + tab);
    if (!view) return [];
    return [...view.children].filter(el => !el.classList.contains('hero') && !el.classList.contains('attn-card') &&
      (el.classList.contains('card') || el.classList.contains('grid-2') || el.classList.contains('grid-4') || el.classList.contains('free-cash-strip') || el.classList.contains('nw-glance')));
  }
  function isCardVisible(el){
    if (el.hidden) return false;
    const hw = el.dataset.homeWidget;
    return !(hw && getHomeLayoutPrefs()[hw] === false);
  }
  function applyCardLayout(){
    const layout = getCardLayout();
    LAYOUT_TABS.forEach(([tab]) => {
      const cards = getMovableCards(tab);
      if (!cards.length) return;
      const pref = layout[tab] || {};
      const hidden = new Set(pref.hidden || []);
      cards.forEach(el => { el.hidden = hidden.has(cardKeyFor(el)); });
      if (Array.isArray(pref.order) && pref.order.length) {
        const byKey = new Map(cards.map(el => [cardKeyFor(el), el]));
        const ordered = pref.order.map(k => byKey.get(k)).filter(Boolean);
        cards.forEach(el => { if (!ordered.includes(el)) ordered.push(el); });
        const parent = cards[0].parentNode;
        const anchor = cards[cards.length - 1].nextSibling;
        ordered.forEach(el => parent.insertBefore(el, anchor));
      }
    });
    document.body.classList.toggle('attn-on', !layout.attentionOff);
    if (typeof flushDeferredRenders === 'function') flushDeferredRenders();
  }
  function renderLayoutSheet(){
    const layout = getCardLayout();
    $('layoutTabs').innerHTML = LAYOUT_TABS.map(([k, n]) => `<button type="button" class="pill ${k === LAYOUT_TAB ? 'active' : ''}" data-layout-pick="${k}" role="tab" aria-selected="${k === LAYOUT_TAB}">${esc(n)}</button>`).join('');
    const cards = getMovableCards(LAYOUT_TAB);
    $('layoutBody').innerHTML = cards.map((el, i) => {
      const on = isCardVisible(el);
      cardKeyFor(el);
      const name = el.dataset.cardLabel || cardLabelFor(el);
      return `<div class="layout-row ${on ? '' : 'is-off'}">
        <span class="lr-name">${esc(name)}</span>
        <button type="button" class="lr-move" data-lr-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(name)} up">${ic('arrowUp')}</button>
        <button type="button" class="lr-move" data-lr-down="${i}" ${i === cards.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(name)} down">${ic('arrowDown')}</button>
        <input type="checkbox" switch data-lr-vis="${i}" ${on ? 'checked' : ''} aria-label="Show ${esc(name)}">
      </div>`;
    }).join('') || '<div class="sec-sub">Nothing to arrange on this tab.</div>';
    $('layoutAttnRow').style.display = LAYOUT_TAB === 'month' ? '' : 'none';
    $('layoutAttnChk').checked = !layout.attentionOff;
    const persist = mutate => {
      const l = getCardLayout();
      const pref = l[LAYOUT_TAB] || (l[LAYOUT_TAB] = {});
      mutate(pref, l);
      saveCardLayout(l);
      applyCardLayout();
      renderLayoutSheet();
      triggerHaptic(8);
    };
    const keys = cards.map(cardKeyFor);
    $('layoutTabs').querySelectorAll('[data-layout-pick]').forEach(b => b.addEventListener('click', () => { LAYOUT_TAB = b.dataset.layoutPick; renderLayoutSheet(); }));
    $('layoutBody').querySelectorAll('[data-lr-up],[data-lr-down]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.dataset.lrUp !== undefined ? b.dataset.lrUp : b.dataset.lrDown);
      const j = b.dataset.lrUp !== undefined ? i - 1 : i + 1;
      persist(pref => { const order = keys.slice(); [order[i], order[j]] = [order[j], order[i]]; pref.order = order; });
    }));
    $('layoutBody').querySelectorAll('[data-lr-vis]').forEach(chk => chk.addEventListener('change', () => {
      const el = cards[Number(chk.dataset.lrVis)];
      const k = cardKeyFor(el);
      if (el.dataset.homeWidget) {
        const hp = getHomeLayoutPrefs(); hp[el.dataset.homeWidget] = chk.checked; saveHomeLayoutPrefs(hp); applyHomeLayoutPrefs();
      }
      persist(pref => {
        const hidden = new Set(pref.hidden || []);
        if (chk.checked) hidden.delete(k); else hidden.add(k);
        pref.hidden = [...hidden];
      });
    }));
  }
  function openLayoutSheet(tab){
    LAYOUT_TAB = LAYOUT_TABS.some(([k]) => k === tab) ? tab : 'month';
    renderLayoutSheet();
    $('layoutSheet').classList.add('show');
  }
  $('layoutClose').addEventListener('click', () => $('layoutSheet').classList.remove('show'));
  $('layoutSheet').addEventListener('click', e => { if (e.target === $('layoutSheet')) $('layoutSheet').classList.remove('show'); });
  $('layoutAttnChk').addEventListener('change', e => {
    const l = getCardLayout(); l.attentionOff = !e.target.checked; saveCardLayout(l); applyCardLayout();
    if (STATE) renderThisMonth();
  });
  $('layoutResetBtn').addEventListener('click', () => {
    const l = getCardLayout();
    getMovableCards(LAYOUT_TAB).forEach(el => {
      el.hidden = false;
      if (el.dataset.homeWidget) { const hp = getHomeLayoutPrefs(); delete hp[el.dataset.homeWidget]; saveHomeLayoutPrefs(hp); }
    });
    delete l[LAYOUT_TAB];
    saveCardLayout(l);
    applyHomeLayoutPrefs();
    toast('Layout reset — reopen the app to restore the original order');
    applyCardLayout();
    renderLayoutSheet();
  });
  LAYOUT_TABS.forEach(([tab]) => {
    const view = $('view-' + tab);
    if (!view) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-outline layout-edit-btn'; b.textContent = 'Customize this tab';
    b.addEventListener('click', () => openLayoutSheet(tab));
    view.appendChild(b);
  });
  applyCardLayout();
  $('mHero3mBadge').addEventListener('click', () => openWhySheet(SELECTED_YM));
  [['healthSheet', 'healthClose'], ['autoRulesSheet', 'autoRulesClose'], ['usageSheet', 'usageClose']].forEach(([s, c]) => {
    $(c).addEventListener('click', () => $(s).classList.remove('show'));
    $(s).addEventListener('click', e => { if (e.target === $(s)) $(s).classList.remove('show'); });
  });
  $('whyClose').addEventListener('click', () => $('whySheet').classList.remove('show'));
  $('whySheet').addEventListener('click', e => { if (e.target === $('whySheet')) $('whySheet').classList.remove('show'); });

  // ==================== v8.1 WEALTH SECTIONS (Overview · Portfolio · Debt · Plan) ====================
  const WEALTH_SEGS = [['overview', 'Overview'], ['portfolio', 'Portfolio'], ['debt', 'Debt'], ['plan', 'Plan']];
  const WSEG_RULES = [[/emergency runway/i, ['overview', 'plan']], [/xirr/i, ['portfolio']], [/holdings heatmap/i, ['portfolio']], [/fire/i, ['plan']],
    [/net worth growth/i, ['overview']], [/asset allocation|rebalance/i, ['overview', 'portfolio']], [/loan|dues|liabilit/i, ['debt']], [/holdings/i, ['portfolio']]];
  // v8.8: heavy cards in another Wealth section are rendered the first time that section is opened
  // (DEFERRED_RENDERS lives with the other shared state near MEM — see the v8.8.2 note there)
  function isCardShown(el){ return Boolean(el) && !el.hidden && !el.classList.contains('wseg-off'); }
  function renderWhenShown(cardId, fn){
    const el = $(cardId);
    if (!el || isCardShown(el)) { DEFERRED_RENDERS.delete(cardId); fn(); }
    else DEFERRED_RENDERS.set(cardId, fn);
  }
  function flushDeferredRenders(){
    DEFERRED_RENDERS.forEach((fn, id) => {
      if (!isCardShown($(id))) return;
      DEFERRED_RENDERS.delete(id);
      try { fn(); } catch (err) { console.warn('Deferred render failed: ' + id, err); }
    });
  }
  function applyWealthSeg(){
    const seg = WEALTH_SEGS.some(([k]) => k === safeGet('fold_wseg')) ? safeGet('fold_wseg') : 'overview';
    document.querySelectorAll('#wealthSeg [data-wseg-pick]').forEach(b => {
      const on = b.dataset.wsegPick === seg;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    getMovableCards('wealth').forEach(el => el.classList.toggle('wseg-off', !String(el.dataset.wseg || 'overview').split(' ').includes(seg)));
    flushDeferredRenders();
  }
  (function initWealthSeg(){
    const hero = $('wealthHeroCard');
    if (!hero) return;
    const bar = document.createElement('div');
    bar.className = 'lg-seg wseg'; bar.id = 'wealthSeg';
    bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Wealth sections');
    bar.innerHTML = WEALTH_SEGS.map(([k, n]) => `<button type="button" role="tab" data-wseg-pick="${k}">${n}</button>`).join('');
    hero.insertAdjacentElement('afterend', bar);
    getMovableCards('wealth').forEach(el => {
      cardKeyFor(el);
      const label = el.dataset.cardLabel || cardLabelFor(el);
      const hit = WSEG_RULES.find(([re]) => re.test(label));
      el.dataset.wseg = (hit ? hit[1] : ['overview']).join(' ');
    });
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-wseg-pick]');
      if (!b) return;
      safeSet('fold_wseg', b.dataset.wsegPick);
      applyWealthSeg();
      triggerHaptic(8);
    });
    applyWealthSeg();
  })();

  // Sticky ledger day headers sit just below the (collapsing) top bar
  (function trackTopbarHeight(){
    const tb = document.querySelector('.topbar');
    if (!tb) return;
    const set = () => {
      const h = Math.round(tb.getBoundingClientRect().height || tb.offsetHeight || 0);
      if (h > 0) document.documentElement.style.setProperty('--topbar-h', h + 'px');
    };
    window.__syncTopbarH = set;
    set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(tb);
    window.addEventListener('resize', set, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(set, 120), { passive: true });
  })();

  // ==================== v9.0 DATA HEALTH — can these numbers be trusted? ====================
  function reviewItemAgeDays_(ts){
    const t = Date.parse(String(ts || '').replace(' ', 'T'));
    return isNaN(t) ? 0 : Math.floor((Date.now() - t) / 86400000);
  }
  function computeDataHealth(){
    const dh = (STATE && STATE.dataHealth) || {};
    const sh = (STATE && STATE.systemHealth) || {};
    const issues = [], good = [];
    // 1. iPhone capture: nights the nightly batch / heartbeat never reached the server (only since tracking began)
    const capDays = Array.isArray(dh.captureDays) ? dh.captureDays : [];
    const capSet = new Set(capDays), firstCap = capDays[0] || '';
    const gaps = [];
    for (let i = 1; i <= 30; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = fmtLocalISO(d);
      if (firstCap && iso >= firstCap && !capSet.has(iso)) gaps.push(iso);
    }
    const pingAgeH = sh.lastPingAt ? Math.round((Date.now() - Date.parse(sh.lastPingAt)) / 3600000) : null;
    if (!firstCap) good.push({ key: 'capture', title: 'iPhone capture', detail: 'Tracking starts with the next nightly sync.' });
    else if (gaps.length || (pingAgeH != null && pingAgeH > 36)) issues.push({ key: 'capture', sev: gaps.length >= 2 || pingAgeH > 48 ? 'warn' : 'info', title: gaps.length ? `iPhone capture missed ${gaps.length} night${gaps.length === 1 ? '' : 's'}` : `No iPhone sync for ${pingAgeH} h`,
      detail: gaps.length ? `No SMS batch arrived on ${gaps.slice(0, 4).map(fmtDayLabel).join(', ')}${gaps.length > 4 ? ` and ${gaps.length - 4} more` : ''}. Spends from those days may be missing — check the Auto Ledger Shortcut ran.` : 'The Auto Ledger Shortcut has not reached the server recently.' });
    else good.push({ key: 'capture', title: 'iPhone capture', detail: `Every night arrived${capDays.length >= 30 ? ' in the last 30 days' : ` since ${fmtDayLabel(firstCap)}`}.` });
    // 2. Books balance: bank balance / card limit emails vs what the ledger implies
    const books = (dh.books || []).filter(b => b.check);
    const off = books.filter(b => !b.check.ok);
    if (off.length) issues.push({ key: 'books', sev: 'warn', title: `Books don't balance for ${off.length} account${off.length === 1 ? '' : 's'}`,
      detail: off.map(b => `${b.label}: ${inr(Math.abs(b.check.drift))} ${b.check.drift > 0 ? 'more' : 'less'} than logged (${fmtDayLabel(b.check.from)} → ${fmtDayLabel(b.check.to)})`).join(' · ') + '. Usually a missed transaction or an unlogged refund — see Review Queue.' });
    else if (books.length) good.push({ key: 'books', title: 'Books balance', detail: books.map(b => `${b.label} ✓ (to ${fmtDayLabel(b.check.to)})`).join(' · ') });
    else good.push({ key: 'books', title: 'Books balance', detail: 'Checked nightly once balance / limit emails arrive.' });
    // 3. Review Queue age
    const rq = (STATE && STATE.reviewQueue) || [];
    const oldest = rq.reduce((a, r) => Math.max(a, reviewItemAgeDays_(r.timestamp)), 0);
    if (rq.length && oldest > 7) issues.push({ key: 'review', sev: 'warn', title: `Review Queue: oldest item is ${oldest} days old`, detail: `${rq.length} item${rq.length === 1 ? '' : 's'} waiting. Unreviewed imports may be missing from your totals.` });
    else if (rq.length) issues.push({ key: 'review', sev: 'info', title: `${rq.length} item${rq.length === 1 ? '' : 's'} to review`, detail: `Oldest is ${oldest} day${oldest === 1 ? '' : 's'} old.` });
    else good.push({ key: 'review', title: 'Review Queue', detail: 'Empty.' });
    // 4. Manual fixes (the effort metric) + auto-learned rules
    const recat = Number(dh.recat30d || 0), ar = dh.autoRules || { total: 0, active: 0 };
    const fixes = { key: 'fixes', title: `${recat} category fix${recat === 1 ? '' : 'es'} in 30 days`, detail: `${ar.total || 0} rule${ar.total === 1 ? '' : 's'} learned automatically so far (${ar.active || 0} active). Each merchant you correct twice becomes a rule.` };
    if (recat > 15) issues.push(Object.assign({ sev: 'info' }, fixes)); else good.push(fixes);
    const status = issues.some(i => i.sev === 'warn') ? 'check' : 'good';
    return { status, issues, good, gaps, autoRules: ar };
  }
  function openHealthSheet(){
    if (!STATE) return;
    const h = computeDataHealth();
    const row = (it, ok) => `<div class="hl-row"><span class="hl-ic ${ok ? 'ok' : (it.sev === 'warn' ? 'warn' : 'info')}">${ic(ok ? 'checkCircle' : (it.sev === 'warn' ? 'alert' : 'info'))}</span>
      <span class="hl-main"><span class="hl-title">${esc(it.title)}</span><span class="hl-detail">${esc(it.detail)}</span>
      ${it.key === 'review' && !ok ? '<button type="button" class="btn-sm" data-hl-go="review">Open Review Queue</button>' : ''}
      ${it.key === 'fixes' ? '<button type="button" class="btn-sm" data-hl-go="rules">See learned rules</button>' : ''}</span></div>`;
    $('healthBody').innerHTML = `<div class="hl-sum ${h.status}">${ic(h.status === 'good' ? 'checkCircle' : 'alert')}<span>${h.status === 'good' ? 'Your numbers look trustworthy' : 'Some numbers need a check'}</span></div>` +
      h.issues.map(i => row(i, false)).join('') + h.good.map(i => row(i, true)).join('');
    $('healthBody').querySelectorAll('[data-hl-go]').forEach(b => b.addEventListener('click', () => {
      $('healthSheet').classList.remove('show');
      if (b.dataset.hlGo === 'review') openReviewSheet(); else openAutoRulesSheet();
    }));
    $('healthSheet').classList.add('show');
  }

  // ==================== v9.0 AUTO-LEARNED RULES ====================
  function openAutoRulesSheet(){
    if (!STATE) return;
    const ar = (STATE.dataHealth && STATE.dataHealth.autoRules) || { total: 0, active: 0, items: [] };
    $('autoRulesSub').textContent = `${ar.total || 0} learned automatically · ${ar.active || 0} active`;
    $('autoRulesBody').innerHTML = (ar.items && ar.items.length) ? ar.items.map((r, i) => `<div class="hl-row">
        ${renderIconBadge({ merchant: r.merchant, category: r.category, type: 'Expense', size: 'sm' })}
        <span class="hl-main"><span class="hl-title">${esc(r.merchant || r.keyword)} → ${esc(r.category)}</span>
          <span class="hl-detail">Matches “${esc(r.keyword)}” · learned ${esc(fmtDayLabel(r.at))}</span></span>
        ${r.status === 'Active' ? `<button type="button" class="btn-sm" data-ar-off="${i}">Turn off</button>` : `<span class="badge b-gray">${esc(r.status)}</span>`}
      </div>`).join('')
      : emptyState('sparkle', 'No rules learned yet', 'When you correct the same merchant to the same category twice, a rule is created automatically and listed here.');
    $('autoRulesBody').querySelectorAll('[data-ar-off]').forEach(b => b.addEventListener('click', async () => {
      const r = ar.items[Number(b.dataset.arOff)];
      b.disabled = true; b.textContent = 'Turning off…';
      try {
        const tok = getActiveToken();
        const pl = { keyword: r.keyword, deviceLabel: getDeviceLabel() };
        const res = await callServer('disableAutoRule', [tok, pl], Object.assign({ action: 'disable_auto_rule', token: tok }, pl));
        if (res && res.status === 'ok') { r.status = 'Disabled'; ar.active = Math.max(0, (ar.active || 1) - 1); toast(`Rule turned off: ${r.merchant || r.keyword}`, { kind: 'ok' }); openAutoRulesSheet(); scheduleReconcile(); }
        else if (res && res.status === 'unauthorized') await fullSignOut('Session expired. Please unlock again.');
        else { toast('Could not turn off — ' + ((res && res.message) || 'try again'), { kind: 'err' }); b.disabled = false; b.textContent = 'Turn off'; }
      } catch (err) { toast('Could not turn off — ' + err.message, { kind: 'err' }); b.disabled = false; b.textContent = 'Turn off'; }
    }));
    $('autoRulesSheet').classList.add('show');
  }

  // ==================== v9.0 PRIVATE USAGE COUNTER (on this phone only — never sent anywhere) ====================
  const USAGE_KEY = 'fold_usage_v1';
  function getUsage_(){ try { const u = JSON.parse(safeGet(USAGE_KEY) || 'null'); if (u && u.since) return u; } catch (_) {} return { since: fmtLocalISO(new Date()), tabs: {}, sheets: {}, seen: {}, taps: {} }; }
  let USAGE_BUF = null, USAGE_T = null;
  function clearUsageCounter_(){ clearTimeout(USAGE_T); USAGE_T = null; USAGE_BUF = null; safeDel(USAGE_KEY); }
  function bumpUsage_(bucket, key){
    if (!key) return;
    USAGE_BUF = USAGE_BUF || getUsage_();
    USAGE_BUF[bucket][key] = (USAGE_BUF[bucket][key] || 0) + 1;
    clearTimeout(USAGE_T);
    USAGE_T = setTimeout(() => { safeSet(USAGE_KEY, JSON.stringify(USAGE_BUF)); }, 1500);
  }
  function openUsageSheet(){
    const u = USAGE_BUF || getUsage_();
    const days = Math.max(1, Math.round((Date.now() - Date.parse(u.since + 'T00:00:00')) / 86400000));
    const all = [];
    LAYOUT_TABS.forEach(([tab, tabName]) => getMovableCards(tab).forEach(el => {
      const k = cardKeyFor(el);
      all.push({ tab: tabName, key: k, name: el.dataset.cardLabel || cardLabelFor(el), seen: u.seen[k] || 0, taps: u.taps[k] || 0, hidden: !isCardVisible(el) });
    }));
    const unused = all.filter(c => !c.hidden && c.seen === 0 && c.taps === 0);
    const top = all.filter(c => c.seen || c.taps).sort((a, b) => (b.taps * 3 + b.seen) - (a.taps * 3 + a.seen)).slice(0, 6);
    const sheetsTop = Object.entries(u.sheets).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const ready = days >= 14;
    $('usageBody').innerHTML = `<div class="hl-detail u-gap">Counting since ${esc(fmtDayLabel(u.since))} (${days} day${days === 1 ? '' : 's'}). Stored only on this iPhone — nothing is sent anywhere.${ready ? '' : ' Give it about two weeks before deciding what to hide.'}</div>
      <div class="why-sec">Tabs opened</div><div class="hl-detail">${LAYOUT_TABS.concat([['txns', 'Ledger']]).map(([k, n]) => `${esc(n)} ${u.tabs[k] || 0}`).join(' · ')}</div>
      <div class="why-sec">Most used cards</div>${top.length ? top.map(c => `<div class="hl-row"><span class="hl-main"><span class="hl-title">${esc(c.name)}</span><span class="hl-detail">${esc(c.tab)} · seen ${c.seen}× · tapped ${c.taps}×</span></span></div>`).join('') : '<div class="hl-detail">Not enough data yet.</div>'}
      <div class="why-sec">Never looked at${ready ? '' : ' (so far)'}</div>${unused.length ? unused.map(c => `<div class="hl-row"><span class="hl-main"><span class="hl-title">${esc(c.name)}</span><span class="hl-detail">${esc(c.tab)}</span></span>${ready ? `<button type="button" class="btn-sm" data-us-hide="${esc(c.key)}" data-us-tab="${esc(c.tab)}">Hide</button>` : ''}</div>`).join('') : '<div class="hl-detail">You have looked at every visible card.</div>'}
      ${sheetsTop.length ? `<div class="why-sec">Most opened sheets</div><div class="hl-detail">${sheetsTop.map(([k, v]) => `${esc(k.replace(/Sheet$/, ''))} ${v}`).join(' · ')}</div>` : ''}
      <div class="why-actions"><button type="button" class="btn-outline" id="usageResetBtn">Reset counts</button></div>`;
    $('usageBody').querySelectorAll('[data-us-hide]').forEach(b => b.addEventListener('click', () => {
      const tabKey = (LAYOUT_TABS.find(([, n]) => n === b.dataset.usTab) || [])[0];
      if (!tabKey) return;
      const l = getCardLayout(); const pref = l[tabKey] || (l[tabKey] = {});
      pref.hidden = Array.from(new Set([...(pref.hidden || []), b.dataset.usHide]));
      saveCardLayout(l); applyCardLayout(); toast('Hidden — bring it back any time in Customize layout', { kind: 'ok' }); openUsageSheet();
    }));
    $('usageResetBtn').addEventListener('click', () => { USAGE_BUF = null; safeDel(USAGE_KEY); toast('Usage counts reset', { kind: 'ok' }); openUsageSheet(); });
    $('usageSheet').classList.add('show');
  }
  (function initUsageCounter(){
    // sheets: count each time a sheet opens
    const mo = new MutationObserver(muts => muts.forEach(m => {
      const el = m.target;
      if (el.classList && el.classList.contains('modal-backdrop') && el.classList.contains('show') && !el._usageOpen) { el._usageOpen = true; bumpUsage_('sheets', el.id); }
      else if (el.classList && !el.classList.contains('show')) el._usageOpen = false;
    }));
    document.querySelectorAll('.modal-backdrop').forEach(el => mo.observe(el, { attributes: true, attributeFilter: ['class'] }));
    // cards: "seen" = at least 60% on screen for 1.2 s, once per tab visit; taps = any tap inside the card
    if (window.IntersectionObserver) {
      const timers = new Map();
      const io = new IntersectionObserver(entries => entries.forEach(en => {
        const k = en.target.dataset.cardKey;
        if (en.isIntersecting && en.intersectionRatio >= 0.6) {
          if (!timers.has(en.target) && !en.target._usageSeen) timers.set(en.target, setTimeout(() => { en.target._usageSeen = true; bumpUsage_('seen', k); timers.delete(en.target); }, 1200));
        } else if (timers.has(en.target)) { clearTimeout(timers.get(en.target)); timers.delete(en.target); }
      }), { threshold: [0, 0.6] });
      LAYOUT_TABS.forEach(([tab]) => getMovableCards(tab).forEach(el => { cardKeyFor(el); io.observe(el); }));
    }
    LAYOUT_TABS.forEach(([tab]) => { const v = $('view-' + tab); if (v) v.addEventListener('click', e => { const c = e.target.closest('[data-card-key]'); if (c && v.contains(c)) bumpUsage_('taps', c.dataset.cardKey); }, { passive: true }); });
  })();

  // ==================== v8.1 UNDO FROM TOAST ====================
  async function undoAuditEntry(u){
    if (!u || !u.auditRowNum) return;
    const tok = getActiveToken();
    clearTimeout(RECONCILE_TIMER); RECONCILE_TIMER = null;
    try {
      const pl = { auditRowNum: u.auditRowNum, origTimestamp: u.origTimestamp || '', deviceLabel: getDeviceLabel() };
      const res = await callServer('undoFoldAuditEntry', [tok, pl], Object.assign({ action: 'undo_fold_audit', token: tok }, pl));
      if (res && res.status === 'ok') { toast('Change undone', { kind: 'ok' }); await refreshLiveData(true); }
      else if (res && res.status === 'unauthorized') await fullSignOut('Session expired. Please unlock again.');
      else toast('Could not undo — ' + ((res && res.message) || 'use Audit Trail in Settings'), { kind: 'err' });
    } catch (err) { toast('Could not undo — ' + err.message, { kind: 'err' }); }
  }
  function undoOpt(res){ return res && res.undo ? { action: { label: 'Undo', run: () => undoAuditEntry(res.undo) } } : undefined; }

  // ==================== v8.1 EMPTY STATES ====================
  function emptyState(icon, title, hint){
    return `<div class="empty-state">${ic(icon)}<div class="es-title">${esc(title)}</div>${hint ? `<div class="es-hint">${esc(hint)}</div>` : ''}</div>`;
  }

  // ==================== v8.0 REVIEW TRIAGE SWIPE ====================
  function attachTriageSwipe(card){
    let x0 = null, y0 = 0, dx = 0, locked = null;
    card.addEventListener('touchstart', e => {
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; locked = null; card.style.transition = 'none';
    }, { passive: true });
    card.addEventListener('touchmove', e => {
      if (x0 === null) return;
      const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
      if (!locked) { if (Math.abs(ddx) > 10 && Math.abs(ddx) > Math.abs(ddy)) locked = 'h'; else if (Math.abs(ddy) > 10) locked = 'v'; }
      if (locked !== 'h') return;
      dx = ddx;
      card.style.transform = `translateX(${dx}px)`;
      card.style.background = dx > 0 ? 'var(--green-soft)' : 'var(--card-2)';
    }, { passive: true });
    const end = () => {
      if (x0 === null) return;
      card.style.transition = 'transform .22s var(--spring), background .2s ease';
      const act = dx > 90 ? 'Resolved' : (dx < -90 ? 'Dismissed' : '');
      card.style.transform = ''; card.style.background = '';
      x0 = null;
      if (act) {
        const btn = card.querySelector(`[data-rev-act="${act}"]`);
        if (btn && !btn.disabled) { triggerHaptic(12); btn.click(); }
      }
    };
    card.addEventListener('touchend', end, { passive: true });
    card.addEventListener('touchcancel', end, { passive: true });
  }

  // ==================== v8.0 LOCAL STATE PATCHING (instant saves) ====================
  function bumpStateRev(){ STATE_REV++; MONTH_STATS_MEMO.clear(); }
  function sameTxn(a, b){
    if (!a || !b) return false;
    return (a.txnId && b.txnId) ? a.txnId === b.txnId : (Number(a.rowNum) === Number(b.rowNum) && Boolean(a.rowNum));
  }
  function afterLocalStateChange(){
    bumpStateRev();
    const ymSet = new Set();
    ((STATE && STATE.transactions) || []).forEach(t => { if (t.date && t.date.length >= 7) ymSet.add(t.date.slice(0, 7)); });
    AVAILABLE_YMS = [...ymSet].sort();
    renderTab(ACTIVE_TAB);
  }
  function upsertLocalTxn(obj, ref){
    if (!STATE || !obj) return;
    const list = STATE.transactions || (STATE.transactions = []);
    const idx = list.findIndex(x => sameTxn(x, ref || obj));
    if (idx >= 0) list[idx] = Object.assign({}, list[idx], obj);
    else list.unshift(obj);
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    afterLocalStateChange();
  }
  function removeLocalTxn(ref){
    if (!STATE) return null;
    const list = STATE.transactions || [];
    const idx = list.findIndex(x => sameTxn(x, ref));
    if (idx < 0) return null;
    const gone = list.splice(idx, 1)[0];
    if (gone && gone.rowNum) list.forEach(x => { if (x.rowNum > gone.rowNum) x.rowNum--; });
    afterLocalStateChange();
    return gone;
  }
  function restoreLocalTxn(t){
    if (!STATE || !t) return;
    const list = STATE.transactions || (STATE.transactions = []);
    if (list.some(x => sameTxn(x, t))) return;
    if (t.rowNum) list.forEach(x => { if (x.rowNum >= t.rowNum) x.rowNum++; });
    list.push(t);
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    afterLocalStateChange();
  }
  // Applies the server's authoritative row from a write reply. Returns false when a full refresh is needed.
  function applyServerPatch(res, ref){
    const patch = res && res.patch;
    if (!patch || !STATE) return false;
    let applied = false;
    if (Array.isArray(patch.txns) && patch.txns.length) {
      const list = STATE.transactions || (STATE.transactions = []);
      patch.txns.forEach(obj => {
        if (!obj) return;
        const idx = list.findIndex(x => sameTxn(x, obj));
        if (idx >= 0) list[idx] = Object.assign({}, list[idx], obj);
        else list.unshift(obj);
      });
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      applied = true;
    }
    if (patch.txn) {
      const list = STATE.transactions || (STATE.transactions = []);
      const idx = list.findIndex(x => sameTxn(x, ref || patch.txn));
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], patch.txn);
      else list.unshift(patch.txn);
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      applied = true;
    }
    if (patch.bill && Array.isArray(STATE.bills)) {
      const bHit = STATE.bills.find(b => Number(b.rowNum) === Number(patch.bill.rowNum));
      if (bHit) { bHit.status = patch.bill.status || 'Paid'; bHit.paidSoFar = patch.bill.paidSoFar; applied = true; }
    }
    if (patch.deletedTxnId || patch.deletedRow) {
      removeLocalTxn({ txnId: patch.deletedTxnId, rowNum: patch.deletedRow });
      return true;
    }
    if (applied) afterLocalStateChange();
    return applied;
  }
  // Derived server metrics (cards, net worth, budgets) catch up quietly in the background, coalescing rapid edits
  function scheduleReconcile(ms){
    clearTimeout(RECONCILE_TIMER);
    RECONCILE_TIMER = setTimeout(() => { RECONCILE_TIMER = null; refreshLiveData(true); }, ms || 2500);
  }

  // v8.1 theme preference: 'light' | 'dark' | 'auto' (follows iOS appearance; default when nothing is saved)
  const DARK_MQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function getThemePref(){ const v = safeGet('fold_theme'); return (v === 'dark' || v === 'light') ? v : 'auto'; }
  function applyThemePref(){
    const pref = getThemePref();
    const dark = pref === 'dark' || (pref === 'auto' && DARK_MQ && DARK_MQ.matches);
    if (dark) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    if ($('themeBtn') && typeof swapIconSvg === 'function') {
      swapIconSvg($('themeBtn'), dark ? SUN_SVG : MOON_SVG);
    }
    try {
      const bg = dark ? '#000000' : '#F2F2F7';
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
        if (pref === 'auto') {
          m.setAttribute('content', m.getAttribute('media') && m.getAttribute('media').includes('dark') ? '#000000' : '#F2F2F7');
        } else {
          m.setAttribute('content', bg);
        }
      });
    } catch (_) {}
  }
  if (DARK_MQ && DARK_MQ.addEventListener) {
    DARK_MQ.addEventListener('change', () => { if (getThemePref() === 'auto') { applyThemePref(); if (STATE) renderTab(ACTIVE_TAB); } });
  }
  function themeLabel(){ return { light: 'Light', dark: 'Dark', auto: 'Automatic' }[getThemePref()]; }

  // Initial Boot
  async function boot(){
    applyThemePref();
    if (safeGet('fold_blur') === '1') { document.body.classList.add('blur-mode'); if ($('blurBtn')) $('blurBtn').innerHTML = EYE_OFF_SVG; }
    if (safeGet('fold_compact') === '1') document.body.classList.add('compact-mode');
    loadLocalDismissedAnomalies();
    applyHomeLayoutPrefs();
    EXCL_LOANS = safeGet('fold_excl_loans') === '1';
    if ($('exclLoansToggleBtn')) $('exclLoansToggleBtn').classList.toggle('active', EXCL_LOANS);
    BIOMETRIC_SUPPORTED = await detectBiometrics();

    if (!IS_GAS) {
      $('standaloneConfig').style.display = 'block';
      $('apiUrlInput').value = safeGet('fold_api_url');
      $('apiSecretInput').value = safeGet('fold_api_secret');
      if ($('cardPickerChips')) $('cardPickerChips').querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.spendCat === ACTIVE_SPEND_CAT));
      if ($('apiUrlInput').value) MEM.apiUrl = $('apiUrlInput').value;
      if ($('apiSecretInput').value) MEM.apiSecret = $('apiSecretInput').value;
      if (!MEM.apiUrl || !MEM.apiSecret) {
        const cf = $('connFields');
        if (cf) cf.style.display = 'flex';
      }
    }

    // If hardware Face ID vault is enrolled, stay strictly locked until user triggers Face ID!
    if (hasBioVault() && BIOMETRIC_SUPPORTED) {
      renderLockUiMode(true);
      showLockMsg('info', 'Unlock with Face ID.');
      return;
    }

    renderLockUiMode(false);
    const tok = getActiveToken();
    if (IS_GAS || ($('apiUrlInput').value && $('apiSecretInput').value)) {
      try {
        const st = await callServer('getFoldAuthStatus', [tok], { action: 'fold_auth_status', token: tok });
        if (st && st.status === 'not_configured') {
          showLockMsg('warn', 'First-time setup: Open your Expenses Google Sheet → Auto Wealth OS → Set / Change Fold App Password.');
          return;
        }
        if (st && st.locked) { startLockCountdown(st.retryAfterSeconds); return; }
        if (st && st.authenticated && tok) {
          MEM.token = tok;
          MEM.expiresAt = st.expiresAt || 0;
          await refreshLiveData(true);
        }
      } catch (_) {}
    }
  }

  // Face ID Unlock Button
  $('faceIdUnlockBtn').addEventListener('click', async () => {
    $('faceIdUnlockBtn').disabled = true;
    $('faceIdUnlockBtn').textContent = 'Verifying Face ID…';
    try {
      await verifyBiometricAndUnwrap();
      // Instant-Open Encrypted Cache: render <50ms immediately, then silently refresh live!
      const cached = await loadEncryptedStateCache();
      if (cached) enterApp(cached, true);
      await refreshLiveData(true);
    } catch (err) {
      $('unlockForm').style.display = 'block';
      showLockMsg('warn', 'Face ID unavailable. Unlock with your password, then re-enable Face ID in Vault Settings.');
    } finally {
      $('faceIdUnlockBtn').disabled = false;
      $('faceIdUnlockBtn').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1"/><path d="M9.5 15.5c.8.8 1.6 1.2 2.5 1.2s1.7-.4 2.5-1.2"/></svg><span>Unlock with Face ID</span>';
    }
  });
  $('usePasswordInsteadBtn').addEventListener('click', () => {
    $('unlockForm').style.display = 'block';
    $('foldPassword').focus();
  });
  $('bannerEnrollFaceId').addEventListener('click', async () => {
    try {
      const mode = await enrollBiometricFaceId();
      $('faceIdPromptBanner').classList.remove('show');
      toast(mode === 'prf' ? 'Face ID enabled — vault key sealed' : 'Face ID enabled (device lock)');
    } catch (err) { toast(err.message || 'Face ID setup cancelled'); }
  });
  $('bannerDismissFaceId').addEventListener('click', () => {
    safeSet('fold_bio_dismissed', '1');
    $('faceIdPromptBanner').classList.remove('show');
  });

  // Password Unlock Submit
  $('unlockForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('foldPassword').value.trim();
    if (!pw) return;
    $('unlockBtn').disabled = true;
    $('unlockBtn').textContent = 'Verifying…';
    try {
      const rem = $('rememberChk').checked;
      const res = await callServer('unlockFoldApp', [pw, rem, getDeviceLabel()], { action: 'fold_unlock', password: pw, rememberMe: rem });
      if (res && res.status === 'ok' && (res.token || res.sessionToken)) {
        savePlainSession(res.token || res.sessionToken, rem, res.expiresAt || 0);
        if (res.data && res.data.status === 'ok') enterApp(res.data);
        else await refreshLiveData(true);
      } else if (res && res.status === 'not_configured') {
        showLockMsg('warn', res.message || 'Set password from Google Sheets menu first.');
      } else if (res && res.status === 'locked') {
        startLockCountdown(res.retryAfterSeconds || 900);
      } else {
        showLockMsg('err', (res && res.message) || 'Incorrect password.');
      }
    } catch (err) {
      showLockMsg('err', err.message || 'Connection error.');
    } finally {
      if (!LOCK_COUNTDOWN) $('unlockBtn').disabled = false;
      $('unlockBtn').textContent = 'Unlock';
    }
  });

  $('pwToggleBtn').addEventListener('click', () => {
    const inp = $('foldPassword');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    $('pwToggleBtn').textContent = inp.type === 'password' ? 'Show' : 'Hide';
  });
  $('apiUrlInput').addEventListener('input', () => {
    const v = $('apiUrlInput').value.trim();
    if (!v) setFieldErr('apiUrlInput', 'apiUrlErr', '');
    else if (/\/dev(\?|$)/i.test(v)) setFieldErr('apiUrlInput', 'apiUrlErr', 'Use your deployed /exec URL from Manage deployments (not /dev).');
    else if (!/^https:\/\/script\.google\.com\//i.test(v)) setFieldErr('apiUrlInput', 'apiUrlErr', 'URL must start with https://script.google.com/ and end in /exec.');
    else setFieldErr('apiUrlInput', 'apiUrlErr', '');
  });
  $('toggleConnBtn').addEventListener('click', () => {
    const f = $('connFields'); f.style.display = f.style.display === 'none' ? 'flex' : 'none';
  });
  $('txModalClose').addEventListener('click', () => $('txModal').classList.remove('show'));
  $('txModal').addEventListener('click', e => { if (e.target === $('txModal')) $('txModal').classList.remove('show'); });

  // ==================== TAB NAVIGATION ====================
  function setTab(tab){
    if (!tab) return;
    if (tab === ACTIVE_TAB) {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
      return;
    }
    TAB_SCROLL_Y[ACTIVE_TAB] = window.scrollY || 0;
    ACTIVE_TAB = tab;
    hideHoverTip();
    hideSuggestMenu();
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
    document.querySelectorAll('[data-tab]').forEach(b => {
      const isAct = b.dataset.tab === tab;
      b.classList.toggle('active', isAct);
      if (isAct && b.closest('#bottomNav')) {
        b.classList.remove('nav-just-activated');
        void b.offsetWidth;
        b.classList.add('nav-just-activated');
      }
    });
    document.body.classList.toggle('tab-txns', tab === 'txns');
    if ($('txBottomSearchBtn')) $('txBottomSearchBtn').classList.toggle('show', tab === 'txns');
    renderTab(tab);
    if (STATE) updateAmbientAndSticky();
    const restoreY = TAB_SCROLL_Y[tab] || 0;
    requestAnimationFrame(() => { try { window.scrollTo(0, restoreY); } catch (_) {} });
    if (TAB_CHANGE_HOOK) TAB_CHANGE_HOOK(tab);
    bumpUsage_('tabs', tab);
    document.querySelectorAll('[data-card-key]').forEach(el => { el._usageSeen = false; });
  }
  function handleNavClick(e){
    const btn = e.target.closest('[data-tab]');
    if (btn) { e.preventDefault(); setTab(btn.dataset.tab); }
  }
  $('topNav').addEventListener('click', handleNavClick);
  $('bottomNav').addEventListener('click', handleNavClick);

  $('refreshBtn').addEventListener('click', () => refreshLiveData(false));
  if ($('syncPill')) $('syncPill').addEventListener('click', () => { triggerHaptic(8); refreshLiveData(false); });
  const EYE_ON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17 17 0 0 1-3.3 4.2"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3.8 6.5 10 6.5c1.5 0 2.8-.3 4-.8"/></svg>';
  const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>';
  const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  $('blurBtn').addEventListener('click', () => {
    const isBlur = document.body.classList.toggle('blur-mode');
    safeSet('fold_blur', isBlur ? '1' : '0');
    swapIconSvg($('blurBtn'), isBlur ? EYE_OFF_SVG : EYE_ON_SVG);
    if ($('mHeroSpend')) pulseFade($('mHeroSpend'));
  });
  $('themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    safeSet('fold_theme', dark ? 'light' : 'dark');
    applyThemePref();
    if (STATE) renderTab(ACTIVE_TAB);
  });
  $('lockNowBtn').addEventListener('click', () => {
    if (hasBioVault() && BIOMETRIC_SUPPORTED) softLockVault('Vault locked. Tap Face ID to unlock.');
    else fullSignOut('Vault locked & session revoked.');
  });
  $('homeEquityToggle').addEventListener('change', () => STATE && renderWealth());
  $('nwGlanceBar').addEventListener('click', () => setTab('wealth'));
  $('mSeeAllTxnsBtn').addEventListener('click', () => {
    jumpToMonthTxns(SELECTED_YM, '', '');
  });

  let MONTH_STEP_DIR = 0;
  // Month Stepper (Squash & Stretch + directional Text Morph)
  $('prevMonthBtn').addEventListener('click', () => {
    triggerSquash($('prevMonthBtn'));
    const idx = AVAILABLE_YMS.indexOf(SELECTED_YM);
    if (idx > 0) { MONTH_STEP_DIR = -1; SELECTED_YM = AVAILABLE_YMS[idx - 1]; renderThisMonth(); renderAiStarters(); }
  });
  $('nextMonthBtn').addEventListener('click', () => {
    triggerSquash($('nextMonthBtn'));
    const idx = AVAILABLE_YMS.indexOf(SELECTED_YM);
    if (idx >= 0 && idx < AVAILABLE_YMS.length - 1) { MONTH_STEP_DIR = 1; SELECTED_YM = AVAILABLE_YMS[idx + 1]; renderThisMonth(); renderAiStarters(); }
  });
  $('toggleAllBudgetsBtn').addEventListener('click', () => {
    SHOW_ALL_BUDGETS = !SHOW_ALL_BUDGETS;
    renderThisMonth();
  });

  // Helper: Jump to Txns filtered to a specific month + optional category / tag
  function jumpToMonthTxns(ym, cat, tag){
    DATE_RANGE = 'custom';
    $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.range === 'custom'));
    $('customRangeBar').classList.add('show');
    $('customStart').value = ym + '-01';
    $('customEnd').value = lastDayOfMonthISO(ym);
    $('txSearch').value = '';
    $('txSearchClear').classList.remove('show');
    collapseTxSearchBarIfEmpty();
    $('txType').value = '';
    $('txAcct').value = '';
    $('txCat').value = cat || '';
    FILTER_TAG = tag || '';
    TX_LIMIT = 100;
    setTab('txns');
  }

  // ==================== DATE HELPERS & MONTH STATS ====================
  function fmtDayLabel(iso){
    const s = String(iso || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const today = fmtLocalISO(new Date());
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (s === today) return 'Today';
    if (s === fmtLocalISO(y)) return 'Yesterday';
    const d = new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12);
    const opts = { weekday: 'short', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString('en-IN', opts);
  }
  function getLatestTxnDate(){
    const txns = (STATE && STATE.transactions) || [];
    let maxD = '';
    for (let i = 0; i < txns.length; i++) {
      const d = String(txns[i].date || '');
      if (d > maxD) maxD = d;
    }
    return maxD || fmtLocalISO(new Date());
  }

  // Memoized: ~15 call sites per render used to re-filter every transaction each time
  function getMonthStats(ym){
    const key = `${STATE_REV}|${ym || ''}|${EXCL_LOANS ? 1 : 0}|${fmtLocalISO(new Date())}|${AVAILABLE_YMS.length}`;
    let hit = MONTH_STATS_MEMO.get(key);
    if (!hit) {
      if (MONTH_STATS_MEMO.size > 48) MONTH_STATS_MEMO.clear();
      hit = computeMonthStats(ym);
      MONTH_STATS_MEMO.set(key, hit);
    }
    return hit;
  }
  function computeMonthStats(ym){
    const rawYM = String(ym || getLatestTxnDate().slice(0,7));
    const targetYM = /^\d{4}-\d{2}$/.test(rawYM) ? rawYM : fmtLocalISO(new Date()).slice(0,7);
    const inMonth = ((STATE && STATE.transactions) || []).filter(t => t.date && t.date.startsWith(targetYM));
    const living = inMonth.filter(t => (t.type === 'Expense' || t.type === 'Refund') && (!EXCL_LOANS || t.category !== 'Loans'));
    const netLiving = living.reduce((a,t) => a + effAmt(t), 0);
    const baseline = living.filter(t => t.eventTag === 'Baseline').reduce((a,t) => a + effAmt(t), 0);
    const income = inMonth.filter(t => t.type === 'Income').reduce((a,t) => a + Math.abs(t.amount || 0), 0);
    const invest = inMonth.filter(t => t.type === 'Investment').reduce((a,t) => a + (t.amount || 0), 0);

    const byCat = Object.create(null);
    living.forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + effAmt(t); });
    const budgets = (STATE && STATE.budgets) || {};
    const totalBudget = Object.values(budgets).reduce((a,v) => a + (Number(v) || 0), 0);
    let headroom = 0;
    Object.entries(budgets).forEach(([cat, cap]) => {
      if (Number(cap) > 0) headroom += Math.max(0, Number(cap) - (byCat[cat] || 0));
    });

    const today = new Date();
    const todayYM = fmtLocalISO(today).slice(0,7);
    const latestYM = AVAILABLE_YMS.length ? AVAILABLE_YMS[AVAILABLE_YMS.length - 1] : todayYM;
    const isCurrentMonth = targetYM === todayYM || targetYM === latestYM;
    const y = Number(targetYM.slice(0,4)), m = Number(targetYM.slice(5,7));
    const daysInMonth = new Date(y, m, 0).getDate();
    const curDay = targetYM === todayYM ? today.getDate() : Number(getLatestTxnDate().slice(8,10)) || 1;
    const daysLeft = Math.max(1, daysInMonth - curDay + 1);
    const safeDailyPace = totalBudget > 0 ? Math.round(headroom / daysLeft) : 0;

    return { ym: targetYM, inMonth, living, livingCount: living.length, netLiving, baseline, income, invest, byCat, totalBudget, headroom, isCurrentMonth, daysInMonth, curDay, daysLeft, safeDailyPace };
  }

  function getDateWindow(){
    const latest = getLatestTxnDate();
    const y = Number(latest.slice(0,4)), m = Number(latest.slice(5,7)), day = Number(latest.slice(8,10)) || 1;
    if (DATE_RANGE === 'this_month') return [latest.slice(0,7) + '-01', lastDayOfMonthISO(latest.slice(0,7))];
    if (DATE_RANGE === 'last_month') {
      const lm = m === 1 ? `${y-1}-12` : `${y}-${String(m-1).padStart(2,'0')}`;
      return [lm + '-01', lastDayOfMonthISO(lm)];
    }
    if (DATE_RANGE === 'this_quarter') {
      const qStartM = Math.floor((m - 1) / 3) * 3 + 1;
      const qEndYM = `${y}-${String(qStartM+2).padStart(2,'0')}`;
      return [`${y}-${String(qStartM).padStart(2,'0')}-01`, lastDayOfMonthISO(qEndYM)];
    }
    if (DATE_RANGE === '30d') {
      const d = new Date(y, m - 1, day);
      d.setDate(d.getDate() - 30);
      return [fmtLocalISO(d), latest];
    }
    if (DATE_RANGE === 'custom') return [$('customStart').value || '2020-01-01', $('customEnd').value || '2099-12-31'];
    return ['2020-01-01', '2099-12-31'];
  }

  $('datePills').addEventListener('click', e => {
    const b = e.target.closest('[data-range]'); if (!b) return;
    DATE_RANGE = b.dataset.range;
    $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    $('customRangeBar').classList.toggle('show', DATE_RANGE === 'custom');
    if (DATE_RANGE === 'custom') {
      const latest = getLatestTxnDate();
      if (!$('customStart').value) $('customStart').value = latest.slice(0,7) + '-01';
      if (!$('customEnd').value) $('customEnd').value = latest;
    }
    TX_LIMIT = 100;
    if (STATE) renderTxns();
  });
  $('customStart').addEventListener('change', () => STATE && renderTxns());
  $('customEnd').addEventListener('change', () => STATE && renderTxns());

  $('horizonPills').addEventListener('click', e => {
    const b = e.target.closest('[data-horizon]'); if (!b) return;
    HORIZON = b.dataset.horizon;
    $('horizonPills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    if (STATE) renderTrends();
  });
  $('trendCatFilter').addEventListener('change', () => STATE && renderTrends());
  $('trendTagFilter').addEventListener('change', () => STATE && renderTrends());

  // ==================== SMART LIVE AUTOCOMPLETE (so -> South Kitchen Cafe) ====================
  function buildAutocompleteIndex(){
    const txns = (STATE && STATE.transactions) || [];
    const merchMap = Object.create(null);
    const catMap = Object.create(null);
    const tagMap = Object.create(null);
    const acctMap = Object.create(null);

    txns.forEach(t => {
      if (t.merchant) {
        const k = t.merchant.trim();
        if (!merchMap[k]) merchMap[k] = { label: k, kind: 'Merchant', icon: ic('store'), count: 0, total: 0 };
        merchMap[k].count++;
        if (t.type === 'Expense' || t.type === 'Refund') merchMap[k].total += effAmt(t);
      }
      if (t.category) catMap[t.category] = (catMap[t.category] || 0) + 1;
      if (t.eventTag) tagMap[t.eventTag] = (tagMap[t.eventTag] || 0) + 1;
      if (t.paymentMethod) acctMap[t.paymentMethod] = (acctMap[t.paymentMethod] || 0) + 1;
    });

    AC_ITEMS = [
      ...Object.values(merchMap),
      ...Object.entries(catMap).map(([k,c]) => ({ label: k, kind: 'Category', icon: ic('tag'), count: c, total: 0 })),
      ...Object.entries(tagMap).map(([k,c]) => ({ label: k, kind: 'Tag', icon: ic('sparkle'), count: c, total: 0 })),
      ...Object.entries(acctMap).map(([k,c]) => ({ label: k, kind: 'Account', icon: ic('card'), count: c, total: 0 }))
    ];
  }

  function hideSuggestMenu(){
    $('txSuggestMenu').classList.remove('show');
    AC_HL = -1;
  }

  function highlightMatch(text, query){
    const safeText = esc(text);
    if (!query) return safeText;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return safeText;
    return esc(text.slice(0, idx)) + '<mark>' + esc(text.slice(idx, idx + query.length)) + '</mark>' + esc(text.slice(idx + query.length));
  }

  function renderSuggestions(query){
    const q = query.trim().toLowerCase();
    const menu = $('txSuggestMenu');
    if (!q) {
      const rec = getRecentList_('fold_recent_searches');
      if (!rec.length) { hideSuggestMenu(); return; }
      menu._matches = [];
      menu.innerHTML = `<div class="ac-recent-head"><span>Recent Searches</span><button type="button" class="link-btn" id="acClearRecBtn" style="font-size:11px;padding:0;">Clear</button></div><div class="ac-recent-chips">${rec.map(rq => `<button type="button" class="ac-rec-chip" data-ac-rec="${esc(rq)}">${esc(rq)}</button>`).join('')}</div>`;
      menu.classList.add('show');
      return;
    }
    if (!AC_ITEMS.length) { hideSuggestMenu(); return; }

    // Rank prefix matches first, then higher frequency, then substring matches
    const matches = AC_ITEMS
      .filter(it => { const lLow = it.label.toLowerCase(), lNorm = normSearchStr_(lLow); return fuzzyTokenMatch_(lLow, lNorm, lNorm.split(/\s+/), q); })
      .sort((a, b) => {
        const ap = a.label.toLowerCase().startsWith(q) ? 1 : 0;
        const bp = b.label.toLowerCase().startsWith(q) ? 1 : 0;
        if (ap !== bp) return bp - ap;
        const am = a.kind === 'Merchant' ? 1 : 0;
        const bm = b.kind === 'Merchant' ? 1 : 0;
        if (am !== bm) return bm - am;
        return b.count - a.count;
      })
      .slice(0, 8);

    if (!matches.length) { hideSuggestMenu(); return; }
    AC_HL = -1;
    menu._matches = matches;
    menu.innerHTML = matches.map((m, i) => `
      <div class="ac-item" data-ac-idx="${i}">
        <div class="ac-left"><span>${m.icon}</span><span class="ac-title">${highlightMatch(m.label, q)}</span></div>
        <span class="ac-meta">${m.kind === 'Merchant' ? m.count + ' txn' + (m.count===1?'':'s') : m.kind}</span>
      </div>`).join('');
    menu.classList.add('show');
  }

  function applySuggestion(item){
    if (!item) return;
    if (item.kind === 'Category') {
      $('txCat').value = item.label;
      $('txSearch').value = '';
      $('txSearchClear').classList.remove('show');
    } else if (item.kind === 'Account') {
      $('txAcct').value = item.label;
      $('txSearch').value = '';
      $('txSearchClear').classList.remove('show');
    } else if (item.kind === 'Tag') {
      FILTER_TAG = item.label;
      $('txSearch').value = '';
      $('txSearchClear').classList.remove('show');
    } else {
      $('txSearch').value = item.label;
      $('txSearchClear').classList.add('show');
    }
    hideSuggestMenu();
    TX_LIMIT = 100;
    renderTxns();
    $('txSearch').blur();
  }

  $('txSearch').addEventListener('input', e => {
    const val = e.target.value;
    $('txSearchClear').classList.toggle('show', val.length > 0);
    renderSuggestions(val);
    TX_LIMIT = 100;
    if (STATE) renderTxns();
  });
  $('txSearch').addEventListener('focus', e => { renderSuggestions(e.target.value); });
  $('txSearch').addEventListener('change', e => { const qv = e.target.value.trim(); if (qv.length >= 2) pushRecentList_('fold_recent_searches', qv); });
  $('txSearch').addEventListener('keydown', e => {
    const menu = $('txSuggestMenu');
    if (!menu.classList.contains('show')) return;
    const items = menu.querySelectorAll('.ac-item');
    if (!items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); AC_HL = (AC_HL + 1) % items.length; items.forEach((el,i)=>el.classList.toggle('hl', i===AC_HL)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); AC_HL = (AC_HL - 1 + items.length) % items.length; items.forEach((el,i)=>el.classList.toggle('hl', i===AC_HL)); }
    else if (e.key === 'Enter' && AC_HL >= 0) { e.preventDefault(); applySuggestion(menu._matches[AC_HL]); }
    else if (e.key === 'Escape') { hideSuggestMenu(); }
  });
  // pointerdown fires BEFORE blur on iOS Safari so tapping a suggestion never drops!
  $('txSuggestMenu').addEventListener('pointerdown', e => {
    const clr = e.target.closest('#acClearRecBtn');
    if (clr) { e.preventDefault(); safeSet('fold_recent_searches', '[]'); hideSuggestMenu(); return; }
    const rc = e.target.closest('[data-ac-rec]');
    if (rc) {
      e.preventDefault();
      $('txSearch').value = rc.dataset.acRec;
      $('txSearchClear').classList.add('show');
      hideSuggestMenu(); TX_LIMIT = 100; if (STATE) renderTxns();
      return;
    }
    const row = e.target.closest('[data-ac-idx]');
    if (!row) return;
    e.preventDefault();
    const picked = $('txSuggestMenu')._matches[Number(row.dataset.acIdx)];
    if (picked && picked.label) pushRecentList_('fold_recent_searches', picked.label);
    applySuggestion(picked);
  });
  $('txSearchClear').addEventListener('click', () => {
    $('txSearch').value = '';
    $('txSearchClear').classList.remove('show');
    hideSuggestMenu();
    TX_LIMIT = 100;
    if (STATE) renderTxns();
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.search-wrap')) hideSuggestMenu();
  });

  function populateFilters(){
    const txns = STATE.transactions || [];
    const fill = (sel, vals, label) => {
      const cur = sel.value;
      sel.innerHTML = `<option value="">${label}</option>` + [...new Set(vals.filter(Boolean))].sort().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
      sel.value = cur;
    };
    fill($('txType'), txns.map(t => t.type), 'All Types');
    fill($('txCat'), txns.map(t => t.category), 'All Categories');
    fill($('txAcct'), txns.map(t => t.paymentMethod), 'All Accounts');
    fill($('trendCatFilter'), txns.map(t => t.category), 'All Categories');
    fill($('trendTagFilter'), txns.map(t => t.eventTag), 'All Event Tags');
    fill($('holdClass'), (STATE.holdings || []).map(h => h.assetClass || h.cls), 'All Asset Classes');
  }
  ['txType','txCat','txAcct'].forEach(id => $(id).addEventListener('change', () => { TX_LIMIT = 100; if (STATE) renderTxns(); }));
  ['holdSearch','holdClass','holdSort'].forEach(id => $(id).addEventListener('input', () => { HOLD_LIMIT = 60; if (STATE) renderHoldings(); }));

  // v8.0: only the visible tab renders; setTab renders the others when they are opened
  function renderTab(tab){
    if (!STATE) return;
    if (tab === 'month') renderThisMonth();
    else if (tab === 'txns') renderTxns();
    else if (tab === 'trends') renderTrends();
    else if (tab === 'cards') renderCards();
    else if (tab === 'wealth') renderWealth();
  }
  function renderAll(){
    renderTab(ACTIVE_TAB);
  }

  // ==================== TAB 1: THIS MONTH (PRIMARY HOME) ====================
  function renderThisMonth(){
    const m = getMonthStats(SELECTED_YM);
    const idx = AVAILABLE_YMS.indexOf(SELECTED_YM);
    $('prevMonthBtn').disabled = idx <= 0;
    $('nextMonthBtn').disabled = idx < 0 || idx >= AVAILABLE_YMS.length - 1;
    morphText($('activeMonthTitle'), fmtMonthPretty(SELECTED_YM), MONTH_STEP_DIR || 0); MONTH_STEP_DIR = 0;
    $('activeMonthSub').textContent = m.isCurrentMonth ? `${m.livingCount} spends • ${m.daysLeft}d left in month` : `${m.livingCount} spends • Closed month`;

    animateMetricValue($('mHeroSpend'), m.netLiving, inr);
    const budPct = m.totalBudget > 0 ? Math.round((m.netLiving / m.totalBudget) * 100) : 0;
    $('mHeroBudgetBadge').textContent = m.totalBudget > 0 ? `${budPct}% of ${inrShort(m.totalBudget)} budget` : `${m.livingCount} txns`;
    animateMetricValue($('mHeroBase'), m.baseline, inr);
    updateAmbientAndSticky();
    if (m.isCurrentMonth) animateMetricValue($('mHeroPace'), m.safeDailyPace, inr, '/d'); else $('mHeroPace').textContent = 'Closed';
    const sr = m.income > 0 ? ` (${Math.round(((m.income - m.netLiving)/m.income)*100)}%)` : '';
    $('mHeroIncome').textContent = inrShort(m.income) + sr;
    if ($('exclLoansToggleBtn')) {
      $('exclLoansToggleBtn').classList.toggle('active', EXCL_LOANS);
      $('exclLoansToggleBtn').textContent = EXCL_LOANS ? '✓ Excl. Loans' : 'Excl. Loans';
    }
    // Paced vs. 3-Month Rolling Average Badge (apples-to-apples to same day-of-month!)
    // v8.9.3: shared with "Why is this month higher?" — one memoized pass instead of three full ledger scans per render
    const cmp3 = computeMonthComparison(SELECTED_YM);
    if (cmp3.monthsCnt > 0 && $('mHero3mBadge')) {
      const avg3 = cmp3.base;
      if (avg3 > 500) {
        const diffPct = Math.round(((m.netLiving - avg3) / avg3) * 100);
        $('mHero3mBadge').style.display = 'inline-flex';
        $('mHero3mBadge').textContent = `${diffPct > 0 ? '▲ +' : '▼ '}${diffPct}% vs ${cmp3.monthsCnt}m avg`;
        $('mHero3mBadge').setAttribute('aria-label', `${diffPct > 0 ? 'Up' : 'Down'} ${Math.abs(diffPct)} percent versus your ${cmp3.monthsCnt}-month average. Tap to see why.`);
        $('mHero3mBadge').style.background = diffPct > 10 ? 'rgba(220,38,38,.35)' : (diffPct < -5 ? 'rgba(5,150,105,.38)' : 'rgba(255,255,255,.16)');
      } else {
        $('mHero3mBadge').style.display = 'none';
      }
    } else if ($('mHero3mBadge')) {
      $('mHero3mBadge').style.display = 'none';
    }

    // Budget Health Pulse — sorted by % used DESC!
    const budgets = STATE.budgets || {};
    const budRows = Object.entries(budgets).map(([cat, cap]) => {
      const cVal = Number(cap) || 0;
      const sp = m.byCat[cat] || 0;
      const pct = cVal > 0 ? Math.round((sp / cVal) * 100) : 0;
      return { cat, cap: cVal, sp, pct };
    }).sort((a,b) => (b.pct - a.pct) || (b.sp - a.sp));

    const visibleBuds = SHOW_ALL_BUDGETS ? budRows : budRows.slice(0, 6);
    $('mBudgetSub').textContent = `${fmtMonthPretty(SELECTED_YM)} • Tap category to drill down`;
    const sparkSeriesMap = build6MoCatSparklines();
    $('mBudgetGrid').innerHTML = visibleBuds.map(b => {
      const col = b.pct > 100 ? 'var(--red)' : b.pct > 80 ? 'var(--amber)' : 'var(--green)';
    applyStagger($('mBudgetGrid'), '.bud-card, .card', 8);
      const badgeCls = b.pct > 100 ? 'b-red' : b.pct > 80 ? 'b-amber' : 'b-green';
      const sparkSvg = renderMiniSparklineSvg(sparkSeriesMap[b.cat] || [], col);
      return `<div class="kpi kpi-clickable" data-jump-cat="${esc(b.cat)}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><div style="display:flex;align-items:center;gap:8px;min-width:0;">${renderIconBadge({ category: b.cat, categoryOnly: true, size: 'xs' })}<span class="li-title">${esc(b.cat)}</span></div><span class="badge ${badgeCls}">${b.pct}%</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;"><div class="li-meta num secret-num u5">${inr(b.sp)} of ${inr(b.cap)}</div>${sparkSvg}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,b.pct)}%;background:${col};"></div></div>
      </div>`;
    }).join('') || emptyState('info', "No monthly budgets configured yet", "Tap Edit Caps above to set category limits in your Dashboard tab.");

    if (budRows.length > 6) {
      $('toggleAllBudgetsBtn').style.display = 'block';
      $('toggleAllBudgetsBtn').textContent = SHOW_ALL_BUDGETS ? 'Show top 6 categories' : `Show all ${budRows.length} categories`;
    } else {
      $('toggleAllBudgetsBtn').style.display = 'none';
    }
    $('mBudgetGrid').querySelectorAll('[data-jump-cat]').forEach(el => {
      el.addEventListener('click', () => jumpToMonthTxns(SELECTED_YM, el.dataset.jumpCat, ''));
    });

    // Life Event Tags for Selected Month
    const tagMap = Object.create(null);
    m.living.forEach(t => { const k = t.eventTag || 'Baseline'; tagMap[k] = (tagMap[k] || 0) + effAmt(t); });
    const tags = Object.entries(tagMap).sort((a,b) => b[1] - a[1]);
    $('mTagsList').innerHTML = tags.map(([tag, val]) => {
      const pct = m.netLiving > 0 ? Math.max(0, Math.min(100, Math.round(val / m.netLiving * 100))) : 0;
      return `<div class="list-item u9" data-jump-tag="${esc(tag)}">
        <div class="li-main">
          <div style="display:flex;justify-content:space-between;gap:8px;"><span class="li-title">${esc(tag)}</span><span class="li-amt num secret-num">${inr(val)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      </div>`;
    }).join('') || emptyState('inbox', "No expenses in this month", "Switch months with ‹ Prev or tap Log to add a spend.");
    $('mTagsList').querySelectorAll('[data-jump-tag]').forEach(el => {
      el.addEventListener('click', () => jumpToMonthTxns(SELECTED_YM, '', el.dataset.jumpTag));
    });

    // Upcoming Card Bills & EMIs
    const bills = (STATE.bills || []).filter(b => !/^paid$/i.test(b.status || ''));
    const emis = (STATE.liabilities || []).filter(l => (l.emi || 0) > 0);
    $('mBillsSub').textContent = `${bills.length} card(s) • ${emis.length} EMI(s)`;
    const todayMidB = new Date(); todayMidB.setHours(12, 0, 0, 0);
    let bHtml = bills.map((b, bIdx) => {
      const cName = b.cardName || b.card || b.name || 'Credit Card';
      const totalDue = b.totalDue != null ? b.totalDue : (b.due != null ? b.due : (b.amount || 0));
      const remAmt = Math.max(0, totalDue - (Number(b.paidSoFar) || 0));
      const dDate = String(b.dueDate || b.date || '').slice(0, 10);
      let dueBadge = esc(b.status || 'Pending'), badgeCls = /unpaid/i.test(b.status) ? 'b-red' : 'b-amber';
      if (/^\d{4}-\d{2}-\d{2}$/.test(dDate)) {
        const dt = new Date(Number(dDate.slice(0,4)), Number(dDate.slice(5,7))-1, Number(dDate.slice(8,10)), 12, 0, 0);
        const days = Math.round((dt.getTime() - todayMidB.getTime()) / 86400000);
        if (days < 0) { dueBadge = `Overdue ${Math.abs(days)}d`; badgeCls = 'b-red st-alert'; }
        else if (days === 0) { dueBadge = 'Due today'; badgeCls = 'b-red st-alert'; }
        else if (days <= 5) { dueBadge = `Due in ${days}d`; badgeCls = 'b-amber st-due'; }
        else { dueBadge = `Due in ${days}d`; badgeCls = 'b-blue st-due'; }
      }
      return `<div class="list-item">
        <div class="li-left">${renderIconBadge({ name: cName, fallbackIcon: 'card', fallbackCls: 'ib-blue' })}
          <div class="li-main"><div class="li-title">${esc(cName)}${b.last4 ? ' •••• ' + esc(b.last4) : ''}</div>
          <div class="li-meta">Due ${esc(dDate)} • Min ${inr(b.minDue || 0)}</div></div>
        </div>
        <div class="li-right" style="display:flex;align-items:center;gap:8px;">
          <div><div class="li-amt num secret-num">${inr(remAmt)}</div><span class="badge ${badgeCls}">${dueBadge}</span></div>
          <button type="button" class="btn-sm" data-pay-bill="${bIdx}" style="background:var(--green);padding:6px 8px;">${ic('check')}Pay</button>
        </div>
      </div>`;
    }).join('');
    bHtml += emis.map(l => `<div class="list-item">
      <div class="li-left">${renderIconBadge({ name: `${l.name} ${l.lender || ''} ${l.type || ''}`, category: 'Loans', fallbackIcon: 'loan', fallbackCls: 'ib-indigo' })}
        <div class="li-main"><div class="li-title">${esc(l.name)}</div>
        <div class="li-meta">EMI Day ${esc(l.emiDay || 10)} • ${esc(l.rate || '')}</div></div>
      </div>
      <div class="li-right"><div class="li-amt num secret-num">${inr(l.emi)}</div><span class="badge b-blue st-repeat">Monthly EMI</span></div>
    </div>`).join('');
    $('mBillsList').innerHTML = bHtml || emptyState('checkCircle', "All bills cleared", "New card statements sync automatically each night.");
    $('mBillsList').querySelectorAll('[data-pay-bill]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); openPayBillSheet(bills[Number(btn.dataset.payBill)]); });
    });

    // Recent 5 Spends in Selected Month
    const recent = m.inMonth.slice(0, 5);
    $('mRecentTitle').textContent = `Recent in ${fmtMonthPretty(SELECTED_YM)}`;
    $('mRecentList').innerHTML = recent.map((t, i) => {
      const cls = t.type === 'Income' || t.type === 'Refund' ? 'pos' : (t.type === 'Expense' ? '' : 'warn-txt');
      const prefix = t.type === 'Income' || t.type === 'Refund' ? '+' : '';
      return `<div class="list-item u9" data-rec-idx="${i}">
        <div class="li-left">${renderIconBadge({ merchant: t.merchant, raw: t.rawMerchant, category: t.category, type: t.type })}
          <div class="li-main"><div class="li-title">${esc(t.merchant || t.rawMerchant || 'Transaction')}</div>
          <div class="li-meta">${esc(t.date)} • ${esc(t.category)} • ${esc(t.paymentMethod)}</div></div>
        </div>
        <div class="li-right"><div class="li-amt num secret-num ${cls}">${prefix}${inr(Math.abs(t.amount))}</div><span class="badge b-gray">${esc(t.type)}</span></div>
      </div>`;
    }).join('') || emptyState('inbox', "No spends logged this month yet", "New SMS and email alerts land here automatically, or tap + Log to add one.");
    $('mRecentList').querySelectorAll('[data-rec-idx]').forEach(el => {
      el.addEventListener('click', () => openTxModal(recent[Number(el.dataset.recIdx)]));
    });

    renderAttention();
    const hideBanners = Boolean(getHomeLayoutPrefs().hideBanners);
    // ReviewQueue Triage Banner
    const revQ = STATE.reviewQueue || [];
    $('reviewAlertBanner').classList.toggle('show', !hideBanners && revQ.length > 0);
    if (revQ.length > 0) {
      $('reviewBannerTitle').textContent = `${revQ.length} item${revQ.length === 1 ? '' : 's'} need review`;
    }

    // Work Claims & Splits Banner
    const openClaims = getClaimTransactions().filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted');
    const owedAmt = openClaims.reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)), 0);
    $('claimsAlertBanner').classList.toggle('show', !hideBanners && openClaims.length > 0 && owedAmt > 0);
    if (openClaims.length > 0 && owedAmt > 0) {
      $('claimsBannerTitle').textContent = `${inr(owedAmt)} pending (${openClaims.length} open claim${openClaims.length === 1 ? '' : 's'})`;
    }

    const s = STATE.summary || {};

    // Cumulative Spend Velocity Curve (Copilot / Fold style)
    renderVelocityCurve(m);

    // v7.3 Daily Spend Heatmap & Anomaly Radar Banner
    renderSpendHeatmap(m);
    renderAnomalyBanner();

    // Quiet Net Worth Glance Bar
    animateMetricValue($('nwGlanceVal'), s.netWorth || 0, inrShort);
    $('nwGlanceSub').textContent = `Assets ${inrShort(s.grossAssets || 0)} • Liabilities ${inrShort(s.totalLiabilities || 0)}`;
  }

  function renderVelocityCurve(m){
    const days = m.daysInMonth || 30;
    const daily = new Array(days + 1).fill(0);
    let maxTxnDay = 0;
    m.living.forEach(t => {
      const d = Number(String(t.date || '').slice(8,10));
      if (d >= 1 && d <= days) { daily[d] += effAmt(t); if (d > maxTxnDay) maxTxnDay = d; }
    });
    const stopDay = m.isCurrentMonth ? Math.min(days, Math.max(m.curDay || 1, maxTxnDay)) : days;
    const curCum = [];
    let run = 0;
    for (let d = 1; d <= days; d++) {
      run += daily[d];
      curCum.push(d <= stopDay ? Math.round(run) : null);
    }

    // Previous month cumulative comparison
    const idx = AVAILABLE_YMS.indexOf(m.ym);
    let prevCum = null;
    if (idx > 0) {
      const pm = getMonthStats(AVAILABLE_YMS[idx - 1]);
      const pDaily = new Array(days + 1).fill(0);
      pm.living.forEach(t => {
        const d = Math.min(days, Number(String(t.date || '').slice(8,10)) || 1);
        if (d >= 1 && d <= days) pDaily[d] += effAmt(t);
      });
      prevCum = [];
      let pr = 0;
      for (let d = 1; d <= days; d++) { pr += pDaily[d]; prevCum.push(Math.round(pr)); }
    }

    const idealPace = m.totalBudget > 0 ? Array.from({length: days}, (_, i) => Math.round((m.totalBudget / days) * (i + 1))) : null;
    const idealAtStop = idealPace ? idealPace[stopDay - 1] : 0;
    const diff = idealAtStop - m.netLiving;
    if (idealPace) {
      $('velPaceBadge').textContent = diff >= 0 ? `${inrShort(diff)} below pace` : `${inrShort(Math.abs(diff))} ahead of pace`;
      $('velPaceBadge').className = 'badge ' + (diff >= 0 ? 'b-green' : 'b-red');
    } else {
      $('velPaceBadge').textContent = `Day ${stopDay}/${days}`;
      $('velPaceBadge').className = 'badge b-blue';
    }

    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridCol = dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.06)';
    const txtCol = dark ? '#94A3B8' : '#64748B';
    if (typeof Chart !== 'undefined') {
      if (!$('velocityCanvas')) $('velChartWrap').innerHTML = '<canvas id="velocityCanvas"></canvas>';
      if (VEL_CHART) VEL_CHART.destroy();
      const velCanvasEl = $('velocityCanvas');
      const velAccent = diff < 0 && idealPace ? '#E11D48' : '#2563EB';
      const velGrad = diff < 0 && idealPace
        ? makeAreaGradient(velCanvasEl, 'rgba(225,29,72,.28)', 'rgba(225,29,72,.01)')
        : makeAreaGradient(velCanvasEl, 'rgba(37,99,235,.28)', 'rgba(37,99,235,.01)');
      const dailyInv = new Array(days + 1).fill(0);
      let hasInv = false;
      (m.inMonth || []).forEach(t => {
        if (t.type !== 'Investment') return;
        const d = Number(String(t.date || '').slice(8, 10));
        const a = Math.abs(Number(t.amount) || 0);
        if (d >= 1 && d <= days && a > 0) { dailyInv[d] += a; hasInv = true; }
      });
      const datasets = [
        { label: fmtMonthPretty(m.ym), data: curCum, borderColor: velAccent, backgroundColor: velGrad, fill: true, tension: .3, pointRadius: 0, borderWidth: 2.6 }
      ];
      if (idealPace) datasets.push({ label: 'Budget Pace', data: idealPace, borderColor: '#059669', borderDash: [5, 4], tension: 0, pointRadius: 0, borderWidth: 1.8 });
      if (prevCum) datasets.push({ label: 'Prev Month', data: prevCum, borderColor: dark ? 'rgba(148,163,184,.45)' : 'rgba(100,116,139,.4)', borderDash: [2, 3], tension: .25, pointRadius: 0, borderWidth: 1.4 });
      if (hasInv) {
        const invBars = Array.from({ length: days }, (_, i) => dailyInv[i + 1] > 0 ? Math.round(dailyInv[i + 1]) : null);
        datasets.push({ label: 'Invested', type: 'bar', data: invBars, backgroundColor: dark ? 'rgba(191,90,242,.52)' : 'rgba(124,58,237,.48)', borderColor: dark ? '#BF5AF2' : '#7C3AED', borderRadius: 4 });
      }
      VEL_CHART = new Chart($('velocityCanvas'), {
        type: 'line',
        data: { labels: Array.from({length: days}, (_, i) => String(i + 1)), datasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { labels: { color: txtCol, boxWidth: 10, font: { size: 11 } } }, tooltip: { enabled: true, mode: 'index', intersect: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: txtCol, maxTicksLimit: 8 } },
            y: { grid: { color: gridCol }, ticks: { color: txtCol, callback: v => '₹' + (v >= 100000 ? (v/100000).toFixed(1) + 'L' : Math.round(v/1000) + 'k') } }
          }
        }
      });
    } else {
      $('velChartWrap').innerHTML = '<div class="chart-fallback">Velocity chart unavailable offline.</div>';
    }
  }

  // ==================== TAB 2: TRANSACTIONS ====================
  function renderTxModalView(t){
    $('txModalTitle').textContent = t.merchant || t.rawMerchant || 'Transaction Detail';
    $('txModalEditBtn').style.display = t.rowNum ? 'inline-flex' : 'none';
    $('txModalEditBtn').textContent = 'Edit';
    $('txModalEditBtn').dataset.mode = 'view';
    $('txModalBody').innerHTML = [
      ['Date', t.date, false],
      ['Amount', (t.type === 'Income' || t.type === 'Refund' ? '+' : '') + inr(Math.abs(t.amount || 0)), true],
      ['Type', t.type, false],
      ['Category', t.category, false],
      ['Event Tag', t.eventTag, false],
      ['Payment Method', t.paymentMethod, false],
      ['Raw Merchant', t.rawMerchant || '—', false],
      ['Ref / UTR', t.refId || '—', false],
      ['Source', t.source || '—', false],
      ['Recovered (₹)', inr(t.recovered || 0), true],
      ['Claim Status', t.claimStatus || 'N/A', false],
      ['Status', t.status || 'Cleared', false],
      ...(t.forexNote ? [['Notes / Receipt', t.forexNote, false]] : [])
    ].map(([k,v,isSecret]) => {
      if (k === 'Notes / Receipt' && /https:\/\/drive\.google\.com\/\S+/i.test(String(v))) {
        const urlM = String(v).match(/https:\/\/drive\.google\.com\/\S+/i);
        const safeHref = esc(urlM[0]);
        return `<div class="kv-row"><span class="kv-k">Receipt Photo</span><span class="kv-v"><a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="color:var(--accent);text-decoration:none;">${ic('clip')}Open Receipt in Drive${ic('arrowUpRight', 'ic-end')}</a></span></div>`;
      }
      return `<div class="kv-row"><span class="kv-k">${esc(k)}</span><span class="kv-v${isSecret ? ' num secret-num' : ''}">${esc(v)}</span></div>`;
    }).join('') + `<div style="display:flex;gap:8px;margin-top:14px;"><button type="button" class="btn-outline" id="txLogAgainBtn" style="margin:0;flex:1;">Log Again (Today)</button></div>`;
    if ($('txLogAgainBtn')) {
      $('txLogAgainBtn').addEventListener('click', () => {
        $('txModal').classList.remove('show');
        openQuickLogSheet();
        $('qlAmt').value = Math.abs(Number(t.amount) || 0) || '';
        $('qlMerch').value = t.merchant || '';
        if ([...$('qlType').options].some(o => o.value === t.type)) $('qlType').value = t.type;
        if ([...$('qlCat').options].some(o => o.value === t.category)) $('qlCat').value = t.category;
        if ([...$('qlTag').options].some(o => o.value === t.eventTag)) $('qlTag').value = t.eventTag;
        if ([...$('qlAcct').options].some(o => o.value === t.paymentMethod)) $('qlAcct').value = t.paymentMethod;
        QL_MANUAL_CAT = true; QL_MANUAL_ACCT = true; QL_MANUAL_TAG = true;
        $('qlAmt').dispatchEvent(new Event('input'));
      });
    }
  }

  function renderTxModalEdit(t){
    const meta = (STATE && STATE.meta) || {};
    const cats = meta.categories || ['Food','Groceries','Shopping','Transport','Fuel','Travel','Entertainment','Home','Utilities','Medical','Insurance','UPI','Loans','CreditCardBill','SelfTransfer','Investment','Tax','Salary','Dividend','Interest','Bonus','OtherIncome','Misc'];
    const tags = meta.eventTags || ['Baseline','Maternity/Baby','Travel','Car/Fuel','Home Setup','Recurring','Work/Reimbursable'];
    const types = meta.types || ['Expense','Refund','Income','Transfer','Investment','Tax'];
    const opts = (arr, cur) => arr.map(v => `<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(v)}</option>`).join('');

    $('txModalTitle').textContent = 'Edit Transaction';
    $('txModalEditBtn').textContent = 'Cancel';
    $('txModalEditBtn').dataset.mode = 'edit';
    $('txModalBody').innerHTML = `
      <form id="txEditForm">
        <div class="form-grid">
          <div class="full"><label>Merchant</label><input id="edMerch" value="${esc(t.merchant || '')}" required></div>
          <div><label>Amount (₹)</label><input type="number" step="0.01" min="0.01" id="edAmt" value="${Math.abs(Number(t.amount || 0))}" required></div>
          <div><label>Type</label><select id="edType">${opts(types, t.type)}</select></div>
          <div><label>Category</label><select id="edCat">${opts(cats, t.category)}</select></div>
          <div><label>Event Tag</label><select id="edTag">${opts(tags, t.eventTag)}</select></div>
          <div><label>Recovered (₹)</label><input type="number" step="0.01" min="0" id="edRec" value="${Number(t.recovered || 0)}"></div>
          <div><label>Claim Status</label><select id="edClaim">${opts(['N/A','Unclaimed','Submitted','Reimbursed'], t.claimStatus || 'N/A')}</select></div>
        </div>
        <label class="chk-line"><input type="checkbox" id="edReconciled" ${t.reconciled ? 'checked' : ''}> Mark as Reconciled</label>
        <label class="chk-line"><input type="checkbox" id="edSaveRule"> Save as Approved Merchant Rule for future SMS</label>
        <label class="chk-line"><input type="checkbox" id="edSaveSmartRule"> Smart Rule: Match Account + Exact Amount (±₹5) for generic alerts</label>
        <div class="field-err u6" id="edFormErr"></div>
        <div class="sheet-sticky-foot">
          <button type="submit" class="btn-primary u5" id="edSaveBtn">${ic('save')}Save Changes to Sheet</button>
        </div>
        <button type="button" class="btn-outline" id="edSplitBtn" style="margin-top:12px;">${ic('scissors')}Split Mixed-Basket Transaction</button>
        <div class="danger-zone">
          <button type="button" class="btn-danger u5" id="edDeleteBtn">${ic('trash')}Void / Delete Transaction</button>
        </div>
      </form>`;

    const syncEditTypeFields = () => {
      const isExp = $('edType').value === 'Expense';
      $('edRec').disabled = !isExp;
      $('edClaim').disabled = !isExp;
      if (!isExp) { $('edRec').value = '0'; $('edClaim').value = 'N/A'; }
    };
    syncEditTypeFields();
    $('edType').addEventListener('change', syncEditTypeFields);
    $('edTag').addEventListener('change', () => {
      if ($('edTag').value === 'Work/Reimbursable' && $('edType').value === 'Expense' && $('edClaim').value === 'N/A') $('edClaim').value = 'Unclaimed';
    });
    $('txEditForm').addEventListener('submit', async e => {
      e.preventDefault();
      const edM = $('edMerch').value.trim(), edA = Number($('edAmt').value) || 0;
      if (!edM || edA <= 0) { setFieldErr('edMerch', 'edFormErr', !edM ? 'Enter a merchant name.' : 'Amount must be greater than ₹0.'); return; }
      setFieldErr('edMerch', 'edFormErr', '');
      const btn = $('edSaveBtn');
      btnRingStart(btn, 'Saving…');
      let snapshot = null;
      try {
        if (!navigator.onLine) throw new Error('NetworkError: offline');
        const tok = getActiveToken();
        const payload = {
          rowNum: t.rowNum,
          txnId: t.txnId || '',
          origDate: t.date,
          origAmount: t.amount,
          amount: Number($('edAmt').value) || Math.abs(Number(t.amount) || 0),
          merchant: $('edMerch').value.trim(),
          type: $('edType').value,
          category: $('edCat').value,
          eventTag: $('edTag').value,
          recovered: Number($('edRec').value) || 0,
          claimStatus: $('edClaim').value,
          reconciled: $('edReconciled').checked,
          saveAsRule: $('edSaveRule').checked, saveSmartRule: $('edSaveSmartRule').checked,
          deviceLabel: getDeviceLabel()
        };
        // v8.0 optimistic save: show the change immediately, confirm with the server's row, roll back on rejection
        snapshot = Object.assign({}, t);
        const absNew = Math.round(Math.abs(Number(payload.amount) || 0) * 100) / 100;
        upsertLocalTxn(Object.assign({}, t, {
          merchant: payload.merchant || t.merchant, type: payload.type, category: payload.category, eventTag: payload.eventTag,
          amount: payload.type === 'Refund' ? -absNew : absNew,
          recovered: payload.type === 'Expense' ? Math.min(Math.max(0, payload.recovered), absNew) : 0,
          claimStatus: payload.claimStatus, reconciled: payload.reconciled
        }), t);
        $('txModal').classList.remove('show');
        const res = await callServer('saveFoldTxnEdit', [tok, payload], Object.assign({ action: 'update_fold_txn', token: tok }, payload));
        if (res && res.status === 'ok') {
          const ruleMsg = res.ruleAdded ? (res.retroUpdated ? `Saved + rule added (${res.retroUpdated} past updated)` : 'Saved and added a merchant rule') : (res.ruleSkipped ? 'Saved (' + res.ruleSkipped + ')' : 'Transaction updated');
          await btnRingSuccess(btn, 'Saved');
          if (res.autoRuleLearned) {
            const al = res.autoRuleLearned;
            if (STATE && STATE.dataHealth && STATE.dataHealth.autoRules) { const a = STATE.dataHealth.autoRules; a.total = (a.total || 0) + 1; a.active = (a.active || 0) + 1; a.items = [{ at: fmtLocalISO(new Date()), keyword: al.keyword, merchant: al.merchant, category: al.category, status: 'Active' }].concat(a.items || []); }
            toast(`Saved — learned a rule: ${al.merchant || al.keyword} → ${al.category}`, { kind: 'ok', duration: 6500, action: { label: 'View', run: openAutoRulesSheet } });
          } else {
            toast(ruleMsg, undoOpt(res));
          }
          if (res.retroUpdated > 0) await refreshLiveData(true);
          else if (applyServerPatch(res, t)) scheduleReconcile(); else await refreshLiveData(true);
        } else if (res && res.status === 'unauthorized') {
          upsertLocalTxn(snapshot, t);
          await fullSignOut('Session expired. Please unlock again.');
        } else {
          upsertLocalTxn(snapshot, t);
          toast('Not saved — ' + ((res && res.message) || 'server rejected the change'));
        }
      } catch (err) {
        if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(String(err.message || ''))) {
          const tok = getActiveToken();
          const offPayload = {
            action: 'update_fold_txn', token: tok,
            rowNum: t.rowNum, txnId: t.txnId || '', origDate: t.date, origAmount: t.amount,
            amount: Number($('edAmt').value) || Math.abs(Number(t.amount) || 0),
            merchant: $('edMerch').value.trim(), type: $('edType').value,
            category: $('edCat').value, eventTag: $('edTag').value,
            recovered: Number($('edRec').value) || 0, claimStatus: $('edClaim').value,
            reconciled: $('edReconciled').checked, saveAsRule: $('edSaveRule').checked, saveSmartRule: $('edSaveSmartRule').checked,
            deviceLabel: getDeviceLabel()
          };
          await enqueueOfflineWrite('saveFoldTxnEdit', offPayload, 'Edit ' + offPayload.merchant);
          $('txModal').classList.remove('show');
          toast('⏳ Offline — edit queued for auto-sync!');
        } else {
          if (snapshot) upsertLocalTxn(snapshot, t);
          toast('Not saved — ' + err.message);
        }
      }
      finally { btn.disabled = false; btn.innerHTML = ic('save') + 'Save Changes to Sheet'; }
    });

    $('edSplitBtn').addEventListener('click', () => renderTxModalSplit(t));

    // 2-tap Void / Delete Transaction (archives full row in _AuditLog for 1-Tap Undo!)
    let delArmed = false;
    $('edDeleteBtn').addEventListener('click', async () => {
      const db = $('edDeleteBtn');
      if (!delArmed) {
        delArmed = true;
        db.innerHTML = ic('alert') + 'Tap again to confirm Void / Delete';
        setTimeout(() => { if (delArmed) { delArmed = false; if ($('edDeleteBtn')) $('edDeleteBtn').innerHTML = ic('trash') + 'Void / Delete Transaction'; } }, 4500);
        return;
      }
      db.disabled = true; db.textContent = 'Deleting…';
      try {
        const tok = getActiveToken();
        const delPayload = { rowNum: t.rowNum, txnId: t.txnId || '', origDate: t.date, origAmount: t.amount, deviceLabel: getDeviceLabel() };
        $('txModal').classList.remove('show');
        const removed = removeLocalTxn(t);
        let res = null;
        try { res = await callServer('deleteFoldTxn', [tok, delPayload], Object.assign({ action: 'delete_fold_txn', token: tok }, delPayload)); }
        catch (netErr) { if (removed) restoreLocalTxn(removed); throw netErr; }
        if (res && res.status === 'ok') {
          toast('Transaction deleted', undoOpt(res));
          scheduleReconcile();
        } else if (res && res.status === 'unauthorized') {
          if (removed) restoreLocalTxn(removed);
          await fullSignOut('Session expired. Please unlock again.');
        } else {
          if (removed) restoreLocalTxn(removed);
          toast('Not deleted — ' + ((res && res.message) || 'server rejected the change'));
        }
      } catch (err) { toast('Not deleted — ' + err.message); }
      finally { db.disabled = false; delArmed = false; if ($('edDeleteBtn')) $('edDeleteBtn').innerHTML = ic('trash') + 'Void / Delete Transaction'; }
    });
  }

  function renderTxModalSplit(t){
    const meta = (STATE && STATE.meta) || {};
    const cats = meta.categories || ['Food','Groceries','Shopping','Home','Medical','Loans','Misc'];
    const tags = meta.eventTags || ['Baseline','Maternity/Baby','Travel','Car/Fuel','Home Setup','Recurring','Work/Reimbursable'];
    const totalAbs = Math.round(Math.abs(Number(t.amount) || 0) * 100) / 100;
    const half1 = Math.round((totalAbs / 2) * 100) / 100;
    const half2 = Math.round((totalAbs - half1) * 100) / 100;
    const parts = [
      { merchant: t.merchant || '', category: t.category || 'Misc', eventTag: t.eventTag || 'Baseline', amount: half1 },
      { merchant: t.merchant || '', category: 'Misc', eventTag: t.eventTag || 'Baseline', amount: half2 }
    ];
    const opts = (arr, cur) => arr.map(v => `<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(v)}</option>`).join('');

    $('txModalTitle').innerHTML = ic('scissors') + 'Split Transaction';
    const draw = () => {
      const sum = Math.round(parts.reduce((a, p) => a + (Number(p.amount) || 0), 0) * 100) / 100;
      const rem = Math.round((totalAbs - sum) * 100) / 100;
      $('txModalBody').innerHTML = `
        <div class="ms-box u14">
          <div class="kv-row"><span class="kv-k">Original Total</span><span class="kv-v num secret-num">${inr(totalAbs)}</span></div>
          <div class="kv-row"><span class="kv-k">Remaining to Allocate</span><span class="kv-v num ${Math.abs(rem)<=0.05?'pos':'neg'}">${rem >= 0 ? '' : '-'}${inr(Math.abs(rem))}</span></div>
        </div>
        ${parts.map((p, i) => `
          <div class="split-row">
            <input data-sp-f="merchant" data-sp-i="${i}" value="${esc(p.merchant)}" placeholder="Item / Merchant" style="padding:8px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:13px;">
            <input type="number" step="0.01" min="0.01" data-sp-f="amount" data-sp-i="${i}" value="${p.amount}" style="padding:8px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:13px;font-weight:700;">
            <select data-sp-f="category" data-sp-i="${i}" style="padding:8px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:12px;">${opts(cats, p.category)}</select>
            <select data-sp-f="eventTag" data-sp-i="${i}" style="padding:8px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:12px;">${opts(tags, p.eventTag)}</select>
          </div>`).join('')}
        <div style="display:flex;gap:6px;margin-top:6px;">
          ${parts.length < 5 ? '<button type="button" class="btn-outline" id="spAddBtn" style="margin-top:0;flex:1;">+ Add Part</button>' : ''}
          ${parts.length > 2 ? '<button type="button" class="btn-outline" id="spPopBtn" style="margin-top:0;flex:1;">− Remove Last</button>' : ''}
        </div>
        <div class="sheet-sticky-foot">
          <div class="sheet-live-sum"><span>Split total vs. original</span><strong class="num" id="spLiveSum">${inr(sumParts)} / ${inr(totalAbs)}</strong></div>
          <button type="button" class="btn-primary u5" id="spSaveBtn" ${Math.abs(rem) > 0.05 ? 'disabled' : ''}>${Math.abs(rem) > 0.05 ? (rem > 0 ? 'Add ' + inr(rem) + ' more to save' : 'Reduce by ' + inr(Math.abs(rem)) + ' to save') : ic('scissors') + 'Save ' + parts.length + ' Split Rows'}</button>
        </div>`;

      $('txModalBody').querySelectorAll('[data-sp-f]').forEach(el => {
        el.addEventListener('input', () => {
          const idx = Number(el.dataset.spI), f = el.dataset.spF;
          parts[idx][f] = f === 'amount' ? (Number(el.value) || 0) : el.value;
          if (f === 'amount') {
            const s2 = Math.round(parts.reduce((a, p) => a + (Number(p.amount) || 0), 0) * 100) / 100;
            const r2 = Math.round((totalAbs - s2) * 100) / 100;
            const remEl = $('txModalBody').querySelectorAll('.kv-v')[1];
            if (remEl) { remEl.textContent = (r2 >= 0 ? '' : '-') + inr(Math.abs(r2)); remEl.className = 'kv-v num ' + (Math.abs(r2) <= 0.05 ? 'pos' : 'neg'); }
            if ($('spLiveSum')) $('spLiveSum').textContent = `${inr(s2)} / ${inr(totalAbs)}`;
            if ($('spSaveBtn')) {
              const bad = Math.abs(r2) > 0.05;
              $('spSaveBtn').disabled = bad;
              $('spSaveBtn').innerHTML = bad ? (r2 > 0 ? 'Add ' + inr(r2) + ' more to save' : 'Reduce by ' + inr(Math.abs(r2)) + ' to save') : (ic('scissors') + 'Save ' + parts.length + ' Split Rows');
            }
          }
        });
      });
      if ($('spAddBtn')) $('spAddBtn').addEventListener('click', () => { parts.push({ merchant: t.merchant || '', category: 'Misc', eventTag: t.eventTag || 'Baseline', amount: Math.max(0, rem) }); draw(); });
      if ($('spPopBtn')) $('spPopBtn').addEventListener('click', () => { parts.pop(); draw(); });
      $('spSaveBtn').addEventListener('click', async () => {
        const b = $('spSaveBtn'); btnRingStart(b, 'Splitting…');
        try {
          const tok = getActiveToken();
          const payload = { rowNum: t.rowNum, txnId: t.txnId || '', origDate: t.date, origAmount: t.amount, splits: parts, deviceLabel: getDeviceLabel() };
          const res = await callServer('splitFoldTxn', [tok, payload], Object.assign({ action: 'split_fold_txn', token: tok }, payload));
          if (res && res.status === 'ok') {
            await btnRingSuccess(b, 'Split Saved');
            $('txModal').classList.remove('show');
            toast(`Split into ${res.parts} rows`, undoOpt(res));
            if (applyServerPatch(res)) scheduleReconcile(); else await refreshLiveData(true);
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else { toast((res && res.message) || 'Split failed'); b.disabled = false; b.textContent = `Save ${parts.length} Split Rows`; }
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); b.disabled = false; b.textContent = `Save ${parts.length} Split Rows`; }
      });
    };
    draw();
  }

  function openTxModal(t){
    ACTIVE_TX = t;
    renderTxModalView(t);
    $('txModal').classList.add('show');
  }
  $('txModalEditBtn').addEventListener('click', () => {
    if (!ACTIVE_TX) return;
    if ($('txModalEditBtn').dataset.mode === 'edit') renderTxModalView(ACTIVE_TX);
    else renderTxModalEdit(ACTIVE_TX);
  });

  function renderTxns(){
    renderTxQuickCatChips();
    const [st, en] = getDateWindow();
    const q = $('txSearch').value.trim().toLowerCase();
    if (q) openTxSearchBar(false);
    const ty = $('txType').value, cat = $('txCat').value, acct = $('txAcct').value;
    if ($('txType')) $('txType').classList.toggle('is-filtered', Boolean(ty));
    if ($('txCat')) $('txCat').classList.toggle('is-filtered', Boolean(cat));
    if ($('txAcct')) $('txAcct').classList.toggle('is-filtered', Boolean(acct));
    const list = (STATE.transactions || []).filter(t => {
      if (t.date < st || t.date > en) return false;
      if (ty && t.type !== ty) return false;
      if (cat && t.category !== cat) return false;
      if (acct && t.paymentMethod !== acct) return false;
      if (FILTER_TAG && t.eventTag !== FILTER_TAG) return false;
      if (UNREC_ONLY && t.reconciled) return false;
      if (q) {
        const hay = (`${t.merchant} ${t.rawMerchant} ${t.category} ${t.paymentMethod} ${t.eventTag} ${t.refId}`).toLowerCase();
        const hayNorm = normSearchStr_(hay);
        const hayWords = hayNorm.split(/\s+/).filter(Boolean);
        const absA = Math.abs(Number(t.amount) || 0);
        const tokens = q.split(/\s+/).filter(Boolean);
        for (let ti = 0; ti < tokens.length; ti++) {
          const tk = tokens[ti];
          const cmp = tk.match(/^(>=|<=|>|<)₹?(\d+(?:\.\d+)?)(k|l)?$/i);
          if (cmp) {
            let lim = Number(cmp[2]) || 0;
            if (cmp[3] && cmp[3].toLowerCase() === 'k') lim *= 1000;
            else if (cmp[3] && cmp[3].toLowerCase() === 'l') lim *= 100000;
            if (cmp[1] === '>' && !(absA > lim)) return false;
            if (cmp[1] === '>=' && !(absA >= lim)) return false;
            if (cmp[1] === '<' && !(absA < lim)) return false;
            if (cmp[1] === '<=' && !(absA <= lim)) return false;
            continue;
          }
          if (tk.startsWith('-') && tk.length > 1) {
            const ex = tk.slice(1);
            if (hay.includes(ex) || hayNorm.includes(normSearchStr_(ex))) return false;
            continue;
          }
          if (!fuzzyTokenMatch_(hay, hayNorm, hayWords, tk)) return false;
        }
      }
      return true;
    });
    $('txTimeline')._filtered = list;

    const net = list.filter(t => t.type === 'Expense' || t.type === 'Refund').reduce((a,t) => a + effAmt(t), 0);
    const trf = list.filter(t => t.type === 'Transfer' && t.category === 'CreditCardBill').reduce((a,t) => a + (t.amount || 0), 0);
    $('txSummaryBar').innerHTML = `
      <div class="kpi"><div class="kpi-label">Matching Txns</div><div class="kpi-val num">${list.length}</div><div class="kpi-sub">${FILTER_TAG ? 'Tag: ' + esc(FILTER_TAG) + ' (<a href="#" id="clearTagLink" style="color:var(--accent)">clear</a>)' : (DATE_RANGE === 'all' ? 'All time' : `${st} → ${en}`)}</div></div>
      <div class="kpi kpi-clickable" data-metric="personal_net_spend"><div class="kpi-head"><div class="kpi-label">Personal Net</div><span class="info-btn" aria-hidden="true">i</span></div><div class="kpi-val num secret-num">${inr(net)}</div><div class="kpi-sub">Net of refunds & recoveries</div></div>
      <div class="kpi kpi-clickable" data-metric="card_transfers"><div class="kpi-head"><div class="kpi-label">Card bills</div><span class="info-btn" aria-hidden="true">i</span></div><div class="kpi-val num secret-num">${inr(trf)}</div><div class="kpi-sub">Bill payments</div></div>`;
    if ($('clearTagLink')) $('clearTagLink').addEventListener('click', e => { e.preventDefault(); FILTER_TAG = ''; renderTxns(); });

    const visible = list.slice(0, TX_LIMIT);
    const groups = Object.create(null);
    visible.forEach((t, idx) => { (groups[t.date] = groups[t.date] || []).push({ t, idx }); });
    const dates = Object.keys(groups).sort().reverse();
    let htmlStr = dates.map(d => {
      const items = groups[d].map(({ t, idx }) => {
        const cls = t.type === 'Income' || t.type === 'Refund' ? 'pos' : (t.type === 'Expense' ? '' : 'warn-txt');
        const prefix = t.type === 'Income' || t.type === 'Refund' ? '+' : '';
        const chkHtml = BULK_MODE ? `<input type="checkbox" class="bulk-tx-chk" data-bulk-row="${t.rowNum}" ${BULK_SELECTED.has(t.rowNum)?'checked':''} style="width:17px;height:17px;accent-color:var(--accent);flex-shrink:0;">` : '';
        const recMark = t.reconciled ? '<span class="rec-tick" title="Reconciled">' + ic('check') + '</span>' : '';
        return `<div class="tx-swipe-wrap" data-tx-sw-idx="${idx}">
          <div class="tx-swipe-rail"><span class="tx-swipe-rail-l">${t.reconciled ? '' + ic('undo') + 'Unreconcile' : '' + ic('check') + 'Reconcile'}</span><span class="tx-swipe-rail-r">${ic('pencil')}Edit / Split</span></div>
          <div class="list-item tx-swipe-inner${BULK_MODE && BULK_SELECTED.has(t.rowNum) ? ' tx-bulk-selected' : ''} u9" data-tx-idx="${idx}">
            <div class="li-left">${chkHtml}${renderIconBadge({ merchant: t.merchant, raw: t.rawMerchant, category: t.category, type: t.type })}
              <div class="li-main"><div class="li-title">${esc(t.merchant || t.rawMerchant || 'Transaction')}${recMark}</div>
              <div class="li-meta">${esc(t.category)} • ${esc(t.eventTag)} • ${esc(t.paymentMethod)}</div></div>
            </div>
            <div class="li-right"><div class="li-amt num secret-num ${cls}">${prefix}${inr(Math.abs(t.amount))}</div>${t.type === 'Expense' ? '' : `<span class="badge ${t.type === 'Refund' || t.type === 'Income' ? 'b-green' : 'b-gray'}">${esc(t.type)}</span>`}</div>
          </div>
        </div>`;
      }).join('');
      const dayNet = groups[d].reduce((a, g) => a + ((g.t.type === 'Expense' || g.t.type === 'Refund') ? effAmt(g.t) : 0), 0);
      const n = groups[d].length;
      return `<section class="tx-day"><div class="tx-day-head"><span>${esc(fmtDayLabel(d))}</span><span class="td-sum num secret-num">${dayNet > 0 ? inr(dayNet) + ' spent' : ''}${dayNet > 0 ? ' · ' : ''}${n} txn${n === 1 ? '' : 's'}</span></div>${items}</section>`;
    }).join('');

    if (list.length > TX_LIMIT) {
      htmlStr += `<button type="button" class="btn-outline" id="loadMoreTxns">Load More (Showing ${visible.length} of ${list.length})</button>`;
    }
    $('txTimeline').innerHTML = htmlStr || emptyState('search', "No transactions match", "Try another date range, or clear the search and filters.");

    // v8.8: one delegated click listener for the whole list (was one listener per row on every render)
    $('txTimeline')._visible = visible;
    if (!$('txTimeline')._delegated) {
      $('txTimeline')._delegated = true;
      $('txTimeline').addEventListener('click', e => {
        const el = e.target.closest('[data-tx-idx]');
        if (!el || !$('txTimeline').contains(el)) return;
        if (el._justSwiped) { el._justSwiped = false; return; }
        const tx = ($('txTimeline')._visible || [])[Number(el.dataset.txIdx)];
        if (!tx) return;
        if (BULK_MODE) {
          const c = el.querySelector('.bulk-tx-chk');
          if (c && e.target.type !== 'checkbox') c.checked = !c.checked;
          if (c && c.checked) BULK_SELECTED.add(tx.rowNum);
          else BULK_SELECTED.delete(tx.rowNum);
          updateBulkBarUi();
          return;
        }
        openTxModal(tx);
      });
    }
    if (!BULK_MODE) bindTxRowSwipes(visible);
    updateBulkBarUi();
    if ($('loadMoreTxns')) {
      $('loadMoreTxns').addEventListener('click', () => { TX_LIMIT += 100; renderTxns(); });
    }
  }

  // ==================== TAB 3: TRENDS & SUBSCRIPTIONS ====================
  function computeTrends(){
    const cFilter = $('trendCatFilter').value;
    const tFilter = $('trendTagFilter').value;
    const living = (STATE.transactions || []).filter(t => {
      if (t.type !== 'Expense' && t.type !== 'Refund') return false;
      if (cFilter && t.category !== cFilter) return false;
      if (tFilter && t.eventTag !== tFilter) return false;
      return true;
    });
    if (HORIZON === 'mom') {
      const map = Object.create(null);
      living.forEach(t => {
        const k = t.date.slice(0,7);
        if (!map[k]) map[k] = { label: k, net: 0, base: 0, count: 0 };
        const a = effAmt(t);
        map[k].net += a;
        if (t.eventTag === 'Baseline') map[k].base += a;
        map[k].count++;
      });
      return Object.values(map).sort((a,b) => a.label.localeCompare(b.label));
    }
    if (HORIZON === 'qoq') {
      const map = Object.create(null);
      living.forEach(t => {
        const y = t.date.slice(0,4), m = Number(t.date.slice(5,7));
        const qNum = Math.floor((m-1)/3) + 1;
        const sortKey = `${y}-${qNum}`;
        if (!map[sortKey]) map[sortKey] = { label: `Q${qNum} ${y}`, net: 0, base: 0, count: 0, sortKey };
        const a = effAmt(t);
        map[sortKey].net += a;
        if (t.eventTag === 'Baseline') map[sortKey].base += a;
        map[sortKey].count++;
      });
      return Object.values(map).sort((a,b) => a.sortKey.localeCompare(b.sortKey));
    }
    const map = Object.create(null);
    living.forEach(t => {
      const y = Number(t.date.slice(0,4)), m = Number(t.date.slice(5,7)), dayNum = Number(t.date.slice(8,10));
      const d = new Date(y, m - 1, dayNum);
      const offset = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - offset);
      const wk = fmtLocalISO(d);
      if (!map[wk]) map[wk] = { label: wk.slice(5), net: 0, base: 0, count: 0, sortKey: wk };
      const a = effAmt(t);
      map[wk].net += a;
      if (t.eventTag === 'Baseline') map[wk].base += a;
      map[wk].count++;
    });
    return Object.values(map).sort((a,b) => a.sortKey.localeCompare(b.sortKey)).slice(-12);
  }

  function renderTrends(){
    const rows = computeTrends();
    $('trendChartTitle').textContent = HORIZON === 'wow' ? 'Rolling 12-Week Spend (WoW)' : HORIZON === 'mom' ? 'Month-on-Month Spend (MoM)' : 'Quarter-on-Quarter Spend (QoQ)';
    $('trendSub').textContent = `${rows.length} period(s)`;

    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridCol = dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.06)';
    const txtCol = dark ? '#94A3B8' : '#64748B';
    if (typeof Chart !== 'undefined' && rows.length > 0) {
      if (!$('trendCanvas')) $('trendChartWrap').innerHTML = '<canvas id="trendCanvas"></canvas>';
      if (TREND_CHART) TREND_CHART.destroy();
      TREND_CHART = new Chart($('trendCanvas'), {
        type: 'bar',
        data: {
          labels: rows.map(r => r.label),
          datasets: [
            { label: 'Personal Net (₹)', data: rows.map(r => Math.round(r.net)), backgroundColor: makeAreaGradient($('trendCanvas'), 'rgba(37,99,235,.92)', 'rgba(99,102,241,.42)'), borderRadius: 8 },
            { label: 'Baseline (₹)', data: rows.map(r => Math.round(r.base)), type: 'line', borderColor: '#059669', backgroundColor: '#059669', tension: .3, pointRadius: 3 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { labels: { color: txtCol, boxWidth: 10 } } },
          scales: {
            x: { grid: { display: false }, ticks: { color: txtCol } },
            y: { grid: { color: gridCol }, ticks: { color: txtCol, callback: v => '₹' + (v>=100000 ? (v/100000).toFixed(1)+'L' : Math.round(v/1000)+'k') } }
          }
        }
      });
    } else {
      if (TREND_CHART) { TREND_CHART.destroy(); TREND_CHART = null; }
      $('trendChartWrap').innerHTML = `<div class="chart-fallback">${rows.length ? 'Chart preview unavailable offline.' : 'No spending data for this filter.'}</div>`;
    }

    $('trendCardsList').innerHTML = rows.slice().reverse().map((r, idx, arr) => {
      const prev = arr[idx + 1];
      const delta = prev ? r.net - prev.net : 0;
      const pct = prev && prev.net > 0 ? Math.round((delta / prev.net) * 100) : null;
      const badge = pct === null ? '<span class="badge b-gray">—</span>' : `<span class="badge ${delta > 0 ? 'b-red' : 'b-green'}">${delta > 0 ? '+' : ''}${pct}%</span>`;
      return `<div class="list-item">
        <div class="li-main"><div class="li-title">${esc(r.label)}</div><div class="li-meta">${r.count} txns • Baseline ${inr(r.base)}</div></div>
        <div class="li-right"><div class="li-amt num secret-num">${inr(r.net)}</div>${badge}</div>
      </div>`;
    }).join('') || emptyState('search', "No periods match", "Widen the horizon or clear the filters.");

    renderYearInPixels();
    renderSpendRhythm();
    renderCashflowSankey();
    renderTopMerchants();
    renderSinkingFunds();

    // Active Subscriptions
    const subs = (STATE.subscriptions || []).filter(x => !/cancel|inactive/i.test(x.status || ''));
    const monthlySubTotal = subs.reduce((a,x) => a + (/annual/i.test(x.cycle) ? x.amount/12 : x.amount), 0);
    $('subsSub').textContent = `~${inr(monthlySubTotal)}/mo`;
    $('trendsSubsList').innerHTML = subs.map(x => `<div class="list-item">
      <div class="li-left">${renderIconBadge({ merchant: x.merchant || x.name, category: x.category, fallbackIcon: 'sub', fallbackCls: 'ib-purple' })}
        <div class="li-main"><div class="li-title">${esc(x.merchant || x.name)}</div>
        <div class="li-meta">${esc(x.cycle)} • ${esc(x.paymentMethod)} • Last ${esc(x.lastPaid)}</div></div>
      </div>
      <div class="li-right"><div class="li-amt num secret-num">${inr(x.amount)}</div><span class="badge b-gray">${esc(x.category)}</span></div>
    </div>`).join('') || emptyState('inbox', "No subscriptions found yet", "Recurring charges are detected automatically on the 1st of each month.");
  }

  // ==================== TAB 4: CARDS & REWARDS ====================
  function inferLocalSpendCategory(text){
    const s = String(text || '').toLowerCase();
    if (!s) return null;
    if (/\b(swiggy|instamart|dineout|blinkit|zepto|bigbasket|zomato|grocer|food\s*delivery)\b/.test(s)) return 'swiggy';
    if (/\b(bpcl|hpcl|iocl|indian\s*oil|shell|petrol|diesel|fuel|pump|cng)\b/.test(s)) return 'fuel';
    if (/\b(marriott|bonvoy|radisson|taj|itc|hilton|hyatt|hotel|resort|flight|indigo|air\s*india|vistara|makemytrip|mmt|goibibo|cleartrip|travel|airport|lounge)\b/.test(s)) return 'travel';
    if (/\b(amazon|flipkart|myntra|nykaa|croma|apple\s*store|online\s*shop|e-?comm)\b/.test(s)) return 'amazon';
    if (/\b(upi|qr|scan\s*and\s*pay|gpay|phonepe|paytm|rupay|daily\s*upi|kirana)\b/.test(s)) return 'upi';
    if (/\b(dining|restaurant|cafe|coffee|bar|pub|bistro|dinner|lunch|bakery|patisserie|gelato|pizza|biryani)\b/.test(s)) return 'dining';
    if (/\b(forex|intl|international|foreign|usd|eur|gbp|aed|qar|doha|abroad|overseas)\b/.test(s)) return 'forex';
    return null;
  }

  function renderCardCheckoutAssistant(){
    const allCards = (STATE && STATE.cards) || [];
    const cards = allCards.filter(c => !c.archived);
    const txns = (STATE && STATE.transactions) || [];
    const bills = (STATE && STATE.bills) || [];
    const accounts = (STATE && STATE.accounts) || [];
    const cat = ACTIVE_SPEND_CAT || 'swiggy';
    const rawAmt = Number($('cardSwipeAmt') ? $('cardSwipeAmt').value : 5000);
    const evalAmt = (isFinite(rawAmt) && rawAmt > 0) ? Math.min(1e8, rawAmt) : 5000;
    const merchText = ($('cardSwipeMerch') ? $('cardSwipeMerch').value : '').trim();

    const todayD = new Date(); todayD.setHours(12, 0, 0, 0);
    const calcFloatDays = billingDay => {
      const bd = Number(billingDay);
      if (!bd || bd < 1 || bd > 31) return 0;
      const curDim = new Date(todayD.getFullYear(), todayD.getMonth() + 1, 0).getDate();
      let stmtDt = new Date(todayD.getFullYear(), todayD.getMonth(), Math.min(bd, curDim), 12, 0, 0);
      if (stmtDt <= todayD) {
        const nxtDim = new Date(todayD.getFullYear(), todayD.getMonth() + 2, 0).getDate();
        stmtDt = new Date(todayD.getFullYear(), todayD.getMonth() + 1, Math.min(bd, nxtDim), 12, 0, 0);
      }
      return Math.round((stmtDt.getTime() - todayD.getTime()) / 86400000) + 20;
    };
    const calcUtilInfo = card => {
      const lim = Number(card.creditLimit) || 0;
      if (lim <= 0) return { cur: null, proj: null };
      const cLow = (card.name || '').toLowerCase();
      const acc = accounts.find(a => (a.name || '').toLowerCase() === cLow);
      const unbilled = Math.max(0, Number(acc && acc.unbilledSpend) || 0);
      const openBill = bills.filter(b => !/^paid$/i.test(b.status || '') && (b.cardName || '').toLowerCase() === cLow)
        .reduce((a, b) => a + Math.max(0, (Number(b.totalDue) || 0) - (Number(b.paidSoFar) || 0)), 0);
      const curUsed = unbilled + openBill;
      return {
        cur: Math.min(100, Math.round((curUsed / lim) * 100)),
        proj: Math.min(100, Math.round(((curUsed + evalAmt) / lim) * 100))
      };
    };

    const curYM = fmtLocalISO(todayD).slice(0, 7);
    const y = todayD.getFullYear(), m = todayD.getMonth() + 1;
    const qStartYM = `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}`;
    const mtdByCard = Object.create(null);
    const qtdByCard = Object.create(null);
    txns.forEach(t => {
      if (t.type !== 'Expense' && t.type !== 'Refund') return;
      const pm = String(t.paymentMethod || '').trim().toLowerCase();
      if (!pm || !t.date) return;
      const a = effAmt(t);
      if (t.date.startsWith(curYM)) mtdByCard[pm] = (mtdByCard[pm] || 0) + a;
      if (t.date.slice(0, 7) >= qStartYM && t.date.slice(0, 7) <= curYM) qtdByCard[pm] = (qtdByCard[pm] || 0) + a;
    });

    const fallbackRules = {
      swiggy:  { re: /swiggy/i, capMo: 15000, why: '10% cashback on Swiggy food, Instamart & Dineout (Swiggy BLCK)', backupRe: /diners|amex|marriott/i },
      fuel:    { re: /bpcl|octane/i, capMo: 10000, why: '6.25% valueback (25 pts/₹100 + surcharge waiver) at BPCL pumps', backupRe: /diners|amex|marriott/i },
      travel:  { re: /makemytrip|mmt|marriott|diners|amex/i, capMo: 0, why: 'Accelerated hotel/flight miles & lounge/milestone benefits', backupRe: /diners|marriott/i },
      amazon:  { re: /amazon/i, capMo: 0, why: '5% unlimited cashback (Prime) on Amazon India (Lifetime Free)', backupRe: /diners|amex/i },
      upi:     { re: /rupay/i, capMo: 0, why: 'Direct UPI Scan & Pay on Credit Card (earns rewards on daily QR)', backupRe: /amazon|diners/i },
      dining:  { re: /diners|swiggy|amex/i, capMo: 0, why: '2x–5x dining points / Swiggy Dineout 10% stack', backupRe: /marriott|amex/i },
      forex:   { re: /makemytrip|mmt|diners|marriott/i, capMo: 0, why: 'Strong international acceptance & milestone/Bonvoy points', backupRe: /diners|amex/i },
      misc:    { re: /amex|diners|marriott/i, capMo: 0, why: 'Counts toward high-value milestones & Marriott Bonvoy points', backupRe: /diners|marriott/i }
    };
    const rule = fallbackRules[cat] || fallbackRules.misc;

    // 5-Factor Live Card Scoring Engine (parity with backend scoreCardsForPurchase)
    const scored = cards.map(c => {
      const cName = c.name || c.cardName || '';
      const cLow = cName.toLowerCase();
      const labelStr = `${c.variant || ''} ${cName}`;
      const mtd = Math.max(0, mtdByCard[cLow] || 0);
      const qtd = Math.max(0, qtdByCard[cLow] || 0);
      const reasons = [];
      let score = 40;

      const sheetCats = Array.isArray(c.bestCategories) ? c.bestCategories.map(x => String(x).toLowerCase()) : [];
      const isSheetMatch = sheetCats.includes(cat);
      const isRegexPrimary = rule.re.test(labelStr);
      const isRegexBackup = rule.backupRe && rule.backupRe.test(labelStr);
      const isCategoryHero = isSheetMatch || isRegexPrimary;

      if (isSheetMatch) {
        score += 32 + Math.max(0, 8 - Math.min(8, Number(c.spilloverPriority) || 99));
        reasons.push(c.earnNote || `Top Sheet match for ${cat}`);
      } else if (isRegexPrimary) {
        score += 32;
        reasons.push(c.earnNote || rule.why);
      } else if (isRegexBackup || (Number(c.spilloverPriority) || 99) <= 3) {
        score += 14;
        reasons.push(c.earnNote || 'Strong backup / spillover earner');
      } else if (c.earnNote) {
        reasons.push(c.earnNote);
      }

      const effCap = (Number(c.monthlyCap) > 0) ? Number(c.monthlyCap) : (isRegexPrimary ? rule.capMo : 0);
      const capLeft = effCap > 0 ? Math.max(0, effCap - mtd) : null;
      const capPct = effCap > 0 ? Math.min(100, Math.round((mtd / effCap) * 100)) : 0;
      let capOverflow = false, capOverflowAmt = 0;
      if (effCap > 0) {
        if (capLeft <= 0) {
          score -= 24; capOverflow = true; capOverflowAmt = evalAmt;
          reasons.push(`Monthly cap ${inr(effCap)} maxed`);
        } else if (evalAmt > capLeft) {
          score -= 10; capOverflow = true; capOverflowAmt = Math.round((evalAmt - capLeft) * 100) / 100;
          reasons.push(`Only ${inr(capLeft)} left at peak rate`);
        } else if (isCategoryHero) {
          score += 5;
        }
      }

      const remWaiver = Math.max(0, Number(c.remainingSpend) || 0);
      let waiverBoost = false;
      if ((Number(c.feeInclGst) || 0) > 0 && (Number(c.waiverTarget) || 0) > 0 && remWaiver > 0) {
        let daysLeft = 180;
        if (c.cycleEnd && /^\d{4}-\d{2}-\d{2}$/.test(c.cycleEnd)) {
          daysLeft = Math.max(1, Math.round((new Date(c.cycleEnd + 'T12:00:00').getTime() - todayD.getTime()) / 86400000));
        }
        const urgency = daysLeft <= 60 ? 12 : (daysLeft <= 120 ? 8 : 5);
        score += urgency + Math.round(Math.min(1, evalAmt / remWaiver) * 4);
        waiverBoost = true;
        reasons.push(`Waiver: ${inrShort(remWaiver)} left`);
      }
      const qTarget = Number(c.quarterlyTarget) || 0;
      const qRem = qTarget > 0 ? Math.max(0, qTarget - qtd) : 0;
      if (qTarget > 0 && qRem > 0) {
        score += 6;
        reasons.push(`Quarterly: ${inrShort(qRem)} left`);
      }

      const fl = calcFloatDays(c.billingDay);
      if (fl > 0) score += Math.min(9, Math.round(fl / 5.5));

      const util = calcUtilInfo(c);
      let utilWarn = '';
      if (util.proj !== null) {
        if (util.proj > 75) { score -= 18; utilWarn = `High Util ${util.proj}%`; reasons.push(`Pushes limit to ${util.proj}%`); }
        else if (util.proj > 30) { score -= 6; utilWarn = `Util ${util.cur}%→${util.proj}%`; }
      }

      return {
        card: c, name: cName, variant: c.variant || cName,
        score: Math.max(1, Math.min(99, Math.round(score))),
        isCategoryHero, effWhy: c.earnNote || (isRegexPrimary ? rule.why : (reasons[0] || 'General everyday rewards')),
        fl, mtd, effCap, capLeft, capPct, capOverflow, capOverflowAmt,
        util, utilWarn, waiverBoost, remWaiver, qRem, splitAdvice: '', reasons: reasons.slice(0, 3)
      };
    }).sort((a, b) => b.score - a.score || b.fl - a.fl || ((a.card.spilloverPriority || 99) - (b.card.spilloverPriority || 99)));

    const bestSpillover = scored.find(x => !x.capOverflow) || scored[1] || null;
    scored.forEach(item => {
      if (item.capOverflow && bestSpillover && bestSpillover.name !== item.name) {
        item.splitAdvice = item.capLeft > 0
          ? `Split Swipe: put ${inr(item.capLeft)} on ${item.variant} + ${inr(item.capOverflowAmt)} on ${bestSpillover.variant}`
          : `Cap Maxed: route full ${inr(evalAmt)} to ${bestSpillover.variant}`;
      }
    });

    const metaPillsHtml = item => {
      let s = `<span class="badge ci-score-pill">Score ${item.score}</span> `;
      if (item.fl > 0) s += `<span class="badge ${item.fl >= 35 ? 'b-green' : 'b-blue'} u9" data-metric="card_float">${item.fl}d float</span> `;
      if (item.util.proj !== null) {
        const uCls = item.util.proj > 75 ? 'b-red' : (item.util.proj > 30 ? 'b-amber' : 'b-gray');
        const uTxt = item.util.cur !== item.util.proj ? `Util ${item.util.cur}%→${item.util.proj}%` : `Util ${item.util.proj}%`;
        s += `<span class="badge ${uCls}">${uTxt}</span>`;
      }
      return s;
    };

    let out = '';
    const winner = scored[0] || null;
    if (winner) {
      const c = winner.card;
      const isCapNear = winner.effCap > 0 && (winner.capPct >= 85 || winner.capOverflow);
      const metalCls = getCardMetalClass(c);
      out += `<div class="rec-hero edge-glow-card ${metalCls}">
        <div class="u26">
          <span class="badge">${winner.capOverflow ? '' + ic('alert') + 'Cap Overflow — Split Suggested' : (isCapNear ? '' + ic('alert') + 'Cap ' + winner.capPct + '% Full' : '' + ic('trophy') + '#1 Best Card for ' + inr(evalAmt))}</span>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">${metaPillsHtml(winner)}<span class="sec-sub num">${esc(c.last4 ? '•••• ' + c.last4 : '')}</span></div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:10px;">
          ${renderIconBadge({ name: `${c.variant || ''} ${c.name || ''}`, fallbackIcon: 'card', fallbackCls: 'ib-blue' })}
          <div class="u18">
            <div class="li-title">${esc(winner.variant)}</div>
            <div class="li-meta u27">${esc(winner.effWhy)}</div>
          </div>
        </div>
        ${winner.effCap > 0 ? `<div class="li-meta num secret-num u28">MTD: <strong>${inr(winner.mtd)}</strong> / ${inr(winner.effCap)} cap (${winner.capLeft > 0 ? inr(winner.capLeft) + ' left at peak rate' : 'maxed out'})</div>
        <div class="bar-track"><div class="bar-fill" style="width:${winner.capPct}%;background:${isCapNear ? 'var(--amber)' : 'var(--green)'};"></div></div>` : ''}
        ${winner.splitAdvice ? `<div class="ci-split-alert">${ic('redo')}${esc(winner.splitAdvice)}</div>` : ''}
        ${winner.util.proj !== null && winner.util.proj > 30 ? `<div class="li-meta" style="white-space:normal;margin-top:6px;color:#FDE68A;font-weight:700;">${ic('shield')}Utilization Guard: ${inr(evalAmt)} pushes this card from ${winner.util.cur}% to ${winner.util.proj}% of limit.</div>` : ''}
      </div>`;

      // Ranked #2 and #3 Runners-Up
      const runners = scored.slice(1, 3);
      if (runners.length) {
        out += runners.map((r, idx) => `<div class="ci-runner">
          <div class="u26">
            <span class="badge ${idx === 0 ? 'b-blue' : 'b-gray'}">#${idx + 2} ${idx === 0 ? 'Backup / Spillover' : 'Alternative'}</span>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">${metaPillsHtml(r)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;margin-top:8px;">
            ${renderIconBadge({ name: `${r.card.variant || ''} ${r.name}`, fallbackIcon: 'card', fallbackCls: 'ib-blue', size: 'sm' })}
            <div class="u18">
              <div class="li-title">${esc(r.variant)}</div>
              <div class="li-meta" style="white-space:normal;">${esc(r.reasons.join(' • ') || r.effWhy)}</div>
            </div>
          </div>
        </div>`).join('');
      }

      // 1-Tap Ask Gemini deep-dive button
      const qPrompt = `Which card should I swipe for a ${inr(evalAmt)} ${merchText || cat} purchase right now? Compare rewards, caps, float days and fee waiver impact.`;
      out += `<button type="button" class="btn-outline" id="askGeminiCardBtn" data-card-ai-q="${esc(qPrompt)}" style="margin-top:8px;padding:10px;font-size:13px;border-color:rgba(124,58,237,.35);color:var(--purple);">${ic('sparkle')}Ask Gemini to Double-Check This ${inr(evalAmt)} Swipe${ic('chevR', 'ic-end')}</button>`;
    }

    const waiverCands = cards
      .filter(c => (c.feeInclGst || 0) > 0 && (c.waiverTarget || 0) > 0 && (c.remainingSpend || 0) > 0)
      .sort((a, b) => (a.cycleEnd || '9999').localeCompare(b.cycleEnd || '9999') || (a.remainingSpend - b.remainingSpend));
    const bestWaiver = waiverCands[0] || null;
    if (bestWaiver && winner && bestWaiver.name === winner.name) {
      out += `<div class="rec-box">
        <div class="u15">
          <span class="badge b-purple">${ic('sparkle')}Double-Win: #1 Pick + Fee Waiver</span>
          <span class="sec-sub num secret-num">Saves ${inr(bestWaiver.feeInclGst)} fee</span>
        </div>
        <div class="li-meta num secret-num" style="white-space:normal;margin-top:4px;">Knocks ${inr(evalAmt)} off <strong>${inr(bestWaiver.remainingSpend)}</strong> left before ${esc(bestWaiver.cycleEnd)} (${bestWaiver.progressPct}% done).</div>
      </div>`;
    } else if (bestWaiver) {
      out += `<div class="rec-box">
        <div class="u26">
          <span class="badge b-blue">${ic('target')}Closest Annual Fee Waiver</span>
          <span class="sec-sub num secret-num">Saves ${inr(bestWaiver.feeInclGst)}</span>
        </div>
        <div class="li-title" style="margin-top:6px;">${esc(bestWaiver.variant || bestWaiver.name)}</div>
        <div class="li-meta num secret-num u27">${inr(bestWaiver.remainingSpend)} left before ${esc(bestWaiver.cycleEnd)} (${bestWaiver.progressPct}% done)</div>
      </div>`;
    } else if (!waiverCands.length && cards.length) {
      out += `<div class="rec-box"><span class="badge b-green">${ic('checkCircle')}All Waivable Card Targets Achieved!</span></div>`;
    }

    const qCands = cards
      .filter(c => (c.quarterlyTarget || 0) > 0)
      .map(c => {
        const qtd = Math.max(0, qtdByCard[(c.name || '').toLowerCase()] || 0);
        const rem = Math.max(0, c.quarterlyTarget - qtd);
        return { card: c, qtd, rem, pct: Math.min(100, Math.round((qtd / c.quarterlyTarget) * 100)) };
      })
      .filter(x => x.rem > 0)
      .sort((a, b) => b.pct - a.pct);
    if (qCands.length > 0) {
      const qTop = qCands[0];
      out += `<div class="rec-box">
        <div class="u15">
          <span class="badge b-purple">${ic('flag')}Quarterly Milestone Active</span>
          <span class="sec-sub">${qTop.pct}% QTD</span>
        </div>
        <div class="li-title" style="margin-top:6px;">${esc(qTop.card.variant || qTop.card.name)}</div>
        <div class="li-meta num secret-num u27">QTD ${inr(qTop.qtd)} / ${inr(qTop.card.quarterlyTarget)} (${inr(qTop.rem)} left this quarter)</div>
        <div class="bar-track"><div class="bar-fill" style="width:${qTop.pct}%;background:var(--purple);"></div></div>
      </div>`;
    }

    $('cardPickerResult').innerHTML = out || emptyState('info', "No active cards configured yet", "Add cards in Card_Rewards_Fees to unlock real-time card picking.");
    applyStagger($('cardPickerResult'), '.rec-hero, .rec-box', 6);
    if ($('askGeminiCardBtn')) {
      $('askGeminiCardBtn').addEventListener('click', () => {
        const q = $('askGeminiCardBtn').dataset.cardAiQ;
        $('aiChatSheet').classList.add('show');
        submitAiQuestion(q);
      });
    }
  }

  $('cardPickerChips').addEventListener('click', e => {
    const b = e.target.closest('[data-spend-cat]'); if (!b) return;
    ACTIVE_SPEND_CAT = b.dataset.spendCat;
    safeSet('fold_last_card_cat', ACTIVE_SPEND_CAT);
    $('cardPickerChips').querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c === b));
    if (STATE) renderCardCheckoutAssistant();
  });
  $('cardAmtPills').addEventListener('click', e => {
    const b = e.target.closest('[data-swipe-amt]'); if (!b) return;
    $('cardSwipeAmt').value = b.dataset.swipeAmt;
    $('cardAmtPills').querySelectorAll('.ci-amt-pill').forEach(p => p.classList.toggle('active', p === b));
    if (STATE) renderCardCheckoutAssistant();
  });
  $('cardSwipeAmt').addEventListener('input', () => {
    const v = String($('cardSwipeAmt').value || '');
    $('cardAmtPills').querySelectorAll('.ci-amt-pill').forEach(p => p.classList.toggle('active', p.dataset.swipeAmt === v));
    if (STATE) renderCardCheckoutAssistant();
  });
  $('cardSwipeMerch').addEventListener('input', () => {
    const inferred = inferLocalSpendCategory($('cardSwipeMerch').value);
    if (inferred && inferred !== ACTIVE_SPEND_CAT) {
      ACTIVE_SPEND_CAT = inferred;
      $('cardPickerChips').querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.spendCat === inferred));
    }
    if (STATE) renderCardCheckoutAssistant();
  });

  function renderCards(){
    renderCardCheckoutAssistant();
    renderCardGanttStrip();
    renderRedemptionCalculator();
    const s = STATE.summary || {};
    $('cardsKpis').innerHTML = [
      ['Fees at Risk', inr(s.waivableFeesAtRisk || 0), 'Waivable cards', 'fees_at_risk'],
      ['Fees Saved', inr(s.feesWaived || 0), 'Target achieved', 'fees_saved'],
      ['Waiver Spend Left', inrShort(s.remainingWaiverSpend || 0), 'Across fee cards', 'waiver_spend_left'],
      ['Rewards Vault', inr(s.totalRewardValue || 0), `${(s.totalVerifiedPoints || 0).toLocaleString('en-IN')} pts`, 'rewards_vault']
    ].map(([l,v,sub,mk]) => `<div class="kpi kpi-clickable" data-metric="${mk}"><div class="kpi-head"><div class="kpi-label">${l}</div><span class="info-btn" aria-hidden="true">i</span></div><div class="kpi-val num secret-num">${v}</div><div class="kpi-sub">${sub}</div></div>`).join('');

    const allCardsRC = STATE.cards || [];
    const archCardsCnt = allCardsRC.filter(c => c.archived).length;
    const shownCardsRC = SHOW_ARCHIVED_CARDS ? allCardsRC : allCardsRC.filter(c => !c.archived);
    if ($('toggleArchivedCardsBtn')) {
      $('toggleArchivedCardsBtn').style.display = archCardsCnt > 0 ? 'block' : 'none';
      $('toggleArchivedCardsBtn').textContent = SHOW_ARCHIVED_CARDS ? `Hide ${archCardsCnt} archived card(s)` : `Show ${archCardsCnt} archived card(s)`;
    }
    $('waiverGrid').innerHTML = shownCardsRC.map(c => {
      const cName = c.name || c.cardName || c.card;
      const pct = c.progressPct || 0;
      const isFree = (c.feeInclGst || 0) === 0;
      const isMilestone = (c.feeInclGst || 0) > 0 && (c.waiverTarget || 0) === 0;
      const badgeCls = isFree || (c.remainingSpend === 0 && !isMilestone) ? 'b-green' : isMilestone ? 'b-blue' : 'b-red';
      const fillCol = isFree || c.remainingSpend === 0 ? 'var(--green)' : 'var(--accent)';
      return `<div class="kpi">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
          <div class="u29">${renderIconBadge({ name: `${c.variant || ''} ${cName}`, fallbackIcon: 'card', fallbackCls: 'ib-blue', size: 'sm' })}<div class="u3"><div class="li-title">${esc(c.variant || cName)}</div><div class="li-meta">${esc(cName)} • ${esc(c.last4)} • Fee ${inr(c.feeInclGst)}</div></div></div>
          <span class="badge ${badgeCls}">${isFree ? 'LTF' : isMilestone ? 'Milestone' : pct + '%'}</span>
        </div>
        <div class="li-meta" style="margin-top:6px;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;"><span>Cycle: ${esc(c.cycleStart)} → ${esc(c.cycleEnd)}</span>${(!isFree && !isMilestone && c.remainingSpend > 0) ? renderWaiverVelocityPill(c.remainingSpend, c.cycleEnd) : ''}</div>
        <div class="li-meta num secret-num">Spend: <strong>${inr(c.qualifyingSpend)}</strong>${c.waiverTarget > 0 ? ' / ' + inr(c.waiverTarget) + ' (Left: ' + inr(c.remainingSpend) + ')' : ''}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,pct)}%;background:${fillCol};"></div></div>
        <div class="inline-edit">
          <span class="sec-sub">Prior Adj (₹):</span>
          <input type="number" min="0" value="${Number(c.priorAdj || 0)}">
          <button type="button" class="btn-sm" data-save-adj="${esc(cName)}">Save</button>
        </div>
      </div>`;
    }).join('');

    $('waiverGrid').querySelectorAll('[data-save-adj]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cardName = btn.dataset.saveAdj;
        const inp = btn.parentElement.querySelector('input');
        const val = Number(inp ? inp.value : 0);
        if (!isFinite(val) || val < 0) return toast('Enter a valid non-negative number');
        btn.disabled = true; btn.textContent = 'Saving…';
        try {
          const tok = getActiveToken();
          const res = await callServer('saveFoldCardEdit', [tok, { kind: 'prior_adj', cardName, value: val, deviceLabel: getDeviceLabel() }], { action: 'update_fold_card', token: tok, kind: 'prior_adj', cardName, value: val });
          if (res && res.status === 'ok') { toast('Saved to Google Sheet'); await refreshLiveData(true); }
          else if (res && res.status === 'unauthorized') { await fullSignOut('Session expired. Please unlock again.'); }
          else toast((res && res.message) || 'Save failed');
        } catch (e) { toast(humanErrorMsg(e), { kind: 'err' }); }
        finally { btn.disabled = false; btn.textContent = 'Save'; }
      });
    });

    $('rewardsGrid').innerHTML = (STATE.rewards || []).map(r => {
      const pName = r.program || r.name;
      return `<div class="kpi">
        <div class="u15">
          <div class="u29">${renderIconBadge({ name: pName, fallbackIcon: 'card', fallbackCls: 'ib-purple', size: 'sm' })}<div class="u3"><div class="li-title">${esc(pName)}</div><div class="li-meta">${esc(r.currency)} • ₹${r.valPerPoint}/pt</div></div></div>
          <div class="li-right"><div class="li-amt num secret-num pos">${inr(r.estValue)}</div><div class="li-meta num">${(r.currentPoints || 0).toLocaleString('en-IN')} pts</div></div>
        </div>
        <div class="li-meta" style="margin-top:6px;white-space:normal;">${esc(r.notes || '')}${r.lastVerified ? ' • Verified ' + esc(r.lastVerified) : ''}</div>
        <div class="inline-edit">
          <span class="sec-sub">Points:</span>
          <input type="number" min="0" value="${Number(r.verifiedPoints || 0)}">
          <button type="button" class="btn-sm" data-save-pts="${esc(pName)}">Save</button>
        </div>
      </div>`;
    }).join('');

    $('rewardsGrid').querySelectorAll('[data-save-pts]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const program = btn.dataset.savePts;
        const inp = btn.parentElement.querySelector('input');
        const val = Number(inp ? inp.value : 0);
        if (!isFinite(val) || val < 0) return toast('Enter a valid non-negative points value');
        btn.disabled = true; btn.textContent = 'Saving…';
        try {
          const tok = getActiveToken();
          const res = await callServer('saveFoldCardEdit', [tok, { kind: 'reward_points', program, value: val, deviceLabel: getDeviceLabel() }], { action: 'update_fold_card', token: tok, kind: 'reward_points', program, value: val });
          if (res && res.status === 'ok') { toast('Points updated in Google Sheet'); await refreshLiveData(true); }
          else if (res && res.status === 'unauthorized') { await fullSignOut('Session expired. Please unlock again.'); }
          else toast((res && res.message) || 'Save failed');
        } catch (e) { toast(humanErrorMsg(e), { kind: 'err' }); }
        finally { btn.disabled = false; btn.textContent = 'Save'; }
      });
    });
  }

  // ==================== TAB 5: WEALTH (NET WORTH HERO + PORTFOLIO) ====================
  function renderWealth(){
    const s = STATE.summary || {};
    const incHome = $('homeEquityToggle').checked;
    const assets = (s.grossAssets || 0) + (incHome ? HOME_EQUITY_EST : 0);
    const nw = assets - (s.totalLiabilities || 0);
    $('nwLabel').textContent = incHome ? 'Total Net Worth (Incl. Home)' : 'Liquid & Invested Net Worth';
    animateMetricValue($('heroNW'), nw, inrShort);
    animateMetricValue($('heroAssets'), assets, inrShort);
    updateAmbientAndSticky();
    $('heroLiab').textContent = inrShort(s.totalLiabilities || 0);
    $('heroPL').textContent = (s.unrealizedPL >= 0 ? '+' : '') + inrShort(s.unrealizedPL || 0);

    // Next 30-Day Free Cash Strip (moved from Home to Wealth in v8.6.4)
    const fc = s.next30dFreeCash != null ? s.next30dFreeCash : (s.liquidCash || 0);
    $('freeCashVal').textContent = inrShort(fc);
    $('freeCashVal').className = 'num secret-num ' + (fc >= 0 ? 'pos' : 'neg');
    $('freeCashSub').textContent = `Cash ${inrShort(s.liquidCash || 0)} − Bills ${inr(s.openBillsTotal || 0)} − EMIs ${inr(s.monthlyEmisTotal || 0)} − Subs/Fixed ${inr((s.monthlySubsTotal || 0) + (s.fixedBillsTotal || 0))}`;
    $('freeCashBadge').textContent = fc >= 50000 ? 'Healthy' : (fc >= 0 ? 'Tight' : 'Shortfall');
    $('freeCashBadge').className = 'badge ' + (fc >= 50000 ? 'b-green' : (fc >= 0 ? 'b-amber' : 'b-red'));

    renderRunwayGauge(s);
    renderWhenShown('xirrBenchmarkCard', () => renderXirrBenchmark(s));
    renderWhenShown('treemapCard', () => renderPortfolioTreemap());
    renderWhenShown('fireSimCard', () => renderFireSimulator(s));
    renderNetWorthAttribution(s);

    const alloc = STATE.allocation || [];
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const txtCol = dark ? '#94A3B8' : '#64748B';
    if (typeof Chart !== 'undefined' && alloc.length > 0) {
      if (!$('allocCanvas')) $('allocChartWrap').innerHTML = '<canvas id="allocCanvas"></canvas>';
      if (ALLOC_CHART) ALLOC_CHART.destroy();
      ALLOC_CHART = new Chart($('allocCanvas'), {
        type: 'doughnut',
        data: {
          labels: alloc.map(a => a.assetClass),
          datasets: [{ data: alloc.map(a => Math.max(0, a.currentValue)), backgroundColor: ['#2563EB','#7C3AED','#059669','#D97706','#0EA5E9'], borderWidth: 0 }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom', labels: { color: txtCol, boxWidth: 10, font: { size: 11 } } } } }
      });
    } else {
      if (ALLOC_CHART) { ALLOC_CHART.destroy(); ALLOC_CHART = null; }
      $('allocChartWrap').innerHTML = `<div class="chart-fallback">${alloc.length ? 'Chart preview unavailable offline.' : 'No allocation data found.'}</div>`;
    }

    $('allocList').innerHTML = alloc.map(a => {
      const ok = /within/i.test(a.status || '');
      return `<div class="list-item">
        <div class="li-main"><div class="li-title">${esc(a.assetClass)}</div><div class="li-meta">Actual ${a.currentPct}% vs Target ${a.targetPct}%</div></div>
        <div class="li-right"><div class="li-amt num secret-num">${inrShort(a.currentValue)}</div><span class="badge ${ok ? 'b-green st-ok' : 'b-amber st-warn'}">${esc(a.status || '')}</span></div>
      </div>`;
    }).join('') || emptyState('info', "No allocation targets yet", "Set target percentages in your Sheet to get rebalancing guidance.");

    const liabs = STATE.liabilities || [];
    $('liabSub').textContent = `Total ${inrShort(s.totalLiabilities || 0)}`;
    $('liabGrid').innerHTML = liabs.map((l, idx) => `<div class="kpi">
      <div style="display:flex;align-items:center;gap:10px;">
        ${renderIconBadge({ name: `${l.name} ${l.lender || ''} ${l.type || ''}`, fallbackIcon: /revolving/i.test(l.type || '') ? 'card' : 'loan', fallbackCls: /revolving/i.test(l.type || '') ? 'ib-rose' : 'ib-indigo', size: 'sm' })}
        <div class="u18"><div class="li-title">${esc(l.name)}</div>
        <div class="li-meta">${esc(l.lender)} • ${esc(l.type)}${l.rate ? ' • ' + esc(l.rate) : ''}</div></div>
      </div>
      <div class="kpi-val num secret-num neg u10">${inrShort(l.outstanding)}</div>
      <div class="kpi-sub">${l.emi > 0 ? 'EMI ' + inr(l.emi) + '/mo (Day ' + (l.emiDay || 10) + ')' : 'Revolving / Short-term'}</div>
      ${l.emi > 0 && l.outstanding > 0 && !/revolving/i.test(l.type || '') ? `<button type="button" class="btn-outline" data-sim-loan="${idx}" style="margin-top:10px;padding:8px 10px;font-size:12px;">${ic('calc')}Simulate Prepayment</button>` : ''}
    </div>`).join('') || emptyState('inbox', "No loans or dues", "Add loans in the Liabilities tab of your Sheet to track payoff here.");
    $('liabGrid').querySelectorAll('[data-sim-loan]').forEach(btn => {
      btn.addEventListener('click', () => openLoanSimSheet(liabs[Number(btn.dataset.simLoan)]));
    });

    renderHoldings();
  }

  function renderHoldings(){
    const q = $('holdSearch').value.trim().toLowerCase();
    const cls = $('holdClass').value;
    const sort = $('holdSort').value;
    const list = (STATE.holdings || []).filter(h => {
      if (cls && (h.assetClass || h.cls) !== cls) return false;
      if (q && !(`${h.name} ${h.ticker} ${h.subType}`).toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === 'val') list.sort((a,b) => b.currentValue - a.currentValue);
    else if (sort === 'xirr') list.sort((a,b) => ((b.xirr != null ? b.xirr : -999) - (a.xirr != null ? a.xirr : -999)));
    else if (sort === 'pl') list.sort((a,b) => b.pl - a.pl);
    else list.sort((a,b) => a.name.localeCompare(b.name));

    $('holdCountSub').textContent = `${list.length} holdings`;
    const visible = list.slice(0, HOLD_LIMIT);
    let hStr = visible.map(h => `<div class="list-item">
      <div class="li-left">${renderIconBadge({ name: `${h.name} ${h.subType || ''}`, fallbackIcon: /retirement/i.test(h.assetClass || '') ? 'retirement' : (/global|us/i.test(h.assetClass || '') ? 'globalStock' : (/fixed|debt/i.test(h.assetClass || '') ? 'bank' : 'invest')), fallbackCls: /retirement/i.test(h.assetClass || '') ? 'ib-purple' : (/global|us/i.test(h.assetClass || '') ? 'ib-indigo' : (/fixed|debt/i.test(h.assetClass || '') ? 'ib-teal' : 'ib-emerald')), size: 'sm' })}
        <div class="li-main"><div class="li-title">${esc(h.name)}</div><div class="li-meta">${esc(h.subType)} • ${esc(h.ticker)} • ${h.units} units</div></div>
      </div>
      <div class="li-right"><div class="li-amt num secret-num">${inr(h.currentValue)}</div>
        <div class="li-meta num secret-num ${h.pl >= 0 ? 'pos' : 'neg'}">${h.pl >= 0 ? '+' : ''}${inr(h.pl)}${h.invested > 0 ? ' (' + h.plPct + '%)' : ''}${h.xirr != null ? ' • <strong class="u30">' + (h.xirr >= 0 ? '+' : '') + h.xirr + '% ' + (h.xirrSource === 'cashflow' ? 'XIRR' : 'Ret') + '</strong>' : ''}</div>
      </div>
    </div>`).join('');
    if (list.length > HOLD_LIMIT) {
      hStr += `<button type="button" class="btn-outline" id="showAllHoldings">Show All ${list.length} Holdings</button>`;
    }
    $('holdingsList').innerHTML = hStr || emptyState('search', "No matching holdings", "Clear your search or switch the asset class dropdown to All.");
    if ($('showAllHoldings')) {
      $('showAllHoldings').addEventListener('click', () => { HOLD_LIMIT = list.length; renderHoldings(); });
    }
  }

  function renderNetWorthAttribution(s){
    const mc = (STATE && STATE.monthlyClose) || [];
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridCol = dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.06)';
    const txtCol = dark ? '#94A3B8' : '#64748B';

    if (typeof Chart !== 'undefined' && mc.length >= 2) {
      $('nwAttrSub').textContent = `${mc.length} closed month(s)`;
      if (!$('nwAttrCanvas')) $('nwAttrChartWrap').innerHTML = '<canvas id="nwAttrCanvas"></canvas>';
      if (NW_ATTR_CHART) NW_ATTR_CHART.destroy();
      NW_ATTR_CHART = new Chart($('nwAttrCanvas'), {
        type: 'bar',
        data: {
          labels: mc.map(r => r.month),
          datasets: [
            { label: 'New Capital', data: mc.map(r => Math.round(r.newCapital)), backgroundColor: '#2563EB', borderRadius: 6, stack: 'g' },
            { label: 'Market Gains', data: mc.map(r => Math.round(r.marketGains)), backgroundColor: '#059669', borderRadius: 6, stack: 'g' }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { labels: { color: txtCol, boxWidth: 10, font: { size: 11 } } } },
          scales: {
            x: { stacked: true, grid: { display: false }, ticks: { color: txtCol } },
            y: { stacked: true, grid: { color: gridCol }, ticks: { color: txtCol, callback: v => '₹' + Math.round(v/1000) + 'k' } }
          }
        }
      });
    } else {
      if (NW_ATTR_CHART) { NW_ATTR_CHART.destroy(); NW_ATTR_CHART = null; }
      const m = getMonthStats(SELECTED_YM);
      const curFlow = m.income > 0 ? (m.income - m.netLiving) : m.invest;
      $('nwAttrSub').textContent = 'Live Baseline (1st close auto-logs on 1st)';
      $('nwAttrChartWrap').innerHTML = `<div class="chart-fallback" style="height:210px;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:8px;">
        <div style="font-weight:800;color:var(--text);">Live Attribution Ready</div>
        <div class="num secret-num">• Invested Cost Basis: <strong>${inrShort(s.investedTotal || 0)}</strong></div>
        <div class="num secret-num">• Cumulative Market Gains: <strong class="${(s.unrealizedPL||0)>=0?'pos':'neg'}">${(s.unrealizedPL>=0?'+':'') + inrShort(s.unrealizedPL || 0)}</strong></div>
        <div class="num secret-num">• ${fmtMonthPretty(m.ym)} Net Capital Flow: <strong>${inr(curFlow)}</strong></div>
        <div style="font-size:11px;">Stacked monthly Savings vs. Market Gains chart activates automatically after 2 Monthly_Close snapshots.</div>
      </div>`;
    }
  }

  function renderSinkingFunds(){
    const funds = (STATE && STATE.sinkingFunds) || [];
    $('sinkingFundsGrid').innerHTML = funds.map(f => {
      const pct = f.target > 0 ? Math.min(100, Math.round((f.saved / f.target) * 100)) : 0;
      const col = pct >= 100 ? 'var(--green)' : 'var(--accent)';
      return `<div class="kpi">
        <div style="display:flex;justify-content:space-between;gap:6px;"><span class="li-title">${esc(f.name)}</span><span class="badge ${pct>=100?'b-green':'b-blue'}">${pct}%</span></div>
        <div class="li-meta num secret-num u16">${inr(f.saved)} / ${inr(f.target)} • ${inr(f.monthly)}/mo</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${col};"></div></div>
      </div>`;
    }).join('') || emptyState('inbox', "No sinking funds yet", "Tap + Add / Edit to set aside monthly cash for car, travel, or annual bills.");
  }

  function openSinkingFundsSheet(){
    const funds = JSON.parse(JSON.stringify((STATE && STATE.sinkingFunds) || []));
    const draw = () => {
      const rowsHtml = funds.map((f, idx) => `
        <div class="ms-box u14">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <input data-sf-field="name" data-sf-idx="${idx}" value="${esc(f.name)}" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:13px;font-weight:700;">
            <button type="button" class="icon-btn" data-sf-del="${idx}" style="height:30px;min-width:30px;color:var(--red);">${ic('x')}</button>
          </div>
          <div class="form-grid" style="grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:0;">
            <div><label>Saved (₹)</label><input type="number" min="0" data-sf-field="saved" data-sf-idx="${idx}" value="${Number(f.saved||0)}"></div>
            <div><label>Target (₹)</label><input type="number" min="0" data-sf-field="target" data-sf-idx="${idx}" value="${Number(f.target||0)}"></div>
            <div><label>Monthly (₹)</label><input type="number" min="0" data-sf-field="monthly" data-sf-idx="${idx}" value="${Number(f.monthly||0)}"></div>
          </div>
        </div>`).join('');
      $('sfSheetBody').innerHTML = `${rowsHtml}
        <button type="button" class="btn-outline" id="sfAddRowBtn">+ Add Sinking Fund Pot</button>
        <div class="sheet-sticky-foot">
          <div class="sheet-live-sum"><span>Saved / Target</span><strong class="num" id="sfLiveSum">${inrShort(funds.reduce((a,f)=>a+(Number(f.saved)||0),0))} / ${inrShort(funds.reduce((a,f)=>a+(Number(f.target)||0),0))} (${inr(funds.reduce((a,f)=>a+(Number(f.monthly)||0),0))}/mo)</strong></div>
          <button type="button" class="btn-primary u5" id="sfSaveAllBtn">${ic('save')}Save Sinking Funds</button>
        </div>`;

      $('sfSheetBody').querySelectorAll('[data-sf-field]').forEach(inp => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.sfIdx), k = inp.dataset.sfField;
          funds[i][k] = k === 'name' ? inp.value : (Number(inp.value) || 0);
          if ($('sfLiveSum')) $('sfLiveSum').textContent = `${inrShort(funds.reduce((a,f)=>a+(Number(f.saved)||0),0))} / ${inrShort(funds.reduce((a,f)=>a+(Number(f.target)||0),0))} (${inr(funds.reduce((a,f)=>a+(Number(f.monthly)||0),0))}/mo)`;
        });
      });
      $('sfSheetBody').querySelectorAll('[data-sf-del]').forEach(btn => {
        btn.addEventListener('click', () => { funds.splice(Number(btn.dataset.sfDel), 1); draw(); });
      });
      $('sfAddRowBtn').addEventListener('click', () => {
        if (funds.length >= 20) return toast('Max 20 sinking funds');
        funds.push({ id: 'sf_' + Date.now(), name: 'New Goal', target: 25000, monthly: 2000, saved: 0, tag: 'Baseline' });
        draw();
      });
      $('sfSaveAllBtn').addEventListener('click', async () => {
        const b = $('sfSaveAllBtn'); btnRingStart(b, 'Saving…');
        try {
          const tok = getActiveToken();
          const res = await callServer('saveFoldSinkingFunds', [tok, { funds, deviceLabel: getDeviceLabel() }], { action: 'save_fold_sinking_funds', token: tok, funds });
          if (res && res.status === 'ok') {
            STATE.sinkingFunds = res.funds; bumpStateRev();
            if (hasBioVault()) saveEncryptedStateCache(STATE);
            await btnRingSuccess(b, 'Saved');
            renderSinkingFunds();
            $('sfSheet').classList.remove('show');
            toast('Sinking funds saved to Sheet!');
            refreshLiveData(true);
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else toast((res && res.message) || 'Save failed');
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); }
        finally { b.disabled = false; b.innerHTML = ic('save') + 'Save Sinking Funds'; }
      });
    };
    draw();
    $('sfSheet').classList.add('show');
  }
  $('addSinkingFundBtn').addEventListener('click', openSinkingFundsSheet);
  $('sfClose').addEventListener('click', () => $('sfSheet').classList.remove('show'));
  $('sfSheet').addEventListener('click', e => { if (e.target === $('sfSheet')) $('sfSheet').classList.remove('show'); });

  function openReviewSheet(){
    const list = (STATE && STATE.reviewQueue) || [];
    const txns = (STATE && STATE.transactions) || [];
    $('revCountBadge').textContent = `${list.length} Pending`;

    const findMatchingTxn = p => {
      if (!p || !p.date || !p.amount) return null;
      const pAmt = Math.abs(Number(p.amount) || 0);
      return txns.find(t => t.date === String(p.date).slice(0, 10) && Math.abs(Math.abs(t.amount || 0) - pAmt) <= 1 && (!p.payment_method || String(t.paymentMethod || '').toLowerCase().includes(String(p.payment_method).toLowerCase().slice(0, 5))));
    };

    let topBulkHtml = list.length > 1 ? `<div style="display:flex;gap:6px;margin-bottom:10px;">
      <button type="button" class="btn-sm" id="revResolveAllBtn" style="flex:1;background:var(--green);padding:8px;">${ic('check')}Resolve All (${list.length})</button>
      <button type="button" class="btn-sm" id="revDismissAllBtn" style="flex:1;background:var(--muted);padding:8px;">${ic('x')}Dismiss All (${list.length})</button>
    </div>` : '';

    const matchedTxns = [];
    const cardsHtml = list.map((r, idx) => {
      let parsedSummary = '', jumpMerch = '', matched = null;
      if (r.parsedData && r.parsedData.startsWith('{')) {
        try {
          const p = JSON.parse(r.parsedData);
          if (p && (p.merchant || p.amount)) {
            parsedSummary = `${p.date || ''} • ${p.merchant || 'Txn'} • ${inr(p.amount || 0)} (${p.payment_method || ''})`;
            jumpMerch = p.merchant || '';
            matched = findMatchingTxn(p);
          }
        } catch (_) {}
      }
      matchedTxns[idx] = matched;
      return `
      <div class="ms-box rev-card">
        <div class="u31">
          <span class="badge b-amber">${esc(r.source)}</span>
          <span class="sec-sub">${esc(r.timestamp)}</span>
        </div>
        <div class="li-title u28">${esc(r.reason)}</div>
        ${parsedSummary ? `<div class="li-meta num secret-num" style="white-space:normal;margin-top:4px;color:var(--text);font-weight:700;">${esc(parsedSummary)}</div>` : ''}
        ${r.rawPayload ? `<div class="li-meta" style="white-space:normal;margin-top:4px;">Raw: ${esc(r.rawPayload)}</div>` : ''}
        <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
          ${matched ? `<button type="button" class="btn-sm" style="background:var(--accent);" data-rev-edit-idx="${idx}">Edit</button>
          <button type="button" class="btn-sm" style="background:var(--red);" data-rev-del-idx="${idx}" data-rev-row="${r.rowNum}" data-rev-ts="${esc(r.timestamp)}">${ic('trash')}Del + Dismiss</button>` : (jumpMerch ? `<button type="button" class="btn-sm" style="background:var(--accent);" data-rev-jump="${esc(jumpMerch)}">${ic('search')}Inspect</button>` : '')}
          ${matched ? `<button type="button" class="btn-sm" style="background:var(--purple);" data-rev-act="Resolved" data-rev-rule="1" data-rev-kw="${esc(matched.rawMerchant || matched.merchant || '')}" data-rev-merch="${esc(matched.merchant || '')}" data-rev-cat="${esc(matched.category || 'Misc')}" data-rev-tag="${esc(matched.eventTag || 'Baseline')}" data-rev-type="${esc(matched.type || 'Expense')}" data-rev-row="${r.rowNum}" data-rev-ts="${esc(r.timestamp)}">Resolve + Rule</button>` : ''}
          <button type="button" class="btn-sm" style="flex:1;background:var(--green);" data-rev-act="Resolved" data-rev-row="${r.rowNum}" data-rev-ts="${esc(r.timestamp)}">${ic('check')}Resolved</button>
          <button type="button" class="btn-sm" style="flex:1;background:var(--muted);" data-rev-act="Dismissed" data-rev-row="${r.rowNum}" data-rev-ts="${esc(r.timestamp)}">${ic('x')}Dismiss</button>
        </div>
      </div>`;
    }).join('');
    $('reviewSheetBody').innerHTML = (list.length ? topBulkHtml + '<div class="rev-swipe-hint">Swipe right to mark resolved, left to dismiss.</div>' + cardsHtml : emptyState('checkCircle', "Review queue is clear", "Low-confidence imports show up here for a quick check."));
    $('reviewSheetBody').querySelectorAll('.rev-card').forEach(attachTriageSwipe);

    const runBulkRev = async (mode, btnEl) => {
      btnEl.disabled = true; btnEl.textContent = 'Updating…';
      try {
        const tok = getActiveToken();
        const res = await callServer('bulkResolveFoldReview', [tok, { mode, deviceLabel: getDeviceLabel() }], { action: 'bulk_resolve_review', token: tok, mode });
        if (res && res.status === 'ok') {
          toast(`${res.count || 0} item(s) marked ${res.statusSet || 'updated'}`);
          await refreshLiveData(true);
          openReviewSheet();
        } else if (res && res.status === 'unauthorized') {
          await fullSignOut('Session expired. Please unlock again.');
        } else toast((res && res.message) || 'Bulk update failed');
      } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); }
    };
    if ($('revResolveAllBtn')) $('revResolveAllBtn').addEventListener('click', () => runBulkRev('resolve_all', $('revResolveAllBtn')));
    if ($('revDismissAllBtn')) {
      let armDis = false;
      $('revDismissAllBtn').addEventListener('click', () => {
        if (!armDis) { armDis = true; $('revDismissAllBtn').innerHTML = ic('alert') + 'Tap again to Dismiss All'; setTimeout(() => { armDis = false; if ($('revDismissAllBtn')) $('revDismissAllBtn').textContent = `✕ Dismiss All (${list.length})`; }, 4000); return; }
        runBulkRev('dismiss_all', $('revDismissAllBtn'));
      });
    }
    $('reviewSheetBody').querySelectorAll('[data-rev-edit-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tx = matchedTxns[Number(btn.dataset.revEditIdx)];
        if (!tx) return;
        $('reviewSheet').classList.remove('show');
        ACTIVE_TX = tx;
        renderTxModalEdit(tx);
        $('txModal').classList.add('show');
      });
    });
    $('reviewSheetBody').querySelectorAll('[data-rev-del-idx]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tx = matchedTxns[Number(btn.dataset.revDelIdx)];
        if (!tx) return;
        btn.disabled = true; btn.textContent = 'Deleting…';
        try {
          const tok = getActiveToken();
          const payload = { mode: 'delete_txn_and_dismiss', rowNum: Number(btn.dataset.revRow), origTimestamp: btn.dataset.revTs || '', txnRowNum: tx.rowNum, linkedTxnId: tx.txnId || '', txnOrigDate: tx.date, txnOrigAmount: tx.amount, deviceLabel: getDeviceLabel() };
          const res = await callServer('bulkResolveFoldReview', [tok, payload], Object.assign({ action: 'bulk_resolve_review', token: tok }, payload));
          if (res && res.status === 'ok') {
            toast(res.deletedTxn ? 'Deleted txn & dismissed (1-Tap Undo available)' : 'Review item dismissed');
            await refreshLiveData(true);
            openReviewSheet();
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else toast((res && res.message) || 'Action failed');
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); }
      });
    });
    $('reviewSheetBody').querySelectorAll('[data-rev-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        $('reviewSheet').classList.remove('show');
        $('txSearch').value = btn.dataset.revJump;
        $('txSearchClear').classList.add('show');
        openTxSearchBar(false);
        setTab('txns');
      });
    });
    $('reviewSheetBody').querySelectorAll('[data-rev-act]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const origRevBtnHtml = btn.innerHTML;
        btnRingStart(btn, 'Updating…');
        try {
          const tok = getActiveToken();
          const rowNum = Number(btn.dataset.revRow);
          const origTimestamp = btn.dataset.revTs || '';
          const resolution = btn.dataset.revAct;
          const revPayload = {
            rowNum, origTimestamp, resolution, deviceLabel: getDeviceLabel(),
            ...(btn.dataset.revRule === '1' ? {
              saveAsRule: true,
              ruleKeyword: btn.dataset.revKw || '',
              ruleMerchant: btn.dataset.revMerch || '',
              ruleCategory: btn.dataset.revCat || 'Misc',
              ruleTag: btn.dataset.revTag || 'Baseline',
              ruleType: btn.dataset.revType || 'Expense'
            } : {})
          };
          const res = await callServer('resolveFoldReviewItem', [tok, revPayload], Object.assign({ action: 'resolve_fold_review', token: tok }, revPayload));
          if (res && res.status === 'ok') {
            await btnRingSuccess(btn, resolution === 'Dismissed' ? 'Dismissed' : 'Resolved');
            if (resolution === 'Resolved') launchArcDot(btn, document.querySelector('#bottomNav [data-tab="txns"]') || document.querySelector('[data-tab="txns"]'));
            toast(res.ruleAdded ? 'Resolved + Rule saved' : `Marked ${resolution.toLowerCase()}`, undoOpt(res));
            if (STATE && Array.isArray(STATE.reviewQueue)) {
              STATE.reviewQueue = STATE.reviewQueue.filter(r => !(Number(r.rowNum) === rowNum && String(r.timestamp) === origTimestamp));
              if (STATE.summary) STATE.summary.pendingReviewCount = STATE.reviewQueue.length;
              bumpStateRev();
            }
            openReviewSheet();
            if (ACTIVE_TAB === 'month') renderThisMonth();
            scheduleReconcile();
          } else if (res && res.status === 'unauthorized') {
            btn.disabled = false; btn.innerHTML = origRevBtnHtml;
            await fullSignOut('Session expired. Please unlock again.');
          } else {
            btn.disabled = false; btn.innerHTML = origRevBtnHtml;
            toast((res && res.message) || 'Update failed');
          }
        } catch (err) {
          btn.disabled = false; btn.innerHTML = origRevBtnHtml;
          toast(humanErrorMsg(err), { kind: 'err' });
        }
      });
    });
    $('reviewSheet').classList.add('show');
  }
  $('reviewAlertBanner').addEventListener('click', openReviewSheet);
  $('revClose').addEventListener('click', () => $('reviewSheet').classList.remove('show'));
  $('reviewSheet').addEventListener('click', e => { if (e.target === $('reviewSheet')) $('reviewSheet').classList.remove('show'); });

  function openQuickLogSheet(){
    const meta = (STATE && STATE.meta) || {};
    const cats = meta.categories || ['Food','Groceries','Shopping','Transport','Fuel','Travel','Entertainment','Home','Utilities','Medical','Insurance','UPI','Loans','CreditCardBill','SelfTransfer','Investment','Tax','Salary','Dividend','Interest','Bonus','OtherIncome','Misc'];
    const tags = meta.eventTags || ['Baseline','Maternity/Baby','Travel','Car/Fuel','Home Setup','Recurring','Work/Reimbursable'];
    const types = meta.types || ['Expense','Refund','Income','Transfer','Investment','Tax'];
    const accts = ['Cash', ...new Set(((STATE && STATE.accounts) || []).filter(a => !a.archived).map(a => a.name).filter(Boolean))];

    const fillSel = (id, arr, def) => { $(id).innerHTML = arr.map(v => `<option value="${esc(v)}" ${v===def?'selected':''}>${esc(v)}</option>`).join(''); };
    $('qlDate').value = fmtLocalISO(new Date());
    $('qlAmt').value = '';
    $('qlMerch').value = '';
    $('qlRec').value = '0';
    QL_MANUAL_CAT = false; QL_MANUAL_ACCT = false; QL_MANUAL_TAG = false;
    fillSel('qlType', types, 'Expense');
    fillSel('qlCat', cats, 'Food');
    fillSel('qlTag', tags, 'Baseline');
    // v8.1: default "Paid with" = the method you used most in the last 60 days
    const sinceIso = fmtLocalISO(new Date(Date.now() - 60 * 86400000));
    const pmCount = Object.create(null);
    ((STATE && STATE.transactions) || []).forEach(t => { if (t.type === 'Expense' && t.date >= sinceIso && t.paymentMethod) pmCount[t.paymentMethod] = (pmCount[t.paymentMethod] || 0) + 1; });
    const topPm = Object.keys(pmCount).sort((a, b) => pmCount[b] - pmCount[a]).find(pm => accts.includes(pm));
    if (topPm === undefined) {
      const extra = Object.keys(pmCount).sort((a, b) => pmCount[b] - pmCount[a])[0];
      if (extra) accts.push(extra);
    }
    fillSel('qlAcct', accts, topPm || Object.keys(pmCount).sort((a, b) => pmCount[b] - pmCount[a])[0] || 'Cash');
    const mCount = Object.create(null);
    ((STATE && STATE.transactions) || []).forEach(t => { if (t.merchant) mCount[t.merchant] = (mCount[t.merchant] || 0) + 1; });
    $('qlMerchList').innerHTML = Object.keys(mCount).sort((a, b) => mCount[b] - mCount[a]).slice(0, 40).map(m => `<option value="${esc(m)}"></option>`).join('');
    if ($('quickLogSheet').querySelector('.ql-more')) $('quickLogSheet').querySelector('.ql-more').open = false;
    updateQlSubmitLabel();
    $('qlRec').disabled = false;
    renderQuickLogPresets();
    clearPendingReceipt();
    if ($('voiceBarTitle')) $('voiceBarTitle').innerHTML = ic('mic') + 'Voice Quick-Log (Dictate Expense)';
    if ($('voiceBarSub')) $('voiceBarSub').textContent = 'e.g. "Spent 450 on vegetables in cash"';
    if ($('voiceDictateBtn')) { $('voiceDictateBtn').disabled = false; $('voiceDictateBtn').innerHTML = ic('mic') + 'Speak'; }
    $('quickLogSheet').classList.add('show');
    setTimeout(() => $('qlAmt').focus(), 120);
  }
  function clearPendingReceipt(){
    PENDING_RECEIPT = null;
    if ($('receiptThumbImg')) { $('receiptThumbImg').style.display = 'none'; $('receiptThumbImg').src = ''; }
    if ($('receiptClearBtn')) $('receiptClearBtn').style.display = 'none';
    if ($('receiptDriveOpt')) $('receiptDriveOpt').style.display = 'none';
    if ($('receiptBarTitle')) $('receiptBarTitle').innerHTML = ic('camera') + 'Scan Receipt / Invoice (AI OCR)';
    if ($('receiptBarSub')) $('receiptBarSub').textContent = 'Auto-fills Date, Amount & Merchant + archives to Drive';
    if ($('receiptFileInp')) $('receiptFileInp').value = '';
  }
  function compressReceiptImage(file){
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read photo'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const maxDim = 1400;
          const longest = Math.max(img.width || 1, img.height || 1);
          const scale = longest > maxDim ? (maxDim / longest) : 1;
          const cw = Math.max(1, Math.round(img.width * scale));
          const ch = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw; canvas.height = ch;
          canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          resolve({ dataUrl, base64: dataUrl.split(',')[1], mime: 'image/jpeg' });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  $('receiptScanBtn').addEventListener('click', () => $('receiptFileInp').click());
  $('receiptClearBtn').addEventListener('click', clearPendingReceipt);
  $('receiptFileInp').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const btn = $('receiptScanBtn');
    btn.disabled = true; btn.textContent = 'Scanning…';
    $('receiptBarTitle').innerHTML = ic('sparkle') + 'Gemini Vision reading receipt…';
    try {
      const comp = await compressReceiptImage(file);
      PENDING_RECEIPT = comp;
      $('receiptThumbImg').src = comp.dataUrl;
      $('receiptThumbImg').style.display = 'block';
      $('receiptClearBtn').style.display = 'inline-flex';
      $('receiptDriveOpt').style.display = 'flex';
      if (!navigator.onLine) {
        $('receiptBarTitle').innerHTML = ic('clip') + 'Photo attached (Offline)';
        $('receiptBarSub').textContent = 'Fill fields manually — photo archives on sync';
        return;
      }
      const tok = getActiveToken();
      const res = await callServer('scanFoldReceipt', [tok, { imageBase64: comp.base64, mimeType: comp.mime }], { action: 'scan_fold_receipt', token: tok, imageBase64: comp.base64, mimeType: comp.mime });
      if (res && res.status === 'ok' && res.extracted) {
        const ex = res.extracted;
        if (ex.amount > 0) $('qlAmt').value = String(ex.amount);
        if (ex.date) $('qlDate').value = ex.date;
        if (ex.merchant) $('qlMerch').value = ex.merchant;
        if (ex.type && [...$('qlType').options].some(o => o.value === ex.type)) {
          $('qlType').value = ex.type;
          const isExpOcr = ex.type === 'Expense';
          $('qlRec').disabled = !isExpOcr;
          if (!isExpOcr) $('qlRec').value = '0';
        }
        if (ex.category && [...$('qlCat').options].some(o => o.value === ex.category)) $('qlCat').value = ex.category;
        if (ex.eventTag && [...$('qlTag').options].some(o => o.value === ex.eventTag)) $('qlTag').value = ex.eventTag;
        $('receiptBarTitle').innerHTML = ic('checkCircle') + 'Receipt Scanned!';
        $('receiptBarSub').textContent = ex.notes || 'Verify fields below & tap Log to Sheet';
        toast('Receipt extracted — review & save!');
      } else if (res && res.status === 'unauthorized') {
        await fullSignOut('Session expired. Please unlock again.');
      } else {
        $('receiptBarTitle').innerHTML = ic('clip') + 'Photo attached (OCR skipped)';
        $('receiptBarSub').textContent = (res && res.message) || 'Fill fields manually below';
      }
    } catch (err) {
      $('receiptBarTitle').innerHTML = ic('camera') + 'Scan failed';
      $('receiptBarSub').textContent = err.message || 'Try a clearer photo';
    } finally {
      btn.disabled = false; btn.innerHTML = ic('camera') + 'Scan';
    }
  });

  $('quickLogBtn').addEventListener('click', openQuickLogSheet);
  $('qlClose').addEventListener('click', () => $('quickLogSheet').classList.remove('show'));
  $('quickLogSheet').addEventListener('click', e => { if (e.target === $('quickLogSheet')) $('quickLogSheet').classList.remove('show'); });
  $('qlType').addEventListener('change', () => {
    const ty = $('qlType').value;
    const isExp = ty === 'Expense';
    $('qlRec').disabled = !isExp;
    if (!isExp) $('qlRec').value = '0';
    const defCat = { Income: 'Salary', Transfer: 'CreditCardBill', Investment: 'Investment', Tax: 'Tax', Expense: 'Food' }[ty];
    if (defCat && [...$('qlCat').options].some(o => o.value === defCat)) $('qlCat').value = defCat;
  });
  let QL_KEEP_OPEN = false;
  if ($('qlSaveAddBtn')) {
    $('qlSaveAddBtn').addEventListener('click', () => {
      QL_KEEP_OPEN = true;
      if ($('quickLogForm').requestSubmit) $('quickLogForm').requestSubmit();
      else $('qlSubmitBtn').click();
    });
  }
  let QL_MANUAL_CAT = false, QL_MANUAL_ACCT = false, QL_MANUAL_TAG = false, QL_AUTOFILL_TMR = null;
  ['qlCat','qlAcct','qlTag'].forEach(id => {
    if ($(id)) $(id).addEventListener('change', () => {
      if (id === 'qlCat') QL_MANUAL_CAT = true;
      if (id === 'qlAcct') QL_MANUAL_ACCT = true;
      if (id === 'qlTag') QL_MANUAL_TAG = true;
    });
  });
  if ($('qlMerch')) {
    $('qlMerch').addEventListener('input', () => {
      clearTimeout(QL_AUTOFILL_TMR);
      QL_AUTOFILL_TMR = setTimeout(() => {
        const val = $('qlMerch').value.trim().toLowerCase();
        if (val.length < 3 || !STATE) return;
        const txns = STATE.transactions || [];
        const hit = txns.find(t => t.merchant && t.merchant.trim().toLowerCase() === val)
          || txns.find(t => t.merchant && t.merchant.trim().toLowerCase().startsWith(val));
        if (!hit) return;
        if (!QL_MANUAL_CAT && [...$('qlCat').options].some(o => o.value === hit.category)) $('qlCat').value = hit.category;
        if (!QL_MANUAL_TAG && [...$('qlTag').options].some(o => o.value === hit.eventTag)) $('qlTag').value = hit.eventTag;
        if (!QL_MANUAL_ACCT && [...$('qlAcct').options].some(o => o.value === hit.paymentMethod)) $('qlAcct').value = hit.paymentMethod;
      }, 180);
    });
  }
  $('quickLogForm').addEventListener('submit', async e => {
    e.preventDefault();
    const keepOpen = QL_KEEP_OPEN;
    QL_KEEP_OPEN = false;
    const chkAmt = Number($('qlAmt').value) || 0;
    const chkMerch = $('qlMerch').value.trim();
    let qlBad = false;
    if (chkAmt <= 0) { setFieldErr('qlAmt', 'qlAmtErr', 'Enter an amount greater than ₹0.'); qlBad = true; }
    else setFieldErr('qlAmt', 'qlAmtErr', '');
    if (!chkMerch) { setFieldErr('qlMerch', 'qlMerchErr', 'Enter a merchant or short description.'); qlBad = true; }
    else setFieldErr('qlMerch', 'qlMerchErr', '');
    if (qlBad) return;
    const btn = $('qlSubmitBtn');
    const addBtn = $('qlSaveAddBtn');
    btnRingStart(btn, 'Logging…');
    if (addBtn) addBtn.disabled = true;
    const tok = getActiveToken();
    const attachReceipt = PENDING_RECEIPT && $('receiptSaveDriveChk').checked;
    const payload = {
      date: $('qlDate').value,
      amount: Number($('qlAmt').value) || 0,
      merchant: $('qlMerch').value.trim(),
      type: $('qlType').value,
      category: $('qlCat').value,
      eventTag: $('qlTag').value,
      paymentMethod: $('qlAcct').value,
      recovered: Number($('qlRec').value) || 0,
      deviceLabel: getDeviceLabel(),
      ...(attachReceipt ? { receiptBase64: PENDING_RECEIPT.base64, receiptMime: PENDING_RECEIPT.mime } : {})
    };
    try {
      if (!navigator.onLine) throw new Error('NetworkError: offline');
      const res = await callServer('logFoldQuickTxn', [tok, payload], Object.assign({ action: 'log_fold_txn', token: tok }, payload));
      if (res && res.status === 'ok') {
        await btnRingSuccess(btn, 'Logged');
        launchArcDot(btn, document.querySelector('#bottomNav [data-tab="txns"]') || document.querySelector('[data-tab="txns"]'));
        if (payload.merchant) pushRecentList_('fold_recent_merchants', payload.merchant);
        clearPendingReceipt();
        if (keepOpen) {
          $('qlAmt').value = '';
          $('qlMerch').value = '';
          $('qlRec').value = '0';
          QL_MANUAL_CAT = false; QL_MANUAL_ACCT = false; QL_MANUAL_TAG = false;
          setTimeout(() => { if ($('qlAmt')) $('qlAmt').focus(); }, 60);
        } else {
          $('quickLogSheet').classList.remove('show');
        }
        toast(res.receiptUrl ? 'Logged — receipt saved to Drive' : (keepOpen ? 'Logged — ready for next item' : 'Logged to Google Sheet'), undoOpt(res));
        if (applyServerPatch(res)) scheduleReconcile(); else await refreshLiveData(true);
      } else if (res && res.status === 'unauthorized') {
        await fullSignOut('Session expired. Please unlock again.');
      } else toast((res && res.message) || 'Could not log transaction');
    } catch (err) {
      if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(String(err.message || ''))) {
        await enqueueOfflineWrite('logFoldQuickTxn', Object.assign({ action: 'log_fold_txn', token: tok }, payload), 'Log ' + payload.merchant);
        clearPendingReceipt();
        $('quickLogSheet').classList.remove('show');
        toast('⏳ Offline — saved to encrypted outbox!');
      } else {
        toast(humanErrorMsg(err), { kind: 'err' });
      }
    }
    finally { btn.disabled = false; if (addBtn) addBtn.disabled = false; btn.innerHTML = ic('save') + 'Log to Google Sheet'; }
  });

  function openAuditSheet(){
    const list = (STATE && STATE.auditLog) || [];
    $('auditCountBadge').textContent = `${list.length} Recent`;
    $('auditSheetBody').innerHTML = list.map(a => `
      <div class="ms-box u14">
        <div class="u31">
          <span class="badge b-blue">${esc(a.action)}</span>
          <span class="sec-sub">${esc(a.timestamp)}</span>
        </div>
        <div class="li-title" style="white-space:normal;margin-top:6px;">${esc(a.target)} • ${esc(a.field)}</div>
        ${a.before ? `<div class="li-meta num secret-num u20">Before: ${esc(a.before)}</div>` : ''}
        <div class="li-meta num secret-num" style="white-space:normal;margin-top:2px;color:var(--text);font-weight:600;">After: ${esc(a.after)}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
          <span class="li-meta">Device: ${esc(a.device || 'FoldApp')}</span>
          ${a.canUndo ? `<button type="button" class="btn-sm" style="background:var(--amber);" data-undo-row="${a.auditRowNum}" data-undo-ts="${esc(a.timestamp)}">${ic('undo')}Undo</button>` : (a.undone ? '<span class="badge b-gray">Undone</span>' : '')}
        </div>
      </div>`).join('') || '<div class="sec-sub">No in-app edits logged yet. Every transaction log, edit, delete, card update, budget edit, review triage & sinking fund save is recorded automatically in _AuditLog.</div>';

    $('auditSheetBody').querySelectorAll('[data-undo-row]').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Undoing…';
        try {
          const tok = getActiveToken();
          const payload = { auditRowNum: Number(btn.dataset.undoRow), origTimestamp: btn.dataset.undoTs || '', deviceLabel: getDeviceLabel() };
          const res = await callServer('undoFoldAuditEntry', [tok, payload], Object.assign({ action: 'undo_fold_audit', token: tok }, payload));
          if (res && res.status === 'ok') {
            toast('↩️ ' + (res.message || 'Change reverted!'));
            await refreshLiveData(true);
            openAuditSheet();
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else {
            toast((res && res.message) || 'Undo failed');
            btn.disabled = false; btn.textContent = '↩ Undo';
          }
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); btn.disabled = false; btn.textContent = '↩ Undo'; }
      });
    });
    $('auditSheet').classList.add('show');
  }
  $('auditClose').addEventListener('click', () => $('auditSheet').classList.remove('show'));
  $('auditSheet').addEventListener('click', e => { if (e.target === $('auditSheet')) $('auditSheet').classList.remove('show'); });

  // ==================== WORK CLAIMS & SPLIT-RECOVERY HUB ====================
  function getClaimTransactions(){
    return ((STATE && STATE.transactions) || []).filter(t =>
      t.type === 'Expense' && (
        t.eventTag === 'Work/Reimbursable' ||
        ['Unclaimed','Submitted','Reimbursed'].includes(t.claimStatus) ||
        (Number(t.recovered) || 0) > 0
      )
    );
  }
  function csvSafeCell(v){
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function openClaimsSheet(initialMode){
    const all = getClaimTransactions();
    let filterMode = typeof initialMode === 'string' ? initialMode : 'open';
    const isWorkRow = t => t.eventTag === 'Work/Reimbursable' || ['Unclaimed','Submitted','Reimbursed'].includes(t.claimStatus);
    const draw = () => {
      const unclaimed = all.filter(t => t.claimStatus === 'Unclaimed');
      const submitted = all.filter(t => t.claimStatus === 'Submitted');
      const reimbursed = all.filter(t => t.claimStatus === 'Reimbursed');
      const splits = all.filter(t => (Number(t.recovered) || 0) > 0 && !isWorkRow(t));
      const sumOut = arr => arr.reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)), 0);
      const shown = filterMode === 'open' ? [...unclaimed, ...submitted] : (filterMode === 'reimbursed' ? reimbursed : (filterMode === 'splits' ? splits : all));
      const selectableCnt = shown.filter(isWorkRow).length;

      $('claimsSheetBody').innerHTML = `
        <div class="grid-3" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
          <div class="kpi u32"><div class="kpi-label">Unclaimed</div><div class="kpi-val num secret-num warn-txt" style="font-size:15px;">${inr(sumOut(unclaimed))}</div><div class="kpi-sub">${unclaimed.length} item(s)</div></div>
          <div class="kpi u32"><div class="kpi-label">Submitted</div><div class="kpi-val num secret-num" style="font-size:15px;color:var(--accent);">${inr(sumOut(submitted))}</div><div class="kpi-sub">${submitted.length} item(s)</div></div>
          <div class="kpi u32"><div class="kpi-label">Recovered</div><div class="kpi-val num secret-num pos" style="font-size:15px;">${inr(all.reduce((a,t)=>a+(t.recovered||0),0))}</div><div class="kpi-sub">${reimbursed.length + splits.length} settled</div></div>
        </div>
        <div class="pill-row u7" id="claimsFilterRow">
          <button type="button" class="pill ${filterMode==='open'?'active':''}" data-cf="open">Open (${unclaimed.length + submitted.length})</button>
          <button type="button" class="pill ${filterMode==='reimbursed'?'active':''}" data-cf="reimbursed">Reimbursed (${reimbursed.length})</button>
          <button type="button" class="pill ${filterMode==='splits'?'active':''}" data-cf="splits">Splits (${splits.length})</button>
          <button type="button" class="pill ${filterMode==='all'?'active':''}" data-cf="all">All (${all.length})</button>
        </div>
        ${selectableCnt ? `<label class="chk-line" style="margin:0 0 6px;"><input type="checkbox" id="claimsSelAllChk"> Select all work claims (${selectableCnt})</label>` : ''}
        <div id="claimsRowsWrap">${shown.map((t, i) => {
          const out = Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0));
          const workOk = isWorkRow(t);
          const bCls = t.claimStatus === 'Reimbursed' ? 'b-green st-ok' : (t.claimStatus === 'Submitted' ? 'b-blue st-sent' : (t.claimStatus === 'Unclaimed' ? 'b-amber st-owed' : 'b-gray'));
          return `<div class="claim-row">
            ${workOk ? `<input type="checkbox" class="claim-item-chk" data-c-idx="${i}">` : `<span style="width:16px;text-align:center;font-size:12px;color:var(--muted);margin-top:2px;" title="Personal friend split — edit individually in Txns">${ic('people')}</span>`}
            <div class="li-main">
              <div class="li-title">${esc(t.merchant || t.rawMerchant)}</div>
              <div class="li-meta">${esc(t.date)} • ${esc(t.category)} • ${esc(t.paymentMethod)}</div>
            </div>
            <div class="li-right">
              <div class="li-amt num secret-num">${inr(Math.abs(t.amount || 0))}</div>
              <span class="badge ${bCls}">${esc(t.claimStatus === 'N/A' ? 'Split' : t.claimStatus)}</span>
              ${t.recovered > 0 && out > 0 ? `<div class="li-meta num secret-num">Left ${inr(out)}</div>` : ''}
            </div>
          </div>`;
        }).join('') || emptyState('inbox', "No claims or splits in this filter", "Tag work expenses as Work/Reimbursable or switch the filter above.")}</div>
        ${selectableCnt ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">
          <button type="button" class="btn-sm" id="claimsMarkSubBtn" style="padding:10px;background:var(--accent);">${ic('upload')}Mark Submitted</button>
          <button type="button" class="btn-sm" id="claimsMarkReimbBtn" style="padding:10px;background:var(--green);">${ic('checkCircle')}Reimbursed (100%)</button>
        </div>` : ''}
        <button type="button" class="btn-outline" id="claimsExportCsvBtn">${ic('inbox')}Export Visible Claims CSV</button>`;

      $('claimsFilterRow').addEventListener('click', e => {
        const b = e.target.closest('[data-cf]'); if (!b) return;
        filterMode = b.dataset.cf; draw();
      });
      if ($('claimsSelAllChk')) {
        $('claimsSelAllChk').addEventListener('change', e => {
          $('claimsRowsWrap').querySelectorAll('.claim-item-chk').forEach(c => { c.checked = e.target.checked; });
        });
      }
      const getSelected = () => [...$('claimsRowsWrap').querySelectorAll('.claim-item-chk:checked')].map(c => shown[Number(c.dataset.cIdx)]).filter(Boolean);
      const runBatch = async (targetStatus, markFullRecovered, btnEl) => {
        const sel = getSelected().filter(isWorkRow);
        if (!sel.length) return toast('Tick at least one work claim first');
        const origClaimHtml = btnEl.innerHTML;
        btnRingStart(btnEl, 'Updating…');
        try {
          const tok = getActiveToken();
          const payload = {
            items: sel.map(t => ({ rowNum: t.rowNum, txnId: t.txnId || '', origDate: t.date, origAmount: t.amount })),
            targetStatus, markFullRecovered, deviceLabel: getDeviceLabel()
          };
          const res = await callServer('batchUpdateFoldClaims', [tok, payload], Object.assign({ action: 'batch_update_claims', token: tok }, payload));
          if (res && res.status === 'ok') {
            await btnRingSuccess(btnEl, targetStatus);
            toast(`Updated ${res.updated} claim(s) -> ${targetStatus}`, undoOpt(res));
            if (applyServerPatch(res)) scheduleReconcile(); else await refreshLiveData(true);
            openClaimsSheet(filterMode);
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else toast((res && res.message) || 'Batch update failed');
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); }
        finally { btnEl.disabled = false; btnEl.innerHTML = origClaimHtml; }
      };
      if ($('claimsMarkSubBtn')) $('claimsMarkSubBtn').addEventListener('click', () => runBatch('Submitted', false, $('claimsMarkSubBtn')));
      if ($('claimsMarkReimbBtn')) $('claimsMarkReimbBtn').addEventListener('click', () => runBatch('Reimbursed', true, $('claimsMarkReimbBtn')));
      $('claimsExportCsvBtn').addEventListener('click', () => {
        const expRows = getSelected().length ? getSelected() : shown;
        if (!expRows.length) return toast('No rows to export');
        const hdr = ['Date','Merchant','Category','PaymentMethod','Amount','Recovered','Outstanding','ClaimStatus','RefID','ReceiptOrNote'];
        const csvLines = [hdr.join(','), ...expRows.map(t => [
          t.date, t.merchant, t.category, t.paymentMethod,
          Math.abs(t.amount || 0), t.recovered || 0,
          Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)),
          t.claimStatus, t.refId, t.forexNote || ''
        ].map(csvSafeCell).join(','))];
        const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `WealthOS_Claims_${fmtLocalISO(new Date())}.csv`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        toast(`Exported ${expRows.length} claim(s) to CSV`);
      });
    };
    draw();
    $('claimsSheet').classList.add('show');
  }
  $('claimsAlertBanner').addEventListener('click', openClaimsSheet);
  $('openClaimsPillBtn').addEventListener('click', openClaimsSheet);
  $('claimsClose').addEventListener('click', () => $('claimsSheet').classList.remove('show'));
  $('claimsSheet').addEventListener('click', e => { if (e.target === $('claimsSheet')) $('claimsSheet').classList.remove('show'); });

  // ==================== IN-APP BUDGET CAP EDITOR (WITH 3-MONTH ROLLING AVG) ====================
  // ==================== v8.9.3 "WHY IS THIS MONTH HIGHER?" ====================
  // Pace-fair comparison: this month so far vs the same days of each of the previous 3 months (full months for past months).
  // One pass over the ledger, memoized per data revision; same spend definition as the hero number (Expense + Refund, Excl. Loans).
  function computeMonthComparison(ym){
    const m = getMonthStats(ym);
    const key = `${STATE_REV}|${m.ym}|${EXCL_LOANS ? 1 : 0}|${fmtLocalISO(new Date())}|${AVAILABLE_YMS.length}`;
    const hit = MONTH_CMP_MEMO.get(key);
    if (hit) return hit;
    const prevYMs = AVAILABLE_YMS.filter(x => x < m.ym).slice(-3);
    const prevSet = new Set(prevYMs);
    const stopD = m.isCurrentMonth ? m.curDay : 31;
    const mk = () => ({ total: 0, cat: Object.create(null), catMerch: Object.create(null), tag: Object.create(null) });
    const cur = mk(), base = mk(), curItems = [];
    const seenMerch = Object.create(null), merchMax = Object.create(null);
    const add = (o, t, v) => {
      o.total += v;
      o.cat[t.category] = (o.cat[t.category] || 0) + v;
      const name = t.merchant || t.rawMerchant || 'Other';
      const cm = o.catMerch[t.category] || (o.catMerch[t.category] = Object.create(null));
      cm[name] = (cm[name] || 0) + v;
      if (t.eventTag && t.eventTag !== 'Baseline') o.tag[t.eventTag] = (o.tag[t.eventTag] || 0) + v;
    };
    ((STATE && STATE.transactions) || []).forEach(t => {
      if ((t.type !== 'Expense' && t.type !== 'Refund') || !t.date) return;
      if (EXCL_LOANS && t.category === 'Loans') return;
      const tym = t.date.slice(0, 7);
      if (tym === m.ym) { add(cur, t, effAmt(t)); curItems.push(t); return; }
      if (!prevSet.has(tym)) return;
      const key2 = String(t.merchant || '').toLowerCase();
      seenMerch[key2] = true;
      merchMax[key2] = Math.max(merchMax[key2] || 0, Math.abs(effAmt(t)));
      if ((Number(t.date.slice(8, 10)) || 1) <= stopD) add(base, t, effAmt(t));
    });
    const n = Math.max(1, prevYMs.length);
    const baseTotal = base.total / n;
    const delta = cur.total - baseTotal;
    const rows = [...new Set([...Object.keys(cur.cat), ...Object.keys(base.cat)])].map(c => {
      const cv = cur.cat[c] || 0, bv = (base.cat[c] || 0) / n, d = cv - bv;
      const cm = cur.catMerch[c] || {}, bm = base.catMerch[c] || {};
      const merchants = [...new Set([...Object.keys(cm), ...Object.keys(bm)])]
        .map(k => ({ name: k, delta: (cm[k] || 0) - (bm[k] || 0) / n }))
        .filter(x => (d >= 0 ? x.delta >= 1 : x.delta <= -1))
        .sort((a, b) => (d >= 0 ? b.delta - a.delta : a.delta - b.delta))
        .slice(0, 2);
      return { cat: c, cur: cv, base: bv, delta: d, merchants };
    });
    const up = rows.filter(r => r.delta >= 1).sort((a, b) => b.delta - a.delta);
    const down = rows.filter(r => r.delta <= -1).sort((a, b) => a.delta - b.delta);
    const minOneOff = Math.max(1000, Math.abs(delta) * 0.05);
    const oneOffs = curItems.filter(t => t.type === 'Expense').map(t => {
      const key2 = String(t.merchant || '').toLowerCase(), a = Math.abs(effAmt(t));
      const why = !seenMerch[key2] ? 'new merchant' : (merchMax[key2] > 0 && a > 2 * merchMax[key2] ? `${Math.round(a / merchMax[key2])}× your usual` : '');
      return { t, a, why };
    }).filter(x => x.why && x.a >= minOneOff).sort((a, b) => b.a - a.a).slice(0, 4);
    const tags = [...new Set([...Object.keys(cur.tag), ...Object.keys(base.tag)])]
      .map(k => ({ tag: k, cur: cur.tag[k] || 0, base: (base.tag[k] || 0) / n, delta: (cur.tag[k] || 0) - (base.tag[k] || 0) / n }))
      .filter(r => Math.abs(r.delta) >= 500).sort((a, b) => b.delta - a.delta).slice(0, 4);
    const res = {
      ym: m.ym, isCurrentMonth: m.isCurrentMonth, day: stopD, prevYMs, monthsCnt: prevYMs.length,
      cur: cur.total, base: baseTotal, delta, pct: baseTotal > 0 ? Math.round((delta / baseTotal) * 100) : null,
      up: up.slice(0, 5), down: down.slice(0, 3),
      upSum: up.reduce((a, r) => a + r.delta, 0), downSum: down.reduce((a, r) => a + r.delta, 0),
      oneOffs, tags
    };
    if (MONTH_CMP_MEMO.size > 24) MONTH_CMP_MEMO.clear();
    MONTH_CMP_MEMO.set(key, res);
    return res;
  }
  function monthNameOf(ym){
    const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'long' });
  }
  function signedInr(v){ return (v >= 0 ? '+' : '−') + inr(Math.abs(v)); }
  function whyAnswerText_(c){
    const name = monthNameOf(c.ym), higher = c.delta >= 0;
    const window = c.isCurrentMonth ? `by day ${c.day}` : 'for a full month';
    const lines = [`**${name} is ${inr(Math.abs(c.delta))} ${higher ? 'higher' : 'lower'}${c.pct != null ? ` (${higher ? '+' : ''}${c.pct}%)` : ''}** than your usual ${window}: ${inr(c.cur)} vs ${inr(c.base)} (average of the previous ${c.monthsCnt} month${c.monthsCnt === 1 ? '' : 's'}).`];
    if (c.pct != null && Math.abs(c.pct) < 5) lines.push('That is about normal — nothing unusual stands out.');
    const main = higher ? c.up : c.down;
    if (main.length) {
      lines.push(higher ? 'Biggest drivers:' : 'Where you spent less:');
      main.slice(0, 4).forEach(r => lines.push(`- ${r.cat} ${signedInr(r.delta)}${r.merchants.length ? ` (${r.merchants.map(x => `${x.name} ${signedInr(x.delta)}`).join(', ')})` : ''}`));
    }
    const other = higher ? c.down : c.up;
    if (other.length) lines.push(`${higher ? 'Offset by less on' : 'Partly offset by more on'}: ${other.slice(0, 3).map(r => `${r.cat} ${signedInr(r.delta)}`).join(', ')}.`);
    if (c.oneOffs.length) lines.push(`One-offs: ${c.oneOffs.slice(0, 3).map(o => `${o.t.merchant} ${inr(o.a)} (${o.why})`).join(', ')}.`);
    return lines.join('\n');
  }
  function openWhySheet(ym){
    if (!STATE) return;
    const c = computeMonthComparison(ym || SELECTED_YM);
    const name = monthNameOf(c.ym), higher = c.delta >= 0;
    $('whyTitle').textContent = c.monthsCnt ? `Why is ${name} ${higher ? 'higher' : 'lower'}?` : `${name} at a glance`;
    if (!c.monthsCnt) {
      $('whyBody').innerHTML = emptyState('info', 'Not enough history yet', 'The comparison needs at least one earlier month of transactions.');
      $('whySheet').classList.add('show');
      return;
    }
    const catRow = (r, total) => {
      const share = total ? Math.min(100, Math.round(Math.abs(r.delta) / Math.abs(total) * 100)) : 0;
      return `<button type="button" class="why-row" data-why-cat="${esc(r.cat)}">
        ${renderIconBadge({ category: r.cat, type: 'Expense', size: 'sm' })}
        <span class="why-main"><span class="why-name">${esc(r.cat)}</span>
          <span class="why-meta num secret-num">${inr(r.cur)} vs ${inr(r.base)} usual${r.merchants.length ? ' · ' + r.merchants.map(x => `${esc(x.name)} ${signedInr(x.delta)}`).join(' · ') : ''}</span>
          <span class="why-bar"><i class="${r.delta >= 0 ? 'up' : 'down'}" style="width:${share}%"></i></span></span>
        <span class="why-amt num secret-num ${r.delta >= 0 ? 'up' : 'down'}">${signedInr(r.delta)}</span></button>`;
    };
    const main = higher ? c.up : c.down, other = higher ? c.down : c.up;
    const mainSum = higher ? c.upSum : c.downSum, otherSum = higher ? c.downSum : c.upSum;
    let html = `<div class="why-sum">
        <div class="why-big num secret-num ${higher ? 'up' : 'down'}">${signedInr(c.delta)}${c.pct != null ? ` <span class="why-pct">${higher ? '+' : ''}${c.pct}%</span>` : ''}</div>
        <div class="why-sub num secret-num">${inr(c.cur)} vs your usual ${inr(c.base)} ${c.isCurrentMonth ? `by day ${c.day}` : 'for the month'} · average of ${c.monthsCnt} previous month${c.monthsCnt === 1 ? '' : 's'}</div>
        ${c.pct != null && Math.abs(c.pct) < 5 ? '<div class="why-note">About normal — nothing unusual stands out.</div>' : ''}
      </div>`;
    if (main.length) html += `<div class="why-sec">${higher ? 'What pushed it up' : 'Where you spent less'}</div>` + main.map(r => catRow(r, mainSum)).join('');
    if (c.oneOffs.length) html += `<div class="why-sec">One-offs this month</div>` + c.oneOffs.map(o => `<div class="why-one">
        ${renderIconBadge({ merchant: o.t.merchant, category: o.t.category, type: 'Expense', size: 'sm' })}
        <span class="why-main"><span class="why-name">${esc(o.t.merchant || 'Unknown')}</span><span class="why-meta">${esc(fmtDayLabel(o.t.date))} · ${esc(o.why)}</span></span>
        <span class="why-amt num secret-num">${inr(o.a)}</span></div>`).join('');
    if (c.tags.length) html += `<div class="why-sec">Life-event tags</div>` + c.tags.map(tg => `<div class="why-one"><span class="why-tag-ic">${ic('tag')}</span><span class="why-main"><span class="why-name">${esc(tg.tag)}</span><span class="why-meta num secret-num">${inr(tg.cur)} vs ${inr(tg.base)} usual</span></span><span class="why-amt num secret-num ${tg.delta >= 0 ? 'up' : 'down'}">${signedInr(tg.delta)}</span></div>`).join('');
    if (other.length) html += `<div class="why-sec">${higher ? 'Offset by spending less on' : 'Partly offset by more on'}</div>` + other.map(r => catRow(r, otherSum)).join('');
    html += `<div class="why-actions"><button type="button" class="btn-outline" id="whyAskAiBtn">${ic('sparkle')}Ask AI to explain</button></div>`;
    $('whyBody').innerHTML = html;
    $('whyBody').querySelectorAll('[data-why-cat]').forEach(b => b.addEventListener('click', () => {
      $('whySheet').classList.remove('show');
      jumpToMonthTxns(c.ym, b.dataset.whyCat, '');
    }));
    $('whyAskAiBtn').addEventListener('click', () => {
      $('whySheet').classList.remove('show');
      $('aiChatSheet').classList.add('show');
      submitAiQuestion(`Why is my ${name} spending ${higher ? 'higher' : 'lower'} than usual, and what could I do about it? Facts: ${stripPicto(whyAnswerText_(c)).replace(/\*\*/g, '')}`, { forceAi: true });
    });
    $('whySheet').classList.add('show');
    triggerHaptic(8);
  }

  function compute3MoCatAverages(){
    // v8.9.3: the running month is partial — averaging it in understated every category's "3-mo avg" in Edit Budgets
    const todayYM = fmtLocalISO(new Date()).slice(0, 7);
    const last3 = AVAILABLE_YMS.filter(ym => ym < todayYM).slice(-3);
    const sums = Object.create(null);
    const monthsCnt = Math.max(1, last3.length);
    const set3 = new Set(last3);
    ((STATE && STATE.transactions) || []).forEach(t => {
      if ((t.type !== 'Expense' && t.type !== 'Refund') || !t.date || !set3.has(t.date.slice(0, 7))) return;
      sums[t.category] = (sums[t.category] || 0) + effAmt(t);
    });
    const avgs = Object.create(null);
    Object.keys(sums).forEach(k => { avgs[k] = Math.max(0, Math.round(sums[k] / monthsCnt)); });
    return { avgs, monthsCnt };
  }
  function openBudgetEditSheet(){
    const bRows = (STATE && Array.isArray(STATE.budgetRows) && STATE.budgetRows.length)
      ? STATE.budgetRows
      : Object.entries((STATE && STATE.budgets) || {}).map(([category, cap]) => ({ category, cap }));
    const { avgs, monthsCnt } = compute3MoCatAverages();
    const draft = Object.create(null);
    bRows.forEach(r => { draft[r.category] = Math.round(Number(r.cap) || 0); });

    $('budgetEditBody').innerHTML = `
      <p class="sec-sub u17">Set a cap to ₹0 to mute alerts for a lumpy category. Averages shown across last ${monthsCnt} month(s).</p>
      <div id="budRowsWrap">${bRows.map(r => {
        const avg = avgs[r.category] || 0;
        return `<div class="list-item" style="padding:8px 0;">
          <div class="li-main">
            <div class="li-title">${esc(r.category)}</div>
            <div class="li-meta num secret-num">${monthsCnt}m avg: ${inr(avg)}/mo</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="number" min="0" step="100" data-bud-cat="${esc(r.category)}" value="${draft[r.category]}" style="width:96px;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card-2);font-size:13px;font-weight:700;">
          </div>
        </div>`;
      }).join('') || emptyState('info', "No Dashboard budget rows found", "Check Dashboard!B10:B21 in your Google Sheet and tap Sync.")}</div>
      ${bRows.length ? `<button type="button" class="btn-outline u8" id="budMatchAvgBtn">${ic('sparkle')}Match Active Caps to ${monthsCnt}-Mo Avg (Rounded ₹500)</button>
      <div class="sheet-sticky-foot">
        <div class="sheet-live-sum"><span>Total Monthly Caps</span><strong class="num" id="budLiveTotal">${inr(Object.values(draft).reduce((a, v) => a + v, 0))}</strong></div>
        <button type="button" class="btn-primary u5" id="budSaveAllBtn">${ic('save')}Save Budgets to Dashboard</button>
      </div>` : ''}`;

    $('budgetEditBody').querySelectorAll('[data-bud-cat]').forEach(inp => {
      inp.addEventListener('input', () => { draft[inp.dataset.budCat] = Math.max(0, Math.round(Number(inp.value) || 0)); if ($('budLiveTotal')) $('budLiveTotal').textContent = inr(Object.values(draft).reduce((a, v) => a + v, 0)); });
    });
    if ($('budMatchAvgBtn')) {
      $('budMatchAvgBtn').addEventListener('click', () => {
        bRows.forEach(r => {
          if (draft[r.category] > 0 && (avgs[r.category] || 0) > 0) {
            const rounded = Math.ceil(avgs[r.category] / 500) * 500;
            draft[r.category] = rounded;
            const inp = $('budgetEditBody').querySelector(`[data-bud-cat="${r.category}"]`);
            if (inp) inp.value = String(rounded);
          }
        });
        if ($('budLiveTotal')) $('budLiveTotal').textContent = inr(Object.values(draft).reduce((a, v) => a + v, 0));
        toast('Updated draft caps to 3-mo averages — tap Save');
      });
    }
    if ($('budSaveAllBtn')) {
      $('budSaveAllBtn').addEventListener('click', async () => {
        const b = $('budSaveAllBtn'); btnRingStart(b, 'Saving…');
        try {
          if (!navigator.onLine) throw new Error('NetworkError: offline');
          const tok = getActiveToken();
          const res = await callServer('saveFoldBudgets', [tok, { budgets: draft, deviceLabel: getDeviceLabel() }], { action: 'save_fold_budgets', token: tok, budgets: draft });
          if (res && res.status === 'ok') {
            await btnRingSuccess(b, 'Saved');
            $('budgetEditSheet').classList.remove('show');
            toast(`Saved ${res.updatedCount || 0} budget cap change(s)!`);
            await refreshLiveData(true);
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else toast((res && res.message) || 'Save failed');
        } catch (err) {
          if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(String(err.message || ''))) {
            const tok = getActiveToken();
            await enqueueOfflineWrite('saveFoldBudgets', { action: 'save_fold_budgets', token: tok, budgets: draft, deviceLabel: getDeviceLabel() }, 'Edit Budgets');
            $('budgetEditSheet').classList.remove('show');
            toast('⏳ Offline — budget changes queued for auto-sync!');
          } else { toast(humanErrorMsg(err), { kind: 'err' }); }
        }
        finally { b.disabled = false; b.innerHTML = ic('save') + 'Save Budgets to Dashboard'; }
      });
    }
    $('budgetEditSheet').classList.add('show');
  }
  $('editBudgetsBtn').addEventListener('click', openBudgetEditSheet);
  $('budgetEditClose').addEventListener('click', () => $('budgetEditSheet').classList.remove('show'));
  $('budgetEditSheet').addEventListener('click', e => { if (e.target === $('budgetEditSheet')) $('budgetEditSheet').classList.remove('show'); });

  // ==================== 30-DAY CASHFLOW TIMELINE & BALANCE TROUGH ====================
  function build30DayCashflowProjection(){
    const s = (STATE && STATE.summary) || {};
    const startCash = Number(s.liquidCash) || 0;
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const events = [];

    const addDaysISO = offset => {
      const d = new Date(today.getTime() + offset * 86400000);
      return fmtLocalISO(d);
    };
    const nextDayOfMonthIn30d = targetDay => {
      const dom = Math.max(1, Math.min(31, Number(targetDay) || 1));
      for (let off = 0; off <= 30; off++) {
        const d = new Date(today.getTime() + off * 86400000);
        const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        if (d.getDate() === Math.min(dom, dim)) return { off, iso: fmtLocalISO(d) };
      }
      return null;
    };

    // 1. Open CardBills by dueDate
    ((STATE && STATE.bills) || []).forEach(b => {
      if (/^paid$/i.test(b.status || '')) return;
      const rem = Math.max(0, (Number(b.totalDue) || 0) - (Number(b.paidSoFar) || 0));
      if (rem <= 0) return;
      const dueStr = String(b.dueDate || '').slice(0, 10);
      let off = 0;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dueStr)) {
        const dueDt = new Date(Number(dueStr.slice(0,4)), Number(dueStr.slice(5,7)) - 1, Number(dueStr.slice(8,10)), 12, 0, 0);
        off = Math.round((dueDt.getTime() - today.getTime()) / 86400000);
      }
      if (off <= 30) {
        const clampedOff = Math.max(0, off);
        events.push({ off: clampedOff, date: addDaysISO(clampedOff), label: (b.cardName || 'Card') + ' Bill', amount: -rem, kind: 'Bill' });
      }
    });

    const nextDaySkippingPaidYM = (targetDay, paidYM) => {
      const dom = Math.max(1, Math.min(31, Number(targetDay) || 1));
      for (let off = 0; off <= 30; off++) {
        const d = new Date(today.getTime() + off * 86400000);
        const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        const iso = fmtLocalISO(d);
        if (d.getDate() === Math.min(dom, dim)) {
          if (paidYM && iso.slice(0, 7) === paidYM) continue; // Already paid/credited this month -> wait for next month!
          return { off, iso };
        }
      }
      return null;
    };

    // 2. Active Loan EMIs by emiDay (skip current month if l.lastUpdated shows EMI already debited!)
    ((STATE && STATE.liabilities) || []).forEach(l => {
      if ((Number(l.emi) || 0) <= 0 || /revolving/i.test(l.type || '')) return;
      const paidYM = String(l.lastUpdated || '').slice(0, 7);
      const hit = nextDaySkippingPaidYM(l.emiDay || 10, /^\d{4}-\d{2}$/.test(paidYM) ? paidYM : '');
      if (hit) events.push({ off: hit.off, date: hit.iso, label: l.name + ' EMI', amount: -(Number(l.emi) || 0), kind: 'EMI' });
    });

    // 3. Monthly Bank/UPI Subscriptions by lastPaid day (skip Credit-Card-billed subs since card bills cover them & skip already billed this month!)
    const ccPmSet = new Set(((STATE && STATE.accounts) || []).filter(a => /credit\s*card/i.test(a.type || '')).map(a => String(a.name || '').toLowerCase()));
    ((STATE && STATE.cards) || []).forEach(c => { if (c.name) ccPmSet.add(String(c.name).toLowerCase()); if (c.variant) ccPmSet.add(String(c.variant).toLowerCase()); });
    ((STATE && STATE.subscriptions) || []).forEach(sub => {
      if (/cancel|inactive/i.test(sub.status || '') || /annual/i.test(sub.cycle || '') || (Number(sub.amount) || 0) <= 0) return;
      const subPmLow = String(sub.paymentMethod || '').trim().toLowerCase();
      if (subPmLow && (ccPmSet.has(subPmLow) || /\b(credit\s*card|diners|amex|bonvoy|octane|pinnacle|swiggy\s*black|mmt|rupay\s*cc)\b/i.test(subPmLow))) return;
      const lp = String(sub.lastPaid || '');
      const lastD = Number(lp.slice(8, 10)) || 15;
      const paidYM = /^\d{4}-\d{2}/.test(lp) ? lp.slice(0, 7) : '';
      const hit = nextDaySkippingPaidYM(lastD, paidYM);
      if (hit) events.push({ off: hit.off, date: hit.iso, label: sub.merchant || sub.name, amount: -(Number(sub.amount) || 0), kind: 'Sub' });
    });

    // 3b. Fixed Household Outflows (from Config tab Cols D..G)
    ((STATE && STATE.fixedBills) || []).forEach(fb => {
      if (!fb.active || (Number(fb.amount) || 0) <= 0) return;
      const hit = nextDaySkippingPaidYM(fb.dayOfMonth || 1, '');
      if (hit) events.push({ off: hit.off, date: hit.iso, label: fb.name, amount: -(Number(fb.amount) || 0), kind: 'Fixed' });
    });

    // 4. Expected Monthly Salary Inflow (skip current month if Salary already landed this month!)
    const salaries = ((STATE && STATE.transactions) || []).filter(t => t.type === 'Income' && t.category === 'Salary' && (Number(t.amount) || 0) > 10000);
    if (salaries.length > 0) {
      const daysArr = salaries.slice(0, 6).map(t => Number(String(t.date || '').slice(8, 10)) || 30).sort((a, b) => a - b);
      const medDay = daysArr[Math.floor(daysArr.length / 2)];
      const salAmt = Math.abs(Number(salaries[0].amount) || 0);
      const lastSalYM = String(salaries[0].date || '').slice(0, 7);
      const hit = nextDaySkippingPaidYM(medDay, /^\d{4}-\d{2}$/.test(lastSalYM) ? lastSalYM : '');
      if (hit && salAmt > 0) events.push({ off: hit.off, date: hit.iso, label: 'Est. Monthly Salary', amount: salAmt, kind: 'Income' });
    }

    events.sort((a, b) => a.off - b.off || a.amount - b.amount);
    const dailyNet = new Array(31).fill(0);
    events.forEach(ev => { dailyNet[ev.off] += ev.amount; });

    const series = [];
    const labels = [];
    let bal = startCash, minBal = startCash, minDate = addDaysISO(0);
    for (let d = 0; d <= 30; d++) {
      bal += dailyNet[d];
      const iso = addDaysISO(d);
      labels.push(iso.slice(5));
      series.push(Math.round(bal));
      if (bal < minBal) { minBal = bal; minDate = iso; }
    }
    return { startCash, endCash: bal, minBal, minDate, labels, series, events };
  }

  function openCashflowSheet(){
    const proj = build30DayCashflowProjection();
    const troughCls = proj.minBal < 0 ? 'neg' : (proj.minBal < 50000 ? 'warn-txt' : 'pos');
    const troughBadge = proj.minBal < 0 ? 'b-red' : (proj.minBal < 50000 ? 'b-amber' : 'b-green');
    $('cashflowBody').innerHTML = `
      <div class="trough-box">
        <div class="u24">
          <span style="font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;">Lowest 30-Day Balance Trough</span>
          <span class="badge ${troughBadge} ${proj.minBal < 0 ? 'st-alert' : (proj.minBal < 50000 ? 'st-warn' : 'st-ok')}">${proj.minBal < 0 ? 'Shortfall Risk!' : (proj.minBal < 50000 ? 'Low Buffer' : 'Healthy')}</span>
        </div>
        <div class="kpi-val num secret-num ${troughCls} u16">${inrShort(proj.minBal)} <span style="font-size:12px;color:var(--muted);font-weight:600;">on ${esc(proj.minDate)}</span></div>
        <div class="li-meta num secret-num u33">Start: ${inrShort(proj.startCash)} → Day 30 Est: ${inrShort(proj.endCash)}</div>
      </div>
      <div class="sec-head" style="margin-bottom:6px;"><h3 class="sec-title">Bill & EMI Calendar (Next 30 Days)</h3><div class="hm-swatches" style="font-size:10px;color:var(--muted);"><span class="hm-sw"><i style="background:#DC2626"></i>Bill</span><span class="hm-sw"><i style="background:#4F46E5"></i>EMI</span><span class="hm-sw"><i style="background:#D97706"></i>Fixed</span><span class="hm-sw"><i style="background:#059669"></i>Sal</span></div></div>
      ${renderCashflowCalendarHtml(proj)}
      <div class="vel-box" id="cfChartWrap" style="margin-bottom:12px;"><canvas id="cfCanvas"></canvas></div>
      <div class="sec-head" style="margin-bottom:6px;"><h3 class="sec-title">Scheduled Inflows & Outflows</h3><button type="button" class="link-btn" id="manageFixedBillsBtn">${ic('gear')}Fixed Bills (${((STATE && STATE.fixedBills) || []).filter(b=>b.active).length})</button></div>
      <div>${proj.events.map(ev => `
        <div class="list-item" style="padding:8px 0;">
          <div class="li-left">${renderIconBadge({ name: ev.label, type: ev.kind === 'Income' ? 'Income' : '', fallbackIcon: ev.kind === 'Bill' ? 'card' : (ev.kind === 'EMI' ? 'loan' : (ev.kind === 'Fixed' ? 'homeLoan' : 'sub')), fallbackCls: ev.kind === 'Income' ? 'ib-emerald' : (ev.kind === 'Fixed' ? 'ib-indigo' : (ev.kind === 'Sub' ? 'ib-purple' : 'ib-blue')), size: 'sm' })}
            <div class="li-main"><div class="li-title">${esc(ev.label)}</div><div class="li-meta">${esc(ev.date)} • ${esc(ev.kind)}</div></div>
          </div>
          <div class="li-right"><div class="li-amt num secret-num ${ev.amount >= 0 ? 'pos' : 'neg'}">${ev.amount >= 0 ? '+' : ''}${inr(ev.amount)}</div></div>
        </div>`).join('') || emptyState('inbox', "No upcoming obligations in 30 days", "Add recurring expenses under Fixed Bills below for tighter trough forecasts.")}</div>`;

    if ($('manageFixedBillsBtn')) $('manageFixedBillsBtn').addEventListener('click', openFixedBillsEditor);
    $('cashflowSheet').classList.add('show');
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridCol = dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.06)';
    const txtCol = dark ? '#94A3B8' : '#64748B';
    if (typeof Chart !== 'undefined') {
      if (CF_CHART) CF_CHART.destroy();
      CF_CHART = new Chart($('cfCanvas'), {
        type: 'line',
        data: {
          labels: proj.labels,
          datasets: [{
            label: 'Projected Cash (₹)', data: proj.series,
            borderColor: proj.minBal < 0 ? '#E11D48' : '#2563EB',
            backgroundColor: proj.minBal < 0 ? makeAreaGradient($('cfCanvas'), 'rgba(225,29,72,.28)', 'rgba(225,29,72,.01)') : makeAreaGradient($('cfCanvas'), 'rgba(37,99,235,.28)', 'rgba(37,99,235,.01)'),
            fill: true, tension: .2, pointRadius: 0, borderWidth: 2.2
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false }, tooltip: { enabled: true, mode: 'index', intersect: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: txtCol, maxTicksLimit: 7 } },
            y: { grid: { color: gridCol }, ticks: { color: txtCol, callback: v => '₹' + (Math.abs(v)>=100000 ? (v/100000).toFixed(1)+'L' : Math.round(v/1000)+'k') } }
          }
        }
      });
    } else {
      $('cfChartWrap').innerHTML = '<div class="chart-fallback">Timeline chart unavailable offline.</div>';
    }
  }
  $('freeCashStrip').addEventListener('click', e => {
    if (e.target.closest('[data-metric]')) return;
    openCashflowSheet();
  });
  $('cashflowClose').addEventListener('click', () => $('cashflowSheet').classList.remove('show'));
  $('cashflowSheet').addEventListener('click', e => { if (e.target === $('cashflowSheet')) $('cashflowSheet').classList.remove('show'); });

  // ==================== LOAN PREPAYMENT & PAYOFF SIMULATOR ====================
  function simulateLoanAmortization(principal, annualRatePct, emi, lumpSum, annualExtra){
    const r = (Number(annualRatePct) || 8.5) / 100 / 12;
    const run = (pStart, extraYr) => {
      let bal = Math.max(0, pStart), mo = 0, totalInt = 0;
      if (bal <= 0) return { months: 0, interest: 0, viable: true };
      if (emi <= bal * r + 1) return { months: 600, interest: 0, viable: false };
      while (bal > 0.5 && mo < 600) {
        mo++;
        const interest = bal * r;
        totalInt += interest;
        let prinPaid = emi - interest;
        if (extraYr > 0 && mo % 12 === 0) prinPaid += extraYr;
        bal = Math.max(0, bal - prinPaid);
      }
      return { months: mo, interest: Math.round(totalInt), viable: true };
    };
    const base = run(principal, 0);
    const next = run(Math.max(0, principal - lumpSum), annualExtra);
    return { base, next, monthsSaved: Math.max(0, base.months - next.months), interestSaved: Math.max(0, base.interest - next.interest) };
  }

  function openLoanSimSheet(loan){
    if (!loan) return;
    const prin = Number(loan.outstanding) || 0;
    const emi = Number(loan.emi) || 0;
    const rawRate = parseFloat(String(loan.rate || '').replace(/[^0-9.]/g, ''));
    const ratePct = (rawRate > 0 && rawRate < 40) ? (rawRate < 1 ? rawRate * 100 : rawRate) : 8.5;
    const maxLump = Math.min(2500000, Math.max(1000, Math.min(Math.round(prin), Math.max(50000, Math.round((prin * 0.5) / 10000) * 10000))));
    const lumpStep = maxLump <= 50000 ? 1000 : (maxLump <= 250000 ? 5000 : 25000);
    $('loanSimTitle').textContent = '' + (loan.name || 'Loan Simulator');
    const sch = (STATE && STATE.loanSchedule) || {};
    const fyLoan = (sch.byLoanFY && sch.byLoanFY[loan.name]) || null;
    const fySummaryHtml = fyLoan ? `<div class="ms-box u8">
      <div class="ms-box-title">${esc(sch.fyLabel || 'Current FY')} Tax Split (${fyLoan.count} entries)</div>
      <div class="kv-row"><span class="kv-k">Interest Paid (Sec 24)</span><span class="kv-v num secret-num warn-txt">${inr(fyLoan.interest)}</span></div>
      <div class="kv-row"><span class="kv-k">Principal Repaid (Sec 80C)</span><span class="kv-v num secret-num pos">${inr(fyLoan.principal)}</span></div>
    </div>` : '';

    const fmtTenure = mo => {
      const y = Math.floor(mo / 12), m = mo % 12;
      return y > 0 ? `${y}y ${m}m` : `${m}m`;
    };
    const fmtPayoffDate = mo => {
      const now = new Date();
      const d = new Date(now.getFullYear(), now.getMonth() + mo, 1);
      return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    };

    $('loanSimBody').innerHTML = `
      <div class="ms-box">
        <div class="kv-row"><span class="kv-k">Outstanding Principal</span><span class="kv-v num secret-num">${inrShort(prin)}</span></div>
        <div class="kv-row"><span class="kv-k">Monthly EMI / Rate</span><span class="kv-v num secret-num">${inr(emi)}/mo • ${ratePct.toFixed(2)}% p.a.</span></div>
      </div>
      <div class="slider-row">
        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>One-Time Lump-Sum Prepayment</span><span id="simLumpVal" class="num secret-num u30">₹0</span></div>
        <input type="range" id="simLumpRange" min="0" max="${maxLump}" step="${lumpStep}" value="0">
      </div>
      <div class="slider-row">
        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>Annual Extra Prepayment (Every Yr)</span><span id="simAnnVal" class="num secret-num u30">₹0/yr</span></div>
        <input type="range" id="simAnnRange" min="0" max="500000" step="10000" value="0">
      </div>
      <div id="loanSimOutput"></div>`;

    const update = () => {
      const lump = Number($('simLumpRange').value) || 0;
      const ann = Number($('simAnnRange').value) || 0;
      $('simLumpVal').textContent = inr(lump);
      $('simAnnVal').textContent = inr(ann) + '/yr';
      const sim = simulateLoanAmortization(prin, ratePct, emi, lump, ann);
      if (!sim.base.viable) {
        $('loanSimOutput').innerHTML = '<div class="ms-tip">EMI is too low relative to interest rate to amortize — verify rate/EMI in Liabilities.</div>';
        return;
      }
      $('loanSimOutput').innerHTML = `
        <div class="grid-2" style="grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
          <div class="kpi"><div class="kpi-label">Interest Saved</div><div class="kpi-val num secret-num pos">${inrShort(sim.interestSaved)}</div><div class="kpi-sub">Total out-of-pocket</div></div>
          <div class="kpi"><div class="kpi-label">Tenure Shaved</div><div class="kpi-val num pos">${fmtTenure(sim.monthsSaved)}</div><div class="kpi-sub">Paid off ${esc(fmtPayoffDate(sim.next.months))}</div></div>
        </div>
        <div class="ms-box u8">
          <div class="kv-row"><span class="kv-k">Original Payoff</span><span class="kv-v">${fmtTenure(sim.base.months)} (${esc(fmtPayoffDate(sim.base.months))})</span></div>
          <div class="kv-row"><span class="kv-k">New Payoff</span><span class="kv-v pos">${fmtTenure(sim.next.months)} (${esc(fmtPayoffDate(sim.next.months))})</span></div>
          <div class="kv-row"><span class="kv-k">Remaining Interest (Before → After)</span><span class="kv-v num secret-num">${inrShort(sim.base.interest)} → ${inrShort(sim.next.interest)}</span></div>
        </div>
        ${fySummaryHtml}
        ${lump > 0 ? `<div class="ms-box" style="margin-top:10px;padding:10px 12px;">
          <label class="chk-line u21"><input type="checkbox" id="simLogTxnChk" checked> Also log ₹${lump.toLocaleString('en-IN')} under Transactions (Loans)</label>
          <button type="button" class="btn-primary" id="simLogPrepBtn">${ic('save')}Log Actual ₹${lump.toLocaleString('en-IN')} Prepayment</button>
        </div>` : ''}`;
      if ($('simLogPrepBtn')) {
        $('simLogPrepBtn').addEventListener('click', async () => {
          const b = $('simLogPrepBtn'); b.disabled = true; b.textContent = 'Logging…';
          try {
            const tok = getActiveToken();
            const payload = { loanName: loan.name, amount: lump, date: fmtLocalISO(new Date()), logTransaction: $('simLogTxnChk') ? $('simLogTxnChk').checked : true, deviceLabel: getDeviceLabel() };
            const res = await callServer('logFoldLoanPrepayment', [tok, payload], Object.assign({ action: 'log_loan_prepayment', token: tok }, payload));
            if (res && res.status === 'ok') {
              $('loanSimSheet').classList.remove('show');
              toast(`✅ Prepayment logged! New principal: ${inrShort(res.newPrincipal)}`);
              await refreshLiveData(true);
            } else if (res && res.status === 'unauthorized') {
              await fullSignOut('Session expired. Please unlock again.');
            } else { toast((res && res.message) || 'Prepayment failed'); b.disabled = false; b.textContent = `Log Actual ₹${lump.toLocaleString('en-IN')} Prepayment`; }
          } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); b.disabled = false; b.textContent = `Log Actual ₹${lump.toLocaleString('en-IN')} Prepayment`; }
        });
      }
    };
    $('simLumpRange').addEventListener('input', update);
    $('simAnnRange').addEventListener('input', update);
    update();
    $('loanSimSheet').classList.add('show');
  }
  $('loanSimClose').addEventListener('click', () => $('loanSimSheet').classList.remove('show'));
  $('loanSimSheet').addEventListener('click', e => { if (e.target === $('loanSimSheet')) $('loanSimSheet').classList.remove('show'); });
  $('outboxPill').addEventListener('click', openOutboxSheet);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      ['txModal','layoutSheet','metricSheet','securitySheet','quickLogSheet','reviewSheet','sfSheet','auditSheet','claimsSheet','budgetEditSheet','cashflowSheet','loanSimSheet','outboxSheet','balancesSheet','bulkEditSheet','payBillSheet','aiChatSheet','wrappedSheet','anomalySheet','iceBriefSheet','notifSheet','whySheet','healthSheet','autoRulesSheet','usageSheet'].forEach(id => {
        const el = $(id); if (el) el.classList.remove('show');
      });
      hideSuggestMenu();
    }
  });


  // ==================== v7.0 QOL & WORKFLOW MODULES ====================
  $('exclLoansToggleBtn').addEventListener('click', () => {
    EXCL_LOANS = !EXCL_LOANS;
    safeSet('fold_excl_loans', EXCL_LOANS ? '1' : '0');
    if (STATE) renderThisMonth();
  });

  $('toggleArchivedCardsBtn').addEventListener('click', () => {
    SHOW_ARCHIVED_CARDS = !SHOW_ARCHIVED_CARDS;
    if (STATE) renderCards();
  });

  $('runwayModeBtn').addEventListener('click', () => {
    RUNWAY_INCL_LOANS = !RUNWAY_INCL_LOANS;
    if (STATE) renderRunwayGauge(STATE.summary || {});
  });

  function renderRunwayGauge(s){
    const mo = RUNWAY_INCL_LOANS ? (Number(s.runwayMonthsInclLoans) || 0) : (Number(s.runwayMonthsExclLoans) || 0);
    const burn = RUNWAY_INCL_LOANS ? (Number(s.avgBaselineInclLoans) || 0) : (Number(s.avgBaselineExclLoans) || 0);
    $('runwayModeBtn').textContent = RUNWAY_INCL_LOANS ? 'Incl. EMIs' : 'Excl. EMIs';
    const pct = Math.min(100, Math.round((mo / 12) * 100));
    const col = mo >= 6 ? 'var(--green)' : (mo >= 3 ? 'var(--amber)' : 'var(--red)');
    const lbl = mo >= 6 ? 'Strong Cushion' : (mo >= 3 ? 'Building Buffer' : 'Low Runway');
    const bCls = mo >= 6 ? 'b-green' : (mo >= 3 ? 'b-amber' : 'b-red');
    $('runwayGaugeBody').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
        <div class="kpi-val num secret-num" style="margin:0;color:${col};">${mo.toFixed(1)} months</div>
        <span class="badge ${bCls}">${lbl}</span>
      </div>
      <div class="runway-bar"><div class="runway-fill" style="width:${pct}%;background:${col};"></div></div>
      <div class="li-meta num secret-num" style="white-space:normal;">Liquid Cash <strong>${inrShort(s.liquidCash || 0)}</strong> ÷ Avg Monthly Burn <strong>${inr(burn)}/mo</strong> (6-mo target: ${inrShort(burn * 6)})</div>`;
  }

  function renderTopMerchants(){
    const cFilter = $('trendCatFilter').value;
    const tFilter = $('trendTagFilter').value;
    const map = Object.create(null);
    let grand = 0;
    ((STATE && STATE.transactions) || []).forEach(t => {
      if (t.type !== 'Expense' && t.type !== 'Refund') return;
      if (cFilter && t.category !== cFilter) return;
      if (tFilter && t.eventTag !== tFilter) return;
      const a = effAmt(t);
      if (a <= 0) return;
      const k = (t.merchant || t.rawMerchant || 'Unknown').trim();
      if (!map[k]) map[k] = { name: k, total: 0, count: 0, cat: t.category || '' };
      map[k].total += a; map[k].count++; grand += a;
    });
    const top = Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5);
    $('topMerchSub').textContent = top.length ? `${top.length} highest • Tap to view` : '';
    $('topMerchantsList').innerHTML = top.map((m, idx) => {
      const share = grand > 0 ? Math.round((m.total / grand) * 100) : 0;
      return `<div class="list-item u9" data-top-merch="${esc(m.name)}">
        <div class="li-left">${renderIconBadge({ merchant: m.name, category: m.cat })}
          <div class="li-main">
            <div style="display:flex;justify-content:space-between;gap:8px;"><span class="li-title">${idx + 1}. ${esc(m.name)}</span><span class="li-amt num secret-num">${inr(m.total)}</span></div>
            <div class="li-meta">${m.count} txn(s) • ${share}% of filtered spend</div>
          </div>
        </div>
      </div>`;
    }).join('') || emptyState('search', "No merchant spend matches this filter", "Widen the horizon or reset Category / Tag filters to All.");
    $('topMerchantsList').querySelectorAll('[data-top-merch]').forEach(el => {
      el.addEventListener('click', () => {
        $('txSearch').value = el.dataset.topMerch;
        $('txSearchClear').classList.add('show');
        openTxSearchBar(false);
        setTab('txns');
      });
    });
  }

  // Smart + Log Presets & Merchant Auto-Fill
  function renderQuickLogPresets(){
    const strip = $('qlPresetsStrip');
    if (!strip) return;
    const txns = (STATE && STATE.transactions) || [];
    const freq = Object.create(null);
    txns.forEach(t => {
      if (t.type !== 'Expense' || !t.merchant) return;
      const k = t.merchant.trim();
      const weight = (t.source === 'FoldApp' || t.paymentMethod === 'Cash') ? 3 : 1;
      if (!freq[k]) freq[k] = { merchant: k, category: t.category, eventTag: t.eventTag, paymentMethod: t.paymentMethod, amount: Math.abs(t.amount || 0), score: 0 };
      freq[k].score += weight;
    });
    const top = Object.values(freq).sort((a, b) => b.score - a.score).slice(0, 6);
    strip.innerHTML = top.map((p, i) => `<button type="button" class="preset-chip" data-ql-pre="${i}">${renderIconBadge({ merchant: p.merchant, category: p.category, type: 'Expense', size: 'sm' })}${esc(p.merchant)}</button>`).join('');
    const recRow = $('qlRecentMerchStrip');
    if (recRow) {
      const recM = getRecentList_('fold_recent_merchants');
      recRow.style.display = recM.length ? 'flex' : 'none';
      recRow.innerHTML = recM.length ? `<span class="ql-recent-lbl">Recent</span>` + recM.map(m => `<button type="button" class="ac-rec-chip" data-ql-rec="${esc(m)}">${esc(m)}</button>`).join('') : '';
      recRow.querySelectorAll('[data-ql-rec]').forEach(rb => {
        rb.addEventListener('click', () => {
          $('qlMerch').value = rb.dataset.qlRec;
          $('qlMerch').dispatchEvent(new Event('change'));
          setFieldErr('qlMerch', 'qlMerchErr', '');
          if (!$('qlAmt').value && $('qlAmt')) $('qlAmt').focus();
        });
      });
    }
    strip.querySelectorAll('[data-ql-pre]').forEach(b => {
      b.addEventListener('click', () => {
        const p = top[Number(b.dataset.qlPre)];
        if (!p) return;
        $('qlMerch').value = p.merchant;
        if (!$('qlAmt').value) $('qlAmt').value = String(p.amount);
        if ([...$('qlCat').options].some(o => o.value === p.category)) $('qlCat').value = p.category;
        if ([...$('qlTag').options].some(o => o.value === p.eventTag)) $('qlTag').value = p.eventTag;
        if ([...$('qlAcct').options].some(o => o.value === p.paymentMethod)) $('qlAcct').value = p.paymentMethod;
        updateQlSubmitLabel();
        triggerHaptic(8);
        $('qlAmt').focus();
      });
    });
  }
  function updateQlSubmitLabel(){
    const v = Number($('qlAmt').value) || 0;
    const rec = Math.min(Math.max(0, Number($('qlRec') ? $('qlRec').value : 0) || 0), Math.max(0, v));
    const net = Math.max(0, Math.round((v - rec) * 100) / 100);
    if ($('qlSubmitBtn') && !$('qlSubmitBtn').disabled) {
      $('qlSubmitBtn').innerHTML = ic('save') + (v > 0 ? `Log ${esc(inr(v))}` : 'Log to Google Sheet');
    }
    if ($('qlNetImpactRow') && $('qlNetImpactVal')) {
      const showNet = v > 0 && rec > 0;
      $('qlNetImpactRow').style.display = showNet ? 'flex' : 'none';
      if (showNet) $('qlNetImpactVal').textContent = inr(net);
    }
    if (v > 0) setFieldErr('qlAmt', 'qlAmtErr', '');
  }
  $('qlAmt').addEventListener('input', updateQlSubmitLabel);
  if ($('qlRec')) $('qlRec').addEventListener('input', updateQlSubmitLabel);
  if ($('qlMerch')) $('qlMerch').addEventListener('input', () => { if ($('qlMerch').value.trim()) setFieldErr('qlMerch', 'qlMerchErr', ''); });
  $('qlMerch').addEventListener('change', () => {
    const val = $('qlMerch').value.trim().toLowerCase();
    if (!val || !STATE) return;
    const hit = (STATE.transactions || []).find(t => t.merchant && t.merchant.trim().toLowerCase() === val);
    if (!hit) return;
    if ([...$('qlCat').options].some(o => o.value === hit.category)) $('qlCat').value = hit.category;
    if ([...$('qlTag').options].some(o => o.value === hit.eventTag)) $('qlTag').value = hit.eventTag;
    if ([...$('qlAcct').options].some(o => o.value === hit.paymentMethod)) $('qlAcct').value = hit.paymentMethod;
  });

  // Txns: Unreconciled Pill, Bulk Multi-Select Edit & Filtered CSV Export
  $('unrecOnlyPill').addEventListener('click', () => {
    UNREC_ONLY = !UNREC_ONLY;
    $('unrecOnlyPill').classList.toggle('active', UNREC_ONLY);
    TX_LIMIT = 100;
    if (STATE) renderTxns();
  });
  function updateBulkBarUi(){
    if (!$('txBulkBar')) return;
    $('txBulkBar').classList.toggle('show', BULK_MODE);
    if ($('txBulkCount')) $('txBulkCount').textContent = `${BULK_SELECTED.size} selected`;
    if ($('txBulkEditOpenBtn')) {
      const cnt = BULK_SELECTED.size;
      $('txBulkEditOpenBtn').disabled = cnt === 0;
      $('txBulkEditOpenBtn').innerHTML = cnt === 0 ? 'Tick rows to edit' : `${ic('pencil')}Bulk Edit (${cnt})`;
    }
  }
  $('bulkSelectTogglePill').addEventListener('click', () => {
    BULK_MODE = !BULK_MODE;
    if (!BULK_MODE) BULK_SELECTED.clear();
    $('bulkSelectTogglePill').classList.toggle('active', BULK_MODE);
    if (STATE) renderTxns();
  });
  $('txBulkSelectAllBtn').addEventListener('click', () => {
    const boxes = $('txTimeline').querySelectorAll('.bulk-tx-chk');
    const allChecked = boxes.length > 0 && [...boxes].every(b => b.checked);
    boxes.forEach(b => {
      b.checked = !allChecked;
      const rn = Number(b.dataset.bulkRow);
      if (b.checked && BULK_SELECTED.size < 50) BULK_SELECTED.add(rn);
      else BULK_SELECTED.delete(rn);
    });
    updateBulkBarUi();
  });
  $('txBulkEditOpenBtn').addEventListener('click', () => {
    if (!BULK_SELECTED.size) return toast('Select at least 1 transaction first');
    const meta = (STATE && STATE.meta) || {};
    const cats = meta.categories || [];
    const tags = meta.eventTags || [];
    $('bulkEditTitle').textContent = `Bulk Edit (${BULK_SELECTED.size} Selected)`;
    $('bulkEditBody').innerHTML = `
      <p class="sec-sub u21">Leave any field blank to keep existing values unchanged. Fully reversible via 1-Tap Undo.</p>
      <div class="form-grid">
        <div><label>Set Category</label><select id="beCat"><option value="">(Keep unchanged)</option>${cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
        <div><label>Set Event Tag</label><select id="beTag"><option value="">(Keep unchanged)</option>${tags.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></div>
        <div><label>Claim Status</label><select id="beClaim"><option value="">(Keep unchanged)</option><option value="N/A">N/A</option><option value="Unclaimed">Unclaimed</option><option value="Submitted">Submitted</option><option value="Reimbursed">Reimbursed</option></select></div>
        <div><label>Reconciled</label><select id="beRec"><option value="">(Keep unchanged)</option><option value="true">Mark Reconciled</option><option value="false">Mark Unreconciled</option></select></div>
      </div>
      <div class="sheet-sticky-foot"><button type="button" class="btn-primary u5" id="beApplyBtn">${ic('save')}Apply to ${BULK_SELECTED.size} Transaction(s)</button></div>`;
    $('beApplyBtn').addEventListener('click', async () => {
      const b = $('beApplyBtn'); btnRingStart(b, 'Updating…');
      try {
        const tok = getActiveToken();
        const txMap = Object.create(null);
        ((STATE && STATE.transactions) || []).forEach(t => { txMap[t.rowNum] = t; });
        const items = [...BULK_SELECTED].slice(0, 50).map(rn => txMap[rn]).filter(Boolean).map(t => ({ rowNum: t.rowNum, txnId: t.txnId || '', origDate: t.date, origAmount: t.amount }));
        const payload = {
          items,
          category: $('beCat').value,
          eventTag: $('beTag').value,
          claimStatus: $('beClaim').value,
          ...( $('beRec').value !== '' ? { reconciled: $('beRec').value === 'true' } : {} ),
          deviceLabel: getDeviceLabel()
        };
        const res = await callServer('bulkEditFoldTxns', [tok, payload], Object.assign({ action: 'bulk_edit_txns', token: tok }, payload));
        if (res && res.status === 'ok') {
          BULK_SELECTED.clear(); BULK_MODE = false;
          $('bulkSelectTogglePill').classList.remove('active');
          $('bulkEditSheet').classList.remove('show');
          toast(`✅ Updated ${res.updated} transaction(s)!`);
          if (applyServerPatch(res)) scheduleReconcile(); else await refreshLiveData(true);
        } else if (res && res.status === 'unauthorized') {
          await fullSignOut('Session expired. Please unlock again.');
        } else { toast((res && res.message) || 'Bulk edit failed'); b.disabled = false; b.textContent = `Apply to ${BULK_SELECTED.size} Transaction(s)`; }
      } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); b.disabled = false; b.textContent = `Apply to ${BULK_SELECTED.size} Transaction(s)`; }
    });
    $('bulkEditSheet').classList.add('show');
  });
  $('bulkEditClose').addEventListener('click', () => $('bulkEditSheet').classList.remove('show'));
  $('bulkEditSheet').addEventListener('click', e => { if (e.target === $('bulkEditSheet')) $('bulkEditSheet').classList.remove('show'); });

  $('exportTxCsvPill').addEventListener('click', () => {
    const rows = $('txTimeline')._filtered || [];
    if (!rows.length) return toast('No matching transactions to export');
    const hdr = ['Date','Amount','Type','Merchant','Category','EventTag','PaymentMethod','Recovered','ClaimStatus','Reconciled','RefID','Source','Notes'];
    const lines = [hdr.join(','), ...rows.map(t => [
      t.date, t.amount, t.type, t.merchant, t.category, t.eventTag, t.paymentMethod,
      t.recovered || 0, t.claimStatus || 'N/A', t.reconciled ? 'TRUE' : 'FALSE', t.refId || '', t.source || '', t.forexNote || ''
    ].map(csvSafeCell).join(','))];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `WealthOS_Transactions_${fmtLocalISO(new Date())}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast(`📥 Exported ${rows.length} transaction(s) to CSV`);
  });

  // 1-Tap Pay Card Bill Sheet
  function openPayBillSheet(bill){
    if (!bill) return;
    const rem = Math.max(0, (Number(bill.totalDue) || 0) - (Number(bill.paidSoFar) || 0));
    const banks = ((STATE && STATE.accounts) || []).filter(a => !a.archived && /bank account/i.test(a.type || '')).map(a => a.name);
    const payOpts = [...new Set([...banks, 'CRED / Bank Transfer'])];
    $('payBillTitle').textContent = `Pay ${bill.cardName || 'Card'} Bill`;
    $('payBillBody').innerHTML = `
      <div class="ms-box">
        <div class="kv-row"><span class="kv-k">Amount Due</span><span class="kv-v num secret-num">${inr(rem)}</span></div>
        <div class="kv-row"><span class="kv-k">Due Date</span><span class="kv-v">${esc(bill.dueDate || '')}</span></div>
      </div>
      <div class="form-grid">
        <div class="full"><label>Paid From Bank Account</label><select id="pbBankSel">${payOpts.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}</select></div>
      </div>
      <label class="chk-line"><input type="checkbox" id="pbLogTrfChk" checked> Also log CreditCardBill Transfer in Transactions</label>
      <button type="button" class="btn-primary" id="pbConfirmBtn" style="margin-top:14px;background:var(--green);">${ic('checkCircle')}Confirm Paid (${inr(rem)})</button>`;
    $('pbConfirmBtn').addEventListener('click', async () => {
      const b = $('pbConfirmBtn'); btnRingStart(b, 'Recording…');
      try {
        const tok = getActiveToken();
        const payload = {
          rowNum: bill.rowNum, cardName: bill.cardName, dueDate: bill.dueDate,
          amount: rem, paymentMethod: $('pbBankSel').value, logTransfer: $('pbLogTrfChk').checked,
          deviceLabel: getDeviceLabel()
        };
        const res = await callServer('markFoldBillPaid', [tok, payload], Object.assign({ action: 'mark_bill_paid', token: tok }, payload));
        if (res && res.status === 'ok') {
          await btnRingSuccess(b, 'Paid');
          launchArcDot(b, document.querySelector('#bottomNav [data-tab="txns"]') || document.querySelector('[data-tab="txns"]'));
          $('payBillSheet').classList.remove('show');
          toast(`✅ ${bill.cardName} marked Paid!`, undoOpt(res));
          if (applyServerPatch(res)) scheduleReconcile(); else await refreshLiveData(true);
        } else if (res && res.status === 'unauthorized') {
          await fullSignOut('Session expired. Please unlock again.');
        } else { toast((res && res.message) || 'Could not mark paid'); b.disabled = false; b.textContent = `Confirm Paid (${inr(rem)})`; }
      } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); b.disabled = false; b.textContent = `Confirm Paid (${inr(rem)})`; }
    });
    $('payBillSheet').classList.add('show');
  }
  $('payBillClose').addEventListener('click', () => $('payBillSheet').classList.remove('show'));
  $('payBillSheet').addEventListener('click', e => { if (e.target === $('payBillSheet')) $('payBillSheet').classList.remove('show'); });

  // Bank Balances & Calibration Drawer
  function openBalancesSheet(){
    const banks = ((STATE && STATE.accounts) || []).filter(a => !a.archived && /bank account/i.test(a.type || ''));
    $('balancesSheetBody').innerHTML = `
      <p class="sec-sub u17">Update any bank balance directly if an SMS was missed.</p>
      ${banks.map((a, idx) => `
        <div class="ms-box u14">
          <div class="u15">
            <div class="u29">${renderIconBadge({ name: a.name, fallbackIcon: 'bank', fallbackCls: 'ib-blue', size: 'sm' })}<div class="u3"><div class="li-title">${esc(a.name)}</div><div class="li-meta">Last updated: ${esc(a.lastUpdated || '—')}</div></div></div>
            <div class="li-amt num secret-num pos">${a.balance !== null ? inr(a.balance) : '—'}</div>
          </div>
          <div class="inline-edit">
            <span class="sec-sub">Actual Bal (₹):</span>
            <input type="number" step="0.01" min="0" data-cal-inp="${idx}" value="${a.balance !== null ? a.balance : ''}">
            <button type="button" class="btn-sm" data-cal-save="${idx}">Save</button>
          </div>
        </div>`).join('') || emptyState('info', "No active bank accounts found", "Bank accounts appear automatically after your first SMS or email alert.")}`;
    $('balancesSheetBody').querySelectorAll('[data-cal-save]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.calSave);
        const acc = banks[idx];
        const inp = $('balancesSheetBody').querySelector(`[data-cal-inp="${idx}"]`);
        const val = Number(inp ? inp.value : NaN);
        if (!isFinite(val) || val < 0) return toast('Enter a valid non-negative balance');
        btn.disabled = true; btn.textContent = 'Saving…';
        try {
          const tok = getActiveToken();
          const payload = { accountName: acc.name, balance: val, deviceLabel: getDeviceLabel() };
          const res = await callServer('calibrateFoldAccountBalance', [tok, payload], Object.assign({ action: 'calibrate_account_bal', token: tok }, payload));
          if (res && res.status === 'ok') {
            toast(`🏦 ${acc.name} calibrated to ${inr(val)}!`);
            await refreshLiveData(true);
            openBalancesSheet();
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else { toast((res && res.message) || 'Calibration failed'); btn.disabled = false; btn.textContent = 'Save'; }
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); btn.disabled = false; btn.textContent = 'Save'; }
      });
    });
    $('balancesSheet').classList.add('show');
  }
  $('openBalancesBtn').addEventListener('click', e => { e.stopPropagation(); openBalancesSheet(); });
  $('balancesClose').addEventListener('click', () => $('balancesSheet').classList.remove('show'));
  $('balancesSheet').addEventListener('click', e => { if (e.target === $('balancesSheet')) $('balancesSheet').classList.remove('show'); });

  // Fixed Household Outflows Editor (inside Cashflow Sheet)
  function openFixedBillsEditor(){
    const bills = JSON.parse(JSON.stringify((STATE && STATE.fixedBills) || []));
    const draw = () => {
      $('cashflowBody').innerHTML = `
        <div class="sec-head u2">
          <h3 class="sec-title">${ic('gear')}Fixed Household Outflows</h3>
          <button type="button" class="link-btn" id="fbBackBtn">${ic('chevL')}Back to Timeline</button>
        </div>
        <p class="sec-sub u17">Add recurring non-card bills (Society Maintenance, Staff, Broadband). Saved to your Config tab & included in 30-Day Cashflow.</p>
        ${bills.map((b, i) => `
          <div class="ms-box" style="padding:10px 12px;">
            <div style="display:flex;gap:6px;margin-bottom:6px;">
              <input data-fb-f="name" data-fb-i="${i}" value="${esc(b.name)}" placeholder="Bill name (e.g. Society Maint)" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:13px;font-weight:700;">
              <button type="button" class="icon-btn" data-fb-del="${i}" style="height:30px;min-width:30px;color:var(--red);">${ic('x')}</button>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:6px;margin-top:0;">
              <div><label>Day of Month (1-31)</label><input type="number" min="1" max="31" data-fb-f="dayOfMonth" data-fb-i="${i}" value="${Number(b.dayOfMonth || 5)}"></div>
              <div><label>Monthly Amount (₹)</label><input type="number" min="1" data-fb-f="amount" data-fb-i="${i}" value="${Number(b.amount || 0)}"></div>
            </div>
          </div>`).join('') || '<div class="sec-sub u7">No fixed household bills configured yet.</div>'}
        <button type="button" class="btn-outline" id="fbAddBtn">+ Add Fixed Bill</button>
        <div class="sheet-sticky-foot"><button type="button" class="btn-primary u5" id="fbSaveBtn">${ic('save')}Save Fixed Bills to Config</button></div>`;
      $('fbBackBtn').addEventListener('click', openCashflowSheet);
      $('cashflowBody').querySelectorAll('[data-fb-f]').forEach(inp => {
        inp.addEventListener('input', () => {
          const i = Number(inp.dataset.fbI), f = inp.dataset.fbF;
          bills[i][f] = f === 'name' ? inp.value : (Number(inp.value) || 0);
        });
      });
      $('cashflowBody').querySelectorAll('[data-fb-del]').forEach(btn => {
        btn.addEventListener('click', () => { bills.splice(Number(btn.dataset.fbDel), 1); draw(); });
      });
      $('fbAddBtn').addEventListener('click', () => {
        if (bills.length >= 25) return toast('Max 25 fixed bills');
        bills.push({ name: 'Society Maintenance', dayOfMonth: 5, amount: 5000, active: true });
        draw();
      });
      $('fbSaveBtn').addEventListener('click', async () => {
        const b = $('fbSaveBtn'); btnRingStart(b, 'Saving…');
        try {
          const tok = getActiveToken();
          const res = await callServer('saveFoldFixedBills', [tok, { bills, deviceLabel: getDeviceLabel() }], { action: 'save_fixed_bills', token: tok, bills });
          if (res && res.status === 'ok') {
            STATE.fixedBills = res.fixedBills; bumpStateRev();
            await btnRingSuccess(b, 'Saved');
            toast('✅ Fixed bills saved to Config!');
            await refreshLiveData(true);
            openCashflowSheet();
          } else if (res && res.status === 'unauthorized') {
            await fullSignOut('Session expired. Please unlock again.');
          } else { toast((res && res.message) || 'Save failed'); b.disabled = false; b.innerHTML = ic('save') + 'Save Fixed Bills to Config'; }
        } catch (err) { toast(humanErrorMsg(err), { kind: 'err' }); b.disabled = false; b.innerHTML = ic('save') + 'Save Fixed Bills to Config'; }
      });
    };
    draw();
  }

  // Offline Outbox Inspector Modal
  async function openOutboxSheet(){
    const rawList = await VaultDB.loadOutboxEntries();
    const decoded = [];
    for (let i = 0; i < rawList.length; i++) {
      const it = await decodeOutboxEntry(rawList[i]);
      decoded.push({ id: rawList[i].id, label: (it && it !== 'LOCKED' && it.label) || (it === 'LOCKED' ? 'Sealed — unlock with Face ID to view' : rawList[i].id), fnName: (it && it.fnName) || 'Queued Write', queuedAt: rawList[i].queuedAt || Date.now(), corrupt: !it });
    }
    $('outboxSheetBody').innerHTML = `
      ${decoded.length ? `<button type="button" class="btn-primary u7" id="obSyncAllBtn">${ic('cloud')}Sync All ${decoded.length} Queued Item(s)</button>` : ''}
      ${decoded.map(d => `
        <div class="ms-box u14">
          <div class="u15">
            <span class="li-title">${esc(d.label)}</span>
            <span class="badge ${d.corrupt ? 'b-red' : 'b-amber'}">${d.corrupt ? 'Corrupt' : 'Pending'}</span>
          </div>
          <div class="li-meta u33">${esc(d.fnName)} • Queued ${new Date(d.queuedAt).toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' })}</div>
          <div style="display:flex;gap:6px;margin-top:8px;">
            <button type="button" class="btn-sm" style="background:var(--red);" data-ob-del="${esc(d.id)}">${ic('x')}Discard</button>
          </div>
        </div>`).join('') || emptyState('checkCircle', "Everything is synced", "Changes you make offline wait here until you are back online.")}`;
    if ($('obSyncAllBtn')) {
      $('obSyncAllBtn').addEventListener('click', async () => {
        btnRingStart($('obSyncAllBtn'), 'Syncing…');
        await flushOfflineOutbox(false);
        await openOutboxSheet();
      });
    }
    $('outboxSheetBody').querySelectorAll('[data-ob-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await VaultDB.deleteOutboxEntry(btn.dataset.obDel);
        await updateOutboxBadge();
        toast('Queued item discarded');
        await openOutboxSheet();
      });
    });
    $('outboxSheet').classList.add('show');
  }
  $('outboxClose').addEventListener('click', () => $('outboxSheet').classList.remove('show'));
  $('outboxSheet').addEventListener('click', e => { if (e.target === $('outboxSheet')) $('outboxSheet').classList.remove('show'); });

  // ==================== v7.2 FINTECH MOTION, ADAPTIVE AMBIENT, GESTURES & STICKY PILL ====================
  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAST_NUM_MAP = new WeakMap();

  // v8.8: one search entry point at a time — the floating search button shows only when the inline bar is off-screen
  (function initSearchFabVisibility(){
    const shell = $('txSearchShell'), fab = $('txBottomSearchBtn');
    if (!shell || !fab || !window.IntersectionObserver) return;
    new IntersectionObserver(entries => {
      entries.forEach(en => document.body.classList.toggle('tx-inline-search-visible', en.isIntersecting));
    }, { rootMargin: '-60px 0px 0px 0px' }).observe(shell);
  })();

  // ==================== v8.5 HIGH-CRAFT MOTION PRIMITIVES ====================
  const ODO_TEXT_MAP = new WeakMap();
  const ODO_DIGITS_HTML = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span>';

  function renderOdometer(el, nextText){
    if (!el) return;
    const str = String(nextText || '');
    const prevStr = ODO_TEXT_MAP.get(el) || '';
    ODO_TEXT_MAP.set(el, str);
    el.dataset.odoVal = str;
    if (REDUCED_MOTION || !prevStr || prevStr === str || document.body.classList.contains('blur-mode')) {
      el.textContent = str;
      return;
    }
    const frag = document.createDocumentFragment();
    const wrap = document.createElement('span');
    wrap.className = 'odo-wrap';
    wrap.setAttribute('role', 'img'); // v8.8: aria-label is ignored on plain spans — the role makes VoiceOver read the value
    wrap.setAttribute('aria-label', str);
    const prevDigits = prevStr.replace(/[^0-9]/g, '');
    const nextDigits = str.replace(/[^0-9]/g, '');
    const padOffset = nextDigits.length - prevDigits.length;
    let dIdx = 0;
    const targets = [];
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch >= '0' && ch <= '9') {
        const nextD = Number(ch);
        const pPos = dIdx - padOffset;
        const startD = (pPos >= 0 && pPos < prevDigits.length) ? Number(prevDigits[pPos]) : 0;
        dIdx++;
        const col = document.createElement('span');
        col.className = 'odo-col';
        col.setAttribute('aria-hidden', 'true');
        const strip = document.createElement('span');
        strip.className = 'odo-strip';
        strip.innerHTML = ODO_DIGITS_HTML;
        strip.style.transform = `translate3d(0,${-startD * 1.15}em,0)`;
        col.appendChild(strip);
        wrap.appendChild(col);
        targets.push({ strip, nextD });
      } else {
        const st = document.createElement('span');
        st.className = 'odo-static';
        st.setAttribute('aria-hidden', 'true');
        st.textContent = ch;
        wrap.appendChild(st);
      }
    }
    frag.appendChild(wrap);
    el.textContent = '';
    el.appendChild(frag);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        targets.forEach(t => { t.strip.style.transform = `translate3d(0,${-t.nextD * 1.15}em,0)`; });
      });
    });
  }

  function animateMetricValue(el, targetNum, formatter, suffix){
    if (!el) return;
    const end = Number(targetNum) || 0;
    const sfx = suffix || '';
    const formatted = formatter(end) + sfx;
    LAST_NUM_MAP.set(el, end);
    renderOdometer(el, formatted);
  }

  function triggerSquash(el){
    if (!el || REDUCED_MOTION) return;
    el.classList.remove('sq-bounce');
    void el.offsetWidth;
    el.classList.add('sq-bounce');
  }

  function pulseFade(el){
    if (!el || REDUCED_MOTION) return;
    el.classList.remove('tm-enter-next', 'tm-enter-prev', 'tm-enter-fade');
    void el.offsetWidth;
    el.classList.add('tm-enter-fade');
  }

  function morphText(el, nextText, dir){
    if (!el) return;
    if (el.querySelector && el.querySelector('.odo-wrap')) { pulseFade(el); return; }
    const str = String(nextText == null ? '' : nextText);
    const prev = el.textContent;
    if (prev === str) return;
    el.textContent = str;
    if (REDUCED_MOTION) return;
    const cls = dir > 0 ? 'tm-enter-next' : (dir < 0 ? 'tm-enter-prev' : 'tm-enter-fade');
    el.classList.remove('tm-enter-next', 'tm-enter-prev', 'tm-enter-fade');
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function applyStagger(rootEl, selector, maxItems){
    if (!rootEl || REDUCED_MOTION) return;
    const nodes = rootEl.querySelectorAll(selector);
    const cap = Math.min(nodes.length, maxItems || 8);
    for (let i = 0; i < cap; i++) {
      nodes[i].style.setProperty('--st-i', String(i));
      nodes[i].classList.remove('stagger-item');
      void nodes[i].offsetWidth;
      nodes[i].classList.add('stagger-item');
    }
  }

  function swapIconSvg(btn, svgMarkup){
    if (!btn) return;
    btn.innerHTML = svgMarkup;
    if (REDUCED_MOTION) return;
    const svg = btn.querySelector('svg');
    if (svg) {
      svg.classList.remove('ic-swap-pop');
      void svg.offsetWidth;
      svg.classList.add('ic-swap-pop');
    }
  }

  function launchArcDot(fromEl, toEl){
    if (REDUCED_MOTION || !fromEl || !toEl) return;
    try {
      const fr = fromEl.getBoundingClientRect();
      const tr = toEl.getBoundingClientRect();
      if (!fr.width || !tr.width) return;
      const sx = fr.left + fr.width / 2, sy = fr.top + fr.height / 2;
      const ex = tr.left + tr.width / 2, ey = tr.top + tr.height / 2;
      const dx = ex - sx, dy = ey - sy;
      const ox = document.createElement('div');
      ox.className = 'arc-dot-x';
      ox.style.transform = `translate3d(${sx}px,${sy}px,0)`;
      const oy = document.createElement('div');
      oy.className = 'arc-dot-y';
      oy.style.transform = 'translate3d(-50%,-50%,0) scale(1)';
      ox.appendChild(oy);
      document.body.appendChild(ox);
      requestAnimationFrame(() => {
        ox.style.transform = `translate3d(${sx + dx}px,${sy}px,0)`;
        oy.style.transform = `translate3d(-50%,calc(-50% + ${dy}px),0) scale(.55)`;
        oy.style.opacity = '0.25';
      });
      setTimeout(() => {
        ox.remove();
        toEl.classList.remove('nav-tab-pulse');
        void toEl.offsetWidth;
        toEl.classList.add('nav-tab-pulse');
      }, 470);
    } catch (_) {}
  }

  function genieDismiss(cardEl, onDone){
    if (!cardEl || REDUCED_MOTION) { if (onDone) onDone(); return; }
    cardEl.classList.add('genie-out');
    setTimeout(() => { if (onDone) onDone(); }, 240);
  }

  const RTC_SVG_HTML = '<svg class="rtc-svg" viewBox="0 0 24 24" aria-hidden="true"><circle class="rtc-track" cx="12" cy="12" r="9"/><circle class="rtc-arc" cx="12" cy="12" r="9"/><circle class="rtc-fill" cx="12" cy="12" r="10"/><path class="rtc-tick" d="M7.5 12.5l3 3 6-6.5"/></svg>';
  function btnRingStart(btn, label){
    if (!btn) return;
    btn.disabled = true;
    btn.innerHTML = RTC_SVG_HTML + `<span>${esc(label || 'Saving…')}</span>`;
  }
  function btnRingSuccess(btn, label){
    if (!btn) return Promise.resolve();
    const svg = btn.querySelector('.rtc-svg');
    if (svg) svg.classList.add('done');
    const sp = btn.querySelector('span');
    if (sp && label) sp.textContent = label;
    if (btn.offsetParent === null) return Promise.resolve();
    return new Promise(ok => setTimeout(ok, REDUCED_MOTION ? 40 : 380));
  }

  function openTxSearchBar(focusIt){
    const sh = $('txSearchShell');
    if (!sh) return;
    sh.classList.add('expanded');
    if ($('txSearchToggleBtn')) $('txSearchToggleBtn').setAttribute('aria-expanded', 'true');
    if (focusIt && $('txSearch')) setTimeout(() => $('txSearch').focus(), 60);
  }
  function collapseTxSearchBarIfEmpty(){
    const sh = $('txSearchShell');
    if (!sh || ($('txSearch') && $('txSearch').value.trim())) return;
    sh.classList.remove('expanded');
    if ($('txSearchToggleBtn')) $('txSearchToggleBtn').setAttribute('aria-expanded', 'false');
  }
  if ($('txSearchToggleBtn')) {
    $('txSearchToggleBtn').addEventListener('click', () => {
      const sh = $('txSearchShell');
      if (sh && sh.classList.contains('expanded') && !($('txSearch') && $('txSearch').value.trim())) collapseTxSearchBarIfEmpty();
      else openTxSearchBar(true);
    });
  }
  if ($('txSearchHint')) $('txSearchHint').addEventListener('click', () => openTxSearchBar(true));
  if ($('txSearch')) {
    $('txSearch').addEventListener('focus', () => openTxSearchBar(false));
    $('txSearch').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('txSearch')) collapseTxSearchBarIfEmpty(); }, 180));
  }
  if ($('txSearchClear')) {
    $('txSearchClear').addEventListener('click', () => setTimeout(collapseTxSearchBarIfEmpty, 40));
  }

  function makeAreaGradient(canvasEl, rgbaTop, rgbaBot){
    try {
      const ctx = canvasEl && canvasEl.getContext('2d');
      if (!ctx) return rgbaTop;
      const h = (canvasEl.parentElement && canvasEl.parentElement.clientHeight) || 200;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, rgbaTop);
      g.addColorStop(1, rgbaBot);
      return g;
    } catch (_) { return rgbaTop; }
  }

  function updateAmbientAndSticky(){
    if (!STATE) return;
    const root = document.documentElement;
    const pill = $('stickySummaryPill');
    const lbl = $('stickyPillLbl');
    const val = $('stickyPillVal');
    if (ACTIVE_TAB === 'wealth') {
      root.setAttribute('data-pace', 'wealth');
      const s = STATE.summary || {};
      const incHome = $('homeEquityToggle') && $('homeEquityToggle').checked;
      const nw = (s.grossAssets || 0) + (incHome ? HOME_EQUITY_EST : 0) - (s.totalLiabilities || 0);
      if (lbl) lbl.textContent = 'Net Worth';
      if (val) val.textContent = inrShort(nw);
    } else {
      const m = getMonthStats(SELECTED_YM);
      const pct = m.totalBudget > 0 ? Math.round((m.netLiving / m.totalBudget) * 100) : 0;
      const mood = m.totalBudget <= 0 ? 'good' : (pct > 100 ? 'over' : (pct >= 80 ? 'warn' : 'good'));
      root.setAttribute('data-pace', mood);
      if (lbl) lbl.textContent = fmtMonthPretty(SELECTED_YM);
      if (val) val.textContent = inrShort(m.netLiving);
    }
    const heroEl = ACTIVE_TAB === 'wealth' ? $('wealthHeroCard') : (ACTIVE_TAB === 'month' ? $('monthHeroCard') : null);
    const tb = document.querySelector('.topbar');
    if (heroEl && pill) {
      const rect = heroEl.getBoundingClientRect();
      const show = rect.bottom < 72;
      pill.classList.toggle('show', show);
      if (tb) tb.classList.toggle('scrolled', show);
    } else if (pill) {
      pill.classList.remove('show');
      if (tb) tb.classList.remove('scrolled', false);
    }
  }
  window.addEventListener('scroll', () => { if (STATE) updateAmbientAndSticky(); }, { passive: true });
  if ($('stickySummaryPill')) {
    $('stickySummaryPill').addEventListener('click', () => {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
    });
  }

  // One-Thumb Hero Swipe Left/Right to Switch Months
  (function initHeroSwipe(){
    const hero = $('monthHeroCard');
    if (!hero) return;
    let sx = 0, sy = 0, tracking = false;
    hero.addEventListener('touchstart', e => {
      if (!e.touches || e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 52 || Math.abs(dy) > 42 || !STATE) return;
      const idx = AVAILABLE_YMS.indexOf(SELECTED_YM);
      if (dx < 0 && idx >= 0 && idx < AVAILABLE_YMS.length - 1) {
        SELECTED_YM = AVAILABLE_YMS[idx + 1];
        hero.classList.remove('swipe-l', 'swipe-r'); void hero.offsetWidth; hero.classList.add('swipe-l');
        renderThisMonth();
      } else if (dx > 0 && idx > 0) {
        SELECTED_YM = AVAILABLE_YMS[idx - 1];
        hero.classList.remove('swipe-l', 'swipe-r'); void hero.offsetWidth; hero.classList.add('swipe-r');
        renderThisMonth();
      }
    }, { passive: true });
  })();

  // One-Thumb Swipe-Down-to-Dismiss on ALL 15 Bottom Sheets
  (function initSheetSwipeDismiss(){
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      const sheet = bd.querySelector('.modal-sheet');
      if (!sheet) return;
      let startX = 0, startY = 0, dy = 0, active = false;
      sheet.addEventListener('touchstart', e => {
        if (!e.touches || e.touches.length !== 1) return;
        if (e.target.closest('.swipe-wrap')) return;
        const tx0 = e.touches[0].clientX, ty0 = e.touches[0].clientY;
        const isEdgeBack = tx0 <= 28;
        const onHandle = Boolean(e.target.closest('.sheet-handle, .sec-head'));
        if (!isEdgeBack && !onHandle && e.target.closest('.ai-chat-log, .ai-chip-rail, .ai-starter-grid, .ai-composer, textarea, input')) return;
        if (!isEdgeBack && !onHandle && sheet.scrollTop > 2) return;
        startX = tx0; startY = ty0; dy = 0; active = isEdgeBack ? 'edge' : 'down';
        sheet.classList.add('dragging');
      }, { passive: true });
      sheet.addEventListener('touchmove', e => {
        if (!active || !e.touches || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const cur = e.touches[0].clientY - startY;
        if (active === 'edge') {
          if (dx > 0 && dx > Math.abs(cur) * 1.15) {
            dy = dx;
            sheet.style.transform = `translate3d(${Math.min(280, dx)}px,0,0)`;
            sheet.style.opacity = String(Math.max(0.55, 1 - dx / 420));
          } else if (cur > 8 && Math.abs(dx) < cur) {
            active = 'down';
          }
          return;
        }
        if (Math.abs(dx) > Math.abs(cur) * 1.1 && dy === 0) { active = false; sheet.classList.remove('dragging'); return; }
        if (cur > 0 && sheet.scrollTop <= 2) {
          dy = cur;
          sheet.style.transform = `translate3d(0,${Math.min(240, dy)}px,0)`;
          sheet.style.opacity = String(Math.max(0.55, 1 - dy / 420));
        } else {
          dy = 0;
          sheet.style.transform = '';
          sheet.style.opacity = '';
        }
      }, { passive: true });
      const endDrag = () => {
        if (!active) return;
        const mode = active;
        active = false;
        sheet.classList.remove('dragging');
        if ((mode === 'edge' && dy > 85) || (mode === 'down' && dy > 90)) {
          bd.classList.remove('show');
        }
        sheet.style.transform = '';
        sheet.style.opacity = '';
        dy = 0;
      };
      sheet.addEventListener('touchend', endDrag, { passive: true });
      sheet.addEventListener('touchcancel', endDrag, { passive: true });
    });
  })();

  function getCardMetalClass(card){
    const s = `${(card && card.variant) || ''} ${(card && card.name) || ''}`.toLowerCase();
    if (/marriott|bonvoy/.test(s)) return 'metal-marriott';
    if (/swiggy/.test(s)) return 'metal-swiggy';
    if (/amazon/.test(s)) return 'metal-amazon';
    if (/amex|american express/.test(s)) return 'metal-amex';
    if (/hdfc|diners/.test(s)) return 'metal-hdfc';
    if (/sbi|bpcl/.test(s)) return 'metal-sbi';
    if (/icici|mmt|makemytrip/.test(s)) return 'metal-icici';
    if (/axis/.test(s)) return 'metal-axis';
    return 'metal-obsidian';
  }

  // ==================== v7.3 TIER 1 & TIER 2 FRONTEND MODULES ====================

  // --- TIER 1.1: DAILY SPEND HEATMAP CALENDAR ---
  function renderSpendHeatmap(m){
    const grid = $('heatmapGrid');
    if (!grid || !m) return;
    const y = Number(m.ym.slice(0, 4)), mo = Number(m.ym.slice(5, 7));
    const days = m.daysInMonth || 30;
    const firstDow = (new Date(y, mo - 1, 1).getDay() + 6) % 7; // Mon=0 .. Sun=6
    const daily = new Array(days + 1).fill(0);
    const dailyInv = new Array(days + 1).fill(0);
    let monthInvTotal = 0;
    m.living.forEach(t => {
      const d = Number(String(t.date || '').slice(8, 10));
      if (d >= 1 && d <= days) daily[d] += effAmt(t);
    });
    (m.inMonth || []).forEach(t => {
      if (t.type !== 'Investment') return;
      const d = Number(String(t.date || '').slice(8, 10));
      const a = Math.abs(Number(t.amount) || 0);
      if (d >= 1 && d <= days && a > 0) { dailyInv[d] += a; monthInvTotal += a; }
    });
    const avgDayBudget = Math.max(100, m.totalBudget > 0 ? (m.totalBudget / days) : (Math.max(0, m.netLiving) / Math.max(1, m.curDay || days)));
    const stopD = m.isCurrentMonth ? Math.min(days, Math.max(1, m.curDay || 1)) : days;
    let zeroDays = 0, wkndSum = 0, wkndCnt = 0, wkdySum = 0, wkdyCnt = 0, peakDay = 1, peakAmt = 0;
    const fmtCompact = v => { const a = Math.abs(v); return a >= 100000 ? (a / 100000).toFixed(1) + 'L' : (a >= 1000 ? Math.round(a / 1000) + 'k' : String(Math.round(a))); };

    let cells = '';
    for (let b = 0; b < firstDow; b++) cells += '<div class="hm-day empty"></div>';
    for (let d = 1; d <= days; d++) {
      const amt = Math.round(daily[d]);
      const invAmt = Math.round(dailyInv[d]);
      const isFuture = m.isCurrentMonth && d > stopD;
      let cls = '';
      if (!isFuture) {
        const dow = (firstDow + d - 1) % 7;
        if (dow >= 5) { wkndSum += amt; wkndCnt++; } else { wkdySum += amt; wkdyCnt++; }
        if (amt <= 0) { zeroDays++; cls = invAmt > 0 ? 'hm-inv' : 'hm-0'; }
        else if (amt < avgDayBudget) cls = 'hm-1';
        else if (amt < avgDayBudget * 2) cls = 'hm-2';
        else cls = 'hm-3';
        if (amt > peakAmt) { peakAmt = amt; peakDay = d; }
      } else if (invAmt > 0) {
        cls = 'hm-inv';
      }
      const iso = `${m.ym}-${String(d).padStart(2, '0')}`;
      const shortA = (amt <= 0 && invAmt > 0) ? fmtCompact(invAmt) : (amt < 0 ? ('−' + fmtCompact(amt)) : (amt > 0 ? fmtCompact(amt) : (isFuture ? '' : '0')));
      const invDot = invAmt > 0 ? '<span class="hm-inv-dot" aria-hidden="true"></span>' : '';
      const tip = invAmt > 0 ? `${iso}: Spend ${inr(amt)} • Invested ${inr(invAmt)}` : `${iso}: ${inr(amt)}`;
      cells += `<div class="hm-day ${cls}" data-hm-date="${iso}" title="${tip}" style="${isFuture && invAmt <= 0 ? 'opacity:.35;' : ''}">
        ${invDot}
        <span class="hm-dnum">${d}</span>
        <span class="hm-damt num secret-num">${shortA}</span>
      </div>`;
    }
    grid.innerHTML = cells;
    $('heatmapZeroBadge').textContent = `${zeroDays} zero-spend day${zeroDays === 1 ? '' : 's'}`;
    const wkndAvg = wkndCnt ? Math.round(wkndSum / wkndCnt) : 0;
    const wkdyAvg = wkdyCnt ? Math.round(wkdySum / wkdyCnt) : 0;
    $('heatmapRhythmSub').innerHTML = `Wkdy <strong class="num secret-num">${inr(wkdyAvg)}/d</strong> • Wknd <strong class="num secret-num">${inr(wkndAvg)}/d</strong>${peakAmt > 0 ? ` • Peak D${peakDay}` : ''}${monthInvTotal > 0 ? ` • Inv <strong class="num secret-num" style="color:var(--purple);">${inrShort(monthInvTotal)}</strong>` : ''}`;
    grid.querySelectorAll('[data-hm-date]').forEach(el => {
      el.addEventListener('click', () => {
        DATE_RANGE = 'custom';
        $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.range === 'custom'));
        $('customRangeBar').classList.add('show');
        $('customStart').value = el.dataset.hmDate;
        $('customEnd').value = el.dataset.hmDate;
        $('txSearch').value = ''; $('txSearchClear').classList.remove('show'); collapseTxSearchBarIfEmpty();
        $('txType').value = ''; $('txCat').value = ''; $('txAcct').value = ''; FILTER_TAG = '';
        setTab('txns');
      });
    });
  }

  // --- TIER 1.2: CASHFLOW SANKEY DIAGRAM (PURE INLINE SVG) ---
  function renderCashflowSankey(){
    const wrap = $('sankeySvgWrap');
    if (!wrap || !STATE) return;
    const txns = STATE.transactions || [];
    const targetYMs = SANKEY_PERIOD === 'month' ? new Set([SELECTED_YM])
      : (SANKEY_PERIOD === '3m' ? new Set(AVAILABLE_YMS.slice(-3)) : null);

    let income = 0, tax = 0, loans = 0, baseline = 0, events = 0, invest = 0;
    txns.forEach(t => {
      if (!t.date) return;
      if (targetYMs && !targetYMs.has(t.date.slice(0, 7))) return;
      const a = Math.abs(Number(t.amount) || 0);
      if (t.type === 'Income') income += a;
      else if (t.type === 'Tax') tax += a;
      else if (t.type === 'Investment') invest += a;
      else if (t.type === 'Expense' || t.type === 'Refund') {
        const net = effAmt(t);
        if (t.category === 'Loans') loans += net;
        else if (t.eventTag === 'Baseline') baseline += net;
        else events += net;
      }
    });
    const outflows = Math.max(0, tax) + Math.max(0, loans) + Math.max(0, baseline) + Math.max(0, events) + Math.max(0, invest);
    const totalLeft = Math.max(income, outflows);
    const surplus = Math.max(0, income - outflows);
    if (totalLeft <= 0) {
      wrap.innerHTML = '<div class="chart-fallback">No cashflow data in this window.</div>';
      return;
    }

    const buckets = [
      { label: 'Investments', val: Math.max(0, invest), col: '#059669' },
      { label: 'Net Surplus', val: surplus, col: '#10B981' },
      { label: 'Baseline Living', val: Math.max(0, baseline), col: '#2563EB' },
      { label: 'Loan EMIs', val: Math.max(0, loans), col: '#4F46E5' },
      { label: 'Life Events', val: Math.max(0, events), col: '#D97706' },
      { label: 'Taxes', val: Math.max(0, tax), col: '#64748B' }
    ].filter(b => b.val > 0);

    const W = 540, H = Math.max(210, buckets.length * 42 + 24);
    const padY = 14, gap = 10, usableH = H - padY * 2 - gap * Math.max(0, buckets.length - 1);
    const xL = 10, wNode = 14, xR = 355;
    const sumB = buckets.reduce((a, b) => a + b.val, 0) || 1;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const txtMain = dark ? '#F1F5F9' : '#0F172A';
    const txtMute = dark ? '#94A3B8' : '#64748B';

    let yL = padY, yR = padY;
    const paths = [];
    const rightNodes = [];
    buckets.forEach(b => {
      const pct = Math.round((b.val / sumB) * 100);
      const bh = Math.max(16, (b.val / sumB) * usableH);
      const lh = Math.max(6, (b.val / sumB) * (H - padY * 2));
      const yL1 = yL, yL2 = yL + lh;
      const yR1 = yR, yR2 = yR + bh;
      const mx = (xL + wNode + xR) / 2;
      const dPath = `M ${xL + wNode} ${yL1} C ${mx} ${yL1}, ${mx} ${yR1}, ${xR} ${yR1} L ${xR} ${yR2} C ${mx} ${yR2}, ${mx} ${yL2}, ${xL + wNode} ${yL2} Z`;
      paths.push(`<path d="${dPath}" fill="${b.col}" fill-opacity="0.28" stroke="${b.col}" stroke-opacity="0.48" stroke-width="0.8"/>`);
      rightNodes.push(`
        <rect x="${xR}" y="${yR1}" width="${wNode}" height="${bh}" rx="4" fill="${b.col}"/>
        <text x="${xR + wNode + 8}" y="${yR1 + bh / 2 - 2}" fill="${txtMain}" font-size="11.5" font-weight="800">${esc(b.label)}</text>
        <text x="${xR + wNode + 8}" y="${yR1 + bh / 2 + 12}" fill="${txtMute}" font-size="10.5" font-weight="700" class="secret-num">${esc(inrShort(b.val))} (${pct}%)</text>`);
      yL += lh;
      yR += bh + gap;
    });

    const finalH = Math.max(H, Math.ceil(yR - gap + padY));
    const leftLbl = income >= outflows ? 'Total Inflows' : 'Total Outflows';
    wrap.innerHTML = `<svg class="sankey-svg" viewBox="0 0 ${W} ${finalH}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${xL}" y="${padY}" width="${wNode}" height="${Math.max(20, finalH - padY * 2)}" rx="5" fill="#1D4ED8"/>
      <text x="${xL + wNode + 10}" y="${padY + 14}" fill="${txtMain}" font-size="12" font-weight="800">${leftLbl}</text>
      <text x="${xL + wNode + 10}" y="${padY + 30}" fill="${txtMute}" font-size="11.5" font-weight="700" class="secret-num">${esc(inrShort(totalLeft))}</text>
      ${paths.join('')}
      ${rightNodes.join('')}
    </svg>`;
  }
  $('sankeyPeriodBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-sk-p]'); if (!b) return;
    SANKEY_PERIOD = b.dataset.skP;
    $('sankeyPeriodBtns').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    renderCashflowSankey();
  });

  // --- TIER 1.3: MONTHLY & ANNUAL WEALTH WRAPPED STORY DECK ---
  function buildWrappedSlides(){
    const txns = (STATE && STATE.transactions) || [];
    const s = (STATE && STATE.summary) || {};
    const yr = String(SELECTED_YM || fmtLocalISO(new Date())).slice(0, 4);
    const label = WRAPPED_SCOPE === 'year' ? `Year ${yr}` : fmtMonthPretty(SELECTED_YM);
    const scoped = txns.filter(t => t.date && (WRAPPED_SCOPE === 'year' ? t.date.startsWith(yr) : t.date.startsWith(SELECTED_YM)));
    const living = scoped.filter(t => t.type === 'Expense' || t.type === 'Refund');
    const netSpend = living.reduce((a, t) => a + effAmt(t), 0);
    const baseline = living.filter(t => t.eventTag === 'Baseline').reduce((a, t) => a + effAmt(t), 0);
    const income = scoped.filter(t => t.type === 'Income').reduce((a, t) => a + Math.abs(t.amount || 0), 0);
    const invest = scoped.filter(t => t.type === 'Investment').reduce((a, t) => a + Math.abs(t.amount || 0), 0);
    const sr = income > 0 ? Math.round(((income - netSpend) / income) * 100) : 0;

    const byMerch = Object.create(null), byCat = Object.create(null), byDay = Object.create(null), byCard = Object.create(null);
    living.forEach(t => {
      const a = effAmt(t);
      const mk = (t.merchant || 'Unknown').trim();
      byMerch[mk] = (byMerch[mk] || 0) + a;
      byCat[t.category] = (byCat[t.category] || 0) + a;
      byDay[t.date] = (byDay[t.date] || 0) + a;
      if (t.paymentMethod) byCard[t.paymentMethod] = (byCard[t.paymentMethod] || 0) + a;
    });
    const topMerch = Object.entries(byMerch).sort((a, b) => b[1] - a[1])[0] || ['None', 0];
    const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0] || ['None', 0];
    const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || ['—', 0];
    const topCard = Object.entries(byCard).sort((a, b) => b[1] - a[1])[0] || ['None', 0];

    const daysTotal = WRAPPED_SCOPE === 'year' ? 365 : getMonthStats(SELECTED_YM).daysInMonth;
    const activeSpendDays = Object.values(byDay).filter(v => v > 0).length;
    const zeroDays = Math.max(0, (WRAPPED_SCOPE === 'month' ? getMonthStats(SELECTED_YM).curDay : activeSpendDays) - activeSpendDays);

    return [
      { cls: '', eye: `${label} • Headline Pulse`, big: income > 0 ? (sr >= 0 ? `${sr}% Saved` : `${Math.abs(sr)}% Deficit`) : inrShort(netSpend), sub: income > 0 ? `You earned ${inrShort(income)} and kept net living spend at ${inrShort(netSpend)}.` : `Total personal net spend across ${living.length} transactions.`, stats: [['Baseline Burn', inrShort(baseline)], ['Invested Outflow', inrShort(invest)]] },
      { cls: 's2', eye: `${label} • Top Habit & Merchant`, big: topCat[0], sub: `Your #1 category at ${inrShort(topCat[1])}. Your most-paid merchant was ${topMerch[0]} (${inrShort(topMerch[1])}).`, stats: [['Top Merchant', topMerch[0].slice(0, 18)], ['Category Share', netSpend > 0 ? Math.round((topCat[1] / netSpend) * 100) + '%' : '0%']] },
      { cls: 's3', eye: `${label} • Cards & Rewards`, big: inr(s.feesWaived || 0), sub: `In annual card fees waived this cycle, backed by ${inr(s.totalRewardValue || 0)} sitting in your Rewards Vault.`, stats: [['Most-Used Account', topCard[0].slice(0, 18)], ['Vault Points', ((s.totalVerifiedPoints || 0)).toLocaleString('en-IN') + ' pts']] },
      { cls: 's4', eye: `${label} • Spending Rhythm`, big: `${activeSpendDays} Active Days`, sub: `Peak spend day was ${topDay[0]} (${inr(topDay[1])}). Keep stacking green zero-spend days on your heatmap.`, stats: [['Avg Per Active Day', inr(activeSpendDays ? netSpend / activeSpendDays : 0)], WRAPPED_SCOPE === 'month' ? ['Zero-Spend Days', String(zeroDays)] : ['Total Txns', String(scoped.length)]] },
      { cls: 's5', eye: `${label} • Wealth Velocity`, big: inrShort(s.netWorth || 0), sub: `Liquid & invested Net Worth with ${(s.unrealizedPL >= 0 ? '+' : '') + inrShort(s.unrealizedPL || 0)} unrealized portfolio P/L.`, stats: [['Emergency Runway', (s.runwayMonthsInclLoans || 0).toFixed(1) + ' mo'], ['Portfolio XIRR', s.portfolioXirr != null ? s.portfolioXirr + '%' : '—']] }
    ];
  }
  function renderWrappedSlide(){
    const slides = buildWrappedSlides();
    WRAPPED_SLIDE = Math.max(0, Math.min(slides.length - 1, WRAPPED_SLIDE));
    const sl = slides[WRAPPED_SLIDE];
    $('wrappedBars').innerHTML = slides.map((_, i) => `<div class="wrapped-bar ${i < WRAPPED_SLIDE ? 'done' : (i === WRAPPED_SLIDE ? 'active' : '')}"></div>`).join('');
    $('wrappedStageWrap').innerHTML = `<div class="wrapped-stage ${sl.cls}">
      <div>
        <div class="wrapped-eyebrow">${esc(sl.eye)}</div>
        <div class="wrapped-big num secret-num">${esc(sl.big)}</div>
        <div class="wrapped-sub num secret-num">${esc(sl.sub)}</div>
      </div>
      <div class="wrapped-stats">${sl.stats.map(([l, v]) => `<div class="wrapped-stat"><div class="wl">${esc(l)}</div><div class="wv num secret-num">${esc(v)}</div></div>`).join('')}</div>
    </div>`;
    $('wrappedPrevBtn').disabled = WRAPPED_SLIDE === 0;
    $('wrappedNextBtn').textContent = WRAPPED_SLIDE === slides.length - 1 ? 'Done ✓' : 'Next ›';
  }
  $('openWrappedBtn').addEventListener('click', () => { WRAPPED_SLIDE = 0; renderWrappedSlide(); $('wrappedSheet').classList.add('show'); });
  $('wrappedScopeBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-wr-scope]'); if (!b) return;
    WRAPPED_SCOPE = b.dataset.wrScope; WRAPPED_SLIDE = 0;
    $('wrappedScopeBtns').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    renderWrappedSlide();
  });
  $('wrappedPrevBtn').addEventListener('click', () => { if (WRAPPED_SLIDE > 0) { WRAPPED_SLIDE--; renderWrappedSlide(); } });
  $('wrappedNextBtn').addEventListener('click', () => { if (WRAPPED_SLIDE >= 4) $('wrappedSheet').classList.remove('show'); else { WRAPPED_SLIDE++; renderWrappedSlide(); } });
  $('wrappedClose').addEventListener('click', () => $('wrappedSheet').classList.remove('show'));
  $('wrappedSheet').addEventListener('click', e => { if (e.target === $('wrappedSheet')) $('wrappedSheet').classList.remove('show'); });

  // --- TIER 1.4: CARD MILESTONE VELOCITY ("₹/day needed") + REDEMPTION VALUE CALCULATOR ---
  function renderWaiverVelocityPill(remSpend, cycleEnd){
    if (!remSpend || remSpend <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(cycleEnd || ''))) return '';
    const endDt = new Date(Number(cycleEnd.slice(0,4)), Number(cycleEnd.slice(5,7)) - 1, Number(cycleEnd.slice(8,10)), 12, 0, 0);
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const days = Math.max(1, Math.round((endDt.getTime() - today.getTime()) / 86400000));
    const perDay = Math.round(remSpend / days);
    const cls = perDay > 2500 ? 'b-red' : (perDay > 1000 ? 'b-amber' : 'b-blue');
    return `<span class="badge ${cls} num secret-num">${ic('bolt')}${inr(perDay)}/d (${days}d left)</span>`;
  }

  function renderRedemptionCalculator(){
    const body = $('redemptionCalcBody');
    if (!body || !STATE) return;
    const rewards = STATE.rewards || [];
    const totalPts = rewards.reduce((a, r) => a + (Number(r.currentPoints) || 0), 0);
    if (totalPts <= 0) {
      body.innerHTML = emptyState('info', "No reward points tracked yet", "Sync card reward emails or enter points in Card_Rewards_Fees.");
      return;
    }
    const baseCashVal = rewards.reduce((a, r) => a + (Number(r.currentPoints) || 0) * Math.min(0.25, Number(r.valPerPoint) || 0.25), 0);
    const portalVal = rewards.reduce((a, r) => a + (Number(r.currentPoints) || 0) * (Number(r.valPerPoint) || 0.5), 0);
    const rawPR = Number(safeGet('fold_partner_vpp')); const partnerRate = (isFinite(rawPR) && rawPR >= 0.30 && rawPR <= 1.50) ? rawPR : 0.85;
    const partnerVal = totalPts * partnerRate;
    const upside = Math.max(0, partnerVal - baseCashVal);
    $('redempUpsideBadge').textContent = `+${inr(upside)} Partner Upside`;

    body.innerHTML = `
      <div class="grid-3" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
        <div class="kpi u11"><div class="kpi-label">Statement Cash</div><div class="kpi-val num secret-num u1">${inr(baseCashVal)}</div><div class="kpi-sub">~₹0.25/pt floor</div></div>
        <div class="kpi u11"><div class="kpi-label">Sheet Valuation</div><div class="kpi-val num secret-num" style="font-size:16px;color:var(--accent);">${inr(portalVal)}</div><div class="kpi-sub">Current vault rate</div></div>
        <div class="kpi u11"><div class="kpi-label">Hotel / Miles</div><div class="kpi-val num secret-num pos u1" id="redempPartnerVal">${inr(partnerVal)}</div><div class="kpi-sub" id="redempPartnerSub">@ ₹${partnerRate.toFixed(2)}/pt</div></div>
      </div>
      <div class="fire-slider">
        <label>Target Partner Transfer Yield (Marriott / Flights) <span id="redempRateLbl">₹${partnerRate.toFixed(2)}/pt</span></label>
        <input type="range" id="redempRateSlider" min="0.30" max="1.50" step="0.05" value="${partnerRate}">
      </div>`;
    $('redempRateSlider').addEventListener('input', e => {
      const r = Number(e.target.value) || 0.85;
      safeSet('fold_partner_vpp', String(r));
      const pv = totalPts * r;
      $('redempRateLbl').textContent = `₹${r.toFixed(2)}/pt`;
      $('redempPartnerVal').textContent = inr(pv);
      $('redempPartnerSub').textContent = `@ ₹${r.toFixed(2)}/pt`;
      $('redempUpsideBadge').textContent = `+${inr(Math.max(0, pv - baseCashVal))} Partner Upside`;
    });
  }

  // --- TIER 1.5: "FAST FORWARD" NET WORTH & FIRE SIMULATOR ---
  function runFireProjection(){
    if (!STATE) return;
    const s = STATE.summary || {};
    const startNW = Math.max(0, Number(s.netWorth) || 0);
    const numValOr = (id, def) => { const v = Number($(id).value); return isFinite(v) && $(id).value !== '' ? v : def; };
    const sip = numValOr('fireSipRange', 50000);
    const stepPct = numValOr('fireStepRange', 10) / 100;
    const retPct = numValOr('fireRetRange', 12) / 100;
    const infPct = numValOr('fireInfRange', 6) / 100;
    const years = numValOr('fireYrsRange', 15);
    const goalLakhs = Number($('fireGoalRange').value) || 0;
    const goalAmt = goalLakhs * 100000;
    const goalYear = Math.max(2, Math.round(years * 0.5));

    $('fireSipVal').textContent = inrShort(sip);
    $('fireStepVal').textContent = `${Math.round(stepPct * 100)}%`;
    $('fireRetVal').textContent = `${(retPct * 100).toFixed(1)}%`;
    $('fireInfVal').textContent = `${(infPct * 100).toFixed(1)}%`;
    $('fireYrsVal').textContent = `${years} yrs`;
    $('fireGoalVal').textContent = goalLakhs > 0 ? `₹${goalLakhs}L (Yr ${goalYear})` : '₹0 L';

    const annBurn = Math.max(600000, (Number(s.avgBaselineInclLoans) || 85000) * 12);
    const fireTargetToday = annBurn * 25;
    const curYear = new Date().getFullYear();
    const labels = [String(curYear)];
    const nomSeries = [Math.round(startNW)];
    const realSeries = [Math.round(startNW)];
    const targetSeries = [Math.round(fireTargetToday)];

    let bal = startNW, curSip = sip, fireYear = (startNW >= fireTargetToday ? curYear : null);
    const rMo = retPct / 12;
    for (let yr = 1; yr <= years; yr++) {
      for (let mo = 0; mo < 12; mo++) {
        bal = bal * (1 + rMo) + curSip;
      }
      if (goalAmt > 0 && yr === goalYear) bal = Math.max(0, bal - goalAmt * Math.pow(1 + infPct, yr));
      curSip = curSip * (1 + stepPct);
      const realBal = bal / Math.pow(1 + infPct, yr);
      const nomTarget = fireTargetToday * Math.pow(1 + infPct, yr);
      labels.push(String(curYear + yr));
      nomSeries.push(Math.round(bal));
      realSeries.push(Math.round(realBal));
      targetSeries.push(Math.round(fireTargetToday));
      if (!fireYear && realBal >= fireTargetToday) fireYear = curYear + yr;
    }

    const endNom = nomSeries[nomSeries.length - 1];
    const endReal = realSeries[realSeries.length - 1];
    $('fireYearBadge').textContent = fireYear === curYear ? 'FIRE Achieved!' : (fireYear ? `FIRE by ${fireYear}` : `> ${curYear + years}`);
    $('fireYearBadge').className = 'badge ' + (fireYear ? 'b-green' : 'b-purple');
    $('fireKpiStrip').innerHTML = `
      <div class="kpi u11"><div class="kpi-label">In ${years} Yrs (Nominal)</div><div class="kpi-val num secret-num" style="font-size:16px;">${inrShort(endNom)}</div></div>
      <div class="kpi u11"><div class="kpi-label">Today's ₹ (Real)</div><div class="kpi-val num secret-num pos" style="font-size:16px;">${inrShort(endReal)}</div></div>
      <div class="kpi u11"><div class="kpi-label">25× FIRE Target</div><div class="kpi-val num secret-num" style="font-size:16px;color:var(--purple);">${inrShort(fireTargetToday)}</div></div>`;

    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridCol = dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.06)';
    const txtCol = dark ? '#94A3B8' : '#64748B';
    if (typeof Chart !== 'undefined') {
      if (!$('fireCanvas')) $('fireChartWrap').innerHTML = '<canvas id="fireCanvas"></canvas>';
      if (FIRE_CHART) FIRE_CHART.destroy();
      const cv = $('fireCanvas');
      FIRE_CHART = new Chart(cv, {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: 'Nominal ₹', data: nomSeries, borderColor: '#2563EB', backgroundColor: makeAreaGradient(cv, 'rgba(37,99,235,.26)', 'rgba(37,99,235,.01)'), fill: true, tension: .32, pointRadius: 0, borderWidth: 2.3 },
            { label: "Today's ₹ (Real)", data: realSeries, borderColor: '#059669', backgroundColor: makeAreaGradient(cv, 'rgba(5,150,105,.18)', 'rgba(5,150,105,.01)'), fill: true, tension: .32, pointRadius: 0, borderWidth: 2 },
            { label: '25× FIRE Target', data: targetSeries, borderColor: '#7C3AED', borderDash: [5, 4], tension: 0, pointRadius: 0, borderWidth: 1.5 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { labels: { color: txtCol, boxWidth: 10, font: { size: 10.5 } } }, tooltip: { enabled: true, mode: 'index', intersect: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: txtCol, maxTicksLimit: 6 } },
            y: { grid: { color: gridCol }, ticks: { color: txtCol, callback: v => v >= 10000000 ? '₹' + (v/10000000).toFixed(1) + 'Cr' : '₹' + Math.round(v/100000) + 'L' } }
          }
        }
      });
    }
  }
  function renderFireSimulator(s){
    if (!$('fireSipRange')._seeded && STATE) {
      const m = getMonthStats(SELECTED_YM);
      const estSip = m.invest > 5000 ? Math.round(m.invest / 5000) * 5000 : (m.income > m.netLiving ? Math.round((m.income - m.netLiving) / 5000) * 5000 : 50000);
      $('fireSipRange').value = String(Math.max(10000, Math.min(300000, estSip || 50000)));
      $('fireSipRange')._seeded = true;
    }
    runFireProjection();
  }
  ['fireSipRange','fireStepRange','fireRetRange','fireInfRange','fireYrsRange','fireGoalRange'].forEach(id => {
    if ($(id)) $(id).addEventListener('input', runFireProjection);
  });

  // --- TIER 2.1: PORTFOLIO XIRR VS NIFTY 50 BENCHMARK ---
  function renderXirrBenchmark(s){
    const body = $('xirrBenchmarkBody');
    if (!body || !STATE) return;
    const b = STATE.benchmark || {};
    const pX = b.portfolioXirr != null ? Number(b.portfolioXirr) : null;
    const iX = b.indianEquityXirr != null ? Number(b.indianEquityXirr) : null;
    const nX = (b.nifty1Y != null && isFinite(Number(b.nifty1Y))) ? Number(b.nifty1Y) : 12.8;
    const alpha = b.alpha != null ? Number(b.alpha) : (iX != null ? Math.round((iX - nX) * 10) / 10 : null);
    const maxScale = Math.max(25, Math.abs(pX || 0), Math.abs(iX || 0), Math.abs(nX)) * 1.15;
    const barW = v => v == null ? 0 : Math.max(4, Math.min(100, Math.round((Math.max(0, v) / maxScale) * 100)));

    body.innerHTML = `
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <div class="kpi-val num secret-num u5">${pX != null ? (pX >= 0 ? '+' : '') + pX.toFixed(1) + '%' : '—'} <span style="font-size:12px;color:var(--muted);font-weight:700;">${b.method === 'cashflow_xirr' ? 'Cashflow XIRR' : 'Portfolio Return'}</span></div>
        ${alpha != null ? `<span class="badge ${alpha >= 0 ? 'b-green' : 'b-amber'}">${alpha >= 0 ? '▲ +' : '▼ '}${alpha.toFixed(1)}% Alpha vs Nifty 50</span>` : ''}
      </div>
      <div class="xirr-bar-row"><span class="xirr-bar-lbl">Indian Equity</span><div class="xirr-bar-track"><div class="xirr-bar-fill" style="width:${barW(iX)}%;background:#2563EB;"></div></div><span class="xirr-bar-val num secret-num">${iX != null ? iX.toFixed(1) + '%' : '—'}</span></div>
      <div class="xirr-bar-row"><span class="xirr-bar-lbl">Total Portfolio</span><div class="xirr-bar-track"><div class="xirr-bar-fill" style="width:${barW(pX)}%;background:#059669;"></div></div><span class="xirr-bar-val num secret-num">${pX != null ? pX.toFixed(1) + '%' : '—'}</span></div>
      <div class="xirr-bar-row"><span class="xirr-bar-lbl">Nifty 50 Bench</span><div class="xirr-bar-track"><div class="xirr-bar-fill" style="width:${barW(nX)}%;background:#7C3AED;"></div></div><span class="xirr-bar-val num">${nX.toFixed(1)}%</span></div>
      <div class="li-meta u10">${esc(b.niftySource || 'Nifty 50 TRI')} • ${b.cashflowBackedCount || 0} holding(s) computed from Wealth_Log cashflows</div>`;
  }

  // --- v7.6 HAPTICS, CUSTOM HOME LAYOUT & SWIPE-TO-CLEAR NOTIFICATION ENGINE ---
  // v8.1: iOS Safari has no Vibration API. Toggling a native switch control (Safari 18+) plays the system tap,
  // so a hidden switch is clicked during the user's gesture. Other platforms use navigator.vibrate.
  let HAPTIC_LABEL = null;
  function triggerHaptic(ms){
    if (safeGet('fold_haptics') === '0') return;
    try {
      const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent || '');
      if (!isApple && navigator.vibrate) { navigator.vibrate(ms || 10); return; }
      if (!HAPTIC_LABEL) {
        const lab = document.createElement('label');
        lab.setAttribute('aria-hidden', 'true');
        lab.style.cssText = 'position:fixed;left:-300px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
        const inp = document.createElement('input');
        inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
        lab.appendChild(inp);
        ['click', 'change', 'input'].forEach(ev => { lab.addEventListener(ev, e => e.stopPropagation()); inp.addEventListener(ev, e => e.stopPropagation()); });
        document.body.appendChild(lab);
        HAPTIC_LABEL = lab;
      }
      HAPTIC_LABEL.click();
    } catch (_) {}
  }

  function getHomeLayoutPrefs(){
    try {
      const raw = safeGet('fold_home_layout');
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (_) { return {}; }
  }
  function saveHomeLayoutPrefs(p){
    safeSet('fold_home_layout', JSON.stringify(p || {}));
  }
  function applyHomeLayoutPrefs(){
    const p = getHomeLayoutPrefs();
    document.querySelectorAll('[data-home-widget]').forEach(el => {
      const k = el.dataset.homeWidget;
      el.style.display = p[k] === false ? 'none' : '';
    });
  }

  function loadLocalDismissedAnomalies(){
    DISMISSED_ANOMALIES = new Set();
    try {
      const arr = JSON.parse(safeGet('fold_dismissed_anoms') || '[]');
      if (Array.isArray(arr)) arr.forEach(id => { if (id) DISMISSED_ANOMALIES.add(String(id)); });
    } catch (_) {}
  }
  function mergeServerDismissedAnomalies(serverIds){
    if (Array.isArray(serverIds)) {
      serverIds.forEach(id => { if (id) DISMISSED_ANOMALIES.add(String(id)); });
    }
    safeSet('fold_dismissed_anoms', JSON.stringify([...DISMISSED_ANOMALIES].slice(-120)));
  }
  async function persistDismissedAnomaliesToServer(){
    const ids = [...DISMISSED_ANOMALIES].slice(-120);
    safeSet('fold_dismissed_anoms', JSON.stringify(ids));
    if (STATE) STATE.dismissedAnomalies = ids;
    const tok = getActiveToken();
    if (!tok || !navigator.onLine) return;
    try {
      await callServer('saveFoldDismissedAnomalies', [tok, { ids }], { action: 'save_dismissed_anomalies', token: tok, ids });
    } catch (_) {}
  }
  function getActiveAnomalies(){
    return ((STATE && STATE.anomalies) || []).filter(a => !DISMISSED_ANOMALIES.has(a.id));
  }
  function getClearedAnomalies(){
    return ((STATE && STATE.anomalies) || []).filter(a => DISMISSED_ANOMALIES.has(a.id));
  }
  function dismissAnomalyById(id, silent){
    if (!id) return;
    DISMISSED_ANOMALIES.add(String(id));
    triggerHaptic(12);
    persistDismissedAnomaliesToServer();
    renderAnomalyBanner();
    updateNotifBell();
    if (!silent) toast('✓ Notification cleared');
  }
  function restoreAnomalyById(id){
    if (!id) return;
    DISMISSED_ANOMALIES.delete(String(id));
    triggerHaptic(8);
    persistDismissedAnomaliesToServer();
    renderAnomalyBanner();
    updateNotifBell();
    toast('↩ Notification restored');
  }
  function clearAllActiveAnomalies(){
    const active = getActiveAnomalies();
    if (!active.length) return;
    active.forEach(a => DISMISSED_ANOMALIES.add(a.id));
    triggerHaptic(16);
    persistDismissedAnomaliesToServer();
    renderAnomalyBanner();
    updateNotifBell();
    toast(`✓ Cleared ${active.length} radar alert${active.length === 1 ? '' : 's'}`);
  }

  function bindSwipeToClear(container, onClearId){
    if (!container) return;
    container.querySelectorAll('.swipe-wrap[data-swipe-id]').forEach(wrap => {
      const card = wrap.querySelector('.swipe-card');
      if (!card) return;
      let startX = 0, startY = 0, dx = 0, locked = null;
      const onStart = (x, y) => { startX = x; startY = y; dx = 0; locked = null; card.classList.add('dragging'); };
      const onMove = (x, y, ev) => {
        if (locked === 'v') return;
        const curX = x - startX, curY = y - startY;
        if (locked === null) {
          if (Math.abs(curX) < 8 && Math.abs(curY) < 8) return;
          locked = Math.abs(curX) > Math.abs(curY) * 1.25 ? 'h' : 'v';
        }
        if (locked === 'h') {
          if (ev && ev.cancelable) ev.preventDefault();
          dx = Math.min(0, Math.max(-240, curX));
          card.style.transform = `translateX(${dx}px)`;
          card.style.opacity = String(Math.max(0.35, 1 + dx / 260));
        }
      };
      const onEnd = () => {
        card.classList.remove('dragging');
        if (locked === 'h' && dx < -84) {
          const id = wrap.dataset.swipeId;
          wrap.style.maxHeight = wrap.offsetHeight + 'px';
          card.style.transform = 'translateX(-115%)';
          card.style.opacity = '0';
          setTimeout(() => { wrap.classList.add('clearing'); }, 120);
          setTimeout(() => { onClearId(id); }, 280);
        } else {
          card.style.transform = '';
          card.style.opacity = '';
        }
        locked = null; dx = 0;
      };
      card.addEventListener('touchstart', e => { if (e.touches && e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
      card.addEventListener('touchmove', e => { if (e.touches && e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false });
      card.addEventListener('touchend', onEnd, { passive: true });
      card.addEventListener('touchcancel', onEnd, { passive: true });
      card.addEventListener('mousedown', e => {
        if (e.target.closest('button')) return;
        onStart(e.clientX, e.clientY);
        const mm = ev => onMove(ev.clientX, ev.clientY, ev);
        const mu = () => { window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); onEnd(); };
        window.addEventListener('mousemove', mm);
        window.addEventListener('mouseup', mu);
      });
    });
  }

  function updateNotifBell(){
    const revCnt = ((STATE && STATE.reviewQueue) || []).length;
    const claimCnt = getClaimTransactions().filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted').length;
    const anomCnt = getActiveAnomalies().length;
    const total = revCnt + claimCnt + anomCnt;
    const badge = $('notifBellBadge');
    if (badge) {
      badge.textContent = total > 99 ? '99+' : String(total);
      badge.classList.toggle('show', total > 0);
    }
  }

  function renderAnomalyBanner(){
    const active = getActiveAnomalies();
    const ban = $('anomalyAlertBanner');
    updateNotifBell();
    if (!ban) return;
    const hideBanners = Boolean(getHomeLayoutPrefs().hideBanners);
    ban.classList.toggle('show', !hideBanners && active.length > 0);
    if (active.length > 0) {
      $('anomalyBannerTitle').textContent = `${active.length} spend alert${active.length === 1 ? '' : 's'}`;
      $('anomalyBannerSub').textContent = active[0].title + (active.length > 1 ? ` + ${active.length - 1} more` : '');
    }
  }

  function renderSwipeAnomalyCardHtml(a, idx){
    const bCls = a.severity === 'high' ? 'b-red' : (a.severity === 'medium' ? 'b-amber' : 'b-blue');
    const kindLbl = a.kind === 'price_creep' ? 'Price Creep' : (a.kind === 'velocity_spike' ? 'Fast Burn' : 'Outlier');
    return `<div class="swipe-wrap" data-swipe-id="${esc(a.id)}">
      <div class="swipe-bg">${ic('check')}Clear</div>
      <div class="ms-box swipe-card">
        <div class="u31">
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge ${bCls}">${kindLbl}</span>
            <span class="badge b-gray">+${a.pct}%</span>
          </div>
          <button type="button" class="icon-btn" data-anom-dismiss="${esc(a.id)}" title="Clear notification" style="width:26px;height:26px;font-size:11px;">${ic('x')}</button>
        </div>
        <div class="li-title u28">${esc(a.title)}</div>
        <div class="li-meta num secret-num u20">${esc(a.detail)}</div>
        <button type="button" class="btn-outline" data-anom-jump="${idx}" style="margin-top:8px;padding:8px;">${ic('search')}Inspect in Transactions</button>
      </div>
    </div>`;
  }

  function openAnomalySheet(){
    const active = getActiveAnomalies();
    const cleared = getClearedAnomalies();
    if ($('anomalyClearAllBtn')) $('anomalyClearAllBtn').style.display = active.length > 0 ? 'inline-flex' : 'none';

    let out = active.length
      ? `<div class="swipe-hint-bar"><span>Swipe left to clear</span><span>${active.length} active</span></div>` +
        active.map((a, i) => renderSwipeAnomalyCardHtml(a, i)).join('')
      : '<div class="ms-box" style="text-align:center;padding:18px 14px;"><div style="font-size:15px;font-weight:800;color:var(--green);">' + ic('checkCircle') + 'All clear!</div><div class="li-meta u16">No unread price-creep or burn velocity alerts.</div></div>';

    if (cleared.length > 0) {
      out += `<button type="button" class="btn-outline u10" id="toggleClearedAnomsBtn">${SHOW_CLEARED_ANOMALIES ? 'Hide' : 'Show'} cleared (${cleared.length})</button>`;
      if (SHOW_CLEARED_ANOMALIES) {
        out += `<div class="u6">` + cleared.map(a => `
          <div class="ms-box" style="opacity:.72;padding:10px 12px;">
            <div class="u24">
              <div class="li-title" style="white-space:normal;font-size:13px;">${esc(a.title)}</div>
              <button type="button" class="btn-sm" data-anom-restore="${esc(a.id)}" style="background:var(--muted);">${ic('undo')}Restore</button>
            </div>
            <div class="li-meta u20">${esc(a.detail)}</div>
          </div>`).join('') + `</div>`;
      }
    }

    $('anomalySheetBody').innerHTML = out;
    bindSwipeToClear($('anomalySheetBody'), id => { dismissAnomalyById(id, false); openAnomalySheet(); });
    $('anomalySheetBody').querySelectorAll('[data-anom-dismiss]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const card = btn.closest('.swipe-wrap') || btn.closest('.rec-box') || btn.parentElement;
        genieDismiss(card, () => { dismissAnomalyById(btn.dataset.anomDismiss, false); openAnomalySheet(); });
      });
    });
    $('anomalySheetBody').querySelectorAll('[data-anom-restore]').forEach(btn => {
      btn.addEventListener('click', () => { restoreAnomalyById(btn.dataset.anomRestore); openAnomalySheet(); });
    });
    if ($('toggleClearedAnomsBtn')) {
      $('toggleClearedAnomsBtn').addEventListener('click', () => { SHOW_CLEARED_ANOMALIES = !SHOW_CLEARED_ANOMALIES; openAnomalySheet(); });
    }
    $('anomalySheetBody').querySelectorAll('[data-anom-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const a = active[Number(btn.dataset.anomJump)];
        if (!a) return;
        $('anomalySheet').classList.remove('show');
        if (a.kind === 'velocity_spike') jumpToMonthTxns(SELECTED_YM, a.category, '');
        else { $('txSearch').value = a.entity || ''; $('txSearchClear').classList.add('show'); openTxSearchBar(false); setTab('txns'); }
      });
    });
    $('anomalySheet').classList.add('show');
  }
  $('anomalyAlertBanner').addEventListener('click', openAnomalySheet);
  $('anomalyClearAllBtn').addEventListener('click', () => { clearAllActiveAnomalies(); openAnomalySheet(); });
  $('anomalyClose').addEventListener('click', () => $('anomalySheet').classList.remove('show'));
  $('anomalySheet').addEventListener('click', e => { if (e.target === $('anomalySheet')) $('anomalySheet').classList.remove('show'); });

  function openNotifSheet(){
    const activeAnoms = getActiveAnomalies();
    const revQ = (STATE && STATE.reviewQueue) || [];
    const openClaims = getClaimTransactions().filter(t => t.claimStatus === 'Unclaimed' || t.claimStatus === 'Submitted');
    const owedAmt = openClaims.reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (t.recovered || 0)), 0);
    const total = activeAnoms.length + revQ.length + openClaims.length;
    $('notifSheetCount').textContent = `${total} Active`;
    $('notifClearAllBtn').style.display = activeAnoms.length > 0 ? 'inline-flex' : 'none';

    let htmlN = '';
    if (activeAnoms.length > 0) {
      htmlN += `<div class="notif-sec-lbl"><span>${ic('bolt')}Radar Alerts (${activeAnoms.length}) — Swipe left to clear</span><button type="button" class="link-btn" id="notifOpenRadarLink">Open Radar</button></div>`;
      htmlN += activeAnoms.map((a, i) => renderSwipeAnomalyCardHtml(a, i)).join('');
    }
    if (revQ.length > 0) {
      htmlN += `<div class="notif-sec-lbl"><span>${ic('alert')}ReviewQueue (${revQ.length})</span><button type="button" class="link-btn" id="notifOpenRevLink">Triage All${ic('chevR', 'ic-end')}</button></div>
        <div class="ms-box u9" id="notifRevCard">
          <div class="li-title">${revQ.length} low-confidence SMS / statement alert${revQ.length === 1 ? '' : 's'}</div>
          <div class="li-meta" style="margin-top:3px;white-space:normal;">${esc(revQ[0].reason || 'Tap to review & resolve')}</div>
        </div>`;
    }
    if (openClaims.length > 0) {
      htmlN += `<div class="notif-sec-lbl"><span>${ic('briefcase')}Open Work Claims (${openClaims.length})</span><button type="button" class="link-btn" id="notifOpenClaimsLink">Open Hub${ic('chevR', 'ic-end')}</button></div>
        <div class="ms-box u9" id="notifClaimsCard">
          <div class="li-title num secret-num">${inr(owedAmt)} owed back across ${openClaims.length} claim${openClaims.length === 1 ? '' : 's'}</div>
          <div class="li-meta u33">Tap to batch-submit, reimburse, or export CSV</div>
        </div>`;
    }
    if (!htmlN) {
      const clearedCnt = getClearedAnomalies().length;
      htmlN = `<div class="ms-box" style="text-align:center;padding:22px 14px;">
        <div style="font-size:15px;font-weight:800;color:var(--green);">${ic('sparkle')}Inbox Zero!</div>
        <div class="li-meta u16">No unread anomalies, pending reviews, or open claims.</div>
        ${clearedCnt ? `<button type="button" class="btn-outline u8" id="notifViewClearedBtn">View ${clearedCnt} Cleared Radar Alert${clearedCnt === 1 ? '' : 's'}</button>` : ''}
      </div>`;
    }
    $('notifSheetBody').innerHTML = htmlN;
    bindSwipeToClear($('notifSheetBody'), id => { dismissAnomalyById(id, false); openNotifSheet(); });
    $('notifSheetBody').querySelectorAll('[data-anom-dismiss]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); dismissAnomalyById(btn.dataset.anomDismiss, false); openNotifSheet(); });
    });
    $('notifSheetBody').querySelectorAll('[data-anom-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        const a = activeAnoms[Number(btn.dataset.anomJump)];
        if (!a) return;
        $('notifSheet').classList.remove('show');
        if (a.kind === 'velocity_spike') jumpToMonthTxns(SELECTED_YM, a.category, '');
        else { $('txSearch').value = a.entity || ''; $('txSearchClear').classList.add('show'); openTxSearchBar(false); setTab('txns'); }
      });
    });
    if ($('notifOpenRadarLink')) $('notifOpenRadarLink').addEventListener('click', () => { $('notifSheet').classList.remove('show'); openAnomalySheet(); });
    if ($('notifViewClearedBtn')) $('notifViewClearedBtn').addEventListener('click', () => { SHOW_CLEARED_ANOMALIES = true; $('notifSheet').classList.remove('show'); openAnomalySheet(); });
    if ($('notifOpenRevLink')) $('notifOpenRevLink').addEventListener('click', () => { $('notifSheet').classList.remove('show'); openReviewSheet(); });
    if ($('notifRevCard')) $('notifRevCard').addEventListener('click', () => { $('notifSheet').classList.remove('show'); openReviewSheet(); });
    if ($('notifOpenClaimsLink')) $('notifOpenClaimsLink').addEventListener('click', () => { $('notifSheet').classList.remove('show'); openClaimsSheet(); });
    if ($('notifClaimsCard')) $('notifClaimsCard').addEventListener('click', () => { $('notifSheet').classList.remove('show'); openClaimsSheet(); });
    $('notifSheet').classList.add('show');
  }
  $('notifBellBtn').addEventListener('click', openNotifSheet);
  $('notifClearAllBtn').addEventListener('click', () => { clearAllActiveAnomalies(); openNotifSheet(); });
  $('notifClose').addEventListener('click', () => $('notifSheet').classList.remove('show'));
  $('notifSheet').addEventListener('click', e => { if (e.target === $('notifSheet')) $('notifSheet').classList.remove('show'); });

  function build6MoCatSparklines(){
    const last6 = AVAILABLE_YMS.slice(-6);
    const ymIdx = Object.create(null);
    last6.forEach((ym, i) => { ymIdx[ym] = i; });
    const map = Object.create(null);
    ((STATE && STATE.transactions) || []).forEach(t => {
      if ((t.type !== 'Expense' && t.type !== 'Refund') || !t.date || !t.category) return;
      const idx = ymIdx[t.date.slice(0, 7)];
      if (idx === undefined) return;
      if (!map[t.category]) map[t.category] = new Array(last6.length).fill(0);
      map[t.category][idx] += effAmt(t);
    });
    return map;
  }
  function renderMiniSparklineSvg(vals, strokeCol){
    if (!vals || vals.length < 2) return '';
    const maxV = Math.max(...vals, 1), minV = Math.min(...vals, 0);
    const span = Math.max(1, maxV - minV);
    const w = 56, h = 16, pad = 2;
    const pts = vals.map((v, i) => {
      const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - minV) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const lastPt = pts.split(' ').pop().split(',');
    return `<svg class="bud-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${strokeCol}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/><circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="2" fill="${strokeCol}"/></svg>`;
  }

  function renderTxQuickCatChips(){
    const strip = $('txQuickCats');
    if (!strip || !STATE) return;
    const freq = Object.create(null);
    (STATE.transactions || []).forEach(t => {
      if ((t.type === 'Expense' || t.type === 'Refund') && t.category) freq[t.category] = (freq[t.category] || 0) + 1;
    });
    const topCats = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]);
    const activeCat = $('txCat').value || '';
    strip.innerHTML = `<button type="button" class="qcat-chip ${!activeCat ? 'active' : ''}" data-qcat="">All</button>` +
      topCats.map(c => `<button type="button" class="qcat-chip ${activeCat === c ? 'active' : ''}" data-qcat="${esc(c)}">${esc(c)}</button>`).join('');
    strip.querySelectorAll('[data-qcat]').forEach(btn => {
      btn.addEventListener('click', () => {
        $('txCat').value = btn.dataset.qcat;
        TX_LIMIT = 100;
        triggerHaptic(6);
        renderTxns();
      });
    });
  }

  function bindTxRowSwipes(visible){
    $('txTimeline').querySelectorAll('.tx-swipe-wrap[data-tx-sw-idx]').forEach(wrap => {
      const inner = wrap.querySelector('.tx-swipe-inner');
      const railL = wrap.querySelector('.tx-swipe-rail-l');
      const railR = wrap.querySelector('.tx-swipe-rail-r');
      if (!inner) return;
      let sx = 0, sy = 0, dx = 0, locked = null;
      inner.addEventListener('touchstart', e => {
        if (!e.touches || e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; locked = null;
        inner.classList.add('dragging');
      }, { passive: true });
      inner.addEventListener('touchmove', e => {
        if (locked === 'v' || !e.touches || e.touches.length !== 1) return;
        const cx = e.touches[0].clientX - sx, cy = e.touches[0].clientY - sy;
        if (locked === null) {
          if (Math.abs(cx) < 10 && Math.abs(cy) < 10) return;
          locked = Math.abs(cx) > Math.abs(cy) * 1.4 ? 'h' : 'v';
        }
        if (locked === 'h') {
          if (e.cancelable) e.preventDefault();
          dx = Math.max(-115, Math.min(115, cx));
          inner.style.transform = `translateX(${dx}px)`;
          if (railL) railL.style.opacity = dx > 20 ? String(Math.min(1, dx / 75)) : '0';
          if (railR) railR.style.opacity = dx < -20 ? String(Math.min(1, -dx / 75)) : '0';
        }
      }, { passive: false });
      const endSwipe = async () => {
        inner.classList.remove('dragging');
        const tx = visible[Number(wrap.dataset.txSwIdx)];
        const finalDx = dx;
        inner.style.transform = '';
        if (railL) railL.style.opacity = '0';
        if (railR) railR.style.opacity = '0';
        if (locked === 'h' && Math.abs(finalDx) > 12) inner._justSwiped = true;
        locked = null; dx = 0;
        if (!tx || !tx.rowNum) return;
        if (finalDx < -72) {
          triggerHaptic(10);
          ACTIVE_TX = tx;
          renderTxModalEdit(tx);
          $('txModal').classList.add('show');
        } else if (finalDx > 72) {
          triggerHaptic(12);
          const nextRec = !tx.reconciled;
          tx.reconciled = nextRec;
          renderTxns();
          toast(nextRec ? '✓ Marked Reconciled' : '↩ Marked Unreconciled');
          try {
            const tok = getActiveToken();
            const payload = {
              rowNum: tx.rowNum, txnId: tx.txnId || '', origDate: tx.date, origAmount: tx.amount,
              amount: Math.abs(Number(tx.amount) || 0), merchant: tx.merchant,
              type: tx.type, category: tx.category, eventTag: tx.eventTag,
              recovered: Number(tx.recovered) || 0, claimStatus: tx.claimStatus || 'N/A',
              reconciled: nextRec, deviceLabel: getDeviceLabel()
            };
            const res = await callServer('saveFoldTxnEdit', [tok, payload], Object.assign({ action: 'update_fold_txn', token: tok }, payload));
            if (res && res.status === 'ok') { applyServerPatch(res, tx); scheduleReconcile(6000); }
            else if (res && res.status === 'unauthorized') await fullSignOut('Session expired. Please unlock again.');
            else if (!res || res.status !== 'ok') { tx.reconciled = !nextRec; renderTxns(); toast((res && res.message) || 'Reconcile sync failed'); }
          } catch (_) {
            const tok = getActiveToken();
            await enqueueOfflineWrite('saveFoldTxnEdit', {
              action: 'update_fold_txn', token: tok, rowNum: tx.rowNum, txnId: tx.txnId || '', origDate: tx.date, origAmount: tx.amount,
              amount: Math.abs(Number(tx.amount) || 0), merchant: tx.merchant, type: tx.type, category: tx.category,
              eventTag: tx.eventTag, recovered: Number(tx.recovered) || 0, claimStatus: tx.claimStatus || 'N/A',
              reconciled: nextRec, deviceLabel: getDeviceLabel()
            }, 'Reconcile ' + tx.merchant);
            toast('⏳ Queued offline');
          }
        }
      };
      inner.addEventListener('touchend', endSwipe, { passive: true });
      inner.addEventListener('touchcancel', endSwipe, { passive: true });
    });
  }

  function renderYearInPixels(){
    const wrap = $('yipMatrixWrap');
    if (!wrap || !STATE) return;
    const cFilter = $('trendCatFilter').value;
    const tFilter = $('trendTagFilter').value;
    const byDay = Object.create(null);
    const invByDay = Object.create(null);
    (STATE.transactions || []).forEach(t => {
      if (!t.date) return;
      if (tFilter && t.eventTag !== tFilter) return;
      if (t.type === 'Investment') {
        if (!cFilter || cFilter === 'Investment') invByDay[t.date] = (invByDay[t.date] || 0) + Math.abs(Number(t.amount) || 0);
        return;
      }
      if (t.type !== 'Expense' && t.type !== 'Refund') return;
      if (cFilter && t.category !== cFilter) return;
      byDay[t.date] = (byDay[t.date] || 0) + effAmt(t);
    });
    const latestStr = getLatestTxnDate();
    const endD = new Date(Number(latestStr.slice(0,4)), Number(latestStr.slice(5,7)) - 1, Number(latestStr.slice(8,10)), 12, 0, 0);
    const startD = new Date(endD.getTime() - 363 * 86400000);
    const startDow = (startD.getDay() + 6) % 7;
    startD.setDate(startD.getDate() - startDow);

    const budgets = STATE.budgets || {};
    const totalBudget = Object.values(budgets).reduce((a, v) => a + (Number(v) || 0), 0);
    const avgDayCap = Math.max(500, totalBudget > 0 ? totalBudget / 30 : 2500);

    let cells = '', curStreak = 0, bestStreak = 0, zeroDays = 0, invDays = 0;
    const monthsSeen = [];
    const cur = new Date(startD.getTime());
    while (cur <= endD) {
      const iso = fmtLocalISO(cur);
      const amt = Math.round(byDay[iso] || 0);
      const invAmt = Math.round(invByDay[iso] || 0);
      if (invAmt > 0) invDays++;
      if (cur.getDate() <= 7 && cur.getDay() === 1) {
        const mn = cur.toLocaleDateString('en-IN', { month: 'short' });
        if (monthsSeen[monthsSeen.length - 1] !== mn) monthsSeen.push(mn);
      }
      let cls = 'yip-0';
      if (amt <= 0) {
        zeroDays++; curStreak++; if (curStreak > bestStreak) bestStreak = curStreak;
        if (invAmt > 0) cls = 'yip-inv';
      } else {
        curStreak = 0;
        if (amt < avgDayCap * 0.6) cls = 'yip-1';
        else if (amt < avgDayCap * 1.4) cls = 'yip-2';
        else if (amt < avgDayCap * 2.5) cls = 'yip-3';
        else cls = 'yip-4';
        if (invAmt > 0) cls += ' yip-has-inv';
      }
      const tip = invAmt > 0 ? `${iso}: Spend ${inr(amt)} • Invested ${inr(invAmt)}` : `${iso}: ${inr(amt)}`;
      cells += `<div class="yip-cell ${cls}" data-yip-date="${iso}" title="${tip}"></div>`;
      cur.setDate(cur.getDate() + 1);
    }
    wrap.innerHTML = `<div class="yip-grid">${cells}</div><div class="yip-months">${monthsSeen.slice(-12).map(m => `<span>${m}</span>`).join('')}</div>`;
    if ($('yipStreakBadge')) $('yipStreakBadge').textContent = `${bestStreak}d best ₹0 streak`;
    if ($('yipSub')) $('yipSub').textContent = `${zeroDays} zero-spend${invDays ? ` • ${invDays} invest` : ''} days in last 52 wks • Tap any square`;
    wrap.scrollLeft = wrap.scrollWidth;
    wrap.querySelectorAll('[data-yip-date]').forEach(el => {
      el.addEventListener('click', () => {
        DATE_RANGE = 'custom';
        $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.range === 'custom'));
        $('customRangeBar').classList.add('show');
        $('customStart').value = el.dataset.yipDate;
        $('customEnd').value = el.dataset.yipDate;
        $('txSearch').value = ''; $('txSearchClear').classList.remove('show');
        $('txType').value = ''; $('txCat').value = ''; $('txAcct').value = ''; FILTER_TAG = '';
        setTab('txns');
      });
    });
  }

  function renderSpendRhythm(){
    const body = $('rhythmCardBody');
    if (!body || !STATE) return;
    const cFilter = $('trendCatFilter').value;
    const tFilter = $('trendTagFilter').value;
    const dowSum = new Array(7).fill(0), dowDays = Array.from({length:7}, () => new Set());
    const wkSum = new Array(4).fill(0), wkMonths = Array.from({length:4}, () => new Set());
    (STATE.transactions || []).forEach(t => {
      if ((t.type !== 'Expense' && t.type !== 'Refund') || !t.date) return;
      if (cFilter && t.category !== cFilter) return;
      if (tFilter && t.eventTag !== tFilter) return;
      const a = effAmt(t);
      const y = Number(t.date.slice(0,4)), m = Number(t.date.slice(5,7)), d = Number(t.date.slice(8,10));
      const dt = new Date(y, m - 1, d, 12, 0, 0);
      const dow = (dt.getDay() + 6) % 7;
      dowSum[dow] += a; dowDays[dow].add(t.date);
      const wkIdx = Math.min(3, Math.floor((d - 1) / 7));
      wkSum[wkIdx] += a; wkMonths[wkIdx].add(t.date.slice(0, 7));
    });
    const dowAvg = dowSum.map((s, i) => dowDays[i].size ? Math.max(0, Math.round(s / dowDays[i].size)) : 0);
    const wkAvg = wkSum.map((s, i) => wkMonths[i].size ? Math.max(0, Math.round(s / wkMonths[i].size)) : 0);
    const maxDow = Math.max(...dowAvg, 1), maxWk = Math.max(...wkAvg, 1);
    const dowLbls = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const wkLbls = ['Wk 1','Wk 2','Wk 3','Wk 4'];
    const fmtK = v => v >= 100000 ? (v/100000).toFixed(1)+'L' : (v >= 1000 ? Math.round(v/1000)+'k' : String(v));

    body.innerHTML = `<div class="rhythm-split">
      <div>
        <div class="li-meta" style="font-weight:800;margin-bottom:4px;">Day of Week (Avg active day)</div>
        <div class="rhythm-bars">${dowAvg.map((v, i) => {
          const hPct = Math.max(6, Math.round((v / maxDow) * 100));
          const col = i >= 5 ? 'var(--purple)' : 'var(--accent)';
          return `<div class="rhythm-col"><span class="rhythm-val num secret-num">${fmtK(v)}</span><div class="rhythm-bar" style="height:${hPct}%;background:${col};"></div><span class="rhythm-lbl">${dowLbls[i]}</span></div>`;
        }).join('')}</div>
      </div>
      <div>
        <div class="li-meta" style="font-weight:800;margin-bottom:4px;">Payday Cycle (Avg/mo)</div>
        <div class="rhythm-bars">${wkAvg.map((v, i) => {
          const hPct = Math.max(6, Math.round((v / maxWk) * 100));
          const col = i === 0 ? 'var(--amber)' : 'var(--green)';
          return `<div class="rhythm-col"><span class="rhythm-val num secret-num">${fmtK(v)}</span><div class="rhythm-bar" style="height:${hPct}%;background:${col};"></div><span class="rhythm-lbl">${wkLbls[i]}</span></div>`;
        }).join('')}</div>
      </div>
    </div>`;
  }

  function renderCardGanttStrip(){
    const body = $('cardGanttBody');
    if (!body || !STATE) return;
    const todayD = new Date(); todayD.setHours(12, 0, 0, 0);
    const activeCards = (STATE.cards || []).filter(c => !c.archived && Number(c.billingDay) >= 1 && Number(c.billingDay) <= 31);
    if (!activeCards.length) {
      body.innerHTML = emptyState('info', "Add Billing Day (Col D) in CardMap to activate the 30-day Float Gantt Strip.", "");
      return;
    }
    const items = activeCards.map(c => {
      const bd = Number(c.billingDay);
      const curDim = new Date(todayD.getFullYear(), todayD.getMonth() + 1, 0).getDate();
      let stmtDt = new Date(todayD.getFullYear(), todayD.getMonth(), Math.min(bd, curDim), 12, 0, 0);
      if (stmtDt <= todayD) {
        const nxtDim = new Date(todayD.getFullYear(), todayD.getMonth() + 2, 0).getDate();
        stmtDt = new Date(todayD.getFullYear(), todayD.getMonth() + 1, Math.min(bd, nxtDim), 12, 0, 0);
      }
      const daysToStmt = Math.round((stmtDt.getTime() - todayD.getTime()) / 86400000);
      const floatDays = daysToStmt + 20;
      const pct = Math.min(100, Math.round((floatDays / 51) * 100));
      const stmtPct = Math.min(98, Math.round((daysToStmt / 51) * 100));
      return { name: c.variant || c.name, bd, daysToStmt, floatDays, pct, stmtPct };
    }).sort((a, b) => b.floatDays - a.floatDays);

    if ($('cardGanttSub')) $('cardGanttSub').textContent = `Top float today: ${items[0].floatDays}d (${items[0].name})`;
    body.innerHTML = items.map(it => {
      const col = it.floatDays >= 40 ? 'linear-gradient(90deg,#059669,#10B981)' : (it.floatDays >= 30 ? 'linear-gradient(90deg,#2563EB,#60A5FA)' : 'linear-gradient(90deg,#D97706,#FBBF24)');
      return `<div class="gantt-row">
        <div class="gantt-head"><span style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.name)}</span><span class="badge ${it.floatDays>=40?'b-green':(it.floatDays>=30?'b-blue':'b-amber')}">${it.floatDays}d float • Bills Day ${it.bd}</span></div>
        <div class="gantt-track"><div class="gantt-fill" style="width:${it.pct}%;background:${col};"></div><div class="gantt-pin" style="left:${it.stmtPct}%;" title="Statement closes in ${it.daysToStmt}d"></div></div>
      </div>`;
    }).join('');
  }

  function renderPortfolioTreemap(){
    const wrap = $('treemapWrap');
    if (!wrap || !STATE) return;
    const list = (STATE.holdings || []).filter(h => (Number(h.currentValue) || 0) > 0).sort((a, b) => b.currentValue - a.currentValue).slice(0, 12);
    if (!list.length) {
      wrap.innerHTML = emptyState('inbox', "No holdings to visualize yet", "Run Wealth Email Sync or add holdings in your Sheet to build the heatmap.");
      return;
    }
    const totalVal = list.reduce((a, h) => a + h.currentValue, 0);
    const tileBg = pct => {
      if (pct >= 20) return 'linear-gradient(135deg,#047857,#059669)';
      if (pct >= 8) return 'linear-gradient(135deg,#059669,#10B981)';
      if (pct >= 0) return 'linear-gradient(135deg,#0F766E,#14B8A6)';
      if (pct >= -8) return 'linear-gradient(135deg,#B45309,#D97706)';
      return 'linear-gradient(135deg,#BE123C,#E11D48)';
    };
    wrap.innerHTML = list.map((h, i) => {
      const share = Math.max(12, Math.round((h.currentValue / (totalVal || 1)) * 100));
      const metricVal = TREEMAP_MODE === 'xirr' ? (h.xirr != null ? h.xirr : h.plPct) : h.plPct;
      const metricLbl = `${metricVal >= 0 ? '+' : ''}${metricVal}%`;
      const flexBasis = Math.max(22, Math.min(62, share * 2.1));
      return `<div class="tm-tile" data-tm-idx="${i}" style="flex:${share} 1 ${flexBasis}%;background:${tileBg(Number(metricVal) || 0)};">
        <div class="tm-name">${esc(h.name)}</div>
        <div class="tm-meta num secret-num">${inrShort(h.currentValue)} • ${metricLbl}</div>
      </div>`;
    }).join('');
    wrap.querySelectorAll('[data-tm-idx]').forEach(el => {
      el.addEventListener('click', () => {
        const h = list[Number(el.dataset.tmIdx)];
        if (!h) return;
        $('holdSearch').value = h.name;
        renderHoldings();
        $('holdingsList').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }
  $('treemapModeBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-tm-mode]'); if (!b) return;
    TREEMAP_MODE = b.dataset.tmMode;
    $('treemapModeBtns').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === b));
    if (STATE) renderPortfolioTreemap();
  });

  function renderCashflowCalendarHtml(proj){
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const byDate = Object.create(null);
    (proj.events || []).forEach(ev => { (byDate[ev.date] = byDate[ev.date] || []).push(ev); });
    const dotColor = k => k === 'Bill' ? '#DC2626' : (k === 'EMI' ? '#4F46E5' : (k === 'Income' ? '#059669' : '#D97706'));
    let cells = '';
    for (let off = 0; off < 28; off++) {
      const d = new Date(today.getTime() + off * 86400000);
      const iso = fmtLocalISO(d);
      const evs = byDate[iso] || [];
      const tip = evs.length ? evs.map(e => `${e.label}: ${e.amount >= 0 ? '+' : ''}${inr(e.amount)}`).join(' | ') : iso;
      cells += `<div class="cf-cal-day ${off === 0 ? 'today' : ''}" title="${esc(tip)}">
        <span>${d.getDate()}</span>
        <div class="cf-dots">${evs.slice(0, 4).map(e => `<i class="cf-dot" style="background:${dotColor(e.kind)};"></i>`).join('')}</div>
      </div>`;
    }
    return `<div class="cf-cal-grid">${cells}</div>`;
  }

  (function initPullToRefresh(){
    const ptr = $('ptrIndicator');
    if (!ptr) return;
    let sx = 0, sy = 0, pull = 0, tracking = false;
    document.addEventListener('touchstart', e => {
      if (!STATE || window.scrollY > 2 || document.querySelector('.modal-backdrop.show')) return;
      if (e.touches && e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; pull = 0; tracking = true; }
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!tracking || !e.touches || e.touches.length !== 1) return;
      const dx = Math.abs(e.touches[0].clientX - sx);
      const dy = e.touches[0].clientY - sy;
      if (dx > Math.abs(dy) && pull === 0) { tracking = false; return; }
      if (dy > 18 && dy > dx * 1.3 && window.scrollY <= 2) {
        pull = Math.min(86, dy * 0.55);
        ptr.style.height = Math.round(pull * 0.48) + 'px';
        ptr.classList.add('show');
        const nowReady = pull >= 64;
        if (nowReady !== ptr.classList.contains('ready')) {
          ptr.classList.toggle('ready', nowReady);
          if (nowReady) triggerHaptic(10); // v8.8: tick when the release point is reached
          ptr.innerHTML = nowReady ? ic('refresh') + 'Release to refresh' : ic('arrowDown') + 'Pull to refresh';
        } else if (!ptr.innerHTML.includes('ui-ic')) {
          ptr.innerHTML = ic('arrowDown') + 'Pull to refresh';
        }
      } else {
        pull = 0; ptr.style.height = '0'; ptr.classList.remove('show', 'ready');
      }
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (!tracking) return;
      tracking = false;
      if (pull >= 64) {
        ptr.innerHTML = ic('refresh') + 'Syncing…';
        refreshLiveData(false).finally(() => {
          ptr.style.height = '0'; ptr.classList.remove('show', 'ready');
        });
      } else {
        ptr.style.height = '0'; ptr.classList.remove('show', 'ready');
      }
      pull = 0;
    }, { passive: true });
  })();

  // --- TIER 2.3: ASK YOUR LEDGER (EMBEDDED GEMINI AI ASSISTANT) ---
  let AI_ABORT_CTRL = null;
  let AI_REQ_SEQ = 0;
  let AI_SPEAKING_BTN = null;
  let AI_LAST_PROMPT = '';
  let AI_STAGES_TIMER = [];
  let AI_DICT_ACTIVE = false;
  let AI_DICT_WATCHDOG = null;

  const AI_PLAY_HTML = '<svg class="ui-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span>Play</span>';

  function formatAiInline_(safeStr){
    let s = String(safeStr || '');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, (_, inner) => {
      const cls = /₹/.test(inner) ? ' class="ai-num"' : '';
      return `<strong${cls}>${inner}</strong>`;
    });
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    // Tag-safe rupee tabular-nums wrapping (zero regex lookbehind for full iOS WebKit compatibility)
    let inCode = false, inStrong = false;
    return s.split(/(<[^>]+>)/g).map(part => {
      if (!part) return '';
      if (part.charAt(0) === '<') {
        if (/^<code\b/i.test(part)) inCode = true;
        else if (/^<\/code>/i.test(part)) inCode = false;
        else if (/^<strong\b/i.test(part)) inStrong = true;
        else if (/^<\/strong>/i.test(part)) inStrong = false;
        return part;
      }
      if (inCode || inStrong) return part;
      return part.replace(/(₹[\d,]+(?:\.\d+)?(?:\s*(?:Cr|L|k|\/(?:d|mo)))?)/g, '<span class="ai-num">$1</span>');
    }).join('');
  }

  function formatAiMarkdown(raw){
    const lines = esc(raw || '').split(/\r?\n/);
    let out = '', inUl = false, inOl = false, i = 0;
    const closeLists = () => {
      if (inUl) { out += '</ul>'; inUl = false; }
      if (inOl) { out += '</ol>'; inOl = false; }
    };
    while (i < lines.length) {
      const ln = lines[i];
      const tr = ln.trim();
      // Compact Markdown Table
      if (tr.startsWith('|') && tr.endsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
        closeLists();
        const splitRow = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => formatAiInline_(c.trim()));
        const headers = splitRow(tr);
        i += 2;
        let bodyRows = '';
        while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
          bodyRows += '<tr>' + splitRow(lines[i]).map(c => `<td>${c}</td>`).join('') + '</tr>';
          i++;
        }
        out += `<div class="ai-tbl-wrap"><table class="ai-tbl"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
        continue;
      }
      const hm = tr.match(/^#{1,4}\s+(.*)$/);
      if (hm) { closeLists(); out += `<h4>${formatAiInline_(hm[1])}</h4>`; i++; continue; }
      const bm = ln.match(/^\s*[-*•]\s+(.*)$/);
      if (bm) {
        if (inOl) { out += '</ol>'; inOl = false; }
        if (!inUl) { out += '<ul>'; inUl = true; }
        out += `<li>${formatAiInline_(bm[1])}</li>`; i++; continue;
      }
      const om = ln.match(/^\s*\d+\.\s+(.*)$/);
      if (om) {
        if (inUl) { out += '</ul>'; inUl = false; }
        if (!inOl) { out += '<ol>'; inOl = true; }
        out += `<li>${formatAiInline_(om[1])}</li>`; i++; continue;
      }
      closeLists();
      if (tr) out += `<div class="u16">${formatAiInline_(tr)}</div>`;
      i++;
    }
    closeLists();
    return out || formatAiInline_(esc(raw || ''));
  }

  function stopAiSpeech(){
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    if (AI_SPEAKING_BTN) {
      AI_SPEAKING_BTN.classList.remove('speaking');
      AI_SPEAKING_BTN.innerHTML = AI_PLAY_HTML;
      AI_SPEAKING_BTN = null;
    }
  }

  function toggleSpeakMsg(mdText, btn){
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
      return toast('Read aloud unavailable on this browser', { kind: 'info' });
    }
    if (AI_SPEAKING_BTN === btn) { stopAiSpeech(); return; }
    stopAiSpeech();
    const plain = String(mdText || '').replace(/[*_`#>|]+/g, ' ').replace(/₹\s*/g, 'rupees ').replace(/\s+/g, ' ').trim().slice(0, 750);
    if (!plain) return;
    try {
      const utt = new SpeechSynthesisUtterance(plain);
      utt.lang = 'en-IN';
      utt.rate = 1.03;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const pick = voices.find(v => /en[-_]IN/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang));
      if (pick) utt.voice = pick;
      utt.onend = () => { if (AI_SPEAKING_BTN === btn) stopAiSpeech(); };
      utt.onerror = () => { if (AI_SPEAKING_BTN === btn) stopAiSpeech(); };
      AI_SPEAKING_BTN = btn;
      btn.classList.add('speaking');
      btn.innerHTML = '<svg class="ui-ic" viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg><span>Stop</span>';
      window.speechSynthesis.speak(utt);
    } catch (_) { stopAiSpeech(); }
  }

  function setAiVoiceStatus(mode, msg, showCancel){
    const box = $('aiVoiceStatus'), txt = $('aiVoiceStatusTxt'), can = $('aiVoiceCancelBtn');
    if (!box || !txt) return;
    if (!mode) { box.style.display = 'none'; box.className = 'ai-voice-status'; return; }
    box.style.display = 'flex';
    box.className = 'ai-voice-status ' + mode;
    txt.textContent = msg || '';
    if (can) can.style.display = showCancel ? 'inline-flex' : 'none';
  }

  function autoResizeAiInput(){
    const inp = $('aiChatInput');
    if (!inp) return;
    inp.style.height = 'auto';
    inp.style.height = Math.min(108, Math.max(38, inp.scrollHeight)) + 'px';
  }

  function stopAiDictation(silent){
    clearTimeout(AI_DICT_WATCHDOG); AI_DICT_WATCHDOG = null;
    AI_DICT_ACTIVE = false;
    if (AI_MIC_REC) {
      const r = AI_MIC_REC; AI_MIC_REC = null;
      try { r.stop(); } catch (_) {}
    }
    if ($('aiMicBtn')) $('aiMicBtn').classList.remove('listening');
    if (silent) setAiVoiceStatus('', '');
  }

  function startAiDictation(){
    if (AI_DICT_ACTIVE || AI_MIC_REC) {
      stopAiDictation(true);
      return;
    }
    const inp = $('aiChatInput');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (inp) inp.focus();
      setAiVoiceStatus('info', 'Tap the mic key on your iPhone keyboard for instant dictation.', false);
      return;
    }
    try {
      const baseText = inp ? inp.value.trim() : '';
      const rec = new SR();
      let gotAnyEvent = false;
      AI_MIC_REC = rec;
      AI_DICT_ACTIVE = true;
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      if ($('aiMicBtn')) $('aiMicBtn').classList.add('listening');
      setAiVoiceStatus('listening', 'Dictating… speak now (tap mic to stop)', true);
      AI_DICT_WATCHDOG = setTimeout(() => {
        if (!gotAnyEvent && AI_MIC_REC === rec) {
          stopAiDictation(false);
          if (inp) inp.focus();
          setAiVoiceStatus('info', 'Use the mic key on your iPhone keyboard for instant dictation.', false);
        }
      }, 2200);
      rec.onstart = () => { gotAnyEvent = true; clearTimeout(AI_DICT_WATCHDOG); };
      rec.onaudiostart = () => { gotAnyEvent = true; clearTimeout(AI_DICT_WATCHDOG); };
      rec.onresult = ev => {
        gotAnyEvent = true; clearTimeout(AI_DICT_WATCHDOG);
        let interim = '', finalTxt = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const piece = ev.results[i][0] ? ev.results[i][0].transcript : '';
          if (ev.results[i].isFinal) finalTxt += piece;
          else interim += piece;
        }
        if (inp) {
          const combined = [baseText, (finalTxt || interim).trim()].filter(Boolean).join(' ');
          inp.value = combined;
          autoResizeAiInput();
        }
      };
      rec.onerror = ev => {
        gotAnyEvent = true; clearTimeout(AI_DICT_WATCHDOG);
        const code = ev && ev.error ? String(ev.error) : '';
        stopAiDictation(true);
        if (code === 'no-speech') {
          setAiVoiceStatus('info', 'No speech detected — try again or tap the keyboard mic.', false);
        } else if (code !== 'aborted') {
          if (inp) inp.focus();
          setAiVoiceStatus('info', 'Tap the mic key on your iPhone keyboard for instant dictation.', false);
        }
      };
      rec.onend = () => {
        clearTimeout(AI_DICT_WATCHDOG);
        const hadText = inp && inp.value.trim().length > 0;
        if (AI_MIC_REC === rec) stopAiDictation(true);
        if (hadText && inp) {
          setAiVoiceStatus('info', 'Dictation ready — edit if needed, then tap Send.', false);
          setTimeout(() => { if (!AI_DICT_ACTIVE) setAiVoiceStatus('', ''); }, 2800);
        }
      };
      rec.start();
    } catch (_) {
      stopAiDictation(true);
      if (inp) inp.focus();
      setAiVoiceStatus('info', 'Tap the mic key on your iPhone keyboard for instant dictation.', false);
    }
  }

  function clearAiStageTimers(){
    AI_STAGES_TIMER.forEach(t => clearTimeout(t));
    AI_STAGES_TIMER = [];
  }

  function setAiSendMode(mode){
    const btn = $('aiChatSendBtn');
    if (!btn) return;
    const isStop = mode === 'stop';
    btn.setAttribute('data-mode', isStop ? 'stop' : 'send');
    btn.setAttribute('aria-label', isStop ? 'Stop request' : 'Send question');
    btn.setAttribute('type', isStop ? 'button' : 'submit');
    if ($('aiChatForm')) $('aiChatForm').classList.toggle('is-thinking', isStop);
  }

  function abortAiRequest(silent){
    clearAiStageTimers();
    if (AI_ABORT_CTRL) {
      const c = AI_ABORT_CTRL; AI_ABORT_CTRL = null;
      try { c.abort(); } catch (_) {}
    }
    if (silent) AI_REQ_SEQ++;
    setAiSendMode('send');
  }

  function isAiNearBottom(){
    const log = $('aiChatLog');
    if (!log) return true;
    return (log.scrollHeight - log.scrollTop - log.clientHeight) < 92;
  }

  function scrollAiBottom(force){
    const log = $('aiChatLog');
    const jump = $('aiJumpBottomBtn');
    if (!log) return;
    if (force || isAiNearBottom()) {
      log.scrollTop = log.scrollHeight;
      if (jump) jump.classList.remove('show');
    } else if (jump) {
      jump.classList.add('show');
    }
  }

  function buildPersonalizedAiStarters(){
    const starters = [];
    const alerts = STATE ? getActiveAnomalies() : [];
    const openBills = STATE ? ((STATE.bills || []).filter(b => !/^paid$/i.test(b.status || ''))) : [];
    if (alerts.length > 0) {
      starters.push({ label: `Explain ${alerts.length} spend alert${alerts.length > 1 ? 's' : ''}`, sub: 'Top anomaly & action', q: 'Explain my active spend alerts', attn: true });
    }
    if (openBills.length > 0) {
      const dueSum = openBills.reduce((a, b) => a + Math.max(0, (Number(b.totalDue) || 0) - (Number(b.paidSoFar) || 0)), 0);
      starters.push({ label: `${openBills.length} open bill${openBills.length > 1 ? 's' : ''}`, sub: `${inrShort(dueSum)} due`, q: 'What bills are due soon?' });
    }
    starters.push({ label: 'Dining vs last month', sub: 'Category pace check', q: 'How much did I spend on Food & Dining this month vs last month?' });
    starters.push({ label: 'Best card ₹25k hotel', sub: 'Float, cap & waiver', q: 'Which card should I swipe for a ₹25,000 Marriott hotel stay right now?' });
    starters.push({ label: '30-day cash trough', sub: 'Safe spend buffer', q: 'What is my 30-day free cash and trough?' });
    starters.push({ label: 'Net worth & mix', sub: 'Assets vs debt', q: 'Summarize my net worth and asset allocation' });
    starters.push({ label: 'Where to trim ₹15k?', sub: 'Savings ideas', q: 'Where are the top 3 realistic places I can trim ₹15,000/month?' });
    return starters.slice(0, 6);
  }

  function renderAiStarters(){
    const grid = $('aiStarterCards');
    const rail = $('aiStarterChips');
    const list = buildPersonalizedAiStarters();
    if (grid) {
      grid.innerHTML = list.map(s => `<button type="button" class="ai-starter-card${s.attn ? ' attn' : ''}" data-ai-q="${esc(s.q)}"><span class="sc-lbl">${esc(s.label)}</span><span class="sc-sub">${esc(s.sub)}</span></button>`).join('');
      applyStagger(grid, '.ai-starter-card', 6);
    }
    if (rail) {
      rail.innerHTML = list.map(s => `<button type="button" class="preset-chip" data-ai-q="${esc(s.q)}">${esc(s.label)}</button>`).join('');
    }
  }

  function resetAiChatDom(){
    const log = $('aiChatLog');
    if (log) {
      log.innerHTML = `<div class="ai-welcome" id="aiWelcome"><div class="ai-welcome-title">Ask your live ledger</div><div class="ai-welcome-sub">Ask about spending, cards, bills, or net worth.</div><div class="ai-starter-grid" id="aiStarterCards"></div></div>`;
    }
    if ($('aiStarterChips')) $('aiStarterChips').classList.remove('show');
    if ($('aiJumpBottomBtn')) $('aiJumpBottomBtn').classList.remove('show');
    if ($('aiModelBadge')) $('aiModelBadge').textContent = 'Live';
    setAiVoiceStatus('', '');
    renderAiStarters();
  }

  function runAiAction(act, payload){
    if (act === 'deep_ai' && payload && payload.q) { submitAiQuestion(payload.q, { forceAi: true }); return; }
    if (act === 'retry' && payload && payload.q) { submitAiQuestion(payload.q, { forceAi: Boolean(payload.forceAi) }); return; }
    $('aiChatSheet').classList.remove('show');
    if (act === 'open_why') { openWhySheet((payload && payload.ym) || SELECTED_YM); return; }
    if (act === 'open_cards') setTab('cards');
    else if (act === 'open_wealth') setTab('wealth');
    else if (act === 'open_trends') setTab('trends');
    else if (act === 'open_txns') setTab('txns');
    else if (act === 'open_txns_cat' && payload) jumpToMonthTxns(payload.ym || SELECTED_YM, payload.cat || '', '');
    else if (act === 'open_txns_tag' && payload) {
      DATE_RANGE = payload.allTime ? 'all' : 'custom';
      $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.range === DATE_RANGE));
      $('customRangeBar').classList.toggle('show', DATE_RANGE === 'custom');
      if (DATE_RANGE === 'custom' && payload.ym) { $('customStart').value = payload.ym + '-01'; $('customEnd').value = lastDayOfMonthISO(payload.ym); }
      $('txSearch').value = ''; $('txSearchClear').classList.remove('show');
      $('txType').value = ''; $('txAcct').value = ''; $('txCat').value = '';
      FILTER_TAG = payload.tag || ''; TX_LIMIT = 150; setTab('txns');
    }
    else if (act === 'open_txns_search' && payload) {
      DATE_RANGE = 'all';
      $('datePills').querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.range === 'all'));
      $('customRangeBar').classList.remove('show');
      $('txType').value = ''; $('txAcct').value = ''; $('txCat').value = ''; FILTER_TAG = '';
      $('txSearch').value = payload.q || '';
      $('txSearchClear').classList.toggle('show', Boolean(payload.q));
      openTxSearchBar(false); TX_LIMIT = 150; setTab('txns');
    }
    else if (act === 'open_alerts') openAnomalySheet();
    else if (act === 'open_claims') openClaimsSheet();
    else if (act === 'open_review') openReviewSheet();
    else if (act === 'open_cashflow') openCashflowSheet();
    else if (act === 'open_bills') { setTab('month'); setTimeout(() => { const el = $('mBillsList'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 140); }
  }

  function appendAiActions(container, rawAnswer, opts){
    const o = opts || {};
    const bar = document.createElement('div');
    bar.className = 'ai-msg-actions';

    if (Array.isArray(o.links)) {
      o.links.forEach(lk => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ai-act-btn'; b.textContent = lk.label;
        b.addEventListener('click', () => runAiAction(lk.act, lk.payload));
        bar.appendChild(b);
      });
    }
    if (o.retryQuestion) {
      const rb = document.createElement('button');
      rb.type = 'button'; rb.className = 'ai-act-btn primary'; rb.textContent = 'Retry';
      rb.addEventListener('click', () => runAiAction('retry', { q: o.retryQuestion, forceAi: o.retryForceAi }));
      bar.appendChild(rb);
    }
    if (rawAnswer) {
      const cp = document.createElement('button');
      cp.type = 'button'; cp.className = 'ai-act-btn';
      const COPY_IC_HTML = '<svg class="ui-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy</span>';
      const COPIED_IC_HTML = '<svg class="ui-ic ic-swap-pop" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#10B981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg><span style="color:#10B981;">Copied</span>';
      cp.innerHTML = COPY_IC_HTML;
      cp.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(rawAnswer).then(() => {
            cp.innerHTML = COPIED_IC_HTML;
            setTimeout(() => { cp.innerHTML = COPY_IC_HTML; }, 1400);
          }).catch(() => toast('Copy failed', { kind: 'err' }));
        } else { toast('Clipboard unavailable', { kind: 'info' }); }
      });
      bar.appendChild(cp);

      const sp = document.createElement('button');
      sp.type = 'button'; sp.className = 'ai-act-btn';
      sp.innerHTML = AI_PLAY_HTML;
      sp.addEventListener('click', () => toggleSpeakMsg(rawAnswer, sp));
      bar.appendChild(sp);
    }
    if (bar.children.length > 0) container.appendChild(bar);
  }

  function extractAmountFromAiQuery_(q){
    const s = String(q || '').replace(/,/g, '');
    let m = s.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore)/i);
    if (m) return Math.round(Number(m[1]) * 1e7);
    m = s.match(/(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b/i);
    if (m) return Math.round(Number(m[1]) * 1e5);
    m = s.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    if (m) return Math.round(Number(m[1]) * 1e3);
    m = s.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)/i);
    if (m) return Math.round(Number(m[1]));
    const bareRe = /\b(\d{3,8}(?:\.\d+)?)\b/g;
    let bm;
    while ((bm = bareRe.exec(s)) !== null) {
      const val = Math.round(Number(bm[1]) || 0);
      const before = s.slice(Math.max(0, bm.index - 20), bm.index).toLowerCase();
      const after = s.slice(bm.index + bm[1].length, bm.index + bm[1].length + 14).toLowerCase();
      if (val >= 2020 && val <= 2035) continue;
      if (/(?:ending|last\s*4|card|xx|\*{2,})\s*$/i.test(before)) continue;
      if (/^\s*(?:d\b|days?\b|mo\b|months?\b|yrs?\b|years?\b|%|pts?\b|points?\b)/i.test(after)) continue;
      return val;
    }
    return 5000;
  }

  // v8.2: 0 ms deterministic client-side instant answer engine backed directly by in-memory STATE
  function formatLocalTxnRows_(list, maxRows){
    return list.slice(0, maxRows || 12).map(t => {
      const amt = effAmt(t);
      const pm = t.paymentMethod ? ` · ${t.paymentMethod}` : '';
      return `- **${t.date}** — **${t.merchant || t.category}**: **${inr(amt)}** (${t.category}${pm})`;
    }).join('\n');
  }

  function tryLocalInstantAnswer(qRaw){
    if (!STATE) return null;
    const q = String(qRaw || '').trim();
    const ql = q.toLowerCase();
    // Hand nuanced / strategic / open-ended questions directly to Gemini
    const isAdvisory = /\b(why|should i|trim|cut|optimi[sz]e|forecast|predict|strategy|what if|advise|advice|plan|tax|itr|gst|save more|where can i|explain why|how can i|analyze)\b/i.test(ql);
    const isAlertAsk = /\b(alert|anomal|radar|spike|creep)\b/i.test(ql);
    const isCardPick = /\b(best card|which card|what card|card should|card for|swipe)\b/i.test(ql);
    // v8.9.3: "Why is this month higher?" / "why did I spend more in November?" → instant, private, on-device explainer
    if (/\bwhy\b/.test(ql) && /\b(higher|more|up|increas\w*|spend\w*|spent|expensive|over|lower|less|down|drop\w*)\b/.test(ql) && !isCardPick && !/\b(card|nav|xirr|net\s*worth|portfolio)\b/.test(ql)) {
      const mMap = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
      const mm = ql.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:\s+(\d{4}))?/);
      let whyYM = /\blast\s+month\b/.test(ql) ? (AVAILABLE_YMS.filter(x => x < (SELECTED_YM || latestYM)).slice(-1)[0] || '') : (SELECTED_YM || latestYM);
      if (mm) whyYM = AVAILABLE_YMS.slice().reverse().find(x => x.slice(5, 7) === mMap[mm[1]] && (!mm[2] || x.startsWith(mm[2]))) || whyYM;
      if (whyYM) {
        const c = computeMonthComparison(whyYM);
        if (c.monthsCnt) return { answer: whyAnswerText_(c), links: [{ label: 'Open breakdown', act: 'open_why', payload: { ym: c.ym } }, { label: 'Ask AI for more', act: 'deep_ai', payload: { q } }] };
      }
    }
    if (isAdvisory && !isAlertAsk && !isCardPick) return null;

    const latestYM = AVAILABLE_YMS.length ? AVAILABLE_YMS[AVAILABLE_YMS.length - 1] : fmtLocalISO(new Date()).slice(0, 7);
    const txnsAll = STATE.transactions || [];
    const livingAll = txnsAll.filter(t => (t.type === 'Expense' || t.type === 'Refund') && (!EXCL_LOANS || t.category !== 'Loans'));
    const isAllTime = /\b(till\s*now|so\s*far|all[\s-]*time|overall|ever|lifetime|in\s+all|all\s+transactions|check\s+in\s+all|entire\s+history|total\s+history)\b/i.test(ql);

    // 0. Named month detection (modal "may" guarded)
    const monthMap = { jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03', apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07', aug: '08', august: '08', sep: '09', sept: '09', september: '09', oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12' };
    const qlForMonth = ql.replace(/\bmay\s+(?:i|be|have|not|need|exceed|cross)\b/gi, '');
    const mNamed = qlForMonth.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(20\d{2}))?\b/i);
    let namedYM = '';
    if (mNamed) {
      const mm = monthMap[mNamed[1].toLowerCase()];
      const yy = mNamed[2] || '';
      const cand = AVAILABLE_YMS.slice().reverse().find(ym => ym.slice(5, 7) === mm && (!yy || ym.startsWith(yy)));
      if (cand) namedYM = cand;
    }

    // 0a. Conversational follow-up: "Check in all transactions", "Show all", "List them", "Full breakdown"
    let isFollowUpAll = /\b(check\s+in\s+all|all\s+transactions|show\s+all|list\s+all|list\s+them|full\s+list|full\s+breakdown|show\s+details|all\s+of\s+them|check\s+all)\b/i.test(ql);
    if (isFollowUpAll) {
      // v8.9.2: "Show all Amazon transactions" names a NEW subject — only bare follow-ups ("show all", "list them") reuse the last one
      const residual = ql.replace(/\b(check\s+in\s+all|all\s+transactions|show\s+all|list\s+all|list\s+them|full\s+list|full\s+breakdown|show\s+details|all\s+of\s+them|check\s+all)\b/gi, ' ')
        .replace(/\b(transactions?|txns?|spends?|payments?|the|my|me|of|in|for|please|show|list|all|them|those|these|details|entries|items|from|at|on|to|and|again|now)\b/gi, ' ')
        .replace(/[^a-z0-9\s]/gi, ' ').trim();
      if (/[a-z]{3,}/i.test(residual)) isFollowUpAll = false;
    }
    if (isFollowUpAll && !isCardPick) {
      let ctx = AI_LAST_CONTEXT;
      if (!ctx && AI_CHAT_HISTORY.length > 0) {
        // Recover entity from last user message if previous turn went to Gemini
        const lastUser = [...AI_CHAT_HISTORY].reverse().find(h => h.role === 'user' && !/all\s+transactions|show\s+all/i.test(h.text || ''));
        if (lastUser && lastUser.text) {
          const prevClean = String(lastUser.text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !/^(what|which|where|when|how|much|many|spend|spent|total|till|show|list|check|this|that|month|year|have|been|from|with|into|about|all)$/.test(w));
          if (prevClean.length) ctx = { kind: 'merchant', value: prevClean[prevClean.length - 1], label: prevClean[prevClean.length - 1] };
        }
      }
      if (ctx) {
        if (ctx.kind === 'tag') {
          const hits = livingAll.filter(t => String(t.eventTag || '').toLowerCase() === ctx.value.toLowerCase());
          if (hits.length) {
            const tot = hits.reduce((a, t) => a + effAmt(t), 0);
            return {
              answer: `**All ${ctx.label} Transactions (${hits.length}) — Total ${inr(tot)}:**\n${formatLocalTxnRows_(hits, 20)}` + (hits.length > 20 ? `\n*…and ${hits.length - 20} more in Ledger*` : ''),
              links: [{ label: `Filter ${ctx.label}`, act: 'open_txns_tag', payload: { tag: ctx.label, allTime: true } }]
            };
          }
        } else if (ctx.kind === 'merchant') {
          const needle = ctx.value.toLowerCase();
          const hits = txnsAll.filter(t => String(t.merchant || '').toLowerCase().includes(needle) || String(t.rawMerchant || '').toLowerCase().includes(needle));
          if (hits.length) {
            const tot = hits.reduce((a, t) => a + effAmt(t), 0);
            const title = hits[0].merchant || ctx.label;
            return {
              answer: `**All ${title} Transactions (${hits.length}) — Total ${inr(tot)}:**\n${formatLocalTxnRows_(hits, 25)}` + (hits.length > 25 ? `\n*…and ${hits.length - 25} more in Ledger*` : ''),
              links: [{ label: `Filter "${title}"`, act: 'open_txns_search', payload: { q: needle } }]
            };
          }
        } else if (ctx.kind === 'category') {
          const hits = livingAll.filter(t => String(t.category || '').toLowerCase() === ctx.value.toLowerCase());
          if (hits.length) {
            const tot = hits.reduce((a, t) => a + effAmt(t), 0);
            return {
              answer: `**All ${ctx.label} Transactions (${hits.length}) — Total ${inr(tot)}:**\n${formatLocalTxnRows_(hits, 20)}` + (hits.length > 20 ? `\n*…and ${hits.length - 20} more in Ledger*` : ''),
              links: [{ label: `Open Ledger`, act: 'open_txns' }]
            };
          }
        }
      }
    }

    // 0b. Relative day queries: today / yesterday
    if (/\b(today|yesterday)\b/i.test(ql) && /\b(spend|spent|expense|txns|transactions|how much|what|show|list)\b/i.test(ql)) {
      const d = new Date();
      if (/\byesterday\b/i.test(ql)) d.setDate(d.getDate() - 1);
      const iso = fmtLocalISO(d);
      const dayList = livingAll.filter(t => t.date === iso);
      const sum = dayList.reduce((a, t) => a + effAmt(t), 0);
      const label = /\byesterday\b/i.test(ql) ? 'Yesterday' : 'Today';
      if (!dayList.length) return { answer: `**${label} (${iso}):** **₹0** logged so far.`, links: [{ label: 'Open Ledger', act: 'open_txns' }] };
      const top = dayList.slice(0, 8).map(t => `- **${t.merchant || t.category}**: **${inr(effAmt(t))}** (${t.category})`).join('\n');
      return { answer: `**${label} (${iso}):** **${inr(sum)}** across ${dayList.length} txn${dayList.length > 1 ? 's' : ''}\n${top}`, links: [{ label: 'Open Ledger', act: 'open_txns' }] };
    }

    // 0c. Multi-month / YTD queries: last 3 months, this year, YTD
    if (/\b(last\s*3\s*months?|past\s*3\s*months?|3m|this\s*year|ytd)\b/i.test(ql) && /\b(spend|spent|expense|total|average|avg|how much)\b/i.test(ql) && !isCardPick) {
      const isYtd = /\b(this\s*year|ytd)\b/i.test(ql);
      const yms = isYtd ? AVAILABLE_YMS.filter(ym => ym.startsWith(latestYM.slice(0, 4))) : AVAILABLE_YMS.slice(-3);
      if (yms.length) {
        const stats = yms.map(ym => ({ ym, st: getMonthStats(ym) }));
        const tot = stats.reduce((a, x) => a + x.st.netLiving, 0);
        const avg = Math.round(tot / stats.length);
        const rows = stats.slice(-6).map(x => `| ${fmtMonthPretty(x.ym)} | **${inr(x.st.netLiving)}** | ${inr(x.st.baseline)} |`).join('\n');
        return {
          answer: `**${isYtd ? latestYM.slice(0, 4) + ' YTD' : 'Last ' + stats.length + ' Months'} Spend: ${inr(tot)}** (avg **${inr(avg)}/mo**)\n| Month | Net Spend | Baseline |\n|---|---|---|\n${rows}`,
          links: [{ label: 'Open Trends', act: 'open_trends' }]
        };
      }
    }

    // 1. Spend alerts / anomalies
    if (isAlertAsk) {
      const alerts = getActiveAnomalies();
      if (!alerts.length) return { answer: 'No active spend alerts right now — everything looks calm.', links: [{ label: 'Open Alerts', act: 'open_alerts' }] };
      const lines = alerts.slice(0, 6).map(a => `- **${a.title}** — ${a.detail || 'Review recommended'}`);
      return {
        answer: `You have **${alerts.length} active spend alert${alerts.length > 1 ? 's' : ''}**:\n${lines.join('\n')}`,
        links: [{ label: 'Open Alerts', act: 'open_alerts' }]
      };
    }

    // 2. Best card / swipe recommendation (local 5-factor check matching Cards tab)
    if (isCardPick) {
      const cards = (STATE.cards || []).filter(c => !c.archived);
      if (!cards.length) return null;
      const cat = inferLocalSpendCategory(ql) || 'misc';
      const amt = extractAmountFromAiQuery_(q);
      const todayD = new Date(); todayD.setHours(12, 0, 0, 0);
      const curYM = fmtLocalISO(todayD).slice(0, 7);
      const mtdBy = Object.create(null);
      (STATE.transactions || []).forEach(t => {
        if ((t.type === 'Expense' || t.type === 'Refund') && t.date && t.date.startsWith(curYM)) {
          const k = String(t.paymentMethod || '').toLowerCase();
          mtdBy[k] = (mtdBy[k] || 0) + effAmt(t);
        }
      });
      const rules = {
        swiggy: { re: /swiggy/i, capMo: 15000, why: '10% Swiggy cashback / Instamart & Dineout' },
        fuel: { re: /bpcl|octane/i, capMo: 10000, why: 'Accelerated BPCL valueback + surcharge waiver' },
        travel: { re: /makemytrip|mmt|marriott|diners|amex/i, capMo: 0, why: 'Accelerated hotel/flight miles & milestones' },
        amazon: { re: /amazon/i, capMo: 0, why: '5% Amazon cashback (Prime)' },
        upi: { re: /rupay/i, capMo: 0, why: 'UPI credit-card QR rewards' },
        dining: { re: /diners|swiggy|amex/i, capMo: 0, why: 'Accelerated dining points / Dineout stack' },
        forex: { re: /makemytrip|mmt|marriott|diners/i, capMo: 0, why: 'Strong intl points / milestone progress' },
        misc: { re: /amex|diners|marriott/i, capMo: 0, why: 'Counts toward high-value milestones' }
      };
      const r = rules[cat] || rules.misc;
      const calcFloat = bd => {
        const day = Number(bd); if (!day || day < 1 || day > 31) return 0;
        const dim = new Date(todayD.getFullYear(), todayD.getMonth() + 1, 0).getDate();
        let dt = new Date(todayD.getFullYear(), todayD.getMonth(), Math.min(day, dim), 12, 0, 0);
        if (dt <= todayD) {
          const ndim = new Date(todayD.getFullYear(), todayD.getMonth() + 2, 0).getDate();
          dt = new Date(todayD.getFullYear(), todayD.getMonth() + 1, Math.min(day, ndim), 12, 0, 0);
        }
        return Math.round((dt.getTime() - todayD.getTime()) / 86400000) + 20;
      };
      const ranked = cards.map(c => {
        const label = `${c.variant || ''} ${c.name || ''}`;
        const sheetCats = Array.isArray(c.bestCategories) ? c.bestCategories.map(x => String(x).toLowerCase()) : [];
        let score = 40;
        if (sheetCats.includes(cat)) score += 35;
        if (r.re.test(label)) score += 28;
        const floatD = calcFloat(c.billingDay);
        score += Math.min(12, Math.round(floatD / 4));
        const rem = Number(c.remainingSpend) || 0;
        if (rem > 0 && Number(c.feeInclGst) > 0) score += 8;
        const cap = Number(c.monthlyCap) || r.capMo || 0;
        const mtd = Math.max(0, mtdBy[String(c.name || '').toLowerCase()] || 0);
        const capLeft = (cap > 0 && r.re.test(label)) ? Math.max(0, cap - mtd) : null;
        if (capLeft !== null && amt > capLeft) score -= 18;
        return { name: c.variant || c.name, score, floatD, rem, capLeft };
      }).sort((a, b) => b.score - a.score);
      const top = ranked[0], run = ranked[1];
      const bits = [`Top pick for **${inr(amt)}** (${cat}): **${top.name}**`];
      const table = [`| Card | Float | Cap Left | Waiver Left |`, `|---|---|---|---|`];
      ranked.slice(0, 3).forEach(x => table.push(`| **${x.name}** | ${x.floatD}d | ${x.capLeft === null ? '—' : inrShort(x.capLeft)} | ${x.rem > 0 ? inrShort(x.rem) : 'Met'} |`));
      bits.push(table.join('\n'));
      bits.push(`*${r.why}*${run && top.capLeft !== null && amt > top.capLeft ? ` — consider splitting overflow onto **${run.name}**.` : '.'}`);
      return { answer: bits.join('\n\n'), links: [{ label: 'Open Cards', act: 'open_cards' }] };
    }

    // 3. Open / upcoming card bills
    if (/\b(bill|bills|due|unpaid|card\s*due)\b/i.test(ql) && !/\bhike|creep|subscri/i.test(ql)) {
      const open = (STATE.bills || []).filter(b => !/^paid$/i.test(b.status || '')).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
      if (!open.length) return { answer: 'No open credit card bills right now.', links: [{ label: 'Upcoming Bills', act: 'open_bills' }] };
      const tot = open.reduce((a, b) => a + Math.max(0, (Number(b.totalDue) || 0) - (Number(b.paidSoFar) || 0)), 0);
      const lines = open.slice(0, 6).map(b => {
        const rem = Math.max(0, (Number(b.totalDue) || 0) - (Number(b.paidSoFar) || 0));
        return `| **${b.cardName}** | ${inr(rem)} | ${b.dueDate || 'TBD'} |`;
      });
      return {
        answer: `**${open.length} open bill${open.length > 1 ? 's' : ''}** totaling **${inr(tot)}**:\n| Card | Due | Date |\n|---|---|---|\n${lines.join('\n')}`,
        links: [{ label: 'View Bills', act: 'open_bills' }, { label: 'Cash Timeline', act: 'open_cashflow' }]
      };
    }

    // 4. Claims / reimbursements
    if (/\b(claim|reimburs|work expense|owed)\b/i.test(ql)) {
      const claims = getClaimTransactions().filter(t => t.claimStatus !== 'Reimbursed');
      if (!claims.length) return { answer: 'All work claims appear settled — **₹0** pending.', links: [{ label: 'Claims Hub', act: 'open_claims' }] };
      const pending = claims.reduce((a, t) => a + Math.max(0, Math.abs(t.amount || 0) - (Number(t.recovered) || 0)), 0);
      return {
        answer: `**${claims.length} open claim${claims.length > 1 ? 's' : ''}** with **${inr(pending)}** pending recovery.`,
        links: [{ label: 'Open Claims', act: 'open_claims' }]
      };
    }

    // 5. Review queue
    if (/\b(review queue|needs review|pending review)\b/i.test(ql)) {
      const rq = STATE.reviewQueue || [];
      return {
        answer: rq.length ? `**${rq.length} item${rq.length > 1 ? 's' : ''}** waiting in Review Queue.` : 'Review Queue is clear (**0** pending).',
        links: [{ label: 'Open Review', act: 'open_review' }]
      };
    }

    // 6. Subscriptions
    if (/\b(subscri|recurring)\b/i.test(ql) && !/\bhike|creep|went up|increas/i.test(ql)) {
      const subs = STATE.subscriptions || [];
      if (!subs.length) return { answer: 'No active subscriptions detected.', links: [{ label: 'Open Trends', act: 'open_trends' }] };
      const mo = subs.reduce((a, s) => a + (/year|annual/i.test(s.cycle || '') ? (Number(s.amount) || 0) / 12 : (Number(s.amount) || 0)), 0);
      const top = subs.slice().sort((a, b) => (b.amount || 0) - (a.amount || 0)).slice(0, 6).map(s => `- **${s.merchant}**: **${inr(s.amount)}** / ${s.cycle || 'mo'}`);
      return {
        answer: `**${subs.length} subscriptions** (~**${inr(mo)}/mo** est.):\n${top.join('\n')}`,
        links: [{ label: 'Open Trends', act: 'open_trends' }]
      };
    }

    // 7. 30-day free cash / cash trough
    if (/\b(free cash|trough|cash\s*flow|cash buffer|safely spend|can i spend)\b/i.test(ql)) {
      const cf = build30DayCashflowProjection();
      const askAmt = /\b(can i spend|safely spend)\b/i.test(ql) ? extractAmountFromAiQuery_(q) : 0;
      let extra = '';
      if (askAmt > 0 && /\b(can i spend|safely spend)\b/i.test(ql)) {
        const after = cf.minBal - askAmt;
        extra = after >= 0
          ? `\n\nSpending **${inrShort(askAmt)}** leaves a projected trough of **${inrShort(after)}** (covered).`
          : `\n\nSpending **${inrShort(askAmt)}** would push your 30-day trough to **${inrShort(after)}** (shortfall).`;
      }
      return {
        answer: `- Starting liquid cash: **${inrShort(cf.startCash)}**\n- 30-day lowest trough: **${inrShort(cf.minBal)}** on ${cf.minDate}\n- Projected Day-30 cash: **${inrShort(cf.endCash)}**${extra}`,
        links: [{ label: 'Cash Timeline', act: 'open_cashflow' }]
      };
    }

    // 8. Net worth / assets / liabilities / allocation
    if (/\b(net\s*worth|gross asset|asset allocation|portfolio summary|liabilit|unrealized|how much do i have)\b/i.test(ql)) {
      const s = STATE.summary || {};
      const nw = (s.grossAssets || 0) - (s.totalLiabilities || 0);
      const alloc = (STATE.allocation || []).slice(0, 6).map(a => `| ${a.assetClass} | ${a.currentPct}% | ${a.targetPct}% | ${inrShort(a.currentValue)} |`).join('\n');
      return {
        answer: `**Liquid & Invested Net Worth: ${inrShort(nw)}**\n- Gross Assets: **${inrShort(s.grossAssets || 0)}** (Cash ${inrShort(s.liquidCash || 0)})\n- Liabilities: **${inrShort(s.totalLiabilities || 0)}**\n- Unrealized P/L: **${inrShort(s.unrealizedPL || 0)}**` +
          (alloc ? `\n\n| Asset Class | Actual | Target | Value |\n|---|---|---|---|\n${alloc}` : ''),
        links: [{ label: 'Open Wealth', act: 'open_wealth' }]
      };
    }

    // 9. Loans & EMIs
    if (/\b(loan|emi|mortgage|debt)\b/i.test(ql)) {
      const liabs = (STATE.liabilities || []).filter(l => !/revolving/i.test(l.type || ''));
      if (!liabs.length) return { answer: 'No active installment loans found.', links: [{ label: 'Open Wealth', act: 'open_wealth' }] };
      const totEmi = liabs.reduce((a, l) => a + (Number(l.emi) || 0), 0);
      const totOut = liabs.reduce((a, l) => a + (Number(l.outstanding) || 0), 0);
      const rows = liabs.slice(0, 6).map(l => `| **${l.name}** | ${inrShort(l.outstanding)} | ${inr(l.emi)} |`).join('\n');
      return {
        answer: `**${liabs.length} active loan${liabs.length > 1 ? 's' : ''}** — Total outstanding **${inrShort(totOut)}**, EMIs **${inr(totEmi)}/mo**:\n| Loan | Outstanding | EMI |\n|---|---|---|\n${rows}`,
        links: [{ label: 'Open Wealth', act: 'open_wealth' }]
      };
    }

    // 10. Top merchants
    if (/\b(top merchant|biggest merchant|most spent at|where did i spend)\b/i.test(ql)) {
      const scope = isAllTime ? livingAll : getMonthStats(namedYM || latestYM).living;
      const byM = Object.create(null);
      scope.forEach(t => { const k = (t.merchant || 'Unknown').trim(); byM[k] = (byM[k] || 0) + effAmt(t); });
      const top = Object.entries(byM).sort((a, b) => b[1] - a[1]).slice(0, 6);
      if (!top.length) return null;
      return {
        answer: `**Top merchants (${isAllTime ? 'All Loaded History' : fmtMonthPretty(namedYM || latestYM)}):**\n` + top.map((x, i) => `${i + 1}. **${x[0]}** — **${inr(x[1])}**`).join('\n'),
        links: [{ label: 'Open Ledger', act: 'open_txns' }]
      };
    }

    // 10B. v8.6 EventTag Lookup (Maternity/Baby, Home Setup, Car/Fuel, Work/Reimbursable, etc.) — supports "till now" & named months!
    const allTags = [...new Set(((STATE.meta && STATE.meta.eventTags) || []).concat(txnsAll.map(t => t.eventTag).filter(Boolean)))].filter(tg => tg && tg !== 'Baseline');
    const tagAliases = {
      maternity: 'Maternity/Baby', baby: 'Maternity/Baby', delivery: 'Maternity/Baby', hospital: 'Maternity/Baby',
      'home setup': 'Home Setup', furniture: 'Home Setup',
      'car/fuel': 'Car/Fuel', 'car fuel': 'Car/Fuel',
      reimbursable: 'Work/Reimbursable', 'work/reimbursable': 'Work/Reimbursable'
    };
    let matchedTag = allTags.find(tg => {
      const tl = tg.toLowerCase();
      if (ql.includes(tl)) return true;
      return tl.split('/').some(part => part.length >= 4 && new RegExp('\\b' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(ql));
    });
    if (!matchedTag) {
      for (const [kw, tgName] of Object.entries(tagAliases)) {
        if (new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(ql)) {
          const exists = allTags.find(t => t.toLowerCase() === tgName.toLowerCase());
          if (exists) { matchedTag = exists; break; }
        }
      }
    }
    if (matchedTag && !/\btravel\b/i.test(matchedTag)) { // let Travel go to Category unless explicitly tagged
      const tagHitsAll = livingAll.filter(t => String(t.eventTag || '').toLowerCase() === matchedTag.toLowerCase());
      const scoped = namedYM ? tagHitsAll.filter(t => t.date && t.date.startsWith(namedYM)) : tagHitsAll;
      if (scoped.length > 0) {
        AI_LAST_CONTEXT = { kind: 'tag', value: matchedTag, label: matchedTag };
        const tot = scoped.reduce((a, t) => a + effAmt(t), 0);
        const curMoSum = tagHitsAll.filter(t => t.date && t.date.startsWith(latestYM)).reduce((a, t) => a + effAmt(t), 0);
        const byM = Object.create(null);
        scoped.forEach(t => { const k = t.merchant || t.category || 'Other'; byM[k] = (byM[k] || 0) + effAmt(t); });
        const topM = Object.entries(byM).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([m, v]) => `- **${m}**: **${inr(v)}**`).join('\n');
        const span = `${scoped[scoped.length - 1].date} → ${scoped[0].date}`;
        const scopeLbl = namedYM ? fmtMonthPretty(namedYM) : `All Loaded History (${span})`;
        return {
          answer: `**${matchedTag} Spend (${scopeLbl}): ${inr(tot)}** across **${scoped.length} txn${scoped.length > 1 ? 's' : ''}**` +
            (!namedYM && curMoSum > 0 ? ` (${fmtMonthPretty(latestYM)}: **${inr(curMoSum)}**)` : '') +
            `\n${topM}`,
          links: [{ label: `View ${matchedTag}`, act: 'open_txns_tag', payload: { tag: matchedTag, allTime: !namedYM, ym: namedYM } }]
        };
      }
    }

    // 10C. v8.6 Natural-Language On-Device Merchant Search across ALL loaded transactions ("What all in firstcry?", "Saraogi", "Cordlife", "How much on Swiggy till now?")
    const stopWords = new Set([
      'what','which','where','when','who','how','much','many','all','the','this','that','these','those',
      'check','show','list','give','tell','find','search','look','into','from','with','have','has','had',
      'was','were','are','been','for','and','but','not','you','your','my','our','about','till','now','far',
      'ever','total','spend','spent','spending','expense','expenses','cost','paid','pay','transaction',
      'transactions','txn','txns','ledger','history','overall','month','months','year','years','last',
      'recent','current','previous','please','can','could','would','should','more','detail','details',
      'breakdown','item','items','budget','left','remaining','burn','pace','food','dining','groceries',
      'shopping','travel','fuel','transport','medical','insurance','rent','utilities','loans','bills',
      'misc','investment','salary','income','refund','order','orders','payments','payment','costs','endured','endure','incurred','incur','did','does','doing','made','done','make','towards','regarding','related','about','much','went','gone','charges','charge','money','rupees','inr','since','during','between','only'
    ]);
    const qCleanForMerch = qlForMonth.replace(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|20\d{2})\b/gi, '');
    const tokens = qCleanForMerch.replace(/[^a-z0-9&'\s-]/g, ' ').split(/\s+/).map(w => w.trim()).filter(w => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));
    if (tokens.length > 0 && tokens.length <= 4) {
      // Match all tokens first (e.g., "swiggy instamart"), else any strong token >= 4 chars (e.g., "firstcry")
      let mHits = txnsAll.filter(t => {
        const hay = `${t.merchant || ''} ${t.rawMerchant || ''} ${t.eventTag || ''}`.toLowerCase();
        return tokens.every(tk => hay.includes(tk));
      });
      let matchedNeedle = tokens.join(' ');
      if (!mHits.length) {
        const strong = tokens.filter(tk => tk.length >= 4).sort((a, b) => b.length - a.length);
        for (let si = 0; si < strong.length; si++) {
          const cand = txnsAll.filter(t => `${t.merchant || ''} ${t.rawMerchant || ''} ${t.eventTag || ''}`.toLowerCase().includes(strong[si]));
          if (cand.length > 0) { mHits = cand; matchedNeedle = strong[si]; break; }
        }
      }
      if (mHits.length > 0) {
        const scopedHits = namedYM ? mHits.filter(t => t.date && t.date.startsWith(namedYM)) : mHits;
        const showHits = scopedHits.length ? scopedHits : mHits;
        const canonName = showHits[0].merchant || matchedNeedle;
        AI_LAST_CONTEXT = { kind: 'merchant', value: matchedNeedle, label: canonName };
        const totScoped = showHits.reduce((a, t) => a + effAmt(t), 0);
        const curMoHits = mHits.filter(t => t.date && t.date.startsWith(latestYM));
        const totCurMo = curMoHits.reduce((a, t) => a + effAmt(t), 0);
        const span = `${showHits[showHits.length - 1].date} → ${showHits[0].date}`;
        const scopeNote = namedYM ? fmtMonthPretty(namedYM) : `${showHits.length} txn${showHits.length > 1 ? 's' : ''} (${span})`;
        return {
          answer: `**${canonName} — ${inr(totScoped)}** across ${scopeNote}` +
            (!namedYM && curMoHits.length > 0 && curMoHits.length < showHits.length ? ` (${fmtMonthPretty(latestYM)}: **${inr(totCurMo)}**)` : '') +
            `\n${formatLocalTxnRows_(showHits, 12)}` +
            (showHits.length > 12 ? `\n*…and ${showHits.length - 12} more — tap below to view all*` : ''),
          links: [{ label: `Filter "${canonName}"`, act: 'open_txns_search', payload: { q: matchedNeedle } }]
        };
      }
    }

    // 11. Category or overall month vs last month / budget (with All-Time support & NO-HIJACK guard!)
    if (namedYM || /\b(spend|spent|budget|left|remaining|burn|pace|expense)\b/i.test(ql)) {
      const tgtYM = namedYM || latestYM;
      const cur = getMonthStats(tgtYM);
      const tgtIdx = AVAILABLE_YMS.indexOf(tgtYM);
      const tgtPrevYM = tgtIdx > 0 ? AVAILABLE_YMS[tgtIdx - 1] : '';
      const prev = tgtPrevYM ? getMonthStats(tgtPrevYM) : null;
      const cats = Object.keys(Object.assign({}, STATE.budgets || {}, cur.byCat || {}, prev ? prev.byCat : {}));
      const aliases = {
        dining: ['food', 'dining', 'restaurant', 'swiggy', 'zomato'],
        food: ['food', 'dining', 'restaurant'],
        grocer: ['grocer', 'instamart', 'blinkit', 'zepto'],
        fuel: ['fuel', 'petrol', 'transport', 'commute'],
        travel: ['travel', 'flight', 'hotel'],
        shop: ['shopping', 'online', 'amazon'],
        medical: ['medical', 'health', 'pharma', 'doctor'],
        insur: ['insurance', 'lic', 'policy', 'premium', 'ergo', 'acko', 'aig', 'bupa'],
        rent: ['rent', 'housing', 'society'],
        utilit: ['utilit', 'electric', 'wifi', 'broadband', 'bill']
      };
      let matchedCat = cats.find(c => ql.includes(c.toLowerCase()));
      if (!matchedCat) {
        for (const [kw, targets] of Object.entries(aliases)) {
          if (ql.includes(kw)) {
            matchedCat = cats.find(c => targets.some(t => c.toLowerCase().includes(t)));
            if (matchedCat) break;
          }
        }
      }
      if (matchedCat) {
        AI_LAST_CONTEXT = { kind: 'category', value: matchedCat, label: matchedCat };
        if (isAllTime && !namedYM) {
          const allHits = livingAll.filter(t => t.category === matchedCat);
          const totAll = allHits.reduce((a, t) => a + effAmt(t), 0);
          return {
            answer: `**${matchedCat} (All Loaded History): ${inr(totAll)}** across ${allHits.length} txns (${fmtMonthPretty(latestYM)}: **${inr(cur.byCat[matchedCat] || 0)}**)\n${formatLocalTxnRows_(allHits, 8)}`,
            links: [{ label: `View ${matchedCat}`, act: 'open_txns_cat', payload: { ym: latestYM, cat: matchedCat } }]
          };
        }
        const cv = Math.round(cur.byCat[matchedCat] || 0);
        const pv = prev ? Math.round(prev.byCat[matchedCat] || 0) : 0;
        const cap = Number((STATE.budgets || {})[matchedCat]) || 0;
        const delta = prev && pv > 0 ? Math.round(((cv - pv) / pv) * 100) : null;
        return {
          answer: `**${matchedCat} — ${fmtMonthPretty(tgtYM)}:** **${inr(cv)}**` +
            (cap > 0 ? ` (${Math.round((cv / cap) * 100)}% of **${inr(cap)}** budget, ${cv <= cap ? '**' + inr(cap - cv) + ' left**' : '**' + inr(cv - cap) + ' over**'})` : '') +
            (prev ? `\n- Previous month (${fmtMonthPretty(tgtPrevYM)}): **${inr(pv)}**${delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta}%)` : ''}` : ''),
          links: [{ label: `View ${matchedCat}`, act: 'open_txns_cat', payload: { ym: tgtYM, cat: matchedCat } }]
        };
      }
      // v8.6 NO-HIJACK GUARD: If user asked about a specific unknown topic/entity (unmatched tokens left), let Gemini answer instead of returning generic Month Net Spend!
      if (tokens.length > 0 && !namedYM) return null;

      const pct = cur.totalBudget > 0 ? Math.round((cur.netLiving / cur.totalBudget) * 100) : 0;
      const pvTot = prev ? Math.round(prev.netLiving) : 0;
      const dTot = prev && pvTot > 0 ? Math.round(((cur.netLiving - pvTot) / pvTot) * 100) : null;
      return {
        answer: `**${fmtMonthPretty(tgtYM)} Net Spend: ${inr(cur.netLiving)}**` +
          (cur.totalBudget > 0 ? ` (${pct}% of **${inr(cur.totalBudget)}** budget)` : '') +
          `\n- Baseline: **${inr(cur.baseline)}** · Safe Pace: **${inr(cur.safeDailyPace)}/d** (${cur.daysLeft}d left)` +
          (prev ? `\n- Previous month (${fmtMonthPretty(tgtPrevYM)}): **${inr(pvTot)}**${dTot !== null ? ` (${dTot >= 0 ? '+' : ''}${dTot}%)` : ''}` : ''),
        links: [{ label: 'Open Ledger', act: 'open_txns_cat', payload: { ym: tgtYM, cat: '' } }]
      };
    }

    return null;
  }

  async function submitAiQuestion(qText, opts){
    const o = opts || {};
    const q = String(qText || '').trim();
    if (!q) return;
    stopAiDictation(true);
    stopAiSpeech();
    abortAiRequest(true);

    AI_LAST_PROMPT = q;
    const log = $('aiChatLog');
    const welcome = $('aiWelcome');
    if (welcome) welcome.remove();
    if ($('aiStarterChips')) $('aiStarterChips').classList.add('show');

    const userDiv = document.createElement('div');
    userDiv.className = 'ai-msg user';
    userDiv.textContent = q;
    log.appendChild(userDiv);

    const inp = $('aiChatInput');
    if (inp) { inp.value = ''; autoResizeAiInput(); }
    scrollAiBottom(true);

    // Layer 1: 0 ms Client Instant Engine (unless user explicitly requested AI deep dive)
    if (!o.forceAi) {
      const local = tryLocalInstantAnswer(q);
      if (local && local.answer) {
        const botDiv = document.createElement('div');
        botDiv.className = 'ai-msg bot';
        botDiv.innerHTML = formatAiMarkdown(local.answer);
        appendAiActions(botDiv, local.answer, { links: local.links });
        log.appendChild(botDiv);
        if ($('aiModelBadge')) $('aiModelBadge').textContent = 'Live';
        AI_CHAT_HISTORY.push({ role: 'user', text: q }, { role: 'assistant', text: local.answer });
        scrollAiBottom(false);
        return;
      }
    }

    // Layer 2/3: Fast Gemini Chat Lane with AbortController + staged progress indicator
    AI_LAST_CONTEXT = null;
    const mySeq = ++AI_REQ_SEQ;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    AI_ABORT_CTRL = ctrl;
    setAiSendMode('stop');

    const thinkDiv = document.createElement('div');
    thinkDiv.className = 'ai-msg bot';
    thinkDiv.innerHTML = '<div class="ai-typing"><span class="ai-dots"><i></i><i></i><i></i></span><span id="aiThinkStage">Checking your ledger…</span></div>';
    log.appendChild(thinkDiv);
    scrollAiBottom(true);

    const setStage = txt => {
      if (mySeq !== AI_REQ_SEQ) return;
      const st = thinkDiv.querySelector('#aiThinkStage');
      if (st) morphText(st, txt, 0);
    };
    AI_STAGES_TIMER.push(setTimeout(() => setStage('Composing answer…'), 1700));
    AI_STAGES_TIMER.push(setTimeout(() => setStage('Almost there…'), 4600));

    try {
      const tok = getActiveToken();
      const payload = { question: q, selectedYM: SELECTED_YM, exclLoans: EXCL_LOANS, history: AI_CHAT_HISTORY.slice(-4), deviceLabel: getDeviceLabel() };
      const res = await callServer(
        'askFoldLedger',
        [tok, payload],
        Object.assign({ action: 'ask_fold_ledger', token: tok }, payload),
        ctrl ? { signal: ctrl.signal } : undefined
      );
      if (mySeq !== AI_REQ_SEQ) return;
      clearAiStageTimers();
      AI_ABORT_CTRL = null;
      setAiSendMode('send');

      if (res && res.status === 'ok') {
        thinkDiv.innerHTML = formatAiMarkdown(res.answer);
        if ($('aiModelBadge')) $('aiModelBadge').textContent = 'Live';
        appendAiActions(thinkDiv, res.answer, { links: inferFollowupLinks_(q) });
        AI_CHAT_HISTORY.push({ role: 'user', text: q }, { role: 'assistant', text: res.answer });
        scrollAiBottom(false);
      } else if (res && res.status === 'unauthorized') {
        $('aiChatSheet').classList.remove('show');
        await fullSignOut('Session expired. Please unlock again.');
      } else {
        const msg = (res && res.message) || 'Could not reach Gemini right now.';
        thinkDiv.innerHTML = `<div>${esc(msg)}</div>`;
        appendAiActions(thinkDiv, '', { retryQuestion: q, retryForceAi: true });
        scrollAiBottom(false);
      }
    } catch (err) {
      if (mySeq !== AI_REQ_SEQ) return;
      clearAiStageTimers();
      AI_ABORT_CTRL = null;
      setAiSendMode('send');
      const aborted = err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')));
      thinkDiv.innerHTML = `<div>${aborted ? 'Stopped.' : ('Offline or connection error: ' + esc((err && err.message) || 'network error'))}</div>`;
      appendAiActions(thinkDiv, '', { retryQuestion: q, retryForceAi: true });
      scrollAiBottom(false);
    }
  }

  function inferFollowupLinks_(q){
    const ql = String(q || '').toLowerCase();
    const out = [];
    if (/\b(card|swipe|waiver|float|marriott|hotel|flight)\b/.test(ql)) out.push({ label: 'Open Cards', act: 'open_cards' });
    if (/\b(bill|due|cash\s*flow|trough|1\.5l|spend)\b/.test(ql)) out.push({ label: 'Cash Timeline', act: 'open_cashflow' });
    if (/\b(net\s*worth|portfolio|xirr|holding|allocat|fire)\b/.test(ql)) out.push({ label: 'Open Wealth', act: 'open_wealth' });
    if (/\b(trim|cut|trend|subscri|dining|food)\b/.test(ql)) out.push({ label: 'Open Trends', act: 'open_trends' });
    return out.slice(0, 2);
  }

  function openAskSheet(){
    renderAiStarters();
    if (AI_CHAT_HISTORY.length > 0 && $('aiStarterChips')) $('aiStarterChips').classList.add('show');
    $('aiChatSheet').classList.add('show');
    // Only auto-focus on desktop so mobile opens cleanly onto the personalized starter cards!
    if (window.innerWidth >= 900) {
      setTimeout(() => { if ($('aiChatInput')) $('aiChatInput').focus(); }, 180);
    }
  }

  $('askAiBtn').addEventListener('click', () => { triggerSquash($('askAiBtn')); openAskSheet(); });
  $('aiChatClose').addEventListener('click', () => { stopAiDictation(true); abortAiRequest(true); stopAiSpeech(); $('aiChatSheet').classList.remove('show'); });
  $('aiChatSheet').addEventListener('click', e => {
    if (e.target === $('aiChatSheet')) { stopAiDictation(true); abortAiRequest(true); stopAiSpeech(); $('aiChatSheet').classList.remove('show'); }
  });
  $('aiClearBtn').addEventListener('click', () => {
    stopAiDictation(true); abortAiRequest(true); stopAiSpeech();
    AI_CHAT_HISTORY = []; AI_LAST_CONTEXT = null;
    resetAiChatDom();
  });
  $('aiChatLog').addEventListener('click', e => {
    const b = e.target.closest('[data-ai-q]');
    if (b) submitAiQuestion(b.dataset.aiQ);
  });
  $('aiChatLog').addEventListener('scroll', () => {
    const jump = $('aiJumpBottomBtn');
    if (jump && isAiNearBottom()) jump.classList.remove('show');
  }, { passive: true });
  $('aiJumpBottomBtn').addEventListener('click', () => scrollAiBottom(true));
  $('aiStarterChips').addEventListener('click', e => {
    const b = e.target.closest('[data-ai-q]');
    if (b) submitAiQuestion(b.dataset.aiQ);
  });
  $('aiChatInput').addEventListener('input', autoResizeAiInput);
  $('aiChatInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ($('aiChatSendBtn').getAttribute('data-mode') !== 'stop') submitAiQuestion($('aiChatInput').value);
    }
  });
  $('aiChatSendBtn').addEventListener('click', () => {
    if ($('aiChatSendBtn').getAttribute('data-mode') === 'stop') abortAiRequest(false);
  });
  $('aiChatForm').addEventListener('submit', e => {
    e.preventDefault();
    if ($('aiChatSendBtn').getAttribute('data-mode') === 'stop') abortAiRequest(false);
    else submitAiQuestion($('aiChatInput').value);
  });
  $('aiVoiceCancelBtn').addEventListener('click', () => stopAiDictation(true));
  $('aiMicBtn').addEventListener('click', () => startAiDictation());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (AI_DICT_ACTIVE || AI_MIC_REC)) stopAiDictation(true);
  });

  // --- TIER 2.5: PWA VOICE DICTATION INSIDE + LOG MODAL ---
  async function parseSpokenIntoQuickLog(spokenText){
    if (!spokenText) return;
    if (!navigator.onLine) {
      $('voiceBarTitle').innerHTML = ic('mic') + 'Offline — AI parsing paused';
      $('voiceBarSub').textContent = 'Fill fields below to queue offline';
      return toast('Voice AI requires internet — type amount below to queue offline');
    }
    $('voiceBarTitle').innerHTML = ic('sparkle') + 'Gemini parsing voice note…';
    $('voiceBarSub').textContent = `"${spokenText}"`;
    $('voiceDictateBtn').disabled = true;
    try {
      const tok = getActiveToken();
      const res = await callServer('parseFoldVoiceLog', [tok, { spokenText }], { action: 'parse_voice_log', token: tok, spokenText });
      if (res && res.status === 'ok' && res.extracted) {
        const ex = res.extracted;
        if (ex.amount > 0) $('qlAmt').value = String(ex.amount);
        if (ex.date) $('qlDate').value = ex.date;
        if (ex.merchant) $('qlMerch').value = ex.merchant;
        if (ex.type && [...$('qlType').options].some(o => o.value === ex.type)) {
          $('qlType').value = ex.type;
          const isExpV = ex.type === 'Expense';
          $('qlRec').disabled = !isExpV;
          $('qlRec').value = (isExpV && ex.recovered > 0) ? String(Math.min(ex.amount || 0, ex.recovered)) : '0';
        }
        if (ex.category && [...$('qlCat').options].some(o => o.value === ex.category)) $('qlCat').value = ex.category;
        if (ex.eventTag && [...$('qlTag').options].some(o => o.value === ex.eventTag)) $('qlTag').value = ex.eventTag;
        if (ex.paymentMethod && [...$('qlAcct').options].some(o => o.value === ex.paymentMethod)) $('qlAcct').value = ex.paymentMethod;
        $('voiceBarTitle').innerHTML = ic('checkCircle') + 'Voice Note Parsed!';
        toast('Voice note auto-filled — tap Log to save!');
      } else if (res && res.status === 'unauthorized') {
        $('quickLogSheet').classList.remove('show');
        await fullSignOut('Session expired. Please unlock again.');
      } else {
        $('voiceBarTitle').innerHTML = ic('mic') + 'Could not parse voice note';
        $('voiceBarSub').textContent = (res && res.message) || 'Try including amount & item';
      }
    } catch (err) {
      $('voiceBarTitle').innerHTML = ic('mic') + 'Voice parse error';
      $('voiceBarSub').textContent = err.message;
    } finally {
      $('voiceDictateBtn').disabled = false;
    }
  }
  $('voiceDictateBtn').addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      try {
        const rec = new SR();
        let gotEv = false;
        rec.lang = 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1;
        $('voiceBarTitle').innerHTML = ic('mic') + 'Dictating… speak now';
        $('voiceDictateBtn').textContent = 'Listening…';
        const wd = setTimeout(() => {
          if (!gotEv) {
            try { rec.stop(); } catch (_) {}
            $('voiceDictateBtn').innerHTML = ic('mic') + 'Speak';
            const typed = prompt('Use the iPhone keyboard mic to dictate (e.g. "Spent 450 on vegetables in cash"):');
            if (typed) parseSpokenIntoQuickLog(typed);
          }
        }, 2200);
        rec.onstart = () => { gotEv = true; clearTimeout(wd); };
        rec.onresult = ev => {
          gotEv = true; clearTimeout(wd);
          let finalTxt = '', interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const p = ev.results[i][0] ? ev.results[i][0].transcript : '';
            if (ev.results[i].isFinal) finalTxt += p; else interim += p;
          }
          $('voiceBarSub').textContent = (finalTxt || interim || '').trim();
          if (finalTxt.trim()) {
            try { rec.stop(); } catch (_) {}
            $('voiceDictateBtn').innerHTML = ic('mic') + 'Speak';
            parseSpokenIntoQuickLog(finalTxt.trim());
          }
        };
        rec.onerror = () => {
          gotEv = true; clearTimeout(wd);
          $('voiceDictateBtn').innerHTML = ic('mic') + 'Speak';
          const typed = prompt('Dictate with iPhone keyboard mic (e.g. "Spent 450 on vegetables in cash"):');
          if (typed) parseSpokenIntoQuickLog(typed);
        };
        rec.onend = () => { clearTimeout(wd); if ($('voiceDictateBtn').textContent === 'Listening…') $('voiceDictateBtn').innerHTML = ic('mic') + 'Speak'; };
        rec.start();
        return;
      } catch (_) {}
    }
    const typed = prompt('Type or dictate with iPhone keyboard mic (e.g. "Spent 450 on vegetables in cash"):');
    if (typed) parseSpokenIntoQuickLog(typed);
  });

  // --- TIER 2.6: FAMILY "IN CASE OF EMERGENCY" (ICE) VAULT BRIEF ---
  function buildIceBriefHtml(hideBalances, notesText){
    const accts = ((STATE && STATE.accounts) || []).filter(a => !a.archived);
    const banks = accts.filter(a => /bank account/i.test(a.type || ''));
    const cards = ((STATE && STATE.cards) || []).filter(c => !c.archived);
    const liabs = ((STATE && STATE.liabilities) || []).filter(l => !/revolving/i.test(l.type || ''));
    const holds = (STATE && STATE.holdings) || [];
    const ins = ((STATE && STATE.subscriptions) || []).filter(x => /insur|lic|tata aig|ergo|acko|health|term/i.test(`${x.merchant || ''} ${x.name || ''}`));
    const today = fmtLocalISO(new Date());
    const valCell = v => hideBalances ? '<em>Hidden (Directory-Only)</em>' : inrShort(v);

    return `<div style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#0F172A;max-width:780px;margin:0 auto;padding:24px;">
      <h1 style="margin:0 0 4px;">Family Emergency Financial Directory (ICE Brief)</h1>
      <p style="color:#64748B;margin:0 0 18px;">Generated ${esc(today)} via Auto Wealth OS • Zero passwords, PINs, or account numbers included.</p>
      ${notesText ? `<div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:12px 14px;margin-bottom:18px;"><strong>Emergency Contacts, CA & Nominee Notes:</strong><div style="white-space:pre-wrap;margin-top:4px;font-size:13px;">${esc(notesText)}</div></div>` : ''}
      <h3>1. Active Bank Accounts (${banks.length})</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><tr><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Bank Account</th><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Balance</th></tr>${banks.map(b => `<tr><td style="border:1px solid #CBD5E1;padding:8px;">${esc(b.name)}</td><td style="border:1px solid #CBD5E1;padding:8px;">${valCell(b.balance || 0)}</td></tr>`).join('')}</table>
      <h3>2. Active Loans & Mortgages (${liabs.length})</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><tr><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Loan</th><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Lender & EMI Day</th><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Outstanding</th></tr>${liabs.map(l => `<tr><td style="border:1px solid #CBD5E1;padding:8px;">${esc(l.name)}</td><td style="border:1px solid #CBD5E1;padding:8px;">${esc(l.lender)} (Day ${l.emiDay || 10})</td><td style="border:1px solid #CBD5E1;padding:8px;">${valCell(l.outstanding || 0)}</td></tr>`).join('') || '<tr><td colspan="3" style="border:1px solid #CBD5E1;padding:8px;">None</td></tr>'}</table>
      <h3>3. Investments & Retirement Holdings (${holds.length})</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><tr><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Asset</th><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Class / Ticker</th><th style="border:1px solid #CBD5E1;padding:8px;background:#F1F5F9;text-align:left;">Value</th></tr>${holds.map(h => `<tr><td style="border:1px solid #CBD5E1;padding:8px;">${esc(h.name)}</td><td style="border:1px solid #CBD5E1;padding:8px;">${esc(h.assetClass)} (${esc(h.ticker || '—')})</td><td style="border:1px solid #CBD5E1;padding:8px;">${valCell(h.currentValue || 0)}</td></tr>`).join('')}</table>
      <h3>4. Active Credit Cards (${cards.length}) & Insurance (${ins.length})</h3>
      <p style="font-size:13px;"><strong>Credit Cards:</strong> ${cards.map(c => esc(c.variant || c.name)).join(' • ') || 'None'}</p>
      <p style="font-size:13px;"><strong>Detected Insurance Policies:</strong> ${ins.map(x => esc(x.merchant || x.name)).join(' • ') || 'List policy numbers in Nominee Notes above'}</p>
    </div>`;
  }
  async function exportEncryptedIceHtml(innerHtml, passphrase){
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const aesKey = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, new TextEncoder().encode(innerHtml));
    const pkg = JSON.stringify({ s: b64uEncode(salt), iv: b64uEncode(iv), ct: b64uEncode(ct) });
    const standalone = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Family ICE Vault Brief (Encrypted)</title><style>body{font-family:-apple-system,sans-serif;background:#0B1120;color:#F8FAFC;margin:0;padding:24px;min-height:100vh;display:grid;place-items:center;}.box{background:#111827;border:1px solid #334155;border-radius:22px;padding:26px;max-width:400px;width:100%;}input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #475569;background:#0F172A;color:#fff;font-size:15px;margin:12px 0;}button{width:100%;padding:12px;border:none;border-radius:12px;background:#2563EB;color:#fff;font-size:15px;font-weight:700;cursor:pointer;}#out{display:none;background:#fff;color:#0F172A;border-radius:16px;width:100%;max-width:820px;}</style></head><body><div class="box" id="gate"><h2 style="margin:0 0 6px;">${ic('lock')}Family ICE Vault Brief</h2><p style="font-size:13px;color:#94A3B8;margin:0 0 8px;">AES-GCM-256 offline encrypted directory. Enter the family passphrase to decrypt locally.</p><input id="pw" type="password" placeholder="Enter family passphrase"><button id="go">Unlock Brief</button><div id="err" style="color:#F87171;font-size:13px;margin-top:10px;"></div></div><div id="out"></div><script>const P=${pkg};const dec=s=>{const p=s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4);return Uint8Array.from(atob(p),c=>c.charCodeAt(0));};const runUnlock=async()=>{if(!window.crypto||!crypto.subtle){document.getElementById('err').textContent='Open this file in Safari, Chrome, or Edge to decrypt locally.';return;}try{const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(document.getElementById('pw').value),'PBKDF2',false,['deriveKey']);const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:dec(P.s),iterations:600000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt']);const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(P.iv)},k,dec(P.ct));document.getElementById('gate').style.display='none';const o=document.getElementById('out');o.innerHTML=new TextDecoder().decode(pt);o.style.display='block';}catch(_){document.getElementById('err').textContent='Incorrect passphrase.';}};document.getElementById('go').onclick=runUnlock;document.getElementById('pw').onkeydown=e=>{if(e.key==='Enter')runUnlock();};<\/script></body></html>`;
    const blob = new Blob([standalone], { type: 'text/html;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Family_ICE_Brief_Encrypted_${fmtLocalISO(new Date())}.html`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast('Encrypted Emergency Brief exported');
  }
  // v8.8: emergency notes (nominee, policy numbers, kit location) are sealed with the vault key — never stored in plain text.
  const ICE_SEALED_KEY = 'fold_ice_notes_sealed';
  let ICE_SAVE_T = null;
  async function loadIceNotes(){
    try {
      const raw = safeGet(ICE_SEALED_KEY);
      if (raw) {
        const v = await openJson(JSON.parse(raw));
        if (v === undefined) return { locked: true, text: '' };      // sealed with Face ID key; not unlocked right now
        return { locked: false, text: (v && typeof v.notes === 'string') ? v.notes : '' };
      }
      const legacy = safeGet('fold_ice_notes');                      // one-time migration from v8.7 and earlier
      if (legacy) {
        await saveIceNotes(legacy);
        try { localStorage.removeItem('fold_ice_notes'); } catch (_) {}
        return { locked: false, text: legacy };
      }
    } catch (_) {}
    return { locked: false, text: '' };
  }
  async function saveIceNotes(text){
    try { safeSet(ICE_SEALED_KEY, JSON.stringify(await sealJson({ notes: String(text || '') }))); } catch (_) {}
  }
  async function openIceBriefSheet(){
    const iceState = await loadIceNotes();
    const savedNotes = iceState.text || 'CA Contact: \nPrimary Nominee: \nTerm / Health Insurance Policy Nos: \nPassword Manager Emergency Kit Location: ';
    $('iceBriefBody').innerHTML = `
      <p class="sec-sub u17">Exports an offline directory of your accounts, loans, and holdings with no passwords or PINs.</p>
      <label class="chk-line u17"><input type="checkbox" id="iceHideBalChk" checked> Hide balances (directory only)</label>
      <label class="field-label" for="iceNotesTxt">Emergency Contacts & Nominee Notes</label>
      <textarea id="iceNotesTxt" rows="4" style="width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card-2);font-family:inherit;font-size:13px;margin-bottom:10px;">${esc(savedNotes)}</textarea>
      <label class="field-label" for="icePassInp">Passphrase for Encrypted Export</label>
      <input id="icePassInp" type="password" class="input-box" placeholder="Family passphrase (10+ characters)" style="padding:10px 12px;font-size:13px;margin-bottom:12px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn-primary" id="iceExportEncBtn" style="font-size:13px;">Encrypted HTML</button>
        <button type="button" class="btn-outline u25" id="icePrintBtn">Print / PDF</button>
      </div>`;
    if (iceState.locked) {
      $('iceNotesTxt').value = '';
      $('iceNotesTxt').disabled = true;
      $('iceNotesTxt').placeholder = 'Your saved notes are sealed with Face ID. Unlock with Face ID to view or edit them.';
    }
    $('iceNotesTxt').addEventListener('input', e => {
      clearTimeout(ICE_SAVE_T);
      const v = e.target.value;
      ICE_SAVE_T = setTimeout(() => saveIceNotes(v), 400);
    });
    $('icePrintBtn').addEventListener('click', () => {
      if (iceState.locked) toast('Notes are locked with Face ID — unlock with Face ID first to include them.');
      const htmlStr = buildIceBriefHtml($('iceHideBalChk').checked, $('iceNotesTxt').value.trim());
      const w = window.open('', '_blank');
      if (!w) return toast('Allow popups to print/save PDF');
      w.document.write(`<!doctype html><html><head><title>Family ICE Brief</title></head><body>${htmlStr}</body></html>`);
      w.document.close(); setTimeout(() => w.print(), 250);
    });
    $('iceExportEncBtn').addEventListener('click', async () => {
      if (iceState.locked) toast('Notes are locked with Face ID — unlock with Face ID first to include them.');
      const pw = $('icePassInp').value.trim();
      if (pw.length < 10) return toast('Use a family passphrase of at least 10 characters (a short sentence works well)');
      const htmlStr = buildIceBriefHtml($('iceHideBalChk').checked, $('iceNotesTxt').value.trim());
      await exportEncryptedIceHtml(htmlStr, pw);
    });
    $('iceBriefSheet').classList.add('show');
  }
  $('openIceBriefBtn').addEventListener('click', openIceBriefSheet);
  const flushIceSave_ = () => { if (ICE_SAVE_T) { clearTimeout(ICE_SAVE_T); ICE_SAVE_T = null; if ($('iceNotesTxt') && !$('iceNotesTxt').disabled) saveIceNotes($('iceNotesTxt').value); } };
  $('iceBriefClose').addEventListener('click', () => { flushIceSave_(); $('iceBriefSheet').classList.remove('show'); });
  $('iceBriefSheet').addEventListener('click', e => { if (e.target === $('iceBriefSheet')) { flushIceSave_(); $('iceBriefSheet').classList.remove('show'); } });

  // ==================== v7.6 iOS 27.3 LIQUID GLASS & NATIVE PHYSICS RUNTIME ====================
  (function initIos27Runtime(){
    // 1. Restore Liquid Glass preference
    const savedGlass = safeGet('fold_glass_mode');
    if (savedGlass) document.documentElement.setAttribute('data-glass', savedGlass);

    // 2. Sliding Liquid Glass Capsule Indicator + Detached Ask Orb
    const tabOrder = ['month', 'txns', 'trends', 'cards', 'wealth'];
    const tabTitles = { month: 'This Month', txns: 'Transactions', trends: 'Trends', cards: 'Cards', wealth: 'Wealth' };
    const pill = $('navGlassPill');
    const inlineTitle = $('topInlineTitle');
    const updateDockPill = (tab) => {
      const idx = Math.max(0, tabOrder.indexOf(tab || ACTIVE_TAB));
      if (pill) pill.style.transform = `translate3d(${idx * 100}%, 0, 0)`;
      if (inlineTitle) inlineTitle.textContent = tabTitles[tab || ACTIVE_TAB] || 'Auto Wealth OS';
    };
    // 2b. Collapsing Large Title Scroll Observer
    const topbarEl = document.querySelector('.topbar');
    let lastScrollY = window.scrollY || 0;
    const dockEl = $('iosDockShell');
    const syncCollapse = () => {
      const y = window.scrollY || 0;
      if (topbarEl) topbarEl.classList.toggle('collapsed', y > 40);
      if (dockEl) {
        const dy = y - lastScrollY;
        if (y <= 40 || dy < -4) dockEl.classList.remove('is-compact');
        else if (y > 90 && dy > 6) dockEl.classList.add('is-compact');
      }
      lastScrollY = y;
    };

    const closeDockMenus = () => {
      if ($('dockPopBackdrop')) $('dockPopBackdrop').classList.remove('show');
      if ($('dockOrbMenu')) $('dockOrbMenu').classList.remove('show');
      if ($('dockShortcutMenu')) $('dockShortcutMenu').classList.remove('show');
    };
    const showDockPop = (menuEl, headTitle, items, alignLeftPx) => {
      if (!menuEl) return;
      closeDockMenus();
      menuEl.innerHTML = `<div class="dock-pop-head">${esc(headTitle)}</div>` + items.map((it, idx) =>
        `<button type="button" class="dock-pop-item" data-dp-idx="${idx}" role="menuitem"><span class="dp-ico">${ic(it.icon)}</span><span>${esc(it.label)}${it.sub ? `<span class="dp-sub">${esc(it.sub)}</span>` : ''}</span></button>`
      ).join('');
      const dockBottom = dockEl ? Math.max(84, window.innerHeight - dockEl.getBoundingClientRect().top + 10) : 92;
      menuEl.style.bottom = dockBottom + 'px';
      if (typeof alignLeftPx === 'number') {
        const clamped = Math.max(12, Math.min(window.innerWidth - 216, alignLeftPx));
        menuEl.style.left = clamped + 'px';
        menuEl.style.right = 'auto';
      } else {
        menuEl.style.right = '14px';
        menuEl.style.left = 'auto';
      }
      menuEl.querySelectorAll('[data-dp-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const picked = items[Number(btn.dataset.dpIdx)];
          closeDockMenus();
          triggerHaptic(8);
          if (picked && picked.run) picked.run();
        });
      });
      if ($('dockPopBackdrop')) $('dockPopBackdrop').classList.add('show');
      menuEl.classList.add('show');
    };
    if ($('dockPopBackdrop')) $('dockPopBackdrop').addEventListener('click', closeDockMenus);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDockMenus(); });

    const focusLedgerSearch = () => {
      if (ACTIVE_TAB !== 'txns') setTab('txns');
      setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        openTxSearchBar(true);
      }, 60);
    };
    if ($('txBottomSearchBtn')) {
      $('txBottomSearchBtn').addEventListener('click', () => { triggerHaptic(8); focusLedgerSearch(); });
    }

    TAB_CHANGE_HOOK = tab => { closeDockMenus(); updateDockPill(tab); syncCollapse(); };
    updateDockPill(ACTIVE_TAB);
    if ($('txBottomSearchBtn')) {
      document.body.classList.toggle('tab-txns', ACTIVE_TAB === 'txns');
      $('txBottomSearchBtn').classList.toggle('show', ACTIVE_TAB === 'txns');
    }

    if ($('dockAskOrb')) {
      $('dockAskOrb').addEventListener('click', () => {
        triggerSquash($('dockAskOrb'));
        triggerHaptic(10);
        if ($('dockOrbMenu') && $('dockOrbMenu').classList.contains('show')) { closeDockMenus(); return; }
        showDockPop($('dockOrbMenu'), 'Quick Actions', [
          { icon: 'sparkle', label: 'Ask AI', sub: 'Instant answers & advice', run: () => { if ($('askAiBtn')) $('askAiBtn').click(); else if ($('aiChatSheet')) $('aiChatSheet').classList.add('show'); } },
          { icon: 'save', label: 'Quick Log', sub: 'Add cash / manual spend', run: () => openQuickLogSheet() },
          { icon: 'camera', label: 'Scan Receipt', sub: 'AI OCR invoice capture', run: () => { openQuickLogSheet(); setTimeout(() => { if ($('receiptFileInp')) $('receiptFileInp').click(); }, 180); } },
          { icon: 'search', label: 'Search Ledger', sub: 'Typos & >500 -loans', run: focusLedgerSearch },
          { icon: 'card', label: 'Best Card', sub: 'Live 5-factor swipe picker', run: () => { setTab('cards'); setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60); } }
        ]);
      });
    }

    const TAB_SHORTCUTS = {
      month: () => [
        { icon: 'target', label: 'Edit Budget Caps', run: () => openBudgetEditSheet() },
        { icon: 'inbox', label: 'Review Queue', run: () => openReviewSheet() },
        { icon: 'cloud', label: 'Sync Now', run: () => refreshLiveData(false) }
      ],
      txns: () => [
        { icon: 'save', label: 'Quick Log', run: () => openQuickLogSheet() },
        { icon: 'search', label: 'Search Ledger', run: focusLedgerSearch },
        { icon: 'briefcase', label: 'Claims & Splits', run: () => openClaimsSheet() },
        { icon: 'checkCircle', label: 'Toggle Unreconciled', run: () => { setTab('txns'); if ($('unrecOnlyPill')) $('unrecOnlyPill').click(); } }
      ],
      trends: () => [
        { icon: 'target', label: 'Edit Budget Caps', run: () => openBudgetEditSheet() },
        { icon: 'clock', label: '30-Day Cash Flow', run: () => openCashflowSheet() }
      ],
      cards: () => [
        { icon: 'card', label: 'Best Card Picker', run: () => { setTab('cards'); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
        { icon: 'bank', label: 'Bank Balances', run: () => openBalancesSheet() }
      ],
      wealth: () => [
        { icon: 'bank', label: 'Bank Balances', run: () => openBalancesSheet() },
        { icon: 'clock', label: '30-Day Cash Flow', run: () => openCashflowSheet() },
        { icon: 'shield', label: 'Emergency Brief', run: () => { if ($('openIceBriefBtn')) $('openIceBriefBtn').click(); } }
      ]
    };
    const bNav = $('bottomNav');
    if (bNav) {
      let lpTimer = null, lpFired = false, lpX = 0, lpY = 0;
      bNav.querySelectorAll('[data-tab]').forEach(btn => {
        const tabKey = btn.dataset.tab;
        const clearLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
        btn.addEventListener('touchstart', e => {
          if (!e.touches || e.touches.length !== 1) return;
          lpFired = false; lpX = e.touches[0].clientX; lpY = e.touches[0].clientY;
          clearLp();
          lpTimer = setTimeout(() => {
            lpFired = true;
            triggerHaptic(16);
            const list = (TAB_SHORTCUTS[tabKey] || (() => []))();
            const r = btn.getBoundingClientRect();
            showDockPop($('dockShortcutMenu'), (tabTitles[tabKey] || tabKey) + ' Shortcuts', list, r.left);
          }, 420);
        }, { passive: true });
        btn.addEventListener('touchmove', e => {
          if (!e.touches || !lpTimer) return;
          if (Math.hypot(e.touches[0].clientX - lpX, e.touches[0].clientY - lpY) > 10) clearLp();
        }, { passive: true });
        btn.addEventListener('touchend', clearLp, { passive: true });
        btn.addEventListener('touchcancel', clearLp, { passive: true });
        btn.addEventListener('contextmenu', e => {
          e.preventDefault();
          const list = (TAB_SHORTCUTS[tabKey] || (() => []))();
          const r = btn.getBoundingClientRect();
          showDockPop($('dockShortcutMenu'), (tabTitles[tabKey] || tabKey) + ' Shortcuts', list, r.left);
        });
        btn.addEventListener('click', e => {
          if (lpFired) { e.preventDefault(); e.stopPropagation(); lpFired = false; }
        }, true);
      });
    }
    window.addEventListener('scroll', syncCollapse, { passive: true });
    syncCollapse();

    // 4. Stacked Scaling Sheets Observer (Scales #appShell to 0.945 when any sheet opens)
    const syncSheetScale = () => {
      const anyOpen = Boolean(document.querySelector('.modal-backdrop.show'));
      document.body.classList.toggle('sheet-open', anyOpen);
    };
    const mo = new MutationObserver(syncSheetScale);
    document.querySelectorAll('.modal-backdrop').forEach(el => {
      mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    });
    syncSheetScale();

    // 5. Dynamic Island Biometric Animation + Spring Shake on Lock Screen
    const diPill = $('diBioPill');
    const diScanText = $('diScanText');
    const setDiState = (state, txt) => {
      if (!diPill) return;
      diPill.classList.remove('scanning', 'verified', 'error');
      if (state) diPill.classList.add(state);
      if (txt && diScanText) diScanText.textContent = txt;
    };
    if ($('faceIdUnlockBtn')) {
      $('faceIdUnlockBtn').addEventListener('click', () => {
        setDiState('scanning', 'Face ID');
      }, true);
    }
    ENTER_APP_GATE = (data, isCached) => {
      if (!(diPill && diPill.classList.contains('scanning'))) return false;
      setDiState('verified', 'Unlocked');
      setTimeout(() => { setDiState('', 'Face ID'); enterAppNow(data, isCached); }, 280);
      return true;
    };
    LOCK_MSG_HOOK = (type, text) => {
      if (type === 'err' || type === 'warn') {
        if (diPill && diPill.classList.contains('scanning')) {
          setDiState('error', 'Try Again');
          setTimeout(() => setDiState('', 'Face ID'), 900);
        }
        const pwCard = $('unlockForm');
        if (pwCard && pwCard.style.display !== 'none') {
          pwCard.classList.remove('shake');
          void pwCard.offsetWidth;
          pwCard.classList.add('shake');
        }
      }
    };

    // 6. Close Server Connection Popover on Outside Tap
    document.addEventListener('click', e => {
      const cf = $('connFields');
      if (!cf || cf.style.display === 'none') return;
      if (!e.target.closest('#standaloneConfig')) cf.style.display = 'none';
    });

    // 7. Pointer-Reactive Specular Sheen on Hero Liquid Glass Prisms
    ['monthHeroCard', 'wealthHeroCard'].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        el.style.setProperty('--px', Math.round(((e.clientX - r.left) / r.width) * 100) + '%');
        el.style.setProperty('--py', Math.round(((e.clientY - r.top) / r.height) * 100) + '%');
      }, { passive: true });
    });

    // 8. Graceful Keyboard Inset Polyfill (Works on iOS 27.0 today & no-ops cleanly on iOS 27.3 resizes-content)
    if (window.visualViewport) {
      const vv = window.visualViewport;
      const syncKb = () => {
        const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        document.documentElement.style.setProperty('--kb-inset', inset + 'px');
        document.documentElement.classList.toggle('kb-open', inset > 60);
      };
      vv.addEventListener('resize', syncKb);
      vv.addEventListener('scroll', syncKb);
    }
  })();


  // v8.9 offline shell: never let HTTP cache pin an old sw.js; check for updates on foreground & reload cleanly on upgrade
  if (!IS_GAS && 'serviceWorker' in navigator && location.protocol === 'https:') {
    const hadSwCtrl = Boolean(navigator.serviceWorker.controller);
    let swReloaded = false;
    const swReloadNow = () => { if (!swReloaded) { swReloaded = true; window.location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSwCtrl || swReloaded) return;
      // v8.9.1: never reload out from under you (unsaved Quick Log, open sheet, Face ID prompt). On the lock screen it
      // applies immediately; while unlocked it offers a Reload and otherwise applies the next time the app locks.
      if (!STATE) return swReloadNow();
      SW_UPDATE_PENDING = true;
      toast('A new version is ready', { kind: 'info', duration: 8000, action: { label: 'Reload', run: swReloadNow } });
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && navigator.onLine) reg.update().catch(() => {});
        });
      }).catch(() => {});
    });
  }

  boot();
})();
