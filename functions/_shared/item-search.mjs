import {
  resolveItemSlotFromEquipSlotCategory,
  supportedItemSlots,
} from "./item-slots.mjs";

const itemSlotLabels = {
  head: { ko: "머리", en: "Head", ja: "頭", de: "Kopf", fr: "Tête", zh: "头部", tc: "頭部" },
  body: { ko: "몸", en: "Body", ja: "胴", de: "Körper", fr: "Torse", zh: "身体", tc: "身體" },
  hands: { ko: "손", en: "Hands", ja: "手", de: "Hände", fr: "Mains", zh: "手臂", tc: "手臂" },
  legs: { ko: "다리", en: "Legs", ja: "脚", de: "Beine", fr: "Jambes", zh: "腿部", tc: "腿部" },
  feet: { ko: "발", en: "Feet", ja: "足", de: "Füße", fr: "Pieds", zh: "脚部", tc: "腳部" },
  weapon: { ko: "무기", en: "Weapon", ja: "武器", de: "Waffe", fr: "Arme", zh: "武器", tc: "武器" },
  earrings: { ko: "귀걸이", en: "Earrings", ja: "耳飾り", de: "Ohrringe", fr: "Boucles d'oreilles", zh: "耳饰", tc: "耳飾" },
  necklace: { ko: "목걸이", en: "Necklace", ja: "首飾り", de: "Halskette", fr: "Collier", zh: "项链", tc: "項鍊" },
  bracelet: { ko: "팔찌", en: "Bracelet", ja: "腕輪", de: "Armband", fr: "Bracelet", zh: "手镯", tc: "手鐲" },
  ring: { ko: "반지", en: "Ring", ja: "指輪", de: "Ring", fr: "Bague", zh: "戒指", tc: "戒指" },
};

export const supportedLanguages = ["ko", "en", "ja", "de", "fr", "zh", "tc"];
export const itemNameLanguages = ["ko", "en", "de", "fr", "ja", "zh", "tc"];
export const supportedSlots = supportedItemSlots;

const legacyIconUrlPattern = /^\/i\/(\d{6})\/(\d{6})\.png$/u;
const iconAssetPathPattern = /^ui\/icon\/(\d{6})\/(\d{6})(?:_hr1)?\.tex$/u;

export function normaliseItemSearchText(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLocaleLowerCase("ko-KR")
    // Accents are optional when typing German or French names. NFC restores
    // Hangul syllables after the decomposition.
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .normalize("NFC")
    .replace(/자켓/gu, "재킷")
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function itemMeta(slot, levelItem, language = "ko") {
  const label = itemSlotLabels[slot]?.[language] || itemSlotLabels[slot]?.ko || "장비";
  const level = Number(levelItem);
  return Number.isFinite(level) && level > 0 ? `${label} · i${level}` : label;
}

export function buildIconUrl(iconId) {
  const numericIcon = Number(iconId);
  if (!Number.isInteger(numericIcon) || numericIcon <= 0) return "";
  const icon = String(numericIcon).padStart(6, "0");
  const bucket = String(Math.floor(numericIcon / 1000) * 1000).padStart(6, "0");
  return buildIconAssetUrl(bucket, icon);
}

function normaliseIconUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const directAssetUrl = buildIconAssetUrlFromPath(raw);
  if (directAssetUrl) return directAssetUrl;
  try {
    const url = new URL(raw, "https://xivapi.com");
    if (url.protocol !== "https:" || !["xivapi.com", "www.xivapi.com", "v2.xivapi.com"].includes(url.hostname)) return "";
    const legacyMatch = legacyIconUrlPattern.exec(url.pathname);
    if (legacyMatch) return buildIconAssetUrl(legacyMatch[1], legacyMatch[2]);
    if (url.pathname === "/api/asset" && url.searchParams.get("format") === "png") {
      const assetUrl = buildIconAssetUrlFromPath(url.searchParams.get("path"));
      if (assetUrl) return assetUrl;
    }
    return buildIconAssetUrlFromPath(url.pathname) || "";
  } catch {
    return "";
  }
}

