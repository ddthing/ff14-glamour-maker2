/*
 * 투영세트 Studio
 * One document, one renderer: the preview canvas and the PNG export both go
 * through renderCard(), so what you see is exactly what you download.
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------- language
  const I18N = window.StudioI18n;
  const LANG_IDS = I18N.LANGS.map((l) => l.id);
  let uiLang = (() => {
    try { const saved = localStorage.getItem("studio-lang"); if (LANG_IDS.includes(saved)) return saved; } catch { /* ignore */ }
    return I18N.detect();
  })();
  const tr = (key, vars) => I18N.t(uiLang, key, vars);
  const slotName = (key) => I18N.slotLabel(uiLang, key);

  // Gear keeps every official name the catalog returned, so the card can
  // switch languages without searching again. Fallback: English, then any.
  function itemName(g, lang) {
    if (!g) return "";
    const n = g.names || {};
    return n[lang] || n.en || n.ko || Object.values(n).find(Boolean) || g.name || "";
  }
  function nameFallback(g, lang) {
    if (!g?.names || g.names[lang] || !Object.keys(g.names).length) return "";
    return lang === "tc" && g.names.en ? "slot.notInTc" : "slot.noName";
  }

  // ---------------------------------------------------------------- constants
  const SLOTS = [
    { key: "weapon", label: "무기", en: "WEAPON" },
    { key: "head", label: "머리", en: "HEAD" },
    { key: "body", label: "몸통", en: "BODY" },
    { key: "hands", label: "손", en: "HANDS" },
    { key: "legs", label: "다리", en: "LEGS" },
    { key: "feet", label: "발", en: "FEET" },
    { key: "earrings", label: "귀걸이", en: "EARRINGS" },
    { key: "necklace", label: "목걸이", en: "NECKLACE" },
    { key: "bracelet", label: "팔찌", en: "BRACELET" },
    { key: "ring", label: "반지", en: "RING" },
  ];
  const SLOT_BY_KEY = Object.fromEntries(SLOTS.map((s) => [s.key, s]));
  const FORMATS = {
    portrait: { w: 2160, h: 2700 },
    square: { w: 2160, h: 2160 },
    landscape: { w: 2400, h: 1350 },
  };
  // Card tones follow the series Neutral rule: no hue, one ink colour.
  const PALETTES = [
    { id: "white", name: "화이트", bg: "#ffffff", surface: "#f1f2f3", fg: "#141617", muted: "rgba(20,22,23,0.56)", line: "rgba(20,22,23,0.14)", accent: "rgba(20,22,23,0.78)", hi: "#ffffff", glow: "#ffffff" },
    { id: "stone", name: "스톤", bg: "#f3f3f1", surface: "#e6e6e3", fg: "#141617", muted: "rgba(20,22,23,0.56)", line: "rgba(20,22,23,0.15)", accent: "rgba(20,22,23,0.78)", hi: "#ffffff", glow: "#fbfbfa" },
    { id: "black", name: "블랙", bg: "#121314", surface: "#1d1e20", fg: "#f4f4f3", muted: "rgba(244,244,243,0.58)", line: "rgba(244,244,243,0.16)", accent: "rgba(244,244,243,0.82)", hi: "#ffffff", glow: "#232427" },
  ];
  const PALETTE_BY_ID = Object.fromEntries(PALETTES.map((p) => [p.id, p]));
  // Pretendard has no kana or Han ideographs; the card adds the matching
  // Noto face so Japanese and Chinese names render with the right glyphs.
  const CJK_SANS = { ja: '"Noto Sans JP", ', zh: '"Noto Sans SC", ', tc: '"Noto Sans TC", ' };
  const CJK_SERIF = { ja: '"Noto Serif JP", ', zh: '"Noto Serif SC", ', tc: '"Noto Serif TC", ' };
  const GOOGLE_FAMILIES = { ja: ["Noto+Sans+JP:wght@500;600;700;850", "Noto+Serif+JP:wght@500;700;900"], zh: ["Noto+Sans+SC:wght@500;600;700;850", "Noto+Serif+SC:wght@500;700;900"], tc: ["Noto+Sans+TC:wght@500;600;700;850", "Noto+Serif+TC:wght@500;700;900"] };
  let SANS = "", SERIF = "";
  function setCardFonts(lang) {
    SANS = `"Pretendard Variable", Pretendard, ${CJK_SANS[lang] || ""}"Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`;
    SERIF = `"Noto Serif KR", ${CJK_SERIF[lang] || ""}"Nanum Myeongjo", "Apple SD Gothic Neo", serif`;
  }
  setCardFonts("ko");
  const fontLinks = new Set();
  function ensureFontLink(lang) {
    if (!GOOGLE_FAMILIES[lang] || fontLinks.has(lang)) return;
    fontLinks.add(lang);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${GOOGLE_FAMILIES[lang].map((f) => `family=${f}`).join("&")}&display=swap`;
    document.head.appendChild(link);
  }
  const MAX_CHARS = 4;
  const MAX_FILE_BYTES = 30 * 1024 * 1024;
  const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
  const BG_REMOVAL_SCRIPT = "../models/background-removal.js";

  // ---------------------------------------------------------------- utilities
  const $ = (id) => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = (n) => String(n).padStart(2, "0");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function newCharacter() {
    return { id: uid(), name: "", image: null, cutout: null, useCutout: false, zoom: 1, ox: 0, oy: 0, gear: {} };
  }
  function defaultDoc() {
    const c = newCharacter();
    return {
      v: 1,
      title: tr("doc.title"),
      lang: uiLang,
      kicker: "GLAMOUR NOTE",
      credit: "",
      template: "lookbook",
      format: "portrait",
      palette: "white",
      font: "sans",
      showGear: true,
      showDyes: true,
      characters: [c],
    };
  }
  function sanitizeDoc(raw) {
    const base = defaultDoc();
    if (!raw || typeof raw !== "object") return base;
    const doc = { ...base, ...raw };
    if (!FORMATS[doc.format]) doc.format = base.format;
    if (!PALETTE_BY_ID[doc.palette]) doc.palette = { ink: "black", midnight: "black", ember: "black", paper: "stone" }[doc.palette] || base.palette;
    if (!["lookbook", "magazine", "studio"].includes(doc.template)) doc.template = base.template;
    if (!["serif", "sans"].includes(doc.font)) doc.font = base.font;
    // Saved cards from before language support were Korean.
    if (!LANG_IDS.includes(raw.lang)) doc.lang = Array.isArray(raw.characters) ? "ko" : base.lang;
    const chars = Array.isArray(doc.characters) ? doc.characters.slice(0, MAX_CHARS) : [];
    doc.characters = chars.length ? chars.map((c) => {
      const n = { ...newCharacter(), ...c };
      n.zoom = clamp(Number(n.zoom) || 1, 0.5, 3);
      n.ox = clamp(Number(n.ox) || 0, -1, 1);
      n.oy = clamp(Number(n.oy) || 0, -1, 1);
      const gear = {};
      for (const s of SLOTS) {
        const g = n.gear?.[s.key];
        if (g && typeof g.name === "string" && g.name.trim()) {
          const names = {};
          if (g.names && typeof g.names === "object") for (const l of LANG_IDS) if (typeof g.names[l] === "string" && g.names[l].trim()) names[l] = g.names[l].slice(0, 80);
          gear[s.key] = { name: g.name.slice(0, 80), names, id: g.id || "", icon: typeof g.icon === "string" && /^https:\/\//.test(g.icon) ? g.icon : "", dyes: [String(g.dyes?.[0] || "").slice(0, 24), String(g.dyes?.[1] || "").slice(0, 24)] };
        }
      }
      n.gear = gear;
      return n;
    }) : base.characters;
    return doc;
  }

  // ---------------------------------------------------------------- storage
  const store = (() => {
    let dbp = null;
    function open() {
      if (!dbp) {
        dbp = new Promise((resolve, reject) => {
          const req = indexedDB.open("tuyeong-studio", 1);
          req.onupgradeneeded = () => { req.result.createObjectStore("kv"); req.result.createObjectStore("images"); };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }
      return dbp;
    }
    async function run(name, mode, fn) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(name, mode);
        const req = fn(tx.objectStore(name));
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    }
    return {
      get: (name, key) => run(name, "readonly", (s) => s.get(key)),
      put: (name, key, value) => run(name, "readwrite", (s) => s.put(value, key)),
      del: (name, key) => run(name, "readwrite", (s) => s.delete(key)),
      keys: (name) => run(name, "readonly", (s) => s.getAllKeys()),
    };
  })();

  // Decoded images, keyed by blob id.
  const images = new Map(); // id -> { blob, bitmap, url }
  async function decode(blob) {
    if ("createImageBitmap" in window) {
      try { return await createImageBitmap(blob); } catch { /* fall through */ }
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  }
  async function addImage(blob, persist = true) {
    const id = uid();
    const bitmap = await decode(blob);
    images.set(id, { blob, bitmap, url: URL.createObjectURL(blob) });
    if (persist) store.put("images", id, blob).catch(() => setSave("error"));
    return id;
  }
  async function loadImage(id) {
    if (!id || images.has(id)) return;
    const blob = await store.get("images", id);
    if (!blob) return;
    images.set(id, { blob, bitmap: await decode(blob), url: URL.createObjectURL(blob) });
  }
  const bmp = (id) => (id && images.get(id)?.bitmap) || null;

  // ---------------------------------------------------------------- state & history
  let doc = defaultDoc();
  let selection = "card"; // "card" | character id
  let activeTab = "card";
  const past = [];
  const future = [];
  let pendingSnapshot = null;

  function snapshot() { return JSON.stringify(doc); }
  function beginChange() { if (pendingSnapshot === null) pendingSnapshot = snapshot(); }
  function endChange() {
    if (pendingSnapshot === null) return;
    const now = snapshot();
    if (now !== pendingSnapshot) {
      past.push(pendingSnapshot);
      if (past.length > 100) past.shift();
      future.length = 0;
      queueSave();
    }
    pendingSnapshot = null;
    syncHistoryButtons();
  }
  // Text inputs and sliders group into one undo step per burst.
  const endChangeSoon = debounce(endChange, 600);
  function change(mutator, { ui = true, burst = false } = {}) {
    beginChange();
    mutator(doc);
    if (burst) endChangeSoon(); else endChange();
    requestRender();
    if (ui) syncUI();
    else syncDocTitle();
  }
  function restore(json) {
    doc = sanitizeDoc(JSON.parse(json));
    if (selection !== "card" && !doc.characters.some((c) => c.id === selection)) selection = doc.characters[0]?.id || "card";
    Promise.all(doc.characters.flatMap((c) => [loadImage(c.image), loadImage(c.cutout)])).then(() => { requestRender(); syncUI(); });
    queueSave();
    requestRender();
    syncUI();
  }
  function undo() {
    endChange();
    if (!past.length) return;
    future.push(snapshot());
    restore(past.pop());
    syncHistoryButtons();
  }
  function redo() {
    endChange();
    if (!future.length) return;
    past.push(snapshot());
    restore(future.pop());
    syncHistoryButtons();
  }
  function syncHistoryButtons() {
    $("undoBtn").disabled = !past.length && pendingSnapshot === null;
    $("redoBtn").disabled = !future.length;
  }

  // ---------------------------------------------------------------- persistence
  function setSave(state) {
    const el = $("saveState");
    el.dataset.state = state;
    el.textContent = tr(state === "saving" ? "save.saving" : state === "error" ? "save.error" : "save.saved");
  }
  const saveNow = async () => {
    try {
      await store.put("kv", "doc", snapshot());
      setSave("saved");
    } catch {
      setSave("error");
    }
  };
  const saveSoon = debounce(saveNow, 500);
  function queueSave() { setSave("saving"); saveSoon(); }

  async function boot() {
    try {
      const saved = await store.get("kv", "doc");
      if (saved) doc = sanitizeDoc(JSON.parse(saved));
    } catch { /* first run or private mode */ }
    selection = doc.characters[0].id;
    activeTab = doc.characters.some((c) => c.image) ? "char" : "card";
    await Promise.all(doc.characters.flatMap((c) => [loadImage(c.image).catch(() => {}), loadImage(c.cutout).catch(() => {})]));
    for (const c of doc.characters) {
      if (c.image && !images.has(c.image)) c.image = null;
      if (c.cutout && !images.has(c.cutout)) { c.cutout = null; c.useCutout = false; }
    }
    cleanupOrphans();
    applyStaticI18n();
    syncUI();
    fitView();
    ensureFonts(doc);
    enrichGearNames();
    document.fonts?.ready.then(() => requestRender());
    document.fonts?.addEventListener?.("loadingdone", () => requestRender());
  }
  async function cleanupOrphans() {
    try {
      const keep = new Set(doc.characters.flatMap((c) => [c.image, c.cutout]).filter(Boolean));
      for (const key of await store.keys("images")) if (!keep.has(key)) store.del("images", key);
    } catch { /* ignore */ }
  }

  // ---------------------------------------------------------------- fonts
  // Korean web fonts ship as unicode-range subsets and canvas text does not
  // trigger their download, so request every glyph the card uses up front.
  const loadedGlyphs = new Set();
  let fontLoad = Promise.resolve();
  function cardText(d) {
    const parts = [d.title, d.kicker.toUpperCase(), d.credit, "© SQUARE ENIX 0123456789 CHARACTER ·…/"];
    for (const c of d.characters) {
      parts.push(c.name);
      for (const s of SLOTS) {
        parts.push(I18N.slotLabel(d.lang, s.key));
        const g = c.gear[s.key];
        if (g) parts.push(itemName(g, d.lang), ...g.dyes);
      }
    }
    parts.push(tr("card.addPhoto", { n: "0123456789" }), tr("card.dropHint"), tr("card.gearHint"));
    return parts.join(" ");
  }
  let fontLang = "";
  function ensureFonts(d) {
    ensureFontLink(d.lang);
    ensureFontLink(uiLang);
    setCardFonts(d.lang);
    if (fontLang !== d.lang) { fontLang = d.lang; loadedGlyphs.clear(); }
    if (!document.fonts?.load) return fontLoad;
    const fresh = [...new Set(cardText(d))].filter((ch) => ch.trim() && !loadedGlyphs.has(ch));
    if (!fresh.length) return fontLoad;
    fresh.forEach((ch) => loadedGlyphs.add(ch));
    const text = fresh.join("");
    const specs = [`500 40px ${SANS}`, `700 40px ${SANS}`, `700 40px ${SERIF}`, `900 40px ${SERIF}`];
    const job = Promise.all(specs.map((f) => document.fonts.load(f, text).catch(() => []))).then(() => requestRender());
    fontLoad = Promise.all([fontLoad, job]);
    return fontLoad;
  }

  // ---------------------------------------------------------------- renderer
  function font(size, weight = 500, family = SANS) { return `${weight} ${Math.max(1, size).toFixed(2)}px ${family}`; }
  function track(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = `${px.toFixed(2)}px`; }
  function measure(ctx, text) { return ctx.measureText(text).width; }
  function ellipsize(ctx, text, maxW) {
    if (measure(ctx, text) <= maxW) return text;
    let t = text;
    while (t.length > 1 && measure(ctx, t + "…") > maxW) t = t.slice(0, -1);
    return t.trimEnd() + "…";
  }
  function wrap(ctx, text, maxW, maxLines) {
    const words = String(text).split(/(\s+)/).filter((w) => w.length);
    const lines = [];
    let line = "";
    const pushChars = (word) => {
      for (const ch of word) {
        if (measure(ctx, line + ch) > maxW && line) { lines.push(line); line = ch.trimStart(); } else line += ch;
      }
    };
    for (const w of words) {
      const next = line + w;
      if (measure(ctx, next) <= maxW || !line.trim()) {
        if (measure(ctx, next) > maxW) pushChars(w); else line = next;
      } else {
        lines.push(line.trimEnd());
        line = w.trimStart();
        if (measure(ctx, line) > maxW) { const t = line; line = ""; pushChars(t); }
      }
    }
    if (line.trim()) lines.push(line.trimEnd());
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = ellipsize(ctx, lines.slice(maxLines - 1).join(" "), maxW);
      return kept;
    }
    return lines;
  }
  // Largest size (<= max) whose wrapped text fits maxLines within maxW.
  function fitTitle(ctx, text, maxW, maxSize, minSize, maxLines, weight, family) {
    let size = maxSize;
    for (let i = 0; i < 24; i += 1) {
      ctx.font = font(size, weight, family);
      track(ctx, -size * 0.02);
      const lines = wrap(ctx, text, maxW, 99);
      if (lines.length <= maxLines && lines.every((l) => measure(ctx, l) <= maxW)) { track(ctx, 0); return { size, lines }; }
      if (size <= minSize) break;
      size = Math.max(minSize, size * 0.92);
    }
    ctx.font = font(size, weight, family);
    const lines = wrap(ctx, text, maxW, maxLines);
    track(ctx, 0);
    return { size, lines };
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  // Draw one character into rect. mode: "cover" fills (clipped), "figure" places
  // a background-removed cutout standing on the rect's bottom edge.
  function drawCharacter(ctx, c, rect, { clip = true, radius = 0, figureBleed = 0 } = {}) {
    const useCut = c.useCutout && bmp(c.cutout);
    const img = useCut ? bmp(c.cutout) : bmp(c.image);
    if (!img) return false;
    const iw = img.width, ih = img.height;
    ctx.save();
    if (useCut) {
      if (clip) { roundRect(ctx, rect.x, rect.y - figureBleed, rect.w, rect.h + figureBleed, radius); ctx.clip(); }
      const s = Math.min(rect.w / iw, (rect.h + figureBleed) / ih) * c.zoom;
      const dw = iw * s, dh = ih * s;
      const dx = rect.x + (rect.w - dw) / 2 + c.ox * rect.w;
      const dy = rect.y + rect.h - dh + c.oy * rect.h;
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
      ctx.clip();
      const s = Math.max(rect.w / iw, rect.h / ih) * c.zoom;
      const dw = iw * s, dh = ih * s;
      const dx = rect.x + (rect.w - dw) / 2 + c.ox * rect.w;
      const dy = rect.y + (rect.h - dh) / 2 + c.oy * rect.h;
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    ctx.restore();
    return true;
  }

  function drawPlaceholder(ctx, rect, pal, unit, index, { dark = false } = {}) {
    ctx.save();
    const fg = dark ? "rgba(255,255,255,0.7)" : pal.muted;
    const inset = unit * 0.6;
    roundRect(ctx, rect.x + inset, rect.y + inset, rect.w - inset * 2, rect.h - inset * 2, unit * 0.6);
    ctx.setLineDash([unit * 0.5, unit * 0.4]);
    ctx.lineWidth = Math.max(2, unit * 0.08);
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.28)" : pal.line;
    ctx.stroke();
    ctx.setLineDash([]);
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
    const r = unit * 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy - unit * 1.2, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, unit * 0.09);
    ctx.strokeStyle = fg;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy - unit * 1.2); ctx.lineTo(cx + r * 0.45, cy - unit * 1.2);
    ctx.moveTo(cx, cy - unit * 1.2 - r * 0.45); ctx.lineTo(cx, cy - unit * 1.2 + r * 0.45);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    track(ctx, 0);
    ctx.font = font(unit * 0.75, 650);
    ctx.fillText(tr("card.addPhoto", { n: pad2(index + 1) }), cx, cy + unit * 1.2);
    ctx.font = font(unit * 0.55, 500);
    ctx.globalAlpha = 0.75;
    ctx.fillText(tr("card.dropHint"), cx, cy + unit * 2.2);
    ctx.restore();
  }

  // Entries in the card's language: the label and name drawn on the card.
  let renderLang = "ko";
  function gearEntries(c, lang = renderLang) {
    return SLOTS.filter((s) => c.gear[s.key]?.name).map((s) => ({
      slot: s,
      label: I18N.slotLabel(lang, s.key),
      item: { ...c.gear[s.key], name: itemName(c.gear[s.key], lang) },
    }));
  }

  // Gear list layout. Shrinks uniformly to fit the box; never overflows.
  function drawGear(ctx, doc, entries, box, o) {
    const header = o.header || "";
    let cols = Math.max(1, o.cols || 1);
    let base = o.base;
    const measureH = (b) => {
      const label = b * 0.6, name = b, gapRow = b * 0.95, headerH = header ? b * 0.7 * 1.2 + b * 0.8 : 0;
      const entryH = label * 1.25 + b * 0.32 + name * 1.2;
      const rows = Math.ceil(entries.length / cols);
      return { label, name, entryH, gapRow, headerH, total: headerH + rows * entryH + Math.max(0, rows - 1) * gapRow };
    };
    // Pick the column count that keeps names largest: fewer columns give
    // names more width, more columns save height.
    const longest = (() => {
      ctx.save();
      ctx.font = font(100, o.nameWeight || 600);
      const w = Math.max(...entries.map((e) => measure(ctx, e.item.name))) / 100;
      ctx.restore();
      return w;
    })();
    if (o.autoCols !== false) {
      let best = cols, score = -1;
      for (let k = cols; k >= 1; k -= 1) {
        const rows = Math.ceil(entries.length / k);
        const c0 = cols; cols = k;
        const mm = measureH(o.base);
        cols = c0;
        const hs = Math.min(1, box.h / mm.total);
        const gap = o.base * 1.4;
        const cwk = (box.w - gap * (k - 1)) / k;
        const ws = Math.min(1, cwk / (longest * o.base * hs));
        const sc = hs * Math.min(1, ws) * (ws < 0.8 ? 0.85 : 1) - (rows > 6 ? 0.05 : 0);
        if (sc > score + 0.02) { score = sc; best = k; }
      }
      cols = best;
    }
    let m = measureH(base);
    if (m.total > box.h) { base *= box.h / m.total; m = measureH(base); }
    if (o.dry) return { base, cols };
    const colGap = o.colGap ?? base * 1.4;
    const cw = (box.w - colGap * (cols - 1)) / cols;
    let y = o.anchor === "bottom" ? box.y + box.h - m.total : box.y;
    ctx.save();
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    if (header) {
      ctx.font = font(base * 0.7, 700);
      track(ctx, base * 0.06);
      ctx.fillStyle = o.accent;
      ctx.fillText(ellipsize(ctx, header, box.w), box.x, y + base * 0.7);
      y += m.headerH;
    }
    entries.forEach((e, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = box.x + col * (cw + colGap);
      const ty = y + row * (m.entryH + m.gapRow);
      // label line: 01 · 머리 · 염료
      ctx.font = font(m.label, 650);
      track(ctx, m.label * 0.08);
      let lx = x;
      if (o.numbered) {
        ctx.fillStyle = o.accent;
        const num = pad2(SLOTS.indexOf(e.slot) + 1);
        ctx.fillText(num, lx, ty + m.label);
        lx += measure(ctx, num) + m.label * 0.7;
      }
      ctx.fillStyle = o.labelColor || o.muted;
      const slotText = e.label;
      ctx.fillText(slotText, lx, ty + m.label);
      lx += measure(ctx, slotText);
      const dyes = doc.showDyes ? e.item.dyes.filter(Boolean) : [];
      if (dyes.length) {
        ctx.font = font(m.label, 500);
        track(ctx, 0);
        ctx.fillStyle = o.muted;
        const room = x + cw - lx - m.label * 0.8;
        if (room > m.label * 3) ctx.fillText(ellipsize(ctx, `  ·  ${dyes.join(" / ")}`, room), lx, ty + m.label);
      }
      // item name
      let ns = m.name;
      ctx.font = font(ns, o.nameWeight || 600);
      track(ctx, -ns * 0.01);
      const w = measure(ctx, e.item.name);
      if (w > cw) { ns = Math.max(m.name * 0.8, ns * cw / w); ctx.font = font(ns, o.nameWeight || 600); }
      ctx.fillStyle = o.color;
      ctx.fillText(ellipsize(ctx, e.item.name, cw), x, ty + m.label * 1.25 + base * 0.32 + ns);
    });
    ctx.restore();
    return m.total;
  }

  // Multi-character cards: every list uses the same type size (the smallest
  // that fits all of them) so no character looks more important than another.
  function sharedGear(ctx, d, jobs) {
    const sized = jobs.map((j) => (j.entries.length ? drawGear(ctx, d, j.entries, j.box, { ...j.o, dry: true }) : null));
    const base = Math.min(...sized.filter(Boolean).map((s) => s.base), Infinity);
    jobs.forEach((j, i) => {
      if (sized[i]) drawGear(ctx, d, j.entries, j.box, { ...j.o, base, cols: sized[i].cols, autoCols: false });
      else j.empty?.();
    });
  }

  function drawKicker(ctx, text, x, y, size, color, align = "left") {
    if (!text) return;
    ctx.save();
    ctx.font = font(size, 700);
    track(ctx, size * 0.22);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text.toUpperCase(), x, y + size);
    ctx.restore();
  }
  function drawSmall(ctx, text, x, y, size, color, align = "left", weight = 500) {
    if (!text) return;
    ctx.save();
    ctx.font = font(size, weight);
    track(ctx, size * 0.02);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x, y + size);
    ctx.restore();
  }
  function drawTitleLines(ctx, t, x, y, color, family, weight, align = "left", lh = 1.08) {
    ctx.save();
    ctx.font = font(t.size, weight, family);
    track(ctx, -t.size * 0.02);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    t.lines.forEach((l, i) => ctx.fillText(l, x, y + t.size * 0.9 + i * t.size * lh));
    ctx.restore();
    return t.lines.length ? t.size * 0.9 + (t.lines.length - 1) * t.size * lh + t.size * 0.22 : 0;
  }
  const titleWeight = (d) => (d.font === "serif" ? 700 : 750);
  const titleFamily = (d) => (d.font === "serif" ? SERIF : SANS);

  function emptyGearHint(ctx, box, size, color, preview, align = "left") {
    if (!preview) return;
    drawSmall(ctx, tr("card.gearHint"), align === "center" ? box.x + box.w / 2 : box.x, box.y, size, color, align);
  }

  function copyright(ctx, W, H, P, color) {
    const size = Math.min(W, H) * 0.0105;
    drawSmall(ctx, "© SQUARE ENIX", W - P, H - P * 0.72 - size, size, color, "right", 600);
  }

  // ---- Template: 룩북 (paper, framed photo, editorial info block)
  function tplLookbook(ctx, d, pal, W, H, preview) {
    const M = Math.min(W, H);
    const P = M * 0.065;
    const unit = M * 0.03;
    const cells = [];
    const chars = d.characters;
    const N = chars.length;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    // hairline frame
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = Math.max(1.5, M * 0.0012);
    ctx.strokeRect(P * 0.45, P * 0.45, W - P * 0.9, H - P * 0.9);

    const fam = titleFamily(d), wt = titleWeight(d);
    const kSize = M * 0.0175;
    const landscape = W > H * 1.2;

    const placePhoto = (c, i, rect) => {
      cells.push({ id: c.id, ...rect });
      ctx.fillStyle = pal.surface;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      if (!drawCharacter(ctx, c, rect) && preview) drawPlaceholder(ctx, rect, pal, unit, i);
    };

    if (N === 1 && landscape) {
      const c = chars[0];
      const photo = { x: P, y: P, w: W * 0.5, h: H - P * 2 };
      placePhoto(c, 0, photo);
      const x = photo.x + photo.w + P * 0.9, w = W - x - P;
      let y = P;
      drawKicker(ctx, d.kicker, x, y, kSize, pal.accent);
      y += kSize * 2.4;
      const t = fitTitle(ctx, d.title, w, M * 0.1, M * 0.045, 2, wt, fam);
      y += drawTitleLines(ctx, t, x, y, pal.fg, fam, wt);
      if (d.credit) { drawSmall(ctx, d.credit, x, y + M * 0.01, M * 0.02, pal.muted); y += M * 0.04; }
      y += M * 0.06;
      if (d.showGear) {
        const box = { x, y, w, h: H - P * 1.25 - y };
        const ent = gearEntries(c);
        if (ent.length) drawGear(ctx, d, ent, box, { cols: 2, base: M * 0.03, color: pal.fg, muted: pal.muted, accent: pal.accent });
        else emptyGearHint(ctx, box, M * 0.02, pal.muted, preview);
      }
    } else if (N === 1) {
      const c = chars[0];
      const photoH = H * (W === H ? 0.58 : 0.63);
      const photo = { x: P, y: P, w: W - P * 2, h: photoH };
      placePhoto(c, 0, photo);
      const y0 = photo.y + photo.h + P * 0.75;
      const leftW = (W - P * 2) * 0.4;
      let y = y0;
      drawKicker(ctx, d.kicker, P, y, kSize, pal.accent);
      y += kSize * 2.4;
      const t = fitTitle(ctx, d.title, leftW, M * 0.082, M * 0.04, 3, wt, fam);
      y += drawTitleLines(ctx, t, P, y, pal.fg, fam, wt);
      if (d.credit) drawSmall(ctx, d.credit, P, y + M * 0.012, M * 0.018, pal.muted);
      const gx = P + leftW + P * 0.6;
      ctx.fillStyle = pal.line;
      ctx.fillRect(gx - P * 0.3, y0, Math.max(1.5, M * 0.0015), H - P * 1.25 - y0);
      if (d.showGear) {
        const box = { x: gx, y: y0, w: W - P - gx, h: H - P * 1.25 - y0 };
        const ent = gearEntries(c);
        if (ent.length) drawGear(ctx, d, ent, box, { cols: 2, base: M * 0.024, color: pal.fg, muted: pal.muted, accent: pal.accent });
        else emptyGearHint(ctx, box, M * 0.018, pal.muted, preview);
      }
    } else {
      let y = P;
      drawKicker(ctx, d.kicker, P, y, kSize, pal.accent);
      if (d.credit) drawSmall(ctx, d.credit, W - P, y, kSize * 1.05, pal.muted, "right");
      y += kSize * 2.3;
      const t = fitTitle(ctx, d.title, W - P * 2, M * 0.075, M * 0.04, 1, wt, fam);
      y += drawTitleLines(ctx, t, P, y, pal.fg, fam, wt) + M * 0.025;
      const gap = M * 0.018;
      const cw = (W - P * 2 - gap * (N - 1)) / N;
      const photoH = (H - y - P) * (landscape ? 0.58 : 0.62);
      const jobs = [];
      chars.forEach((c, i) => {
        const rect = { x: P + i * (cw + gap), y, w: cw, h: photoH };
        placePhoto(c, i, rect);
        const gy = rect.y + rect.h + M * 0.028;
        const box = { x: rect.x, y: gy, w: cw, h: H - P * 1.25 - gy };
        const header = c.name || `CHARACTER ${pad2(i + 1)}`;
        jobs.push({ entries: gearEntries(c), box, o: { cols: N === 2 ? 2 : 1, base: M * (N > 2 ? 0.019 : 0.022), color: pal.fg, muted: pal.muted, accent: pal.accent, header },
          empty: () => { drawKicker(ctx, header, box.x, box.y, M * 0.014, pal.accent); emptyGearHint(ctx, { ...box, y: box.y + M * 0.035 }, M * 0.015, pal.muted, preview); } });
      });
      if (d.showGear) sharedGear(ctx, d, jobs);
    }
    copyright(ctx, W, H, P, pal.muted);
    return cells;
  }

  // ---- Template: 매거진 (full-bleed photo, cinematic gradient, white type)
  function tplMagazine(ctx, d, pal, W, H, preview) {
    const M = Math.min(W, H);
    const P = M * 0.065;
    const unit = M * 0.03;
    const cells = [];
    const chars = d.characters;
    const N = chars.length;
    const fg = "#ffffff", muted = "rgba(255,255,255,0.68)", accent = "rgba(255,255,255,0.86)";
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, W, H);
    const gap = N > 1 ? M * 0.006 : 0;
    const cw = (W - gap * (N - 1)) / N;
    chars.forEach((c, i) => {
      const rect = { x: i * (cw + gap), y: 0, w: cw, h: H };
      cells.push({ id: c.id, ...rect });
      if (c.useCutout && bmp(c.cutout)) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, pal.glow); g.addColorStop(1, pal.surface);
        ctx.fillStyle = pal.id === "black" ? g : "#2a2b2d";
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      if (!drawCharacter(ctx, c, rect) && preview) {
        ctx.fillStyle = "#1a1a1e"; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        drawPlaceholder(ctx, { x: rect.x, y: rect.y + H * 0.12, w: rect.w, h: H * 0.42 }, pal, unit, i, { dark: true });
      }
    });
    // cinematic gradients
    let g = ctx.createLinearGradient(0, 0, 0, H * 0.3);
    g.addColorStop(0, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.3);
    const gTop = N === 1 ? H * 0.42 : H * 0.5;
    g = ctx.createLinearGradient(0, gTop, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.45, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0.88)");
    ctx.fillStyle = g; ctx.fillRect(0, gTop, W, H - gTop);

    const fam = titleFamily(d), wt = titleWeight(d);
    const kSize = M * 0.0175;
    drawKicker(ctx, d.kicker, P, P, kSize, accent);
    if (d.credit) drawSmall(ctx, d.credit, W - P, P, kSize * 1.05, muted, "right", 600);

    if (N === 1) {
      const c = chars[0];
      const landscape = W > H * 1.2;
      const ent = d.showGear ? gearEntries(c) : [];
      let bottom = H - P * 1.2;
      if (ent.length) {
        const cols = landscape ? 3 : 2;
        const used = drawGear(ctx, d, ent, { x: P, y: bottom - H * 0.27, w: W - P * 2, h: H * 0.27 }, { cols, base: M * 0.024, color: fg, muted, accent, anchor: "bottom" });
        bottom -= used + M * 0.055;
      } else if (d.showGear && preview) {
        drawSmall(ctx, tr("card.gearHint"), P, bottom - M * 0.02, M * 0.018, muted);
        bottom -= M * 0.06;
      }
      const t = fitTitle(ctx, d.title, (W - P * 2) * (landscape ? 0.6 : 0.9), M * 0.11, M * 0.05, 2, wt, fam);
      const h = t.size * 0.9 + (t.lines.length - 1) * t.size * 1.08 + t.size * 0.22;
      drawTitleLines(ctx, t, P, bottom - h, fg, fam, wt);
    } else {
      const t = fitTitle(ctx, d.title, W - P * 2, M * 0.08, M * 0.04, 1, wt, fam);
      drawTitleLines(ctx, t, P, P + kSize * 2.2, fg, fam, wt);
      if (d.showGear) {
        sharedGear(ctx, d, chars.map((c, i) => {
          const pad = M * 0.035;
          const x = i * (cw + gap) + pad;
          const box = { x, y: H * 0.6, w: cw - pad * 2, h: H * 0.4 - P * 1.1 };
          const header = c.name || `CHARACTER ${pad2(i + 1)}`;
          return { entries: gearEntries(c), box, o: { cols: 1, base: M * (N > 2 ? 0.018 : 0.021), color: fg, muted, accent, anchor: "bottom", header },
            empty: () => drawKicker(ctx, header, x, H - P * 1.1 - M * 0.014, M * 0.014, accent) };
        }));
      }
    }
    copyright(ctx, W, H, P, "rgba(255,255,255,0.45)");
    return cells;
  }

  // ---- Template: 스튜디오 (giant title behind the figure, numbered spec list)
  function tplStudio(ctx, d, pal, W, H, preview) {
    const M = Math.min(W, H);
    const P = M * 0.065;
    const unit = M * 0.03;
    const cells = [];
    const chars = d.characters;
    const N = chars.length;
    const landscape = W > H * 1.2;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W * 0.42, H * 0.58, 0, W * 0.42, H * 0.58, Math.max(W, H) * 0.75);
    rg.addColorStop(0, pal.glow); rg.addColorStop(1, pal.bg);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    const fam = titleFamily(d);
    const wt = d.font === "serif" ? 900 : 850;
    const kSize = M * 0.0175;
    drawKicker(ctx, d.kicker, P, P, kSize, pal.accent);
    if (d.credit) drawSmall(ctx, d.credit, W - P, P, kSize * 1.05, pal.muted, "right", 600);
    const titleY = P + kSize * 2.2;
    const t = fitTitle(ctx, d.title, W - P * 2, landscape ? M * 0.2 : M * 0.19, M * 0.06, 1, wt, fam);
    const th = drawTitleLines(ctx, t, P, titleY, pal.fg, fam, wt, "left", 1);
    const figTop = titleY + th * 0.45;

    const placeFigure = (c, i, rect) => {
      cells.push({ id: c.id, ...rect });
      if (c.useCutout && bmp(c.cutout)) {
        // soft floor shadow
        ctx.save();
        const sg = ctx.createRadialGradient(rect.x + rect.w / 2, rect.y + rect.h, 0, rect.x + rect.w / 2, rect.y + rect.h, rect.w * 0.45);
        sg.addColorStop(0, "rgba(0,0,0,0.28)"); sg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(rect.x, rect.y + rect.h - rect.w * 0.12, rect.w, rect.w * 0.24);
        ctx.restore();
        drawCharacter(ctx, c, rect, { clip: false });
      } else if (bmp(c.image)) {
        const inset = { x: rect.x + rect.w * 0.04, y: rect.y + th * 0.6, w: rect.w * 0.92, h: rect.h - th * 0.6 - (N === 1 ? P * 1.1 : M * 0.02) };
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = M * 0.04; ctx.shadowOffsetY = M * 0.012;
        roundRect(ctx, inset.x, inset.y, inset.w, inset.h, M * 0.012);
        ctx.fillStyle = pal.surface; ctx.fill();
        ctx.restore();
        drawCharacter(ctx, c, inset, { radius: M * 0.012 });
        cells[cells.length - 1] = { id: c.id, ...inset };
      } else {
        const ph = { x: rect.x + rect.w * 0.04, y: rect.y + th * 0.6, w: rect.w * 0.92, h: rect.h - th * 0.6 - (N === 1 ? P * 1.1 : M * 0.02) };
        cells[cells.length - 1] = { id: c.id, ...ph };
        if (preview) drawPlaceholder(ctx, ph, pal, unit, i);
      }
    };

    if (N === 1) {
      const c = chars[0];
      const figW = landscape ? W * 0.5 : W * 0.6;
      const rect = { x: landscape ? P * 0.5 : 0, y: figTop, w: figW, h: H - figTop };
      placeFigure(c, 0, rect);
      if (d.showGear) {
        const gx = rect.x + figW + (landscape ? P * 0.6 : P * 0.1);
        const gy = landscape ? Math.max(figTop + th * 0.7, H * 0.42) : H * 0.42;
        const box = { x: gx, y: gy, w: W - P - gx, h: H - P * 1.3 - gy };
        const ent = gearEntries(c);
        if (ent.length) drawGear(ctx, d, ent, box, { cols: landscape ? 2 : 1, base: M * 0.026, color: pal.fg, muted: pal.muted, accent: pal.accent, numbered: true, header: c.name || "" });
        else emptyGearHint(ctx, box, M * 0.018, pal.muted, preview);
      }
    } else {
      const gearTop = landscape ? H * 0.7 : H * 0.72;
      const cw = (W - P) / N;
      chars.forEach((c, i) => {
        const rect = { x: P * 0.5 + i * cw, y: figTop, w: cw, h: gearTop - figTop - M * 0.02 };
        placeFigure(c, i, rect);
      });
      if (d.showGear) {
        const gcw = (W - P * 2 - M * 0.03 * (N - 1)) / N;
        sharedGear(ctx, d, chars.map((c, i) => {
          const box = { x: P + i * (gcw + M * 0.03), y: gearTop + M * 0.015, w: gcw, h: H - P * 1.3 - gearTop - M * 0.015 };
          const header = c.name || `CHARACTER ${pad2(i + 1)}`;
          return { entries: gearEntries(c), box, o: { cols: N === 2 ? 2 : 1, base: M * (N > 2 ? 0.018 : 0.021), color: pal.fg, muted: pal.muted, accent: pal.accent, header, numbered: N <= 2 },
            empty: () => drawKicker(ctx, header, box.x, box.y, M * 0.014, pal.accent) };
        }));
      }
    }
    copyright(ctx, W, H, P, pal.muted);
    return cells;
  }

  const TEMPLATES = { lookbook: tplLookbook, magazine: tplMagazine, studio: tplStudio };

  function renderCard(ctx, d, { scale = 1, preview = false } = {}) {
    const { w: W, h: H } = FORMATS[d.format];
    const pal = PALETTE_BY_ID[d.palette];
    setCardFonts(d.lang);
    renderLang = d.lang;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const cells = TEMPLATES[d.template](ctx, d, pal, W, H, preview);
    ctx.restore();
    return cells;
  }

  // ---------------------------------------------------------------- preview
  const canvas = $("artboard");
  const ctx = canvas.getContext("2d");
  const stage = $("stage");
  let view = { zoom: "fit", fitScale: 1, scale: 1 };
  let cells = [];
  let hoverId = null;
  let rafId = 0;

  function requestRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; drawPreview(); });
  }
  function computeFit() {
    const { w: W, h: H } = FORMATS[doc.format];
    const small = window.matchMedia("(max-width: 720px)").matches;
    const pad = small ? 32 : 80;
    const sw = stage.clientWidth - pad, sh = stage.clientHeight - pad;
    return Math.max(0.05, Math.min(sw / W, sh / H));
  }
  function fitView() { view.zoom = "fit"; layoutCanvas(); }
  function setZoom(z) { view.zoom = clamp(z, 0.05, 2); layoutCanvas(); }
  function layoutCanvas() {
    const { w: W, h: H } = FORMATS[doc.format];
    view.fitScale = computeFit();
    view.scale = view.zoom === "fit" ? view.fitScale : view.zoom;
    const cssW = Math.round(W * view.scale), cssH = Math.round(H * view.scale);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const pw = Math.min(W, Math.round(cssW * dpr)), ph = Math.min(H, Math.round(cssH * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    $("zoomFitBtn").textContent = view.zoom === "fit" ? `${Math.round(view.scale * 100)}%` : `${Math.round(view.scale * 100)}%`;
    $("zoomFitBtn").title = tr("zoom.fitTitle");
    drawPreview();
  }
  function drawPreview() {
    const { w: W } = FORMATS[doc.format];
    const s = canvas.width / W;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ensureFonts(doc);
    cells = renderCard(ctx, doc, { scale: s, preview: true });
    // selection / hover outlines, in screen pixels
    const outline = (id, color, width, dashed = false) => {
      const c = cells.find((k) => k.id === id);
      if (!c) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const r = (v) => Math.round(v * s) + 0.5;
      const rect = [r(c.x), r(c.y), Math.round(c.w * s) - 1, Math.round(c.h * s) - 1];
      ctx.lineWidth = width + 2 * (width / 2);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.strokeRect(...rect);
      if (dashed) ctx.setLineDash([4 * width, 3 * width]);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.strokeRect(...rect);
      ctx.restore();
    };
    const dpr = canvas.width / parseFloat(canvas.style.width || canvas.width);
    if (hoverId && hoverId !== selection) outline(hoverId, "rgba(20,22,23,0.55)", 1 * dpr, true);
    if (selection !== "card" && doc.characters.length > 1) outline(selection, "#141617", 2 * dpr);
  }

  function toCard(ev) {
    const r = canvas.getBoundingClientRect();
    const { w: W, h: H } = FORMATS[doc.format];
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }
  function cellAt(p) {
    for (let i = cells.length - 1; i >= 0; i -= 1) {
      const c = cells[i];
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) return c;
    }
    return null;
  }
  const charById = (id) => doc.characters.find((c) => c.id === id) || null;

  let drag = null;
  canvas.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    const p = toCard(ev);
    const cell = cellAt(p);
    if (!cell) { select("card"); return; }
    const c = charById(cell.id);
    select(c.id);
    if (!c.image) { drag = { id: c.id, add: true }; return; }
    canvas.setPointerCapture(ev.pointerId);
    beginChange();
    drag = { id: c.id, start: p, ox: c.ox, oy: c.oy, cell, moved: false };
    canvas.classList.add("is-grabbing");
  });
  canvas.addEventListener("pointermove", (ev) => {
    const p = toCard(ev);
    if (drag && !drag.add) {
      const c = charById(drag.id);
      if (!c) return;
      const dx = (p.x - drag.start.x) / drag.cell.w, dy = (p.y - drag.start.y) / drag.cell.h;
      if (Math.abs(dx) + Math.abs(dy) > 0.002) drag.moved = true;
      c.ox = clamp(drag.ox + dx, -1, 1);
      c.oy = clamp(drag.oy + dy, -1, 1);
      requestRender();
      return;
    }
    const cell = cellAt(p);
    const id = cell?.id || null;
    const c = id && charById(id);
    canvas.classList.toggle("is-grab", Boolean(c && c.image));
    canvas.classList.toggle("is-add", Boolean(c && !c.image));
    if (id !== hoverId) { hoverId = id; requestRender(); }
  });
  const endDrag = (ev) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    canvas.classList.remove("is-grabbing");
    if (d.add) {
      const cell = cellAt(toCard(ev));
      if (cell?.id === d.id) pickFile(d.id);
      return;
    }
    endChange();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => { if (hoverId && !drag) { hoverId = null; requestRender(); } });
  canvas.addEventListener("wheel", (ev) => {
    if (ev.ctrlKey || ev.metaKey) return; // handled by stage (view zoom)
    const cell = cellAt(toCard(ev));
    const c = cell && charById(cell.id);
    if (!c || !c.image) return;
    ev.preventDefault();
    select(c.id);
    change((d) => {
      const k = charById(c.id);
      k.zoom = clamp(k.zoom * Math.exp(-ev.deltaY * 0.0015), 0.5, 3);
    }, { burst: true, ui: false });
    syncPhotoControls();
  }, { passive: false });
  stage.addEventListener("wheel", (ev) => {
    if (!(ev.ctrlKey || ev.metaKey)) return;
    ev.preventDefault();
    setZoom(view.scale * Math.exp(-ev.deltaY * 0.002));
  }, { passive: false });

  // keyboard nudging on the focused artboard
  canvas.addEventListener("keydown", (ev) => {
    const c = charById(selection);
    if (!c || !c.image) return;
    const step = ev.shiftKey ? 0.02 : 0.004;
    const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!map[ev.key]) return;
    ev.preventDefault();
    change(() => { c.ox = clamp(c.ox + map[ev.key][0], -1, 1); c.oy = clamp(c.oy + map[ev.key][1], -1, 1); }, { burst: true, ui: false });
  });

  // drag & drop files
  let dragDepth = 0;
  const hasFiles = (ev) => [...(ev.dataTransfer?.types || [])].includes("Files");
  window.addEventListener("dragenter", (ev) => { if (!hasFiles(ev)) return; dragDepth += 1; $("dropHint").hidden = false; });
  window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $("dropHint").hidden = true; });
  window.addEventListener("dragover", (ev) => { if (hasFiles(ev)) ev.preventDefault(); });
  window.addEventListener("drop", (ev) => {
    if (!hasFiles(ev)) return;
    ev.preventDefault();
    dragDepth = 0;
    $("dropHint").hidden = true;
    const files = [...ev.dataTransfer.files].filter((f) => ACCEPTED_TYPES.includes(f.type));
    if (!files.length) { toast(tr("toast.imageType"), "error"); return; }
    let target = null;
    if (ev.target === canvas) target = cellAt(toCard(ev))?.id || null;
    importFiles(files, target);
  });
  document.addEventListener("paste", (ev) => {
    if (ev.target.closest?.("input, textarea")) return;
    const files = [...(ev.clipboardData?.files || [])].filter((f) => ACCEPTED_TYPES.includes(f.type));
    if (files.length) { ev.preventDefault(); importFiles(files, selection !== "card" ? selection : null); }
  });

  // ---------------------------------------------------------------- images in
  let pickTarget = null;
  function pickFile(charId) {
    pickTarget = charId;
    $("fileInput").value = "";
    $("fileInput").click();
  }
  $("fileInput").addEventListener("change", () => {
    const f = $("fileInput").files?.[0];
    const target = pickTarget || (selection !== "card" ? selection : null);
    pickTarget = null;
    if (f) importFiles([f], target);
  });

  async function importFiles(files, targetId) {
    const queue = [...files];
    const assignments = [];
    // first file goes to target (or selected / first empty); the rest fill empty slots, creating characters as needed
    let first = targetId && charById(targetId);
    if (!first) first = charById(selection);
    if (!first || (first.image && files.length > 1)) first = doc.characters.find((c) => !c.image) || first || doc.characters[0];
    assignments.push(first.id);
    while (assignments.length < queue.length) {
      const empty = doc.characters.find((c) => !c.image && !assignments.includes(c.id));
      if (empty) assignments.push(empty.id);
      else if (doc.characters.length + (assignments.length - doc.characters.filter((c) => assignments.includes(c.id)).length) < MAX_CHARS) assignments.push("new");
      else break;
    }
    if (assignments.length < queue.length) toast(tr("toast.tooMany", { max: MAX_CHARS, n: queue.length - assignments.length }));
    const loaded = [];
    for (let i = 0; i < assignments.length; i += 1) {
      const f = queue[i];
      if (f.size > MAX_FILE_BYTES) { toast(tr("toast.tooBig"), "error"); continue; }
      try { loaded.push({ target: assignments[i], id: await addImage(f) }); }
      catch { toast(tr("toast.readFail"), "error"); }
    }
    if (!loaded.length) return;
    let last = null;
    change((d) => {
      for (const { target, id } of loaded) {
        let c = target === "new" ? null : d.characters.find((k) => k.id === target);
        if (!c) { c = newCharacter(); d.characters.push(c); }
        c.image = id; c.cutout = null; c.useCutout = false; c.zoom = 1; c.ox = 0; c.oy = 0;
        last = c.id;
      }
    });
    select(last, "char");
  }

  // ---------------------------------------------------------------- background removal
  let bgApiPromise = null;
  const cutoutJobs = new Map(); // charId -> progress (0-100 or -1)
  const cutoutErrors = new Map(); // charId -> message
  function loadBgApi() {
    if (window.TuyeongSetMaker2BackgroundRemoval) return Promise.resolve(window.TuyeongSetMaker2BackgroundRemoval);
    if (!bgApiPromise) {
      bgApiPromise = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = BG_REMOVAL_SCRIPT;
        s.onload = () => window.TuyeongSetMaker2BackgroundRemoval ? resolve(window.TuyeongSetMaker2BackgroundRemoval) : reject(new Error("load"));
        s.onerror = () => { bgApiPromise = null; reject(new Error("load")); };
        document.head.append(s);
      });
    }
    return bgApiPromise;
  }
  async function removeBackground(charId) {
    const c = charById(charId);
    if (!c?.image || cutoutJobs.has(charId)) return;
    const source = images.get(c.image)?.blob;
    if (!source) return;
    cutoutJobs.set(charId, -1);
    cutoutErrors.delete(charId);
    syncPhotoControls();
    try {
      const api = await loadBgApi();
      const files = new Map();
      const { blob } = await api.removeInBrowser(source, {
        onProgress: (info) => {
          if (info.status === "progress" && info.file) {
            files.set(info.file, info.progress);
            const vals = [...files.values()];
            cutoutJobs.set(charId, vals.reduce((a, b) => a + b, 0) / vals.length);
          } else if (info.status === "ready" || info.status === "done") cutoutJobs.set(charId, -1);
          syncPhotoControls();
        },
      });
      const id = await addImage(blob);
      const imageAtStart = c.image;
      change((d) => {
        const k = d.characters.find((x) => x.id === charId);
        if (!k || k.image !== imageAtStart) return;
        k.cutout = id; k.useCutout = true; k.zoom = 1; k.ox = 0; k.oy = 0;
      });
      toast(tr("cutout.done"));
      syncSteps();
    } catch (err) {
      console.error(err);
      cutoutErrors.set(charId, "cutout.failed");
    } finally {
      cutoutJobs.delete(charId);
      syncPhotoControls();
    }
  }

  // ---------------------------------------------------------------- export
  async function exportPng() {
    const { w: W, h: H } = FORMATS[doc.format];
    const off = document.createElement("canvas");
    off.width = W; off.height = H;
    const octx = off.getContext("2d");
    await ensureFonts(doc);
    await document.fonts?.ready;
    renderCard(octx, doc, { scale: 1, preview: false });
    const blob = await new Promise((r) => off.toBlob(r, "image/png"));
    if (!blob) { toast(tr("toast.renderFail"), "error"); return; }
    const name = (doc.title || "glamour").replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 40) || "glamour";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    exportedOnce = true;
    syncSteps();
    toast(tr("toast.saved", { size: `${W} × ${H}` }));
  }
  function gearText() {
    const out = [];
    if (doc.title) out.push(`【${doc.title}】`);
    doc.characters.forEach((c, i) => {
      const ent = gearEntries(c, doc.lang);
      if (!ent.length) return;
      if (doc.characters.length > 1) out.push("", `■ ${c.name || I18N.t(doc.lang, "char.n", { n: pad2(i + 1) })}`);
      for (const e of ent) {
        const dyes = e.item.dyes.filter(Boolean);
        out.push(`${e.label}: ${e.item.name}${dyes.length ? ` (${dyes.join(" / ")})` : ""}`);
      }
    });
    return out.join("\n").trim();
  }
  async function copyGear() {
    const text = gearText();
    if (!doc.characters.some((c) => gearEntries(c).length)) { toast(tr("toast.noGear"), "error"); return; }
    try { await navigator.clipboard.writeText(text); toast(tr("toast.copied")); }
    catch { toast(tr("toast.noClipboard"), "error"); }
  }

  // ---------------------------------------------------------------- UI sync
  function select(id, tab) {
    selection = id;
    if (tab) activeTab = tab;
    else activeTab = id === "card" ? "card" : "char";
    closeResults();
    syncUI();
    requestRender();
  }
  function syncDocTitle() {
    $("docTitle").textContent = doc.title || tr("untitled");
    document.title = `${doc.title || tr("untitled")} · ${tr("page.title")}`;
  }
  function thumbStyle(c) {
    const im = c.image && images.get(c.useCutout && c.cutout ? c.cutout : c.image);
    return im ? `background-image:url("${im.url}")` : "";
  }
  function charLabel(c, i) { return c.name || tr("char.n", { n: pad2(i + 1) }); }

  function syncLayers() {
    const list = $("layers");
    const items = [
      `<button class="layer" role="option" type="button" data-select="card" aria-selected="${selection === "card"}">
        <span class="layer-thumb"><svg><use href="#i-frame"/></svg></span>
        <span class="layer-text"><span class="layer-name">${tr("layer.card")}</span><span class="layer-meta">${tr(`tpl.${doc.template}`)} · ${{ portrait: "4:5", square: "1:1", landscape: "16:9" }[doc.format]}</span></span>
      </button>`,
      `<div class="layer-group">${tr("layer.characters")}</div>`,
      ...doc.characters.map((c, i) => {
        const n = gearEntries(c).length;
        return `<button class="layer" role="option" type="button" data-select="${c.id}" aria-selected="${selection === c.id}">
          <span class="layer-thumb" style='${thumbStyle(c)}'>${c.image ? "" : '<svg><use href="#i-user"/></svg>'}</span>
          <span class="layer-text"><span class="layer-name">${esc(charLabel(c, i))}</span><span class="layer-meta">${tr(c.image ? (c.useCutout && c.cutout ? "layer.cutout" : "layer.photo") : "layer.noPhoto")} · ${tr("gear")} ${n}</span></span>
        </button>`;
      }),
    ];
    list.innerHTML = items.join("");
    $("addCharBtn").disabled = doc.characters.length >= MAX_CHARS;
    $("charCount").textContent = `${doc.characters.length}/${MAX_CHARS}`;
    // compact chips (tablet / mobile)
    $("charChips").innerHTML = doc.characters.map((c, i) => `<button class="chip" type="button" data-select="${c.id}" aria-selected="${selection === c.id && activeTab === "char"}"><span class="layer-thumb" style='${thumbStyle(c)}'>${c.image ? "" : '<svg><use href="#i-user"/></svg>'}</span>${esc(charLabel(c, i))}</button>`).join("")
      + (doc.characters.length < MAX_CHARS ? `<button class="chip add" type="button" data-add-char aria-label="${tr("char.add")}"><svg><use href="#i-plus"/></svg></button>` : "");
  }

  function setChecked(container, attr, value) {
    container.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute("aria-checked", String(b.dataset[attr] === String(value))));
  }
  function setValue(el, v) { if (document.activeElement !== el && el.value !== v) el.value = v; }

  function syncCardInspector() {
    setChecked($("templates"), "template", doc.template);
    setChecked($("formatSeg"), "format", doc.format);
    setChecked($("fontSeg"), "font", doc.font);
    setChecked($("swatches"), "palette", doc.palette);
    setValue($("titleInput"), doc.title);
    setValue($("kickerInput"), doc.kicker);
    setValue($("creditInput"), doc.credit);
    $("showGear").checked = doc.showGear;
    $("showDyes").checked = doc.showDyes;
    if ($("itemLang").value !== doc.lang) $("itemLang").value = doc.lang;
    const { w, h } = FORMATS[doc.format];
    const hasPhoto = doc.characters.some((c) => c.image);
    const png = $("exportMenu").querySelector('[data-action="png"]');
    png.disabled = !hasPhoto;
    $("exportSize").textContent = hasPhoto ? `${w} × ${h} px` : tr("export.needPhoto");
  }

  function syncPhotoControls() {
    const c = charById(selection);
    if (!c) return;
    $("photoEmpty").hidden = Boolean(c.image);
    $("photoReady").hidden = !c.image;
    if (!c.image) return;
    const showCut = c.useCutout && c.cutout && images.get(c.cutout);
    const im = images.get(showCut ? c.cutout : c.image);
    const thumb = $("photoThumb");
    thumb.classList.toggle("is-cutout", Boolean(showCut));
    thumb.style.setProperty("--img", im ? `url("${im.url}")` : "none");
    thumb.style.backgroundImage = showCut ? "" : (im ? `url("${im.url}")` : "");
    const job = cutoutJobs.get(c.id);
    const busy = job !== undefined;
    $("cutoutBtn").disabled = busy;
    $("cutoutBtn").hidden = Boolean(c.cutout) && !busy;
    $("cutoutLabel").textContent = busy ? (job >= 0 ? tr("cutout.busyPct", { n: Math.round(job) }) : tr("cutout.busy")) : tr("cutout");
    $("cutoutProgress").hidden = !busy;
    $("cutoutProgress").classList.toggle("indeterminate", busy && job < 0);
    $("cutoutBar").style.width = busy && job >= 0 ? `${job}%` : "";
    $("cutoutSeg").hidden = !c.cutout || busy;
    const err = cutoutErrors.get(c.id);
    $("cutoutError").hidden = !err || busy;
    $("cutoutError").textContent = err ? tr(err) : "";
    if (err && !busy) $("cutoutLabel").textContent = tr("cutout.retry");
    setChecked($("cutoutSeg"), "cutout", c.useCutout ? 1 : 0);
    const z = Math.round(c.zoom * 100);
    const range = $("photoZoom");
    if (document.activeElement !== range) range.value = z;
    range.style.setProperty("--fill", `${((z - 50) / 250) * 100}%`);
    $("zoomOut").textContent = `${z}%`;
  }

  function syncCharInspector() {
    const i = doc.characters.findIndex((c) => c.id === selection);
    const c = doc.characters[i];
    if (!c) return;
    $("charHeading").textContent = tr("char.n", { n: pad2(i + 1) });
    $("removeCharBtn").disabled = doc.characters.length <= 1 && !c.image && !gearEntries(c).length && !c.name;
    setValue($("charName"), c.name);
    syncPhotoControls();
    syncSlots();
  }

  function syncSlots() {
    const c = charById(selection);
    if (!c) return;
    const ul = $("slots");
    const focused = document.activeElement;
    const focusKey = focused?.dataset?.dye ? `${focused.dataset.slot}:${focused.dataset.dye}` : null;
    const focusPos = focusKey ? focused.selectionStart : null;
    ul.innerHTML = SLOTS.map((s) => {
      const g = c.gear[s.key];
      const label = esc(slotName(s.key));
      if (!g) {
        return `<li class="slot is-empty" data-slot="${s.key}">
          <button class="slot-empty-btn" type="button" data-scope="${s.key}" aria-label="${esc(tr("slot.searchAria", { slot: slotName(s.key) }))}">
            <span class="slot-icon"><svg><use href="#i-slot-${s.key}"/></svg></span>
            <span class="slot-empty-label">${label}</span>
            <span class="slot-empty-add"><svg><use href="#i-plus"/></svg>${esc(tr("slot.add"))}</span>
          </button>
        </li>`;
      }
      const shown = itemName(g, doc.lang);
      const fallback = nameFallback(g, doc.lang);
      return `<li class="slot is-filled" data-slot="${s.key}">
        <span class="slot-icon">${g.icon ? `<img src="${esc(g.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : `<svg><use href="#i-slot-${s.key}"/></svg>`}</span>
        <span class="slot-main"><span class="slot-label">${label}</span><span class="slot-name" title="${esc(shown)}">${esc(shown)}</span>${fallback ? `<span class="slot-note">${esc(tr(fallback))}</span>` : ""}</span>
        <span class="slot-actions">
          <button class="icon-btn sm" type="button" data-scope="${s.key}" aria-label="${label} · ${esc(tr("slot.change"))}" title="${esc(tr("slot.change"))}"><svg><use href="#i-search"/></svg></button>
          <button class="icon-btn sm danger" type="button" data-clear="${s.key}" aria-label="${label} · ${esc(tr("slot.clear"))}" title="${esc(tr("slot.clear"))}"><svg><use href="#i-x"/></svg></button>
        </span>
        <span class="slot-dyes">
          <label class="dye"><input class="input" data-slot="${s.key}" data-dye="0" maxlength="24" placeholder="${esc(tr("slot.dye", { n: 1 }))}" value="${esc(g.dyes[0])}" aria-label="${label} · ${esc(tr("slot.dye", { n: 1 }))}" /></label>
          <label class="dye"><input class="input" data-slot="${s.key}" data-dye="1" maxlength="24" placeholder="${esc(tr("slot.dye", { n: 2 }))}" value="${esc(g.dyes[1])}" aria-label="${label} · ${esc(tr("slot.dye", { n: 2 }))}" /></label>
        </span>
      </li>`;
    }).join("");
    $("gearCount").textContent = `${gearEntries(c).length}/${SLOTS.length}`;
    if (focusKey) {
      const [slot, dye] = focusKey.split(":");
      const el = ul.querySelector(`[data-slot="${slot}"][data-dye="${dye}"]`);
      if (el) { el.focus(); if (focusPos !== null) el.setSelectionRange(focusPos, focusPos); }
    }
  }

  function syncUI() {
    syncDocTitle();
    syncLayers();
    const hasChar = Boolean(charById(selection));
    if (activeTab === "char" && !hasChar) { selection = doc.characters[0].id; }
    $("tabCard").setAttribute("aria-selected", String(activeTab === "card"));
    $("tabChar").setAttribute("aria-selected", String(activeTab === "char"));
    $("cardInspector").hidden = activeTab !== "card";
    $("charInspector").hidden = activeTab !== "char";
    $("charChips").hidden = activeTab !== "char";
    syncCardInspector();
    if (activeTab === "char") syncCharInspector();
    syncHistoryButtons();
    syncSteps();
  }
  function syncSteps() {
    const done = {
      photo: doc.characters.some((c) => c.image),
      cutout: doc.characters.some((c) => c.cutout),
      gear: doc.characters.some((c) => gearEntries(c).length),
      export: exportedOnce,
    };
    document.querySelectorAll("#steps [data-step]").forEach((li) => li.classList.toggle("is-done", Boolean(done[li.dataset.step])));
  }
  let exportedOnce = false;

  // Editor theme (light by default from the system; the choice is remembered).
  function applyTheme(theme) {
    document.documentElement.dataset.editorTheme = theme;
    const dark = theme === "dark";
    $("themeBtn").innerHTML = `<svg><use href="#i-${dark ? "sun" : "moon"}"/></svg>`;
    $("themeBtn").setAttribute("aria-label", tr(dark ? "theme.toLight" : "theme.toDark"));
    document.querySelector('meta[name="theme-color"]').content = dark ? "#25282a" : "#ffffff";
  }
  $("themeBtn").addEventListener("click", () => {
    const next = document.documentElement.dataset.editorTheme === "dark" ? "light" : "dark";
    try { localStorage.setItem("studio-editor-theme", next); } catch { /* private mode */ }
    applyTheme(next);
  });
  applyTheme(document.documentElement.dataset.editorTheme === "dark" ? "dark" : "light");

  // ---------------------------------------------------------------- language
  // Static chrome carries data-i18n keys; dynamic parts re-render in syncUI.
  function applyStaticI18n() {
    const meta = I18N.LANGS.find((l) => l.id === uiLang);
    document.documentElement.lang = meta?.html || uiLang;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = tr(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", tr(el.dataset.i18nAria) + (el.dataset.suffix || "")); });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = tr(el.dataset.i18nTitle) + (el.dataset.suffix || ""); });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = tr(el.dataset.i18nPh); });
    $("zoomFitBtn").title = tr("zoom.fitTitle");
    $("swatches").innerHTML = PALETTES.map((p) => `<button class="tone" type="button" role="radio" data-palette="${p.id}"><span class="tone-chip" style="background:${p.bg}"></span>${esc(tr(`tone.${p.id}`))}</button>`).join("");
    const options = I18N.LANGS.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join("");
    $("uiLang").innerHTML = options;
    $("uiLang").value = uiLang;
    $("itemLang").innerHTML = options;
    $("itemLang").value = doc.lang;
    applyTheme(document.documentElement.dataset.editorTheme === "dark" ? "dark" : "light");
    setScope(scope);
    setSave($("saveState").dataset.state || "saved");
    ensureFontLink(uiLang);
  }
  $("uiLang").addEventListener("change", (ev) => {
    if (!LANG_IDS.includes(ev.target.value)) return;
    uiLang = ev.target.value;
    try { localStorage.setItem("studio-lang", uiLang); } catch { /* private mode */ }
    applyStaticI18n();
    closeResults();
    syncUI();
    ensureFonts(doc);
    requestRender();
  });
  $("itemLang").addEventListener("change", (ev) => {
    if (!LANG_IDS.includes(ev.target.value)) return;
    change((d) => { d.lang = ev.target.value; });
    enrichGearNames();
  });

  // Gear saved before multilingual search, or typed by hand, may lack the
  // card language. Items with an ID are looked up once to fill the names.
  const enrichTried = new Set();
  async function enrichGearNames() {
    const lang = doc.lang;
    const jobs = [];
    for (const c of doc.characters) {
      for (const s of SLOTS) {
        const g = c.gear[s.key];
        if (!g?.id || g.names?.[lang] || enrichTried.has(`${g.id}:${lang}`)) continue;
        enrichTried.add(`${g.id}:${lang}`);
        jobs.push(fetchSlot(String(g.id), s.key, undefined).then((rows) => ({ c, key: s.key, id: g.id, row: rows.find((r) => String(r.id) === String(g.id)) })).catch(() => null));
      }
    }
    if (!jobs.length) return;
    const found = (await Promise.all(jobs)).filter((j) => j?.row?.names);
    if (!found.length) return;
    for (const { c, key, id, row } of found) {
      const g = c.gear[key];
      if (!g || String(g.id) !== String(id)) continue;
      const names = { ...(g.names || {}) };
      for (const l of LANG_IDS) if (typeof row.names[l] === "string" && row.names[l]) names[l] = row.names[l];
      g.names = names;
    }
    queueSave();
    ensureFonts(doc);
    syncUI();
    requestRender();
  }

  function onLayerClick(ev) {
    const add = ev.target.closest("[data-add-char]");
    if (add) { addCharacter(); return; }
    const b = ev.target.closest("[data-select]");
    if (!b) return;
    select(b.dataset.select);
  }
  $("layers").addEventListener("click", onLayerClick);
  $("charChips").addEventListener("click", onLayerClick);
  function addCharacter() {
    if (doc.characters.length >= MAX_CHARS) return;
    const c = newCharacter();
    change((d) => d.characters.push(c));
    select(c.id, "char");
  }
  $("addCharBtn").addEventListener("click", addCharacter);
  $("tabCard").addEventListener("click", () => { activeTab = "card"; syncUI(); });
  $("tabChar").addEventListener("click", () => { activeTab = "char"; if (!charById(selection)) selection = doc.characters[0].id; syncUI(); requestRender(); });

  $("templates").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-template]");
    if (b) change((d) => { d.template = b.dataset.template; });
  });
  $("formatSeg").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-format]");
    if (b) { change((d) => { d.format = b.dataset.format; }); fitView(); }
  });
  $("fontSeg").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-font]");
    if (b) change((d) => { d.font = b.dataset.font; });
  });
  $("swatches").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-palette]");
    if (b) change((d) => { d.palette = b.dataset.palette; });
  });
  // keyboard for radiogroups
  document.querySelectorAll('[role="radiogroup"]').forEach((g) => g.addEventListener("keydown", (ev) => {
    const btns = [...g.querySelectorAll('[role="radio"]')];
    const i = btns.indexOf(document.activeElement);
    if (i < 0) return;
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!dir) return;
    ev.preventDefault();
    const next = btns[(i + dir + btns.length) % btns.length];
    next.focus();
    next.click();
  }));
  const bindText = (id, key) => $(id).addEventListener("input", (ev) => change((d) => { d[key] = ev.target.value; }, { burst: true, ui: false }));
  bindText("titleInput", "title");
  bindText("kickerInput", "kicker");
  bindText("creditInput", "credit");
  $("showGear").addEventListener("change", (ev) => change((d) => { d.showGear = ev.target.checked; }));
  $("showDyes").addEventListener("change", (ev) => change((d) => { d.showDyes = ev.target.checked; }));

  // character inspector
  $("charName").addEventListener("input", (ev) => {
    const c = charById(selection);
    if (!c) return;
    change(() => { c.name = ev.target.value; }, { burst: true, ui: false });
    syncLayers();
  });
  $("removeCharBtn").addEventListener("click", () => {
    const i = doc.characters.findIndex((c) => c.id === selection);
    if (i < 0) return;
    if (doc.characters.length === 1) {
      change((d) => { d.characters[0] = newCharacter(); });
      select(doc.characters[0].id, "char");
    } else {
      change((d) => { d.characters.splice(i, 1); });
      select(doc.characters[Math.max(0, i - 1)].id, "char");
    }
    toast(tr("toast.charRemoved"));
  });
  $("photoPick").addEventListener("click", () => pickFile(selection));
  $("photoReplace").addEventListener("click", () => pickFile(selection));
  $("photoRemove").addEventListener("click", () => {
    change((d) => { const c = d.characters.find((k) => k.id === selection); if (c) { c.image = null; c.cutout = null; c.useCutout = false; } });
  });
  $("cutoutBtn").addEventListener("click", () => removeBackground(selection));
  $("cutoutSeg").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-cutout]");
    if (!b) return;
    change((d) => { const c = d.characters.find((k) => k.id === selection); if (c) { c.useCutout = b.dataset.cutout === "1"; c.zoom = 1; c.ox = 0; c.oy = 0; } });
  });
  $("photoZoom").addEventListener("input", (ev) => {
    const c = charById(selection);
    if (!c) return;
    change(() => { c.zoom = Number(ev.target.value) / 100; }, { burst: true, ui: false });
    syncPhotoControls();
  });
  $("photoResetPos").addEventListener("click", () => {
    change((d) => { const c = d.characters.find((k) => k.id === selection); if (c) { c.zoom = 1; c.ox = 0; c.oy = 0; } });
  });

  // slots
  $("slots").addEventListener("click", (ev) => {
    const scope = ev.target.closest("[data-scope]");
    if (scope) { setScope(scope.dataset.scope); $("searchInput").focus(); runSearch(); return; }
    const clear = ev.target.closest("[data-clear]");
    if (clear) change((d) => { const c = d.characters.find((k) => k.id === selection); if (c) delete c.gear[clear.dataset.clear]; });
  });
  $("slots").addEventListener("input", (ev) => {
    const el = ev.target;
    if (!el.dataset.dye) return;
    const c = charById(selection);
    const g = c?.gear[el.dataset.slot];
    if (!g) return;
    change(() => { g.dyes[Number(el.dataset.dye)] = el.value; }, { burst: true, ui: false });
  });

  // Item icons come from a remote CDN; fall back to the slot glyph when blocked.
  const iconFallback = (ev) => {
    const img = ev.target;
    if (img.tagName !== "IMG") return;
    const slot = img.closest("[data-slot]")?.dataset.slot || img.closest("[data-icon-slot]")?.dataset.iconSlot || "body";
    img.outerHTML = `<svg><use href="#i-slot-${slot}"/></svg>`;
  };
  $("slots").addEventListener("error", iconFallback, true);
  $("searchResults").addEventListener("error", iconFallback, true);

  // ---------------------------------------------------------------- item search
  let scope = "";
  let results = [];
  let activeIndex = -1;
  let searchSeq = 0;
  let searchCtrl = null;
  const searchCache = new Map();
  function setScope(key) {
    scope = SLOT_BY_KEY[key] ? key : "";
    $("searchScope").hidden = !scope;
    $("searchScopeLabel").textContent = scope ? slotName(scope) : "";
    $("searchInput").placeholder = scope ? tr("search.phSlot", { slot: slotName(scope) }) : tr("search.ph");
  }
  $("searchScopeClear").addEventListener("click", () => { setScope(""); $("searchInput").focus(); runSearch(); });
  function closeResults() {
    $("searchResults").hidden = true;
    $("searchInput").setAttribute("aria-expanded", "false");
    $("searchInput").removeAttribute("aria-activedescendant");
    activeIndex = -1;
  }
  function openResults(html) {
    const box = $("searchResults");
    box.innerHTML = html;
    box.hidden = false;
    $("searchInput").setAttribute("aria-expanded", "true");
  }
  function highlight(name, q) {
    const i = name.toLowerCase().indexOf(q.toLowerCase());
    if (!q || i < 0) return esc(name);
    return `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
  }
  // Item level, plus the card-language name when it differs from the UI.
  function resultMeta(r) {
    const parts = [];
    if (r.itemLevel) parts.push(tr("search.ilvl", { n: r.itemLevel }));
    if (doc.lang !== uiLang) parts.push(itemName(r, doc.lang));
    return parts.join(" · ");
  }
  function renderResults(q) {
    if (!results.length) {
      const opts = SLOTS.map((s) => `<option value="${s.key}" ${s.key === scope ? "selected" : ""}>${esc(slotName(s.key))}</option>`).join("");
      openResults(`<div class="results-empty"><span>${esc(tr("search.none", { q }))}</span>
        <div class="manual"><select id="manualSlot" aria-label="${esc(tr("search.manualSlot"))}">${opts}</select><button class="btn btn-secondary sm" type="button" data-manual>${esc(tr("search.manual"))}</button></div></div>`);
      return;
    }
    openResults(results.map((r, i) => `<button class="result" type="button" role="option" id="res-${i}" data-index="${i}" aria-selected="${i === activeIndex}">
        <span class="result-icon" data-icon-slot="${r.slot}">${r.iconUrl ? `<img src="${esc(r.iconUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : `<svg><use href="#i-slot-${r.slot}"/></svg>`}</span>
        <span class="result-text"><span class="result-name">${highlight(itemName(r, uiLang), q)}</span><span class="result-meta">${esc(resultMeta(r))}</span></span>
        <span class="result-slot">${esc(slotName(r.slot))}</span>
      </button>`).join("")
      + `<div class="results-empty" style="padding:8px 10px"><div class="manual"><span style="flex:1">${esc(tr("search.missing"))}</span><button class="btn btn-ghost sm" type="button" data-manual-open>${esc(tr("search.manualOpen"))}</button></div></div>`);
  }
  // The deployed search API is backed by one index file per slot; an
  // all-slot query would make it load every file at once and time out.
  // So "all slots" is ten slot-scoped requests merged here.
  async function fetchSlot(q, slot, signal) {
    const url = `/api/items/search?q=${encodeURIComponent(q)}&language=${uiLang}&slot=${slot}`;
    for (let attempt = 0; ; attempt += 1) {
      const res = await fetch(url, { signal });
      if (res.ok) return (await res.json()).results || [];
      if (attempt >= 2 || ![502, 503, 504].includes(res.status)) throw new Error(String(res.status));
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  async function searchItems(q, slot, signal) {
    if (slot) return fetchSlot(q, slot, signal);
    const settled = await Promise.allSettled(SLOTS.map((s) => fetchSlot(q, s.key, signal)));
    if (signal.aborted) throw new DOMException("aborted", "AbortError");
    const ok = settled.filter((r) => r.status === "fulfilled");
    if (!ok.length) throw settled[0].reason;
    const needle = q.toLowerCase();
    const rank = (r) => {
      const n = itemName(r, uiLang).toLowerCase();
      return n === needle ? 0 : n.startsWith(needle) ? 1 : 2;
    };
    return ok.flatMap((r) => r.value.map((item, i) => ({ item, i })))
      .sort((x, y) => rank(x.item) - rank(y.item) || x.i - y.i)
      .map((x) => x.item);
  }

  const runSearch = debounce(async () => {
    const q = $("searchInput").value.trim();
    if (!q) { closeResults(); return; }
    if (q.length < 2 && !/^\d+$/.test(q)) { openResults(`<div class="results-status">${esc(tr("search.min"))}</div>`); return; }
    const key = `${uiLang}:${scope}:${q}`;
    const seq = ++searchSeq;
    let data = searchCache.get(key);
    if (!data) {
      openResults(`<div class="results-status">${esc(tr("search.busy"))}</div>`);
      searchCtrl?.abort();
      searchCtrl = new AbortController();
      try {
        data = await searchItems(q, scope, searchCtrl.signal);
        searchCache.set(key, data);
      } catch (err) {
        if (err.name === "AbortError") return;
        if (seq === searchSeq) {
          results = [];
          openResults(`<div class="results-empty"><span>${esc(tr("search.offline"))}</span><div class="manual"><button class="btn btn-secondary sm" type="button" data-manual-open>${esc(tr("search.manualOpen"))}</button></div></div>`);
        }
        return;
      }
    }
    if (seq !== searchSeq) return;
    results = data.filter((r) => SLOT_BY_KEY[r.slot] && itemName(r, uiLang)).slice(0, 30);
    activeIndex = results.length ? 0 : -1;
    renderResults(q);
    syncActive();
  }, 160);
  function syncActive() {
    $("searchResults").querySelectorAll(".result").forEach((el, i) => el.setAttribute("aria-selected", String(i === activeIndex)));
    const el = $(`res-${activeIndex}`);
    if (el) { el.scrollIntoView({ block: "nearest" }); $("searchInput").setAttribute("aria-activedescendant", el.id); }
  }
  function applyItem(slot, item) {
    const c = charById(selection);
    if (!c) return;
    const prev = c.gear[slot];
    change(() => { c.gear[slot] = { name: item.name, names: item.names || {}, id: item.id || "", icon: item.icon || "", dyes: prev?.dyes || ["", ""] }; });
    $("searchInput").value = "";
    setScope("");
    closeResults();
    $("searchInput").focus();
    const li = $("slots").querySelector(`[data-slot="${slot}"]`);
    li?.animate?.([{ background: "color-mix(in oklch, var(--foreground) 10%, transparent)" }, { background: "transparent" }], { duration: 700 });
  }
  function choose(i) {
    const r = results[i];
    if (!r) return;
    const names = {};
    for (const l of LANG_IDS) if (typeof r.names?.[l] === "string" && r.names[l]) names[l] = r.names[l];
    applyItem(r.slot, { name: itemName(r, uiLang), names, id: r.id, icon: r.iconUrl || "" });
  }
  $("searchInput").addEventListener("input", runSearch);
  $("searchInput").addEventListener("focus", () => { if ($("searchInput").value.trim()) runSearch(); });
  $("searchInput").addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      if (!results.length) return;
      ev.preventDefault();
      activeIndex = (activeIndex + (ev.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      syncActive();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      if (activeIndex >= 0 && !$("searchResults").hidden) choose(activeIndex);
    } else if (ev.key === "Escape") {
      if (!$("searchResults").hidden) { ev.stopPropagation(); closeResults(); }
      else if (scope) setScope("");
    } else if (ev.key === "Backspace" && !ev.target.value && scope) {
      setScope("");
    }
  });
  $("searchResults").addEventListener("mousedown", (ev) => ev.preventDefault());
  $("searchResults").addEventListener("click", (ev) => {
    const r = ev.target.closest("[data-index]");
    if (r) { choose(Number(r.dataset.index)); return; }
    if (ev.target.closest("[data-manual-open]")) { results = []; renderResults($("searchInput").value.trim()); return; }
    if (ev.target.closest("[data-manual]")) {
      const name = $("searchInput").value.trim();
      const slot = $("manualSlot").value;
      if (name) applyItem(slot, { name });
    }
  });
  $("searchResults").addEventListener("change", (ev) => { if (ev.target.id === "manualSlot") ev.stopPropagation(); });
  document.addEventListener("pointerdown", (ev) => { if (!ev.target.closest("#search")) closeResults(); });

  // ---------------------------------------------------------------- topbar
  $("undoBtn").addEventListener("click", undo);
  $("redoBtn").addEventListener("click", redo);
  $("zoomFitBtn").addEventListener("click", fitView);
  $("zoomInBtn").addEventListener("click", () => setZoom(view.scale * 1.25));
  $("zoomOutBtn").addEventListener("click", () => setZoom(view.scale / 1.25));
  const menu = $("exportMenu");
  function toggleMenu(open = menu.hidden) {
    menu.hidden = !open;
    $("exportBtn").setAttribute("aria-expanded", String(open));
    if (open) menu.querySelector(".menu-item")?.focus();
  }
  $("exportBtn").addEventListener("click", () => toggleMenu());
  document.addEventListener("pointerdown", (ev) => { if (!menu.hidden && !ev.target.closest(".menu-wrap")) toggleMenu(false); });
  menu.addEventListener("keydown", (ev) => {
    const items = [...menu.querySelectorAll(".menu-item")];
    const i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); items[(i + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
    if (ev.key === "Escape") { toggleMenu(false); $("exportBtn").focus(); }
  });
  menu.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-action]");
    if (!b) return;
    toggleMenu(false);
    if (b.dataset.action === "png") exportPng();
    if (b.dataset.action === "copy-gear") copyGear();
    if (b.dataset.action === "reset") {
      if (!confirm(tr("confirm.reset"))) return;
      change((d) => { const fresh = defaultDoc(); Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, fresh); });
      select(doc.characters[0].id, "card");
      fitView();
    }
  });

  // global shortcuts
  document.addEventListener("keydown", (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    const inField = ev.target.closest?.("input, textarea, select");
    if (mod && ev.key.toLowerCase() === "z" && !inField) { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
    if (mod && ev.key.toLowerCase() === "y" && !inField) { ev.preventDefault(); redo(); return; }
    if (mod && ev.key.toLowerCase() === "e") {
      ev.preventDefault();
      if (doc.characters.some((c) => c.image)) exportPng(); else toast(tr("export.needPhoto"), "error");
      return;
    }
    if (inField) return;
    if (ev.shiftKey && ev.code === "Digit1") { ev.preventDefault(); fitView(); }
    if (ev.key === "Escape" && !menu.hidden) toggleMenu(false);
  });

  // ---------------------------------------------------------------- toast
  let toastTimer = 0;
  function toast(msg, kind = "info") {
    const t = $("toast");
    t.textContent = msg;
    t.dataset.kind = kind;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, kind === "error" ? 4200 : 2600);
  }

  new ResizeObserver(() => layoutCanvas()).observe(stage);
  window.addEventListener("beforeunload", () => { endChange(); saveNow(); });

  // Expose a tiny surface for automated checks.
  window.__studio = { get doc() { return doc; }, renderCard, FORMATS, gearText };

  boot();
})();
