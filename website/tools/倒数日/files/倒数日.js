(function () {
  'use strict';

  var STORE_KEY = 'jayfeather_daojishi_v1';
  var DB_NAME = 'jayfeather_daojishi_bg';
  var DB_STORE = 'bg';
  var APP_VERSION = '1.2.9';

  var GRAD_DIRS = [
    { id: 'tlbr', label: '左上到右下', deg: 135 },
    { id: 'bltr', label: '左下到右上', deg: 45 },
    { id: 'ttb', label: '从上到下', deg: 180 },
    { id: 'ltr', label: '从左到右', deg: 90 }
  ];

  var GRAD_PRESETS = [
    { id: 'g1', label: '夜幕', from: '#081226', to: '#2E7BB8' },
    { id: 'g2', label: '晚霞', from: '#3B1E4E', to: '#E86A4B' },
    { id: 'g3', label: '森林', from: '#08251F', to: '#2F7D5D' },
    { id: 'g4', label: '蜜桃', from: '#F7B7A3', to: '#E36A8C' },
    { id: 'g5', label: '雪原', from: '#E8F1F7', to: '#8FB6CE' },
    { id: 'g6', label: '熔岩', from: '#1A0B0B', to: '#B3351F' }
  ];

  var BUILTIN_BG = [
    { id: 'star', label: '星轨雪山', src: 'files/bg/星轨.jpg' },
    { id: 'aurora', label: '极光', src: 'files/bg/极光.jpg' },
    { id: 'cloud', label: '云海', src: 'files/bg/云海.jpg' },
    { id: 'sea', label: '深海', src: 'files/bg/深海.jpg' },
    { id: 'ink', label: '水墨', src: 'files/bg/水墨山峦.jpg' },
    { id: 'sakura', label: '樱花', src: 'files/bg/樱花.jpg' }
  ];

  var FONTS = [
    { id: 'inherit', label: '跟随样式', stack: '' },
    { id: 'yahei', label: '微软雅黑', stack: "'Microsoft YaHei','微软雅黑',sans-serif" },
    { id: 'dengxian', label: '等线', stack: "'DengXian','等线',sans-serif" },
    { id: 'simhei', label: '黑体', stack: "'SimHei','黑体',sans-serif" },
    { id: 'simsun', label: '宋体', stack: "'SimSun','宋体',serif" },
    { id: 'kaiti', label: '楷体', stack: "'KaiTi','楷体',serif" },
    { id: 'fangsong', label: '仿宋', stack: "'FangSong','仿宋',serif" },
    { id: 'youyuan', label: '幼圆', stack: "'YouYuan','幼圆',sans-serif" },
    { id: 'wenkai', label: '霞鹜文楷', stack: "'LXGW WenKai','霞鹜文楷','KaiTi',serif" },
    { id: 'georgia', label: 'Georgia', stack: "'Georgia','Times New Roman',serif" },
    { id: 'consolas', label: 'Consolas', stack: "'Consolas','Courier New',monospace" },
    { id: 'impact', label: 'Impact', stack: "'Impact','Bahnschrift',sans-serif" }
  ];

  var PRESETS = [
    { id: 'none', label: '默认', css: '' },
    { id: 'deep', label: '深海', css: 'linear-gradient(150deg,#0B3A5E,#062742 72%)' },
    { id: 'tianyi', label: '天依', css: 'linear-gradient(150deg,#2E7BB8,#0B3555)' },
    { id: 'ice', label: '冰河', css: 'linear-gradient(150deg,#3C708F,#123A55)' },
    { id: 'ink', label: '墨夜', css: 'linear-gradient(150deg,#1B2028,#080A0E)' },
    { id: 'amber', label: '琥珀', css: 'linear-gradient(150deg,#4A3418,#14110D)' },
    { id: 'dusk', label: '暮色', css: 'linear-gradient(150deg,#2B4B70,#4A3B57)' },
    { id: 'moss', label: '青苔', css: 'linear-gradient(150deg,#1E5B57,#0A2E33)' }
  ];

  var STYLE_NAMES = { classic: '经典', wanderer: '流浪地球', flip: '翻页钟' };
  var WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];

  var state = null;
  var bgCache = new Map();
  var controllers = new Map();
  var dbPromise = null;
  var draft = null;
  var menuEl = null;
  var lastFilter = 'all';
  var confirmCfg = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function uid() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function clampInt(v, min, max, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function diffDays(a, b) { return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000); }

  function fmtDate(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + WEEK_CN[d.getDay()];
  }

  function fmtDateShort(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtDateCN(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function isoLocal(d) {
    var off = -d.getTimezoneOffset();
    var sign = off >= 0 ? '+' : '-';
    var hh = pad2(Math.floor(Math.abs(off) / 60));
    var mm = pad2(Math.abs(off) % 60);
    return fmtDateShort(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) + sign + hh + ':' + mm;
  }

  function lib() { return window.LunarLib || null; }

  function lunarText(d) {
    var L = lib();
    if (!L) return '';
    var o = L.solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return (o.isLeap ? '闰' : '') + L.MONTH_CN[o.lMonth - 1] + '月' + L.DAY_CN[o.lDay - 1];
  }

  function lunarMonthName(lm, leap) {
    var L = lib();
    if (!L) return lm + '月';
    return (leap ? '闰' : '') + L.MONTH_CN[lm - 1] + '月';
  }

  function solarOfLunar(ly, lm, ld, leap) {
    var L = lib();
    if (!L) return null;
    if (!(ly >= 1900 && ly <= 2100)) return null;
    var leapM = L.leapMonth(ly);
    if (leap && leapM !== lm) return null;
    var days = leap ? L.leapDays(ly) : L.monthDays(ly, lm);
    if (!days) return null;
    if (ld < 1 || ld > days) return null;
    var d = L.lunarToSolar(ly, lm, ld, leap);
    if (!(d instanceof Date) || isNaN(d.getTime())) return null;
    return startOfDay(d);
  }

  function hexOk(v) { return /^#[0-9A-Fa-f]{6}$/.test(String(v == null ? '' : v)); }

  function normHex(v, fb) { return hexOk(v) ? String(v).toUpperCase() : fb; }

  function gradDeg(g) {
    var hit = GRAD_DIRS.filter(function (d) { return d.id === g.dir; })[0];
    return hit ? hit.deg : clampInt(g.deg, 0, 360, 135);
  }

  function gradCss(g) {
    return 'linear-gradient(' + gradDeg(g) + 'deg,' + g.from + ',' + g.to + ')';
  }

  function builtinSrc(key) {
    var b = BUILTIN_BG.filter(function (x) { return x.id === key; })[0];
    return b ? b.src : '';
  }

  function bgPreviewCss(bg, customSrc) {
    if (bg.mode === 'image') {
      var u = bg.image === 'builtin' ? builtinSrc(bg.key) : customSrc;
      return u ? "background-image:url('" + u + "');background-size:cover;background-position:center;" : '';
    }
    if (bg.mode === 'color') return hexOk(bg.value) ? 'background:' + bg.value + ';' : '';
    if (bg.mode === 'gradient') return 'background:' + gradCss(bg.grad) + ';';
    if (bg.mode === 'preset') {
      var p = PRESETS.filter(function (x) { return x.id === bg.value; })[0];
      return p && p.css ? 'background:' + p.css + ';' : '';
    }
    return '';
  }

  function normalizeGrad(raw) {
    var g = raw && typeof raw === 'object' ? raw : {};
    var dir = g.dir;
    if (dir !== 'angle' && !GRAD_DIRS.some(function (d) { return d.id === dir; })) dir = 'tlbr';
    return {
      dir: dir,
      deg: clampInt(g.deg, 0, 360, 135),
      from: normHex(g.from, '#0B3A5E'),
      to: normHex(g.to, '#66CCFF')
    };
  }

  function normalizeBg(raw) {
    var bg = raw && typeof raw === 'object' ? raw : {};
    var mode = ['none', 'preset', 'color', 'gradient', 'image'].indexOf(bg.mode) >= 0 ? bg.mode : 'none';
    var value = typeof bg.value === 'string' ? bg.value : '';
    var scrim = null;
    if (typeof bg.scrim === 'number' && isFinite(bg.scrim)) {
      var sv = bg.scrim > 1 ? bg.scrim / 100 : bg.scrim;
      scrim = Math.min(0.9, Math.max(0, Math.round(sv * 100) / 100));
    }
    var image = bg.image === 'builtin' ? 'builtin' : 'custom';
    var key = typeof bg.key === 'string' ? bg.key : '';
    var grad = normalizeGrad(bg.grad);
    if (mode === 'preset' && !PRESETS.some(function (p) { return p.id === value; })) mode = 'none';
    if (mode === 'color' && !hexOk(value)) mode = 'none';
    if (mode === 'gradient' && !hexOk(grad.from)) mode = 'none';
    if (mode === 'image' && image === 'builtin' && !BUILTIN_BG.some(function (b) { return b.id === key; })) mode = 'none';
    return { mode: mode, value: value, scrim: scrim, grad: grad, image: image, key: key };
  }

  function fontStack(id) {
    var f = FONTS.filter(function (x) { return x.id === id; })[0];
    return f ? f.stack : '';
  }

  function fontLabel(id, custom) {
    if (id === 'custom') return String(custom || '').trim() || '自定义字体';
    var f = FONTS.filter(function (x) { return x.id === id; })[0];
    return f ? f.label : '跟随样式';
  }

  function fontStackOf(card) {
    if (card.font === 'custom') {
      var name = String(card.fontCustom || '').trim();
      if (!name) return '';
      return "'" + name.replace(/'/g, '') + "',sans-serif";
    }
    return fontStack(card.font);
  }

  function pickFont(raw) {
    if (raw.font === 'custom') return { id: 'custom', custom: typeof raw.fontCustom === 'string' ? raw.fontCustom.trim().slice(0, 40) : '' };
    if (FONTS.some(function (f) { return f.id === raw.font; })) return { id: raw.font, custom: '' };
    var hit = FONTS.filter(function (f) { return f.label === raw.fontName; })[0];
    if (hit) return { id: hit.id, custom: '' };
    if (typeof raw.fontName === 'string' && raw.fontName.trim()) return { id: 'custom', custom: raw.fontName.trim().slice(0, 40) };
    return { id: 'inherit', custom: '' };
  }

  function normalizeCard(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var fnt = pickFont(raw);
    var c = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      title: String(raw.title == null ? '未命名' : raw.title).slice(0, 40) || '未命名',
      type: raw.type === 'lunar' ? 'lunar' : 'solar',
      yearly: !!raw.yearly,
      style: STYLE_NAMES[raw.style] ? raw.style : 'classic',
      note: typeof raw.note === 'string' ? raw.note.slice(0, 120) : '',
      pinned: !!raw.pinned,
      created: Number(raw.created) || Date.now(),
      weEvent: String(raw.title == null ? '' : raw.title).trim().slice(0, 14),
      weUnit: typeof raw.weUnit === 'string' && raw.weUnit.trim() ? raw.weUnit.trim().slice(0, 20) : '%d天',
      weEn: typeof raw.weEn === 'string' && raw.weEn.trim() ? raw.weEn.trim().slice(0, 42) : 'THE SOLAR HELIUM FLASH',
      font: fnt.id,
      fontCustom: fnt.custom,
      bg: normalizeBg(raw.bg)
    };
    if (c.type === 'lunar') {
      c.ly = clampInt(raw.ly, 1900, 2100, 2026);
      c.lm = clampInt(raw.lm, 1, 12, 1);
      c.ld = clampInt(raw.ld, 1, 30, 1);
      c.leap = !!raw.leap;
    } else {
      c.y = clampInt(raw.y, 1900, 2100, 2026);
      c.m = clampInt(raw.m, 1, 12, 1);
      c.d = clampInt(raw.d, 1, 31, 1);
    }
    if (typeof raw.bgData === 'string' && raw.bgData.indexOf('data:image') === 0) c.bgData = raw.bgData;
    return c;
  }

  function defaultSettings() {
    return { defaultStyle: 'classic', sort: 'near', showSeconds: true, showClock: true, filter: 'all', search: '', exportName: '我的倒数日' };
  }

  function seedCards() {
    var now = Date.now();
    return [
      normalizeCard({ title: '2027 元旦', type: 'solar', y: 2027, m: 1, d: 1, style: 'classic', note: '新的一年，从这一天开始', created: now }),
      normalizeCard({ title: '春节', type: 'lunar', ly: 2027, lm: 1, ld: 1, style: 'wanderer', note: '农历正月初一', weUnit: '%d天', weEn: 'SPRING FESTIVAL', created: now - 1 }),
      normalizeCard({ title: '开学第一天', type: 'solar', y: 2025, m: 9, d: 1, style: 'flip', note: '示例卡片，可随时删除', created: now - 2 })
    ].filter(Boolean);
  }

  function loadState() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { raw = null; }
    var settings = defaultSettings();
    var cards = [];
    if (raw && typeof raw === 'object') {
      if (raw.settings && typeof raw.settings === 'object') {
        settings.defaultStyle = STYLE_NAMES[raw.settings.defaultStyle] ? raw.settings.defaultStyle : settings.defaultStyle;
        settings.sort = ['near', 'far', 'created', 'title'].indexOf(raw.settings.sort) >= 0 ? raw.settings.sort : settings.sort;
        settings.showSeconds = raw.settings.showSeconds !== false;
        settings.showClock = raw.settings.showClock !== false;
        settings.filter = ['all', 'down', 'up', 'pin'].indexOf(raw.settings.filter) >= 0 ? raw.settings.filter : 'all';
        settings.search = typeof raw.settings.search === 'string' ? raw.settings.search : '';
        settings.exportName = typeof raw.settings.exportName === 'string' && raw.settings.exportName.trim() ? raw.settings.exportName.slice(0, 40) : settings.exportName;
      }
      if (Array.isArray(raw.cards)) cards = raw.cards.map(normalizeCard).filter(Boolean);
    } else {
      cards = seedCards();
    }
    state = { version: 1, cards: cards, settings: settings };
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ version: 1, cards: state.cards, settings: state.settings }));
    } catch (e) {
      toast('保存失败：浏览器存储空间已满');
    }
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no idb')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function idbPut(key, value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function idbGet(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly');
        var req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function idbDel(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function preloadBackgrounds() {
    var jobs = state.cards.filter(function (c) { return c.bg.mode === 'image'; }).map(function (c) {
      return bgGet(c.id).then(function (v) {
        if (v) bgCache.set(c.id, v);
      }).catch(function () {});
    });
    return Promise.all(jobs);
  }

  function bgPut(key, data) {
    return idbPut(key, data).catch(function () {
      try {
        localStorage.setItem(STORE_KEY + '_img_' + key, data);
        return true;
      } catch (e) {
        toast('背景图片保存失败：浏览器存储空间不足');
        return false;
      }
    });
  }

  function bgGet(key) {
    return idbGet(key).catch(function () { return null; }).then(function (v) {
      if (v) return v;
      try { return localStorage.getItem(STORE_KEY + '_img_' + key); } catch (e) { return null; }
    });
  }

  function bgDel(key) {
    try { localStorage.removeItem(STORE_KEY + '_img_' + key); } catch (e) {}
    return idbDel(key).catch(function () {});
  }

  function resolveCard(card, now) {
    now = now || new Date();
    var today = startOfDay(now);
    var out = { target: null, days: 0, absDays: 0, mode: 'down', recurring: !!card.yearly, years: 0, error: '' };
    var L = lib();

    if (card.type === 'lunar') {
      if (!L) { out.error = '农历库未加载'; return out; }
      if (card.yearly) {
        var info = L.solarToLunar(today.getFullYear(), today.getMonth() + 1, today.getDate());
        var baseLunarYear = card.ly || info.lYear;
        var found = false;
        for (var k = 0; k < 5; k++) {
          var y = info.lYear + k;
          var dt = solarOfLunar(y, card.lm, card.ld, !!card.leap);
          if (!dt) continue;
          if (dt.getTime() >= today.getTime()) {
            out.target = dt;
            out.occYear = y;
            out.baseYear = baseLunarYear;
            found = true;
            break;
          }
        }
        if (!found) { out.error = '该农历日期不存在'; return out; }
        if (out.baseYear) out.years = out.occYear - out.baseYear;
      } else {
        out.target = solarOfLunar(card.ly, card.lm, card.ld, !!card.leap);
        if (!out.target) { out.error = '该农历日期不存在'; return out; }
      }
    } else {
      if (card.yearly) {
        var foundS = false;
        for (var k2 = 0; k2 < 5; k2++) {
          var yy = today.getFullYear() + k2;
          var t = new Date(yy, card.m - 1, card.d);
          if (t.getMonth() !== card.m - 1) continue;
          if (startOfDay(t).getTime() >= today.getTime()) {
            out.target = startOfDay(t);
            out.occYear = yy;
            out.baseYear = card.y || yy;
            foundS = true;
            break;
          }
        }
        if (!foundS) { out.error = '该日期不存在'; return out; }
        if (out.baseYear) out.years = out.occYear - out.baseYear;
      } else {
        var t2 = new Date(card.y, card.m - 1, card.d);
        if (t2.getMonth() !== card.m - 1) { out.error = '该日期不存在'; return out; }
        out.target = startOfDay(t2);
      }
    }

    out.days = diffDays(out.target, today);
    out.absDays = Math.abs(out.days);
    out.mode = out.days >= 0 ? 'down' : 'up';
    return out;
  }

  function calendarSpan(from, to) {
    var y = to.getFullYear() - from.getFullYear();
    var m = to.getMonth() - from.getMonth();
    var d = to.getDate() - from.getDate();
    if (d < 0) {
      m -= 1;
      d += new Date(to.getFullYear(), to.getMonth(), 0).getDate();
    }
    if (m < 0) { y -= 1; m += 12; }
    return { y: Math.max(0, y), m: Math.max(0, m), d: Math.max(0, d) };
  }

  function progressOf(card, info, today) {
    if (info.days === 0) return { pct: 100, text: '就是今天' };
    if (info.days < 0) return { pct: 100, text: '已过 ' + info.absDays + ' 天' };
    if (card.yearly) {
      var total = 365;
      var used = Math.min(total, Math.max(0, total - info.days));
      return { pct: Math.round(used / total * 100), text: '距目标 ' + info.days + ' 天' };
    }
    var start = new Date(card.created);
    var total2 = Math.max(1, diffDays(info.target, start));
    var used2 = diffDays(today, start);
    var pct = Math.min(100, Math.max(0, Math.round(used2 / total2 * 100)));
    return { pct: pct, text: '已等待 ' + Math.max(0, used2) + ' 天' };
  }

  function summaryOf(card) {
    var L = lib();
    if (card.type === 'lunar') {
      var base = L ? (card.leap ? '闰' : '') + L.MONTH_CN[card.lm - 1] + '月' + L.DAY_CN[card.ld - 1] : card.lm + '月' + card.ld + '日';
      return '农历' + base + (card.yearly ? ' · 每年' : ' · ' + card.ly + '年');
    }
    return card.y + '年' + card.m + '月' + card.d + '日' + (card.yearly ? ' · 每年' : '');
  }

  function numClass(n) {
    if (n >= 10000) return ' n5';
    if (n >= 1000) return ' n4';
    if (n >= 100) return ' n3';
    return '';
  }

  function scrimOf(card) {
    var v;
    if (card.bg && typeof card.bg.scrim === 'number') v = card.bg.scrim;
    else if (card.style === 'wanderer') v = 0.6;
    else if (card.style === 'flip') v = 0.55;
    else v = 0.32;
    if (v > 1) v = v / 100;
    if (v < 0) v = 0;
    if (v > 1) v = 1;
    return Math.round(v * 100) / 100;
  }

  function applyBackground(el, bgEl, card) {
    var bg = card.bg;
    el.style.background = '';
    if (bgEl) bgEl.style.backgroundImage = '';
    if (bg.mode === 'preset') {
      var p = PRESETS.filter(function (x) { return x.id === bg.value; })[0];
      if (p && p.css) el.style.background = p.css;
    } else if (bg.mode === 'color') {
      el.style.background = bg.value;
    } else if (bg.mode === 'gradient') {
      el.style.background = gradCss(bg.grad);
    } else if (bg.mode === 'image') {
      var url = bg.image === 'builtin'
        ? (BUILTIN_BG.filter(function (b) { return b.id === bg.key; })[0] || {}).src
        : bgCache.get(card.id);
      if (url && bgEl) bgEl.style.backgroundImage = 'url("' + url + '")';
    }
    el.style.setProperty('--scrim', String(scrimOf(card)));
  }

  function applyFont(el, card) {
    var stack = fontStackOf(card);
    if (stack) el.style.fontFamily = stack;
    else el.style.removeProperty('font-family');
  }

  function metaLines(card, info) {
    var rows = [];
    if (info.error) {
      rows.push('<span class="k">提示</span>' + esc(info.error));
      return rows;
    }
    if (card.yearly && info.target) {
      rows.push('<span class="k">下次</span>' + esc(fmtDate(info.target)));
      var extra = '农历' + esc(lunarText(info.target));
      if (info.years > 0) extra += ' · 第 ' + info.years + ' 周年';
      rows.push('<span class="k">农历</span>' + extra);
    } else if (info.target) {
      rows.push('<span class="k">日期</span>' + esc(fmtDate(info.target)));
      var span = calendarSpan(info.target, new Date());
      var sub = '农历' + esc(lunarText(info.target));
      if (info.days < 0 && (span.y > 0 || span.m > 0)) {
        sub += ' · 已过 ' + (span.y > 0 ? span.y + ' 年' : '') + (span.m > 0 ? span.m + ' 个月' : '');
      }
      rows.push('<span class="k">农历</span>' + sub);
    }
    if (card.note) rows.push('<span class="k">备注</span>' + esc(card.note));
    return rows;
  }

  function buildClassic(card) {
    var el = document.createElement('article');
    el.className = 'cw-card card classic';
    el.dataset.id = card.id;
    el.tabIndex = 0;
    var bgEl = document.createElement('div');
    bgEl.className = 'card-bg';
    var scrim = document.createElement('div');
    scrim.className = 'card-scrim';
    el.appendChild(bgEl);
    el.appendChild(scrim);
    if (card.pinned) el.insertAdjacentHTML('beforeend', '<span class="pin-mark"></span>');

    var inner = document.createElement('div');
    inner.className = 'card-inner';
    inner.innerHTML =
      '<div class="card-head"><h3 class="card-title"></h3></div>' +
      '<div class="card-tags"></div>' +
      '<div class="card-main"><span class="verb"></span><span class="num"></span><span class="unit"></span></div>' +
      '<div class="card-meta"></div>' +
      '<div class="card-foot"><span class="bar"><i style="width:0%"></i></span><span class="pct"></span></div>';
    el.appendChild(inner);
    applyBackground(el, bgEl, card);
    applyFont(el, card);

    var titleEl = $('.card-title', inner);
    var tagsEl = $('.card-tags', inner);
    var verbEl = $('.verb', inner);
    var numEl = $('.num', inner);
    var unitEl = $('.unit', inner);
    var metaEl = $('.card-meta', inner);
    var barEl = $('.card-foot .bar i', inner);
    var pctEl = $('.card-foot .pct', inner);

    titleEl.textContent = card.title;
    var tags = [];
    tags.push('<span class="tag' + (card.type === 'lunar' ? ' lunar' : '') + '">' + (card.type === 'lunar' ? '农历' : '新历') + '</span>');
    if (card.yearly) tags.push('<span class="tag year">每年</span>');
    tagsEl.innerHTML = tags.join('');

    var lastKey = null;

    function update(now) {
      var info = resolveCard(card, now);
      var today = startOfDay(now);
      var key = info.error ? 'err' : String(info.days);
      if (key === lastKey) return;
      lastKey = key;
      if (info.error) {
        verbEl.textContent = '';
        verbEl.className = 'verb';
        numEl.textContent = '—';
        numEl.className = 'num';
        unitEl.textContent = '';
        metaEl.innerHTML = metaLines(card, info).join('<br>');
        barEl.style.width = '0%';
        pctEl.textContent = '日期异常';
        return;
      }
      if (info.days === 0) {
        verbEl.textContent = '就是今天';
        verbEl.className = 'verb today';
        numEl.textContent = '';
        numEl.className = 'num';
        unitEl.textContent = '';
      } else if (info.days > 0) {
        verbEl.textContent = '还有';
        verbEl.className = 'verb';
        numEl.textContent = String(info.days);
        numEl.className = 'num' + numClass(info.days);
        unitEl.textContent = '天';
      } else {
        verbEl.textContent = '已经';
        verbEl.className = 'verb';
        numEl.textContent = String(info.absDays);
        numEl.className = 'num' + numClass(info.absDays);
        unitEl.textContent = '天';
      }
      metaEl.innerHTML = metaLines(card, info).join('<br>');
      var pr = progressOf(card, info, today);
      barEl.style.width = pr.pct + '%';
      pctEl.textContent = pr.text;
    }

    return { el: el, update: update };
  }

  function parseWeUnit(tpl) {
    var t = String(tpl || '%d天').trim() || '%d天';
    var m = t.match(/%[dhH]/);
    if (!m) return { key: 'd', pre: '', rest: t };
    var idx = t.indexOf(m[0]);
    return { key: t.charAt(idx + 1), pre: t.slice(0, idx), rest: t.slice(idx + 2) };
  }

  function buildWanderer(card) {
    var el = document.createElement('article');
    el.className = 'cw-card card wanderer';
    el.dataset.id = card.id;
    el.tabIndex = 0;
    var bgEl = document.createElement('div');
    bgEl.className = 'card-bg';
    var scrim = document.createElement('div');
    scrim.className = 'card-scrim';
    el.appendChild(bgEl);
    el.appendChild(scrim);
    if (card.pinned) el.insertAdjacentHTML('beforeend', '<span class="pin-mark"></span>');

    var inner = document.createElement('div');
    inner.className = 'we-inner';
    var unitSampleText = String(card.weUnit || '').replace(/%[dhH]/g, '00');
    var wideUnit = unitSampleText.length > 10;
    inner.innerHTML =
      '<div class="we-body">' +
        '<div class="we-left"><div class="we-ev"></div><div class="we-still">还剩</div></div>' +
        '<span class="we-line"></span>' +
        '<div class="we-top">' +
          '<div class="we-numrow"><span class="we-days"><span class="we-pre"></span><span class="we-num"></span><span class="we-dpost"></span></span>' + (wideUnit ? '' : '<span class="we-unit"></span>') + '</div>' +
        '</div>' +
        '<div class="we-foot">' +
          (wideUnit ? '<div class="we-unit wide"></div>' : '') +
          '<div class="we-en"><div class="we-en1"></div><div class="we-en2"></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="we-meta"><span class="we-date"></span><span class="we-lunar"></span></div>';
    el.appendChild(inner);
    applyBackground(el, bgEl, card);
    applyFont(el, card);

    var stillEl = $('.we-still', inner);
    var preEl = $('.we-pre', inner);
    var numEl = $('.we-num', inner);
    var dpostEl = $('.we-dpost', inner);
    var unitEl = $('.we-unit', inner);
    var en1El = $('.we-en1', inner);
    var en2El = $('.we-en2', inner);
    var dateEl = $('.we-date', inner);
    var lunarEl = $('.we-lunar', inner);
    var tpl = parseWeUnit(card.weUnit);
    var lastKey = '';

    var evEl = $('.we-ev', inner);
    var evText = '距' + String(card.title || '').replace(/^距\s*/, '');
    evEl.textContent = evText;
    if (evText.length >= 7) evEl.classList.add('long');
    preEl.textContent = tpl.pre;
    en1El.textContent = card.weEn;

    function update(now) {
      var info = resolveCard(card, now);
      if (info.error) {
        if (lastKey === 'err') return;
        lastKey = 'err';
        stillEl.textContent = '数据异常';
        numEl.textContent = '---';
        numEl.className = 'we-num';
        if (dpostEl) dpostEl.textContent = '';
        unitEl.textContent = '';
        dateEl.textContent = info.error;
        lunarEl.textContent = '';
        return;
      }
      var future = info.days >= 0;
      var ms = future
        ? Math.max(0, info.target.getTime() - now.getTime())
        : Math.max(0, now.getTime() - info.target.getTime());
      var hours = Math.floor(ms / 3600000);
      var vals = { d: future ? info.days : info.absDays, h: hours, H: hours % 24 };
      var big = vals[tpl.key];
      if (big == null) big = vals.d;
      var restRaw = tpl.rest;
      var nextIdx = restRaw.search(/%[dhH]/);
      var dpost = nextIdx >= 0 ? restRaw.slice(0, nextIdx) : restRaw;
      var suffixParts = (nextIdx >= 0 ? restRaw.slice(nextIdx) : '').split(/(%[dhH])/);
      var suffixHtml = '';
      var openPart = false;
      suffixParts.forEach(function (p) {
        if (!p) return;
        var pm = /^%([dhH])$/.exec(p);
        if (pm) {
          if (openPart) suffixHtml += '</span>';
          var sv = String(vals[pm[1]]);
          suffixHtml += '<span class="we-hpart"><span class="we-num sub' + (sv.length >= 3 ? ' small' : '') + '">' + sv + '</span>';
          openPart = true;
        }
        else suffixHtml += esc(p);
      });
      if (openPart) suffixHtml += '</span>';
      var word = tpl.key === 'd' ? (big === 1 ? 'DAY' : 'DAYS') : (big === 1 ? 'HOUR' : 'HOURS');
      var en2 = info.days === 0 ? 'TODAY' : (future ? 'IN ' + big + ' ' + word : big + ' ' + word + ' AGO');
      var still = future ? '还剩' : '已过';
      var key = still + '|' + big + '|' + dpost + '|' + suffixHtml + '|' + en2 + '|' + info.target.toDateString();
      if (key === lastKey) return;
      lastKey = key;
      stillEl.textContent = still;
      numEl.textContent = String(big);
      numEl.className = 'we-num' + (info.days === 0 ? ' today' : numClass(big));
      if (dpostEl) dpostEl.textContent = dpost;
      unitEl.innerHTML = suffixHtml;
      en2El.textContent = en2;
      dateEl.textContent = fmtDateShort(info.target) + ' · 星期' + WEEK_CN[info.target.getDay()];
      lunarEl.textContent = '农历 ' + lunarText(info.target);
    }

    return { el: el, update: update };
  }
  function makeFlipDigit() {
    var d = document.createElement('div');
    d.className = 'flip-digit';
    d.innerHTML = '<div class="half upper"><span>0</span></div><div class="half lower"><span>0</span></div>';
    return {
      el: d,
      up: $('.upper span', d),
      low: $('.lower span', d),
      char: '0',
      set: function (ch) {
        if (this.char === ch) return;
        var old = this.char;
        this.char = ch;
        this.up.textContent = ch;
        this.low.textContent = ch;
        var fu = document.createElement('div');
        fu.className = 'flap flap-up';
        fu.innerHTML = '<span>' + esc(old) + '</span>';
        var fb = document.createElement('div');
        fb.className = 'flap flap-bot';
        fb.innerHTML = '<span>' + esc(ch) + '</span>';
        this.el.appendChild(fu);
        this.el.appendChild(fb);
        setTimeout(function () {
          if (fu.parentNode) fu.parentNode.removeChild(fu);
          if (fb.parentNode) fb.parentNode.removeChild(fb);
        }, 480);
      }
    };
  }

  function buildFlip(card) {
    var el = document.createElement('article');
    el.className = 'cw-card card flip';
    el.dataset.id = card.id;
    el.tabIndex = 0;
    var bgEl = document.createElement('div');
    bgEl.className = 'card-bg';
    var scrim = document.createElement('div');
    scrim.className = 'card-scrim';
    el.appendChild(bgEl);
    el.appendChild(scrim);
    if (card.pinned) el.insertAdjacentHTML('beforeend', '<span class="pin-mark"></span>');

    var inner = document.createElement('div');
    inner.className = 'flip-inner';
    inner.innerHTML =
      '<div class="flip-head"><span class="flip-title"></span><span class="flip-kicker">FLIP · COUNTDOWN</span></div>' +
      '<div class="flip-clock"></div>' +
      '<div class="flip-meta"><span class="flip-date"></span><span class="flip-right"></span></div>';
    el.appendChild(inner);
    applyBackground(el, bgEl, card);
    applyFont(el, card);

    $('.flip-title', inner).textContent = card.title;
    var clockEl = $('.flip-clock', inner);
    var dateEl = $('.flip-date', inner);
    var rightEl = $('.flip-right', inner);

    var groups = {};
    var dayLen = 0;

    function buildClock() {
      clockEl.innerHTML = '';
      groups = {};
      var defs = [['day', '天', 2, true], ['hour', '时', 2, false], ['min', '分', 2, false]];
      if (state.settings.showSeconds) defs.push(['sec', '秒', 2, false]);
      defs.forEach(function (def) {
        var wrap = document.createElement('div');
        wrap.className = 'fu';
        var row = document.createElement('div');
        row.className = 'fu-d';
        var digits = [];
        var count = def[0] === 'day' ? Math.max(2, dayLen) : def[2];
        for (var i = 0; i < count; i++) {
          var d = makeFlipDigit();
          row.appendChild(d.el);
          digits.push(d);
        }
        wrap.appendChild(row);
        var lab = document.createElement('div');
        lab.className = 'fu-l';
        lab.textContent = def[1];
        wrap.appendChild(lab);
        clockEl.appendChild(wrap);
        groups[def[0]] = { digits: digits, row: row };
      });
    }

    buildClock();

    var kickerEl = $('.flip-kicker', inner);
    var lastW = 0;

    function fitClock() {
      var w = clockEl.clientWidth;
      if (!w) return;
      lastW = w;
      inner.classList.remove('compact', 'mini');
      if (clockEl.scrollWidth > w + 1) inner.classList.add('compact');
      if (clockEl.scrollWidth > w + 1) inner.classList.add('mini');
    }
    requestAnimationFrame(fitClock);

    function setValue(key, str) {
      var g = groups[key];
      if (!g) return;
      var chars = String(str).split('');
      while (chars.length < g.digits.length) chars.unshift('0');
      while (chars.length > g.digits.length) chars.shift();
      for (var i = 0; i < g.digits.length; i++) g.digits[i].set(chars[i]);
    }

    function update(now) {
      var info = resolveCard(card, now);
      if (info.error) {
        dateEl.textContent = info.error;
        rightEl.textContent = '';
        return;
      }
      var ms = info.days >= 0 ? (info.target.getTime() - now.getTime()) : (now.getTime() - info.target.getTime());
      if (ms < 0) ms = 0;
      var secs = Math.floor(ms / 1000);
      var dd = Math.floor(secs / 86400);
      var hh = Math.floor(secs % 86400 / 3600);
      var mi = Math.floor(secs % 3600 / 60);
      var ss = secs % 60;
      var len = Math.max(2, String(dd).length);
      if (len !== dayLen) { dayLen = len; buildClock(); requestAnimationFrame(fitClock); }
      if (clockEl.clientWidth !== lastW) requestAnimationFrame(fitClock);
      setValue('day', String(dd));
      setValue('hour', pad2(hh));
      setValue('min', pad2(mi));
      if (groups.sec) setValue('sec', pad2(ss));
      dateEl.textContent = fmtDateShort(info.target);
      kickerEl.textContent = info.days >= 0 ? 'FLIP · COUNTDOWN' : 'FLIP · COUNTER';
      if (info.days === 0) {
        rightEl.textContent = '就是今天';
        rightEl.className = 'flip-right today-tip';
      } else if (info.days > 0) {
        rightEl.textContent = card.yearly && info.years > 0 ? '第 ' + info.years + ' 周年' : '星期' + WEEK_CN[info.target.getDay()];
        rightEl.className = 'flip-right';
      } else {
        rightEl.textContent = '已过 ' + info.absDays + ' 天';
        rightEl.className = 'flip-right';
      }
    }

    return { el: el, update: update };
  }

  function buildCard(card) {
    var ctrl = null;
    if (card.style === 'wanderer') ctrl = buildWanderer(card);
    else if (card.style === 'flip') ctrl = buildFlip(card);
    else ctrl = buildClassic(card);
    var tools = document.createElement('div');
    tools.className = 'card-tools';
    tools.innerHTML =
      '<button class="icon-btn' + (card.pinned ? ' pinned' : '') + '" type="button" data-act="pin" aria-label="置顶">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 17v5"/><path d="M9 3h6l-1 6 4 4H6l4-4z"/></svg></button>' +
      '<button class="icon-btn" type="button" data-act="menu" aria-label="更多">' +
      '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>';
    ctrl.el.appendChild(tools);
    return ctrl;
  }

  function infoOf(card) { return resolveCard(card, new Date()); }

  function visibleCards() {
    var q = state.settings.search.trim().toLowerCase();
    var filter = state.settings.filter;
    var list = state.cards.filter(function (c) {
      if (filter === 'pin' && !c.pinned) return false;
      if (filter !== 'all' && filter !== 'pin') {
        var info = infoOf(c);
        if (info.error) return false;
        if (filter === 'down' && info.days < 0) return false;
        if (filter === 'up' && info.days >= 0) return false;
      }
      if (q) {
        var hay = (c.title + ' ' + c.note).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var sort = state.settings.sort;
    list.sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sort === 'title') return a.title.localeCompare(b.title, 'zh-Hans-CN');
      if (sort === 'created') return b.created - a.created;
      var ia = infoOf(a), ib = infoOf(b);
      var va = ia.error ? 1e9 : Math.abs(ia.days);
      var vb = ib.error ? 1e9 : Math.abs(ib.days);
      return sort === 'far' ? vb - va : va - vb;
    });
    return list;
  }

  function renderCards() {
    var grid = $('#cards');
    var list = visibleCards();
    grid.innerHTML = '';
    controllers = new Map();
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML =
        '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">' +
        '<circle cx="50" cy="54" r="30"/><path d="M50 34v21l14 8"/><path d="M30 20h40"/><path d="M20 88h60"/></svg>' +
        '<h3>' + (state.cards.length ? '没有符合条件的卡片' : '还没有任何卡片') + '</h3>' +
        '<p>' + (state.cards.length ? '换个筛选条件，或在设置里新建一张' : '新建一张卡片，记录值得等待或值得纪念的日子') + '</p>';
      if (!state.cards.length) {
        var b = document.createElement('button');
        b.className = 'primary-btn';
        b.type = 'button';
        b.textContent = '新建第一张卡片';
        b.addEventListener('click', function () { openEditor(null); });
        empty.appendChild(b);
      }
      grid.appendChild(empty);
    } else {
      list.forEach(function (card) {
        var ctrl = buildCard(card);
        grid.appendChild(ctrl.el);
        controllers.set(card.id, ctrl);
      });
    }
    tick();
    renderStat();
  }

  function renderStat() {
    var down = 0, up = 0, today = 0;
    state.cards.forEach(function (c) {
      var info = infoOf(c);
      if (info.error) return;
      if (info.days === 0) today++;
      else if (info.days > 0) down++;
      else up++;
    });
    $('#statLine').innerHTML = '共 <b>' + state.cards.length + '</b> 张卡片 · 倒数 <b>' + down + '</b> · 计数 <b>' + up + '</b>' +
      (today ? ' · 今天到期 <b>' + today + '</b>' : '') + ' · 数据仅保存在本机浏览器';
  }

  function tick() {
    var now = new Date();
    controllers.forEach(function (ctrl) {
      try { ctrl.update(now); } catch (e) {}
    });
    updateClock(now);
  }

  function updateClock(now) {
    var el = $('#navClockText');
    if (!el) return;
    var text = fmtDate(now) + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
    if (el.textContent !== text) el.textContent = text;
    var wrap = $('#navClock');
    if (wrap) wrap.hidden = !state.settings.showClock;
  }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function openMask(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
  }

  function closeMask(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
  }

  function closeMenu() {
    if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl);
    menuEl = null;
  }

  function showCardMenu(card, anchor) {
    closeMenu();
    var m = document.createElement('div');
    m.className = 'ctx-menu';
    m.innerHTML =
      '<button type="button" data-menu="edit">编辑卡片</button>' +
      '<button type="button" data-menu="bg">更换背景</button>' +
      '<button type="button" data-menu="dup">复制卡片</button>' +
      '<button type="button" data-menu="del" class="danger">删除卡片</button>';
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    var w = m.offsetWidth, h = m.offsetHeight;
    var left = Math.min(window.innerWidth - w - 10, Math.max(10, r.right - w));
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
    m.style.left = left + 'px';
    m.style.top = top + 'px';
    menuEl = m;
    m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-menu]');
      if (!b) return;
      var act = b.dataset.menu;
      closeMenu();
      if (act === 'edit') openEditor(card.id);
      else if (act === 'bg') openEditor(card.id, 'bg');
      else if (act === 'dup') duplicateCard(card);
      else if (act === 'del') askDelete(card);
    });
  }

  function askDelete(card) {
    showConfirm({
      title: '删除卡片',
      html: '<p class="confirm-text">确定删除<b>' + esc(card.title) + '</b>吗？该卡片的背景图片也会从浏览器中移除，操作不可撤销。</p>',
      okText: '删除',
      danger: true,
      onOk: function () {
        state.cards = state.cards.filter(function (c) { return c.id !== card.id; });
        bgCache.delete(card.id);
        bgDel(card.id).catch(function () {});
        saveState();
        renderCards();
        renderSettings();
        closeMask('confirmMask');
        toast('已删除「' + card.title + '」');
      }
    });
  }

  function duplicateCard(card) {
    var copy = JSON.parse(JSON.stringify(card));
    copy.id = uid();
    copy.title = card.title + ' 副本';
    copy.created = Date.now();
    copy.pinned = false;
    copy.bg = normalizeBg(card.bg);
    if (card.bg.mode === 'image' && bgCache.has(card.id)) {
      var data = bgCache.get(card.id);
      bgCache.set(copy.id, data);
      bgPut(copy.id, data).catch(function () {});
    }
    state.cards.push(copy);
    saveState();
    renderCards();
    renderSettings();
    toast('已复制卡片');
  }

  function showConfirm(cfg) {
    confirmCfg = cfg;
    $('#confirmTitle').textContent = cfg.title || '确认';
    var body = '<div class="confirm-text">' + (cfg.html || '') + '</div>';
    if (cfg.options && cfg.options.length) {
      body += '<div class="confirm-options">' + cfg.options.map(function (o, i) {
        return '<button class="confirm-opt" type="button" data-opt="' + i + '">' +
          '<span class="co-main"><span class="co-title">' + esc(o.title) + '</span>' +
          (o.desc ? '<span class="co-desc">' + esc(o.desc) + '</span>' : '') + '</span></button>';
      }).join('') + '</div>';
    }
    $('#confirmBody').innerHTML = body;
    var ok = $('#confirmOk');
    ok.hidden = !cfg.onOk;
    ok.textContent = cfg.okText || '确定';
    ok.className = 'primary-btn' + (cfg.danger ? ' danger-btn' : '');
    openMask('confirmMask');
  }

  function askImportStrategy(fileName, count, apply) {
    showConfirm({
      title: '导入数据',
      html: '<p class="confirm-text">文件 <b>' + esc(fileName) + '</b> 已读取，共 <b>' + count + '</b> 条记录。请选择导入方式。</p>',
      options: [
        { title: '合并到现有卡片', desc: '保留当前卡片，重复的条目会自动跳过', run: function () { apply('merge'); } },
        { title: '替换全部卡片', desc: '清空当前所有卡片，只保留导入内容', run: function () { apply('replace'); } }
      ]
    });
  }

  function download(filename, text) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  function safeFileName(name) {
    return String(name || '我的倒数日').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 40) || '我的倒数日';
  }

  function signature(card) {
    var key = card.type === 'lunar'
      ? 'l' + card.ly + '-' + card.lm + '-' + card.ld + '-' + (card.leap ? 1 : 0)
      : 's' + card.y + '-' + card.m + '-' + card.d;
    return card.title + '|' + key + '|' + (card.yearly ? 1 : 0);
  }

  function applyImported(cards, mode) {
    if (mode === 'replace') {
      bgCache.forEach(function (v, k) { bgDel(k).catch(function () {}); });
      bgCache.clear();
      state.cards = [];
    }
    var signs = new Set(state.cards.map(signature));
    var added = 0;
    cards.forEach(function (c) {
      var sig = signature(c);
      if (mode === 'merge' && signs.has(sig)) return;
      var card = normalizeCard(c);
      if (!card) return;
      if (c.bgData) {
        bgCache.set(card.id, c.bgData);
        bgPut(card.id, c.bgData).catch(function () {});
      }
      delete card.bgData;
      state.cards.push(card);
      signs.add(sig);
      added++;
    });
    saveState();
    renderCards();
    renderSettings();
    closeMask('confirmMask');
    toast('已导入 ' + added + ' 张卡片');
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '').replace(/^\uFEFF/, '')); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file, 'utf-8');
    });
  }

  function evalTable(text, varName) {
    var sandbox = {};
    var fn = new Function('window', text + '\nreturn window.' + varName + ';');
    var out = fn(sandbox);
    if (out == null) throw new Error('未找到 ' + varName);
    return out;
  }

  function parseDmdata(text) {
    var data = evalTable(text, 'DMDATA');
    if (!data || !Array.isArray(data.cards)) throw new Error('DMDATA 内容无效');
    return data;
  }

  function parseCdata(text) {
    var table = evalTable(text, 'EXT_TABLE');
    if (!Array.isArray(table)) throw new Error('EXT_TABLE 内容无效');
    return table;
  }

  function cdataToCards(table) {
    var out = [];
    var L = lib();
    var now = new Date();
    var curLunarYear = L ? L.solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate()).lYear : now.getFullYear();
    table.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var name = it.name || it.title || '纪念日';
      var role = [it.role, it.cls].filter(function (x) { return x && String(x).trim(); }).join(' · ');
      var card = null;
      if (it.kind === 'lunar' || (it.lm && it.ld)) {
        card = {
          title: name,
          type: 'lunar',
          ly: Number(it.ly) || curLunarYear,
          lm: Number(it.lm) || 1,
          ld: Number(it.ld) || 1,
          leap: !!it.leap,
          yearly: true,
          style: state.settings.defaultStyle,
          note: role,
          pinned: false,
          created: Date.now(),
          bg: { mode: 'none', value: '', scrim: null }
        };
      } else if (it.m && it.d) {
        card = {
          title: name,
          type: 'solar',
          y: Number(it.y) || now.getFullYear(),
          m: Number(it.m),
          d: Number(it.d),
          yearly: true,
          style: state.settings.defaultStyle,
          note: role,
          pinned: false,
          created: Date.now(),
          bg: { mode: 'none', value: '', scrim: null }
        };
      }
      if (card) out.push(card);
    });
    return out;
  }

  function cardsToCdata(cards) {
    var lines = cards.map(function (c) {
      var name = String(c.title).replace(/"/g, '\\"');
      var role = String(c.note || '纪念日').replace(/"/g, '\\"');
      if (c.type === 'lunar') {
        return '  {kind:"lunar"' + (c.leap ? ',leap:true' : '') + ',lm:' + c.lm + ',ld:' + c.ld + ',name:"' + name + '",role:"' + role + '"}';
      }
      return '  {kind:"solar",y:' + c.y + ',m:' + c.m + ',d:' + c.d + ',name:"' + name + '",role:"' + role + '"}';
    });
    return lines.join(',\n');
  }

  async function exportDmdata(nameInput) {
    var name = safeFileName(nameInput);
    var cards = [];
    var withImage = 0;
    var total = 0;
    state.cards.forEach(function (c) {
      var copy = {};
      Object.keys(c).forEach(function (k) { copy[k] = c[k]; });
      copy.fontName = fontLabel(c.font, c.fontCustom);
      if (c.bg.mode === 'image' && bgCache.has(c.id)) {
        copy.bgData = bgCache.get(c.id);
        withImage++;
        total += copy.bgData.length;
      }
      cards.push(copy);
    });
    var stripped = 0;
    if (total > 12 * 1024 * 1024) {
      cards = cards.map(function (c) {
        if (c.bgData) { delete c.bgData; c.bg = { mode: 'none', value: '', scrim: null }; stripped++; }
        return c;
      });
    }
    var payload = {
      format: 'DMDATA',
      version: 1,
      app: '一只松鸦羽的倒数日',
      appVersion: APP_VERSION,
      name: name,
      exported: isoLocal(new Date()),
      cards: cards
    };
    var head = '/* ' + name + ' —— 由「一只松鸦羽的倒数日」导出，可重新导入本工具\n' +
      '   导出时间：' + isoLocal(new Date()).replace('T', ' ').slice(0, 16) + '\n' +
      '   本文件为纯文本 JS（.dmdata 仅改后缀），请勿在编辑器中破坏结构 */\n';
    var text = head + 'window.DMDATA = ' + JSON.stringify(payload, null, 2) + ';\n';
    download(name + '.dmdata', text);
    var kept = stripped ? withImage - stripped : withImage;
    toast('已导出 ' + cards.length + ' 张卡片' + (kept ? '（含 ' + kept + ' 张背景图）' : '') + (stripped ? '，' + stripped + ' 张背景图因体积过大未包含' : ''));
  }

  function exportCdata(nameInput) {
    var name = safeFileName(nameInput);
    var body = cardsToCdata(state.cards);
    var text = '/* ' + name + ' —— 由「一只松鸦羽的倒数日」导出，可重新导入网页万年历的「数据编辑」 */\n' +
      'window.EXT_TABLE = [\n' + (body ? body + '\n' : '') + '];\n';
    download(name + '.cdata', text);
    toast('已导出 ' + state.cards.length + ' 条记录');
  }

  function openEditor(id, focusSection) {
    var card = null;
    if (id) card = state.cards.filter(function (c) { return c.id === id; })[0] || null;
    if (card) {
      draft = JSON.parse(JSON.stringify(card));
      draft.bg = normalizeBg(card.bg);
      draft.bgImage = bgCache.get(card.id) || '';
      draft.pendingImage = '';
    } else {
      var base = new Date();
      base.setDate(base.getDate() + 30);
      var L = lib();
      var linfo = L ? L.solarToLunar(base.getFullYear(), base.getMonth() + 1, base.getDate()) : null;
      draft = {
        id: uid(),
        title: '',
        type: 'solar',
        y: base.getFullYear(),
        m: base.getMonth() + 1,
        d: base.getDate(),
        ly: linfo ? linfo.lYear : base.getFullYear(),
        lm: linfo ? linfo.lMonth : 1,
        ld: linfo ? linfo.lDay : 1,
        leap: linfo ? !!linfo.isLeap : false,
        yearly: false,
        style: state.settings.defaultStyle,
        note: '',
        pinned: false,
        created: Date.now(),
        weEvent: '',
        weUnit: '%d天',
        weEn: 'THE SOLAR HELIUM FLASH',
        font: 'inherit',
        fontCustom: '',
        bg: { mode: 'none', value: '', scrim: null, grad: { dir: 'tlbr', deg: 135, from: '#0B3A5E', to: '#66CCFF' }, image: 'custom', key: '' },
        bgImage: '',
        pendingImage: ''
      };
    }
    $('#editorTitle').textContent = card ? '编辑卡片' : '新建卡片';
    $('#editorDelete').hidden = !card;
    closeMask('settingsMask');
    renderEditor();
    openMask('editorMask');
    if (focusSection === 'bg') {
      setTimeout(function () {
        var t = $('#edBgGroup');
        if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 280);
    }
  }

  function lunarDayCount() {
    var L = lib();
    if (!L) return 30;
    var y = draft.ly, m = draft.lm;
    if (!(y >= 1900 && y <= 2100)) return 30;
    var n = draft.leap ? L.leapDays(y) : L.monthDays(y, m);
    return n || 30;
  }

  function lunarYearOfSolar() {
    var L = lib();
    if (!L) return draft.ly;
    var o = L.solarToLunar(draft.y, draft.m, draft.d);
    return o.lYear;
  }

  function renderEditor() {
    var sc = $('#editorBody').scrollTop;
    var L = lib();
    var months = L ? L.MONTH_CN : ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
    var monthOpts = months.map(function (mn, i) {
      return '<option value="' + (i + 1) + '"' + (draft.lm === i + 1 ? ' selected' : '') + '>农历' + mn + '月</option>';
    }).join('');
    var yearOpts = [];
    for (var y = 1900; y <= 2100; y++) {
      yearOpts.push('<option value="' + y + '"' + (draft.ly === y ? ' selected' : '') + '>' + y + ' 年</option>');
    }
    var dayCount = lunarDayCount();
    var dayOpts = [];
    for (var d = 1; d <= dayCount; d++) {
      var label = L ? L.DAY_CN[d - 1] : d + '日';
      dayOpts.push('<option value="' + d + '"' + (draft.ld === d ? ' selected' : '') + '>' + label + '</option>');
    }
    if (draft.ld > dayCount) draft.ld = dayCount;

    var solarVal = draft.y + '-' + pad2(draft.m) + '-' + pad2(draft.d);
    var scrimVal = draft.bg.scrim == null ? (draft.style === 'wanderer' ? 0.6 : draft.style === 'flip' ? 0.55 : 0.32) : draft.bg.scrim;
    var bgMode = draft.bg.mode;
    var grad = draft.bg.grad;
    var customSrc = draft.pendingImage || draft.bgImage || '';
    var previewStyle = bgPreviewCss(draft.bg, customSrc);
    var gradPresets = GRAD_PRESETS.map(function (p) {
      var active = bgMode === 'gradient' && grad.from === p.from && grad.to === p.to;
      return '<button class="grad-swatch' + (active ? ' active' : '') + '" type="button" data-grad="' + p.id + '" title="' + p.label + '" style="background:linear-gradient(135deg,' + p.from + ',' + p.to + ')"></button>';
    }).join('');
    var builtinThumbs = BUILTIN_BG.map(function (b) {
      var active = bgMode === 'image' && draft.bg.image === 'builtin' && draft.bg.key === b.id;
      return '<button class="bg-thumb' + (active ? ' active' : '') + '" type="button" data-bgimg="' + b.id + '" title="' + b.label + '" style="background-image:url(&quot;' + b.src + '&quot;)"><span>' + b.label + '</span></button>';
    }).join('');
    var dirBtns = GRAD_DIRS.map(function (d) {
      return '<button class="pill' + (grad.dir === d.id ? ' active' : '') + '" type="button" data-gdir="' + d.id + '">' + d.label + '</button>';
    }).join('') + '<button class="pill' + (grad.dir === 'angle' ? ' active' : '') + '" type="button" data-gdir="angle">自定义角度</button>';
    var fontOpts = FONTS.map(function (f) {
      return '<option value="' + f.id + '"' + (draft.font === f.id ? ' selected' : '') + '>' + f.label + '</option>';
    }).join('') + '<option value="custom"' + (draft.font === 'custom' ? ' selected' : '') + '>自定义字体名…</option>';
    var bgTabs = [['none', '默认'], ['color', '纯色'], ['gradient', '渐变'], ['image', '图片']].map(function (t) {
      return '<button class="seg' + (bgMode === t[0] ? ' active' : '') + '" type="button" data-bgmode="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    if (bgMode === 'preset') bgTabs += '<button class="seg active" type="button" data-bgmode="preset">预设</button>';
    var oldSwatches = PRESETS.map(function (p) {
      var active = (p.id === 'none' && bgMode === 'none') || (bgMode === 'preset' && draft.bg.value === p.id);
      var style = p.css ? 'background:' + p.css : 'background:#0A3352';
      return '<button class="swatch' + (p.id === 'none' ? ' none' : '') + (active ? ' active' : '') + '" type="button" data-preset="' + p.id + '" title="' + p.label + '" style="' + style + '"></button>';
    }).join('');

    var html =
      '<div class="set-group">' +
        '<div class="field"><label class="field-label" for="edTitle">卡片标题</label>' +
        '<input class="field-input" id="edTitle" type="text" maxlength="24" placeholder="例如：期末考试" value="' + esc(draft.title) + '"></div>' +
        '<div class="field"><span class="field-label">日期类型</span>' +
        '<div class="radio-group" id="edTypeGroup">' +
        '<button class="radio-pill' + (draft.type === 'solar' ? ' active' : '') + '" type="button" data-type="solar">新历</button>' +
        '<button class="radio-pill' + (draft.type === 'lunar' ? ' active' : '') + '" type="button" data-type="lunar">农历</button>' +
        '</div></div>' +
        (draft.type === 'solar'
          ? '<div class="field"><label class="field-label" for="edSolar">日期</label><input class="field-input" id="edSolar" type="date" min="1900-01-01" max="2100-12-31" value="' + solarVal + '"></div>'
          : '<div class="field"><span class="field-label">农历日期</span>' +
            '<div class="date-grid"><select class="field-select" id="edLy">' + yearOpts.join('') + '</select>' +
            '<select class="field-select" id="edLm">' + monthOpts + '</select>' +
            '<select class="field-select" id="edLd">' + dayOpts.join('') + '</select></div>' +
            '<div class="field-note">选择农历月与初几日；若该年存在闰月可勾选下方「闰月」。</div></div>') +
        '<div class="set-row"><div class="row-main"><div>每年重复</div><div class="desc">按年循环的纪念日（生日、节日），始终指向下一次</div></div>' +
        '<label class="switch"><input type="checkbox" id="edYearly"' + (draft.yearly ? ' checked' : '') + '><span class="slider"></span></label></div>' +
        (draft.type === 'lunar'
          ? '<div class="set-row"><div class="row-main"><div>闰月</div><div class="desc">该年存在闰月时生效</div></div>' +
            '<label class="switch"><input type="checkbox" id="edLeap"' + (draft.leap ? ' checked' : '') + '><span class="slider"></span></label></div>'
          : '') +
      '</div>' +
      '<div class="set-group"><div class="set-group-title">卡片样式</div>' +
        '<div class="style-picker" id="edStyleGroup">' +
        '<button class="style-opt' + (draft.style === 'classic' ? ' active' : '') + '" type="button" data-style="classic"><span class="so-demo classic">12</span><span class="so-name">经典</span></button>' +
        '<button class="style-opt' + (draft.style === 'wanderer' ? ' active' : '') + '" type="button" data-style="wanderer"><span class="so-demo wanderer">34</span><span class="so-name">流浪地球</span></button>' +
        '<button class="style-opt' + (draft.style === 'flip' ? ' active' : '') + '" type="button" data-style="flip"><span class="so-demo flip">34</span><span class="so-name">翻页钟</span></button>' +
        '</div></div>' +
      (draft.style === 'wanderer'
        ? '<div class="set-group" id="edWeGroup"><div class="set-group-title">流浪地球样式</div>' +
          '<div class="field"><label class="field-label" for="edWeEvent">事件</label>' +
          '<input class="field-input" id="edWeEvent" type="text" maxlength="14" value="' + esc(draft.title || '') + '" readonly>' +
          '<div class="field-note">直接使用卡片标题，改标题就是改事件。</div></div>' +
          '<div class="field"><label class="field-label" for="edWeUnit">单位</label>' +
          '<input class="field-input" id="edWeUnit" type="text" maxlength="20" placeholder="%d天" value="' + esc(draft.weUnit || '') + '">' +
          '<div class="field-note">%d 剩余日 · %h 剩余小时 · %H 剩余小时（已扣掉完整的天）</div></div>' +
          '<div class="field"><label class="field-label" for="edWeEn">英文前部分</label>' +
          '<input class="field-input" id="edWeEn" type="text" maxlength="42" placeholder="THE SOLAR HELIUM FLASH" value="' + esc(draft.weEn || '') + '">' +
          '<div class="field-note">下面一行会自动写成「IN 34 DAYS」。</div></div></div>'
        : '') +
      '<div class="set-group" id="edFontGroup"><div class="set-group-title">字体</div>' +
        '<div class="field"><label class="field-label" for="edFont">卡片字体</label>' +
        '<select class="field-select" id="edFont">' + fontOpts + '</select>' +
        (draft.font === 'custom'
          ? '<input class="field-input" id="edFontCustom" type="text" maxlength="40" placeholder="例如：LXGW WenKai" value="' + esc(draft.fontCustom || '') + '">'
          : '') +
        '<div class="field-note">导出 .dmdata 时会写入字体名；换到别的设备需要本机装有同名字体。</div></div>' +
      '</div>' +
      '<div class="set-group" id="edBgGroup"><div class="set-group-title">背景</div>' +
        '<div class="seg-row" id="edBgModes">' + bgTabs + '</div>' +
        (bgMode === 'color'
          ? '<div class="field"><span class="field-label">纯色</span>' +
            '<div class="color-row"><input class="color-input" type="color" id="edColor" value="' + (hexOk(draft.bg.value) ? draft.bg.value : '#0B3A5E') + '">' +
            '<input class="field-input hex-input" id="edColorHex" type="text" maxlength="7" value="' + (hexOk(draft.bg.value) ? draft.bg.value : '#0B3A5E') + '"></div></div>'
          : '') +
        (bgMode === 'gradient'
          ? '<div class="field"><span class="field-label">渐变颜色</span>' +
            '<div class="color-row"><input class="color-input" type="color" id="edGradFrom" value="' + grad.from + '">' +
            '<span class="color-arrow">→</span>' +
            '<input class="color-input" type="color" id="edGradTo" value="' + grad.to + '">' +
            '<button class="ghost-btn" type="button" id="edGradSwap">互换</button></div></div>' +
            '<div class="field"><span class="field-label">渐变方向</span><div class="pill-row" id="edGradDirs">' + dirBtns + '</div></div>' +
            '<div class="range-row"><span style="font-size:12px;color:var(--placeholder);width:auto">角度</span>' +
            '<input type="range" id="edGradAngle" min="0" max="360" step="5" value="' + gradDeg(grad) + '"><span id="edGradAngleVal">' + gradDeg(grad) + '°</span></div>' +
            '<div class="field"><span class="field-label">预设渐变</span><div class="grad-swatches" id="edGradPresets">' + gradPresets + '</div></div>'
          : '') +
        (bgMode === 'image'
          ? '<div class="field"><span class="field-label">内置背景图</span><div class="bg-grid" id="edBuiltins">' + builtinThumbs + '</div></div>' +
            '<div class="bg-tools"><button class="ghost-btn" type="button" id="edPickImage">选择本地图片</button>' +
            '<button class="ghost-btn" type="button" id="edClearImage">移除背景</button></div>'
          : '') +
        (bgMode === 'preset' ? '<div class="swatches" id="edSwatches">' + oldSwatches + '</div>' : '') +
        '<div class="bg-preview" id="edBgPreview" style="' + previewStyle + '">' + (previewStyle ? '' : '未设置背景，使用卡片样式默认外观') + '</div>' +
        '<div class="range-row"><span style="font-size:12px;color:var(--placeholder);width:auto">遮罩</span>' +
        '<input type="range" id="edScrim" min="0" max="0.9" step="0.05" value="' + scrimVal + '"><span id="edScrimVal">' + Math.round(scrimVal * 100) + '%</span></div>' +
        '<div class="field-note">' + (bgMode === 'image' ? '本地图片存在浏览器数据库里，导出 .dmdata 会一并带走；内置图片不占空间。' : '纯色与渐变会随 .dmdata 一起导出，不占额外空间。') + '</div>' +
      '</div>' +
      '<div class="set-group"><div class="set-group-title">其他</div>' +
        '<div class="field"><label class="field-label" for="edNote">备注</label>' +
        '<input class="field-input" id="edNote" type="text" maxlength="60" placeholder="可选，例如：倒计时结束时去买蛋糕" value="' + esc(draft.note) + '"></div>' +
        '<div class="set-row"><div class="row-main"><div>置顶</div><div class="desc">排在所有卡片之前</div></div>' +
        '<label class="switch"><input type="checkbox" id="edPinned"' + (draft.pinned ? ' checked' : '') + '><span class="slider"></span></label></div>' +
      '</div>';

    $('#editorBody').innerHTML = html;
    bindEditor();
    $('#editorBody').scrollTop = sc;
  }

  function refreshBgPreview() {
    var p = $('#edBgPreview');
    if (!p) return;
    var css = bgPreviewCss(draft.bg, draft.pendingImage || draft.bgImage || '');
    p.removeAttribute('style');
    p.textContent = '';
    if (css) p.setAttribute('style', css);
    else p.textContent = '未设置背景，使用卡片样式默认外观';
    $$('#edSwatches .swatch').forEach(function (b) {
      var id = b.dataset.preset;
      var active = (id === 'none' && draft.bg.mode === 'none') || (draft.bg.mode === 'preset' && draft.bg.value === id);
      b.classList.toggle('active', active);
    });
  }

  function bindEditor() {
    var body = $('#editorBody');

    $('#edTitle').addEventListener('input', function () {
      draft.title = this.value;
      var we = $('#edWeEvent');
      if (we) we.value = this.value;
    });
    $('#edNote').addEventListener('input', function () { draft.note = this.value; });
    var weEv = $('#edWeEvent');
    if (weEv) weEv.addEventListener('input', function () { draft.weEvent = this.value; });
    var weUn = $('#edWeUnit');
    if (weUn) weUn.addEventListener('input', function () { draft.weUnit = this.value; });
    var weEn = $('#edWeEn');
    if (weEn) weEn.addEventListener('input', function () { draft.weEn = this.value; });
    $('#edYearly').addEventListener('change', function () { draft.yearly = this.checked; });
    var leap = $('#edLeap');
    if (leap) leap.addEventListener('change', function () {
      draft.leap = this.checked;
      var L = lib();
      if (draft.leap && L && L.leapMonth(draft.ly) !== draft.lm) {
        toast('该年闰月不是所选月份，请调整月份');
      }
      renderEditor();
    });
    $('#edPinned').addEventListener('change', function () { draft.pinned = this.checked; });
    var scrim = $('#edScrim');
    scrim.addEventListener('input', function () {
      draft.bg.scrim = parseFloat(this.value);
      $('#edScrimVal').textContent = Math.round(draft.bg.scrim * 100) + '%';
    });

    var solar = $('#edSolar');
    if (solar) solar.addEventListener('change', function () {
      var v = this.value;
      if (!v) return;
      var p = v.split('-');
      draft.y = parseInt(p[0], 10);
      draft.m = parseInt(p[1], 10);
      draft.d = parseInt(p[2], 10);
    });

    var ly = $('#edLy'), lm = $('#edLm'), ld = $('#edLd');
    if (ly) ly.addEventListener('change', function () {
      draft.ly = parseInt(this.value, 10);
      renderEditor();
    });
    if (lm) lm.addEventListener('change', function () {
      draft.lm = parseInt(this.value, 10);
      renderEditor();
    });
    if (ld) ld.addEventListener('change', function () { draft.ld = parseInt(this.value, 10); });

    $$('#edTypeGroup .radio-pill').forEach(function (b) {
      b.addEventListener('click', function () {
        if (draft.type === b.dataset.type) return;
        draft.type = b.dataset.type;
        var L = lib();
        if (draft.type === 'lunar' && L) {
          var o = L.solarToLunar(draft.y, draft.m, draft.d);
          draft.ly = o.lYear; draft.lm = o.lMonth; draft.ld = o.lDay; draft.leap = !!o.isLeap;
        } else if (L) {
          var s = solarOfLunar(draft.ly, draft.lm, draft.ld, !!draft.leap);
          if (s) { draft.y = s.getFullYear(); draft.m = s.getMonth() + 1; draft.d = s.getDate(); }
        }
        renderEditor();
      });
    });

    $$('#edStyleGroup .style-opt').forEach(function (b) {
      b.addEventListener('click', function () {
        if (draft.style === b.dataset.style) return;
        draft.style = b.dataset.style;
        if (draft.bg.scrim == null) {
          $('#edScrim').value = draft.style === 'wanderer' ? 0.6 : draft.style === 'flip' ? 0.55 : 0.32;
        }
        renderEditor();
      });
    });

    $$('#edBgModes .seg').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.dataset.bgmode;
        if (m === draft.bg.mode) return;
        if (m === 'none') draft.bg.mode = 'none';
        else if (m === 'color') {
          draft.bg.mode = 'color';
          if (!hexOk(draft.bg.value)) draft.bg.value = '#0B3A5E';
        } else if (m === 'gradient') draft.bg.mode = 'gradient';
        else if (m === 'image') {
          draft.bg.mode = 'image';
          if (draft.bg.image === 'builtin' && !builtinSrc(draft.bg.key)) draft.bg.key = BUILTIN_BG[0].id;
        } else draft.bg.mode = m;
        renderEditor();
      });
    });

    var colorEl = $('#edColor');
    if (colorEl) colorEl.addEventListener('input', function () {
      draft.bg.mode = 'color';
      draft.bg.value = this.value.toUpperCase();
      var hx = $('#edColorHex');
      if (hx) hx.value = draft.bg.value;
      refreshBgPreview();
    });
    var colorHex = $('#edColorHex');
    if (colorHex) colorHex.addEventListener('input', function () {
      var v = this.value.trim();
      if (!hexOk(v)) return;
      draft.bg.mode = 'color';
      draft.bg.value = v.toUpperCase();
      var c = $('#edColor');
      if (c) c.value = draft.bg.value;
      refreshBgPreview();
    });

    var gFrom = $('#edGradFrom'), gTo = $('#edGradTo');
    if (gFrom) gFrom.addEventListener('input', function () { draft.bg.mode = 'gradient'; draft.bg.grad.from = this.value.toUpperCase(); refreshBgPreview(); });
    if (gTo) gTo.addEventListener('input', function () { draft.bg.mode = 'gradient'; draft.bg.grad.to = this.value.toUpperCase(); refreshBgPreview(); });
    var gSwap = $('#edGradSwap');
    if (gSwap) gSwap.addEventListener('click', function () {
      var t = draft.bg.grad.from;
      draft.bg.grad.from = draft.bg.grad.to;
      draft.bg.grad.to = t;
      renderEditor();
    });
    $$('#edGradDirs .pill').forEach(function (b) {
      b.addEventListener('click', function () {
        draft.bg.mode = 'gradient';
        var id = b.dataset.gdir;
        draft.bg.grad.dir = id;
        if (id !== 'angle') draft.bg.grad.deg = GRAD_DIRS.filter(function (d) { return d.id === id; })[0].deg;
        renderEditor();
      });
    });
    var gAngle = $('#edGradAngle');
    if (gAngle) gAngle.addEventListener('input', function () {
      draft.bg.mode = 'gradient';
      draft.bg.grad.dir = 'angle';
      draft.bg.grad.deg = parseInt(this.value, 10);
      var lab = $('#edGradAngleVal');
      if (lab) lab.textContent = this.value + '°';
      $$('#edGradDirs .pill').forEach(function (p) { p.classList.toggle('active', p.dataset.gdir === 'angle'); });
      refreshBgPreview();
    });
    $$('#edGradPresets .grad-swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = GRAD_PRESETS.filter(function (x) { return x.id === b.dataset.grad; })[0];
        if (!p) return;
        draft.bg.mode = 'gradient';
        draft.bg.grad.from = p.from;
        draft.bg.grad.to = p.to;
        renderEditor();
      });
    });
    $$('#edBuiltins .bg-thumb').forEach(function (b) {
      b.addEventListener('click', function () {
        draft.bg.mode = 'image';
        draft.bg.image = 'builtin';
        draft.bg.key = b.dataset.bgimg;
        draft.pendingImage = '';
        renderEditor();
      });
    });

    $$('#edSwatches .swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.preset;
        draft.bg.mode = id === 'none' ? 'none' : 'preset';
        draft.bg.value = id === 'none' ? '' : id;
        renderEditor();
      });
    });

    var fontSel = $('#edFont');
    if (fontSel) fontSel.addEventListener('change', function () {
      draft.font = this.value;
      renderEditor();
    });
    var fontCustom = $('#edFontCustom');
    if (fontCustom) fontCustom.addEventListener('input', function () { draft.fontCustom = this.value; });

    var pickImg = $('#edPickImage');
    if (pickImg) pickImg.addEventListener('click', function () {
      $('#fileImage').click();
    });

    var clearImg = $('#edClearImage');
    if (clearImg) clearImg.addEventListener('click', function () {
      draft.pendingImage = '';
      draft.bgImage = '';
      draft.bg.mode = 'none';
      draft.bg.image = 'custom';
      draft.bg.key = '';
      renderEditor();
      toast('已移除背景');
    });
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1600;
          var w = img.width, h = img.height;
          if (w > max || h > max) {
            var ratio = Math.min(max / w, max / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            resolve(canvas.toDataURL('image/jpeg', 0.84));
          } catch (e) { reject(e); }
        };
        img.onerror = function () { reject(new Error('图片读取失败')); };
        img.src = String(reader.result);
      };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  function saveEditor() {
    var title = ($('#edTitle').value || '').trim();
    if (!title) { toast('请填写卡片标题'); $('#edTitle').focus(); return; }
    draft.title = title.slice(0, 24);
    draft.note = ($('#edNote').value || '').trim().slice(0, 60);
    if ($('#edWeEvent')) draft.weEvent = draft.title.slice(0, 14);
    if ($('#edWeUnit')) draft.weUnit = ($('#edWeUnit').value || '').trim().slice(0, 20);
    if ($('#edWeEn')) draft.weEn = ($('#edWeEn').value || '').trim().slice(0, 42);
    if ($('#edFont')) draft.font = $('#edFont').value;
    if ($('#edFontCustom')) draft.fontCustom = ($('#edFontCustom').value || '').trim().slice(0, 40);
    draft.yearly = $('#edYearly').checked;
    draft.pinned = $('#edPinned').checked;
    draft.created = draft.created || Date.now();

    if (draft.type === 'solar') {
      var v = $('#edSolar').value;
      if (!v) { toast('请选择日期'); return; }
      var p = v.split('-');
      draft.y = parseInt(p[0], 10);
      draft.m = parseInt(p[1], 10);
      draft.d = parseInt(p[2], 10);
    } else {
      draft.ly = parseInt($('#edLy').value, 10);
      draft.lm = parseInt($('#edLm').value, 10);
      draft.ld = parseInt($('#edLd').value, 10);
      if (!solarOfLunar(draft.ly, draft.lm, draft.ld, !!draft.leap)) {
        toast('这个农历日期不存在，请换一个');
        return;
      }
    }

    var card = normalizeCard(draft);
    if (!card) { toast('内容无效'); return; }
    card.id = draft.id;
    card.created = draft.created;

    var wantsCustom = card.bg.mode === 'image' && card.bg.image === 'custom';
    if (draft.pendingImage) {
      bgCache.set(card.id, draft.pendingImage);
      bgPut(card.id, draft.pendingImage).catch(function () { toast('背景图片保存失败'); });
      card.bg.mode = 'image';
      card.bg.image = 'custom';
      card.bg.key = '';
    } else if (wantsCustom) {
      if (!bgCache.has(card.id) && draft.bgImage) bgCache.set(card.id, draft.bgImage);
      if (!bgCache.has(card.id)) card.bg.mode = 'none';
    } else if (bgCache.has(card.id)) {
      bgCache.delete(card.id);
      bgDel(card.id).catch(function () {});
    }

    var idx = -1;
    state.cards.forEach(function (c, i) { if (c.id === card.id) idx = i; });
    if (idx >= 0) state.cards[idx] = card;
    else state.cards.push(card);
    saveState();
    renderCards();
    renderSettings();
    closeMask('editorMask');
    toast(idx >= 0 ? '已保存「' + card.title + '」' : '已新建「' + card.title + '」');
  }

  function renderSettings() {
    var sc = $('#settingsBody').scrollTop;
    var body = $('#settingsBody');
    var rows = state.cards.map(function (c) {
      var info = infoOf(c);
      var status = info.error ? '日期异常' : (info.days === 0 ? '今天' : info.days > 0 ? '还有 ' + info.days + ' 天' : '已过 ' + info.absDays + ' 天');
      return '<div class="card-row">' +
        '<div class="cr-main"><div class="cr-title">' + esc(c.title) + '</div>' +
        '<div class="cr-sub">' + esc(summaryOf(c)) + ' · ' + escapeHtml(STYLE_NAMES[c.style]) + ' · ' + escapeHtml(status) + '</div></div>' +
        '<button class="cr-btn" type="button" data-edit="' + c.id + '">编辑</button>' +
        '<button class="cr-btn danger" type="button" data-del="' + c.id + '">删除</button>' +
        '</div>';
    }).join('');

    body.innerHTML =
      '<div class="set-section">' +
        '<h3 class="set-section-title">卡片管理</h3>' +
        '<div class="set-group">' +
          '<div class="set-row"><div class="row-main"><div>共 ' + state.cards.length + ' 张卡片</div>' +
          '<div class="desc">点击卡片可直接编辑；每张卡片可单独设置背景</div></div>' +
          '<button class="ghost-btn" type="button" id="setNewBtn">新建卡片</button></div>' +
          '<div id="setCardList">' + (rows || '<div class="set-hint">还没有卡片，点上方「新建卡片」开始。</div>') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="set-section">' +
        '<h3 class="set-section-title">显示</h3>' +
        '<div class="set-group">' +
          '<div class="set-row"><div class="row-main"><div>新卡片默认样式</div><div class="desc">经典 / 流浪地球 / 翻页钟</div></div>' +
          '<div class="radio-group" id="setStyleGroup">' +
            ['classic', 'wanderer', 'flip'].map(function (s) {
              return '<button class="radio-pill' + (state.settings.defaultStyle === s ? ' active' : '') + '" type="button" data-dstyle="' + s + '">' + STYLE_NAMES[s] + '</button>';
            }).join('') +
          '</div></div>' +
          '<div class="set-row"><div class="row-main"><div>顶部显示当前时间</div><div class="desc">右上角实时日期与时钟</div></div>' +
          '<label class="switch"><input type="checkbox" id="setClock"' + (state.settings.showClock ? ' checked' : '') + '><span class="slider"></span></label></div>' +
          '<div class="set-row"><div class="row-main"><div>翻页钟显示秒</div><div class="desc">关闭后只显示天、时、分</div></div>' +
          '<label class="switch"><input type="checkbox" id="setSeconds"' + (state.settings.showSeconds ? ' checked' : '') + '><span class="slider"></span></label></div>' +
          '<div class="set-row"><div class="row-main"><div>卡片排序</div><div class="desc">置顶卡片始终排在最前</div></div>' +
          '<select class="sort-select" id="setSort">' +
            '<option value="near"' + (state.settings.sort === 'near' ? ' selected' : '') + '>最近优先</option>' +
            '<option value="far"' + (state.settings.sort === 'far' ? ' selected' : '') + '>最远优先</option>' +
            '<option value="created"' + (state.settings.sort === 'created' ? ' selected' : '') + '>按创建时间</option>' +
            '<option value="title"' + (state.settings.sort === 'title' ? ' selected' : '') + '>按标题</option>' +
          '</select></div>' +
        '</div>' +
      '</div>' +
      '<div class="set-section">' +
        '<h3 class="set-section-title">数据与备份</h3>' +
        '<div class="set-group">' +
          '<div class="field"><label class="field-label" for="setExportName">导出名称</label>' +
          '<input class="field-input" id="setExportName" type="text" maxlength="40" value="' + esc(state.settings.exportName || '我的倒数日') + '" placeholder="例如：我的倒数日"></div>' +
          '<div class="set-hint">导出为 <b>' + esc(state.settings.exportName || '我的倒数日') + '.dmdata</b>（纯文本 JS，改后缀以避免浏览器拦截）。</div>' +
          '<div class="bg-tools">' +
            '<button class="ghost-btn" type="button" id="setExportDm">导出 DMDATA</button>' +
            '<button class="ghost-btn" type="button" id="setImportDm">导入 DMDATA</button>' +
          '</div>' +
        '</div>' +
        '<div class="set-group">' +
          '<div class="set-group-title">与网页万年历互通</div>' +
          '<div class="set-hint">.cdata 是网页万年历的生日 / 节日表格式，导入后每一条都会成为一张「每年重复」的卡片。</div>' +
          '<div class="bg-tools">' +
            '<button class="ghost-btn" type="button" id="setImportCd">导入 CDATA</button>' +
            '<button class="ghost-btn" type="button" id="setExportCd">导出 CDATA</button>' +
          '</div>' +
        '</div>' +
        '<div class="set-group">' +
          '<div class="set-group-title">危险操作</div>' +
          '<div class="bg-tools">' +
            '<button class="ghost-btn danger" type="button" id="setClearAll">清空全部卡片</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="set-section">' +
        '<h3 class="set-section-title">关于</h3>' +
        '<div class="about-group">' +
          '<div class="about-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4.2l2.8 1.8"/><path d="M9 3h6" stroke-linecap="round"/></svg></div>' +
          '<p class="about-title">一只松鸦羽的倒数日</p>' +
          '<p class="about-line">版本 v' + APP_VERSION + '</p>' +
          '<p class="about-line muted">新历 / 农历 · 倒数与计数自动切换 · 流浪地球与翻页钟样式 · 纯色 / 渐变 / 图片背景 · 每卡字体</p>' +
          '<ul class="changelog">' +
            '<li>v1.2.9：流浪地球卡片整体缩小一档，卡片宽度改为按内容自适应，数字与单位不再因固定宽度而换行</li>' +
            '<li>v1.2.8：修复「时」被裁掉显示成「21天7」的问题，小时与单位字绑定成不可拆行整体，整段要么同行要么整体换行</li>' +
            '<li>v1.2.7：修复「时」被挤出卡片的问题，天与数字绑定不拆行，小时数放不下时整段换到下一行</li>' +
            '<li>v1.2.6：单位里的 %h / %H 数字改用大号字体，卡片按「天数（大字）天 小时数（大字）时」显示；小时数超过三位时自动降一档避免挤压事件名</li>' +
            '<li>v1.2.5：流浪地球样式的倒计时数字统一用大字号，不再按位数缩小，位数多时自动收紧字距</li>' +
            '<li>v1.2.4：修正流浪地球卡片的多余换行，单位不再被挤到下一行，事件名按内容自适应宽度；单位写法过长时整行落到数字下方</li>' +
            '<li>v1.2.3：流浪地球卡片的单位改到数字右侧，与数字底部对齐，不再压在红色竖线上</li>' +
            '<li>v1.2.2：流浪地球样式的事件直接取卡片标题，编辑时不再单独填写事件名</li>' +
            '<li>v1.2.1：修复遮罩强度被当成百分比放大导致渐变 / 图片被压黑；流浪地球单位行与数字行重新对齐，竖线随文字自然增减</li>' +
            '<li>v1.2.0：背景支持纯色、渐变（4 种方向 + 角度旋转 + 预设配色）与 6 张内置背景图；流浪地球卡片按球 2 结构重排；每张卡片可单独设置字体并写入 DMDATA</li>' +
            '<li>v1.1.0：流浪地球样式改为球 2 式排版，可自定义事件 / 单位 / 英文；卡片按样式自适应宽度；修复翻页钟数字重叠</li>' +
            '<li>v1.0.0：首个版本，卡片、农历、背景、DMDATA 与 CDATA 互通</li>' +
          '</ul>' +
        '</div>' +
      '</div>';

    bindSettings();
    $('#settingsBody').scrollTop = sc;
  }

  function escapeHtml(s) { return esc(s); }

  function bindSettings() {
    var body = $('#settingsBody');
    var newBtn = $('#setNewBtn');
    if (newBtn) newBtn.addEventListener('click', function () { openEditor(null); });

    var clock = $('#setClock');
    if (clock) clock.addEventListener('change', function () {
      state.settings.showClock = this.checked;
      saveState();
      updateClock(new Date());
      toast(this.checked ? '已显示顶部时钟' : '已隐藏顶部时钟');
    });

    var secs = $('#setSeconds');
    if (secs) secs.addEventListener('change', function () {
      state.settings.showSeconds = this.checked;
      saveState();
      renderCards();
      toast(this.checked ? '翻页钟显示秒' : '翻页钟隐藏秒');
    });

    var sort = $('#setSort');
    if (sort) sort.addEventListener('change', function () {
      state.settings.sort = this.value;

      saveState();
      renderCards();
    });

    var nameInput = $('#setExportName');
    if (nameInput) nameInput.addEventListener('input', function () {
      state.settings.exportName = this.value;
      saveState();
      var hint = $('.set-hint b', body);
      if (hint && this.value.trim()) hint.textContent = safeFileName(this.value) + '.dmdata';
    });

    var ex = $('#setExportDm');
    if (ex) ex.addEventListener('click', function () { exportDmdata($('#setExportName').value); });
    var im = $('#setImportDm');
    if (im) im.addEventListener('click', function () { $('#fileDmdata').click(); });
    var imc = $('#setImportCd');
    if (imc) imc.addEventListener('click', function () { $('#fileCdata').click(); });
    var exc = $('#setExportCd');
    if (exc) exc.addEventListener('click', function () { exportCdata($('#setExportName').value); });

    var clear = $('#setClearAll');
    if (clear) clear.addEventListener('click', function () {
      showConfirm({
        title: '清空全部卡片',
        html: '<p class="confirm-text">将删除全部 <b>' + state.cards.length + '</b> 张卡片与本地背景图片，且无法恢复。建议先导出备份。</p>',
        okText: '全部清空',
        danger: true,
        onOk: function () {
          bgCache.forEach(function (v, k) { bgDel(k).catch(function () {}); });
          bgCache.clear();
          state.cards = [];
          saveState();
          renderCards();
          renderSettings();
          closeMask('confirmMask');
          toast('已清空全部卡片');
        }
      });
    });
  }

  function setFilter(filter) {
    state.settings.filter = filter;
    saveState();
    $$('.view-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.filter === filter); });
    renderCards();
  }

  function bindUI() {
    $('#settingsBtn').addEventListener('click', function () {
      renderSettings();
      openMask('settingsMask');
    });

    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeMask(b.dataset.close); });
    });

    $$('.modal-mask').forEach(function (m) {
      m.addEventListener('mousedown', function (e) {
        if (e.target === m) closeMask(m.id);
      });
    });

    $('#newBtn').addEventListener('click', function () { openEditor(null); });

    $('#settingsBody').addEventListener('click', function (e) {
      var editBtn = e.target.closest('[data-edit]');
      if (editBtn) { openEditor(editBtn.dataset.edit); return; }
      var delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        var card = state.cards.filter(function (c) { return c.id === delBtn.dataset.del; })[0];
        if (card) askDelete(card);
        return;
      }
      var styleBtn = e.target.closest('[data-dstyle]');
      if (styleBtn) {
        state.settings.defaultStyle = styleBtn.dataset.dstyle;
        saveState();
        renderSettings();
      }
    });

    $('#editorSave').addEventListener('click', saveEditor);
    $('#editorDelete').addEventListener('click', function () {
      var card = state.cards.filter(function (c) { return c.id === draft.id; })[0];
      if (card) { closeMask('editorMask'); askDelete(card); }
    });

    $$('.view-tab').forEach(function (b) {
      b.addEventListener('click', function () { setFilter(b.dataset.filter); });
    });


    var search = $('#searchInput');
    search.value = state.settings.search;
    var timer = null;
    search.addEventListener('input', function () {
      state.settings.search = this.value;
      clearTimeout(timer);
      timer = setTimeout(function () {
        saveState();
        renderCards();
      }, 150);
    });

    var cardsEl = $('#cards');
    cardsEl.addEventListener('click', function (e) {
      var art = e.target.closest('.cw-card');
      if (!art) return;
      var card = state.cards.filter(function (c) { return c.id === art.dataset.id; })[0];
      if (!card) return;
      var actEl = e.target.closest('[data-act]');
      if (actEl) {
        var act = actEl.dataset.act;
        if (act === 'pin') {
          card.pinned = !card.pinned;
          saveState();
          renderCards();
          toast(card.pinned ? '已置顶「' + card.title + '」' : '已取消置顶');
        } else if (act === 'menu') {
          showCardMenu(card, actEl);
        }
        return;
      }
      openEditor(card.id);
    });

    cardsEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var art = e.target.closest('.cw-card');
      if (!art) return;
      e.preventDefault();
      openEditor(art.dataset.id);
    });

    document.addEventListener('click', function (e) {
      if (menuEl && !menuEl.contains(e.target) && !e.target.closest('[data-act="menu"]')) closeMenu();
    });
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);

    $('#confirmOk').addEventListener('click', function () {
      if (confirmCfg && typeof confirmCfg.onOk === 'function') confirmCfg.onOk();
    });
    $('#confirmCancel').addEventListener('click', function () { closeMask('confirmMask'); });
    $('#confirmBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-opt]');
      if (!b || !confirmCfg || !confirmCfg.options) return;
      var opt = confirmCfg.options[parseInt(b.dataset.opt, 10)];
      if (opt && typeof opt.run === 'function') {
        closeMask('confirmMask');
        opt.run();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (menuEl) { closeMenu(); return; }
      if ($('#editorMask').classList.contains('open')) { closeMask('editorMask'); return; }
      if ($('#confirmMask').classList.contains('open')) { closeMask('confirmMask'); return; }
      if ($('#settingsMask').classList.contains('open')) { closeMask('settingsMask'); }
    });

    $('#fileDmdata').addEventListener('change', async function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      try {
        var text = await readFile(file);
        var data = parseDmdata(text);
        var cards = data.cards.map(normalizeCard).filter(Boolean);
        if (!cards.length) { toast('文件里没有可导入的卡片'); return; }
        askImportStrategy(file.name, cards.length, function (mode) { applyImported(cards, mode); });
      } catch (err) {
        toast('导入失败：' + (err && err.message ? err.message : '文件格式不正确'));
      }
    });

    $('#fileCdata').addEventListener('change', async function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      try {
        var text = await readFile(file);
        var table = parseCdata(text);
        var cards = cdataToCards(table);
        if (!cards.length) { toast('文件里没有可导入的记录'); return; }
        askImportStrategy(file.name, cards.length, function (mode) { applyImported(cards, mode); });
      } catch (err) {
        toast('导入失败：' + (err && err.message ? err.message : '文件格式不正确'));
      }
    });

    $('#fileImage').addEventListener('change', async function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      try {
        var data = await compressImage(file);
        draft.pendingImage = data;
        draft.bg.mode = 'image';
        draft.bg.image = 'custom';
        draft.bg.key = '';
        renderEditor();
        toast('背景图片已就绪，保存后生效');
      } catch (err) {
        toast('图片处理失败');
      }
    });
  }

  function init() {
    loadState();
    preloadBackgrounds().then(function () {
      renderCards();
    });
    $$('.view-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.filter === state.settings.filter); });

    $('#searchInput').value = state.settings.search;
    bindUI();
    renderCards();
    renderSettings();
    setInterval(tick, 1000);
    tick();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();