function buildIconAssetUrlFromPath(value) {
  const path = String(value || "").trim().replace(/^\/+/, "");
  const match = iconAssetPathPattern.exec(path);
  return match ? buildIconAssetUrl(match[1], match[2]) : "";
}

function buildIconAssetUrl(bucket, icon) {
  const url = new URL("https://v2.xivapi.com/api/asset");
  url.searchParams.set("path", `ui/icon/${bucket}/${icon}.tex`);
  url.searchParams.set("format", "png");
  return url.href;
}

export function resolveItemSearchLanguage(query, requestedLanguage) {
  if (/^\d+$/.test(query)) return requestedLanguage;
  if (["de", "fr", "zh", "tc"].includes(requestedLanguage) && !/[\uAC00-\uD7A3]/u.test(query)) return requestedLanguage;
  if (/[\uAC00-\uD7A3]/u.test(query)) return "ko";
  if (/[\u3040-\u30FF]/u.test(query)) return "ja";
  return requestedLanguage === "ja" ? "ja" : "en";
}

export function normaliseKoreanRecord(record) {
  const id = String(record?.id || record?.itemId || "");
  const name = String(record?.names?.ko || record?.name || "").trim();
  const slot = supportedSlots.includes(record?.slot) ? record.slot : "";
  if (!id || !name || !slot) return null;
  const itemLevel = Number(record.itemLevel);
  return {
    id,
    slot,
    icon: "",
    iconUrl: normaliseIconUrl(record.iconUrl),
    names: { ko: name },
    meta: { ko: itemMeta(slot, itemLevel, "ko") },
    itemLevel: Number.isFinite(itemLevel) && itemLevel > 0 ? itemLevel : null,
    patch: String(record.patch || ""),
    sourceRevision: String(record.sourceRevision || ""),
    source: "ffxiv-ko-snapshot",
    searchName: normaliseItemSearchText(name),
  };
}

export function isSupportedIconUrl(value) {
  return Boolean(normaliseIconUrl(value));
}

// The Pages Function reuses the same immutable index for the lifetime of an
// isolate. Normalising the entire catalog for every keystroke made search cost scale
// with the catalog instead of the query. WeakMap keeps this cache scoped to
// the exact index instance without retaining replaced/test indexes forever.
const normalizedKoreanIndexCache = new WeakMap();

function getNormalizedKoreanIndex(index) {
  if (!Array.isArray(index)) return { all: [], bySlot: new Map() };
  const cached = normalizedKoreanIndexCache.get(index);
  if (cached) return cached;
  const normalized = index.map(normaliseKoreanRecord).filter(Boolean);
  const bySlot = new Map();
  normalized.forEach((item) => {
    const records = bySlot.get(item.slot) || [];
    records.push(item);
    bySlot.set(item.slot, records);
  });
  const searchable = { all: normalized, bySlot };
  normalizedKoreanIndexCache.set(index, searchable);
  return searchable;
}

export function searchKoreanItems(index, query, slot, limit = 8) {
  const queryNormalized = normaliseItemSearchText(query);
  const normalized = getNormalizedKoreanIndex(index);
  const candidates = slot ? normalized.bySlot.get(slot) || [] : normalized.all;
  const matches = [];
  candidates.forEach((item, order) => {
    const score = scoreItem(item, query, queryNormalized);
    if (score >= 0) matches.push({ item, score, order });
  });
  return matches
    .sort((left, right) => right.score - left.score || left.order - right.order)
    .slice(0, limit)
    .map(({ item }) => {
      const { searchName, ...publicItem } = item;
      // Do not expose the cached record's nested objects to callers that may
      // enrich or otherwise mutate a result before it is registered.
      return { ...publicItem, names: { ...publicItem.names }, meta: { ...publicItem.meta } };
    });
}

function scoreItem(item, query, queryNormalized) {
  if (/^\d+$/.test(query) && item.id === query) return 1000;
  if (!queryNormalized) return 0;
  if (item.searchName === queryNormalized) return 900;
  if (item.searchName.startsWith(queryNormalized)) return 700;
  if (item.searchName.includes(queryNormalized)) return 500;
  return -1;
}

function inferItemSlot(fields) {
  const equipSlotFields = fields?.EquipSlotCategory?.fields || {};
  if (Number(equipSlotFields.Head) > 0) return "head";
  if (Number(equipSlotFields.Body) > 0) return "body";
  if (Number(equipSlotFields.Gloves) > 0) return "hands";
  if (Number(equipSlotFields.Legs) > 0) return "legs";
  if (Number(equipSlotFields.Feet) > 0) return "feet";
  if (Number(equipSlotFields.MainHand) > 0 || Number(equipSlotFields.OffHand) > 0) return "weapon";
  return resolveItemSlotFromEquipSlotCategory(fields?.EquipSlotCategory?.value);
}

function getIconUrl(icon) {
  const directUrl = normaliseIconUrl(icon?.path) || normaliseIconUrl(icon?.url);
  if (directUrl) return directUrl;
  return buildIconUrl(icon?.id);
}

export function normaliseXivItem(result, language) {
  const fields = result?.fields || {};
  const name = String(fields.Name || "").trim();
  const id = String(result?.row_id || "");
  const slot = inferItemSlot(fields);
  if (!id || !name || !slot) return null;
  const levelItem = fields.LevelItem?.value ?? fields.LevelItem;
  return {
    id,
    slot,
    icon: "",
    iconUrl: getIconUrl(fields.Icon),
    names: { [language]: name },
    meta: { [language]: itemMeta(slot, levelItem, language) },
    itemLevel: Number(levelItem) || null,
    source: "xivapi",
  };
}

export async function searchXivItems(query, language, slot, { fetchImpl = fetch, version = "" } = {}) {
  if (/^\d+$/.test(query)) {
    const url = new URL(`https://v2.xivapi.com/api/sheet/Item/${encodeURIComponent(query)}`);
    url.searchParams.set("fields", "Name,Icon,LevelItem,EquipSlotCategory");
    url.searchParams.set("language", language);
    if (version) url.searchParams.set("version", version);
    const result = await fetchJson(url, fetchImpl);
    const item = normaliseXivItem(result, language);
    return item && (!slot || item.slot === slot) ? [item] : [];
  }
  const safeQuery = query.replace(/["\\]/g, "\\$&");
  const url = new URL("https://v2.xivapi.com/api/search");
  url.searchParams.set("sheets", "Item");
  url.searchParams.set("fields", "Name,Icon,LevelItem,EquipSlotCategory");
  url.searchParams.set("query", `Name~"${safeQuery}"`);
  url.searchParams.set("language", language);
  url.searchParams.set("limit", "24");
  if (version) url.searchParams.set("version", version);
  const payload = await fetchJson(url, fetchImpl);
  return (payload.results || [])
    .map((entry) => normaliseXivItem(entry, language))
    .filter((item) => item && (!slot || item.slot === slot))
    .slice(0, 8);
}

async function fetchJson(url, fetchImpl) {
  const retryDelays = [250, 750];
  const retryableStatuses = new Set([502, 503, 504]);
  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { "User-Agent": "tuyeong-set-maker2-item-search" },
      });
      if (!response.ok) {
        if (retryableStatuses.has(response.status) && attempt < retryDelays.length) {
          await response.body?.cancel();
          await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
          continue;
        }
        throw new Error(`아이템 데이터 응답 오류 (${response.status})`);
      }
      return await response.json();
    } catch (error) {
      const transientNetworkError = error?.name === "AbortError" || error?.name === "TypeError";
      if (transientNetworkError && attempt < retryDelays.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

// Multilingual catalog: the Korean snapshot plus the six other game languages
// (items-intl), joined by item ID. Every result carries all known names so a
// card can switch languages without searching again.
const multilingualIndexCache = new WeakMap();

export function buildMultilingualIndex(koreanIndex = [], intlIndex = []) {
  const byId = new Map();
  (Array.isArray(intlIndex) ? intlIndex : []).forEach((record) => {
    const id = String(record?.id || "");
    if (!id || !supportedSlots.includes(record?.slot)) return;
    const names = {};
    itemNameLanguages.forEach((language) => {
      const name = String(record.names?.[language] || "").trim();
      if (name) names[language] = name;
    });
    if (!Object.keys(names).length) return;
    const itemLevel = Number(record.itemLevel);
    byId.set(id, {
      id,
      slot: record.slot,
      iconUrl: buildIconUrl(record.icon) || normaliseIconUrl(record.iconUrl),
      itemLevel: Number.isFinite(itemLevel) && itemLevel > 0 ? itemLevel : null,
      names,
    });
  });
  (Array.isArray(koreanIndex) ? koreanIndex : []).forEach((record) => {
    const korean = normaliseKoreanRecord(record);
    if (!korean) return;
    const existing = byId.get(korean.id);
    if (existing) {
      existing.names.ko = korean.names.ko;
      if (!existing.iconUrl) existing.iconUrl = korean.iconUrl;
      if (!existing.itemLevel) existing.itemLevel = korean.itemLevel;
    } else {
      byId.set(korean.id, { id: korean.id, slot: korean.slot, iconUrl: korean.iconUrl, itemLevel: korean.itemLevel, names: { ko: korean.names.ko } });
    }
  });
  const all = [...byId.values()]
    .sort((left, right) => Number(left.id) - Number(right.id))
    .map((item) => ({
      ...item,
      searchNames: Object.fromEntries(Object.entries(item.names).map(([language, name]) => [language, normaliseItemSearchText(name)])),
    }));
  return all;
}

function getMultilingualIndex(koreanIndex, intlIndex) {
  const koKey = Array.isArray(koreanIndex) ? koreanIndex : [];
  const intlKey = Array.isArray(intlIndex) ? intlIndex : [];
  let byKorean = multilingualIndexCache.get(intlKey);
  if (!byKorean) {
    byKorean = new WeakMap();
    multilingualIndexCache.set(intlKey, byKorean);
  }
  let index = byKorean.get(koKey);
  if (!index) {
    index = buildMultilingualIndex(koKey, intlKey);
    byKorean.set(koKey, index);
  }
  return index;
}

// Ranks the requested language first; a name in another language still
// matches (typing English while the card is French) but ranks lower.
export function searchMultilingualItems(koreanIndex, intlIndex, query, language, slot, limit = 8) {
  const lang = itemNameLanguages.includes(language) ? language : "ko";
  const queryNormalized = normaliseItemSearchText(query);
  const numeric = /^\d+$/.test(query);
  const matches = [];
  getMultilingualIndex(koreanIndex, intlIndex).forEach((item, order) => {
    if (slot && item.slot !== slot) return;
    let score = -1;
    if (numeric && item.id === query) score = 1000;
    else if (queryNormalized) {
      Object.entries(item.searchNames).forEach(([nameLanguage, searchName]) => {
        const textScore = scoreText(searchName, queryNormalized);
        if (textScore < 0) return;
        score = Math.max(score, nameLanguage === lang ? textScore : textScore - 300);
      });
    }
    if (score >= 0) matches.push({ item, score, order });
  });
  return matches
    .sort((left, right) => right.score - left.score || left.order - right.order)
    .slice(0, limit)
    .map(({ item }) => ({
      id: item.id,
      slot: item.slot,
      icon: "",
      iconUrl: item.iconUrl,
      names: { ...item.names },
      meta: { [lang]: itemMeta(item.slot, item.itemLevel, lang) },
      itemLevel: item.itemLevel,
      source: "ffxiv-snapshot",
    }));
}

function scoreText(searchName, queryNormalized) {
  if (searchName === queryNormalized) return 900;
  if (searchName.startsWith(queryNormalized)) return 700;
  if (searchName.includes(queryNormalized)) return 500;
  return -1;
}
