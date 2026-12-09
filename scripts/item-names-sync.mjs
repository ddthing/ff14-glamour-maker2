// Global, Chinese and Traditional Chinese item names for the Studio catalog.
// Korean stays on its own pipeline (item-data-sync.mjs); this one adds the six
// other game languages keyed by the same item ID, so a card can switch the
// language of its gear names without searching again.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertKoreanItemIndexAudit, parseKoreanItemIndex } from "../functions/_shared/item-index.mjs";
import { supportedItemSlots } from "../functions/_shared/item-slots.mjs";
import { countSlots, sha256Hex, writeTextAtomically } from "./item-data-sync.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shaPattern = /^[0-9a-f]{40}$/iu;

export const intlItemLanguages = Object.freeze(["en", "de", "fr", "ja", "zh", "tc"]);

export const intlItemSources = Object.freeze([
  Object.freeze({ key: "global", id: "xivapi/ffxiv-datamining", branch: "master", files: { en: "csv/en/Item.csv", de: "csv/de/Item.csv", fr: "csv/fr/Item.csv", ja: "csv/ja/Item.csv" } }),
  Object.freeze({ key: "cn", id: "thewakingsands/ffxiv-datamining-cn", branch: "master", files: { zh: "Item.csv" } }),
  Object.freeze({ key: "tc", id: "thewakingsands/ffxiv-datamining-tc", branch: "main", files: { tc: "Item.csv" } }),
]);

// Minimum share of the catalog each language must name. The Taiwan server
// trails the global patch, so its floor is lower; a sudden drop below these
// means a broken upstream file, not a slower region.
export const defaultLanguageCoverage = Object.freeze({ en: 0.99, de: 0.99, fr: 0.99, ja: 0.99, zh: 0.9, tc: 0.8 });

export const defaultRequiredIntlItems = Object.freeze([
  Object.freeze({ id: "3263", slot: "body", names: { en: "Allagan Cuirass of Striking", de: "Allagischer Kürass des Schlagens", ja: "アラガンストライカーキュイラス", zh: "亚拉戈强袭胸甲", tc: "亞拉戈強襲胸甲" } }),
]);

export function buildIntlItemSnapshot(csvByLanguage, {
  previousManifest = null,
  coverage = defaultLanguageCoverage,
  requiredItems = defaultRequiredIntlItems,
  minimumTotalRatio = 0.8,
} = {}) {
  const byId = new Map();
  const languageCounts = {};
  for (const language of intlItemLanguages) {
    const csv = csvByLanguage[language];
    if (!csv) throw new Error(`${language} Item.csv가 없습니다.`);
    const parsed = parseKoreanItemIndex(csv);
    assertKoreanItemIndexAudit(parsed.audit);
    languageCounts[language] = parsed.records.length;
    for (const record of parsed.records) {
      const name = String(record.names?.ko || "").trim();
      if (!name) continue;
      let entry = byId.get(record.id);
      if (!entry) {
        entry = { id: record.id, slot: record.slot, icon: iconIdFromUrl(record.iconUrl), itemLevel: record.itemLevel, names: {} };
        byId.set(record.id, entry);
      }
      entry.names[language] = name;
    }
  }
  const records = [...byId.values()].sort((left, right) => Number(left.id) - Number(right.id));
  validateIntlSnapshot(records, { previousManifest, coverage, requiredItems, minimumTotalRatio });
  return { records, languageCounts, slotCounts: countSlots(records) };
}

export function validateIntlSnapshot(records, { previousManifest, coverage, requiredItems, minimumTotalRatio }) {
  if (!records.length) throw new Error("다국어 아이템 snapshot이 비어 있습니다.");
  const named = Object.fromEntries(intlItemLanguages.map((language) => [language, 0]));
  for (const record of records) {
    if (!supportedItemSlots.includes(record.slot)) throw new Error(`아이템 ${record.id}에 지원하지 않는 슬롯이 있습니다.`);
    if (!Number.isInteger(record.icon) || record.icon <= 0) throw new Error(`아이템 ${record.id}에 아이콘이 없습니다.`);
    for (const language of intlItemLanguages) if (record.names[language]) named[language] += 1;
  }
  for (const language of intlItemLanguages) {
    const ratio = named[language] / records.length;
    if (ratio < Number(coverage[language] ?? 0)) {
      throw new Error(`${language} 이름 수록률이 기준보다 낮습니다: ${(ratio * 100).toFixed(1)}%`);
    }
  }
  const previousTotal = Number(previousManifest?.total);
  if (Number.isFinite(previousTotal) && previousTotal > 0 && records.length < previousTotal * minimumTotalRatio) {
    throw new Error(`다국어 아이템 수가 비정상적으로 감소했습니다: ${previousTotal} → ${records.length}`);
  }
  for (const required of requiredItems || []) {
    const record = records.find((candidate) => candidate.id === required.id);
    if (!record || record.slot !== required.slot) throw new Error(`필수 회귀 아이템이 없습니다: ${required.id}`);
    for (const [language, name] of Object.entries(required.names || {})) {
      if (record.names[language] !== name) throw new Error(`필수 회귀 아이템 ${required.id}의 ${language} 이름이 다릅니다: ${record.names[language] || "(없음)"}`);
    }
  }
  return named;
}

function iconIdFromUrl(url) {
  const match = /ui%2Ficon%2F\d{6}%2F(\d{6})\.tex/u.exec(String(url || ""));
  return match ? Number(match[1]) : 0;
}

export function serializeIntlItemSnapshot(records) {
  return JSON.stringify(records) + "\n";
}

export async function resolveIntlSources({ fetchImpl = globalThis.fetch, env = process.env } = {}) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "ff14-glamour-maker2-item-data-sync" };
  const token = String(env.GITHUB_TOKEN || "").trim();
  if (token) headers.Authorization = "Bearer " + token;
  const resolved = [];
  for (const source of intlItemSources) {
    const pinned = String(env[`FFXIV_${source.key.toUpperCase()}_SOURCE_REVISION`] || "").trim();
    let revision = pinned;
    if (!revision) {
      const firstPath = Object.values(source.files)[0];
      const url = `https://api.github.com/repos/${source.id}/commits?path=${encodeURIComponent(firstPath)}&sha=${source.branch}&per_page=1`;
      const response = await fetchImpl(url, { headers });
      if (!response.ok) throw new Error(`${source.id} 버전 조회 오류 (${response.status})`);
      const payload = await response.json();
      revision = Array.isArray(payload) ? payload[0]?.sha : payload?.sha;
    }
    if (!shaPattern.test(String(revision || ""))) throw new Error(`${source.id} 커밋 SHA 형식이 아닙니다.`);
    resolved.push({ ...source, sourceRevision: revision, revisionUrl: `https://github.com/${source.id}/commit/${revision}` });
  }
  return resolved;
}

export async function fetchIntlCsvs(sources, { fetchImpl = globalThis.fetch, localDirectory = "" } = {}) {
  const csvByLanguage = {};
  for (const source of sources) {
    for (const [language, filePath] of Object.entries(source.files)) {
      if (localDirectory) {
        csvByLanguage[language] = fs.readFileSync(path.join(localDirectory, `${language}.csv`), "utf8");
        continue;
      }
      const url = `https://raw.githubusercontent.com/${source.id}/${source.sourceRevision}/${filePath}`;
      const response = await fetchImpl(url, { headers: { "User-Agent": "ff14-glamour-maker2-item-data-sync" } });
      if (!response.ok) throw new Error(`${source.id} ${filePath} 응답 오류 (${response.status})`);
      const text = await response.text();
      if (!text.trim() || /^<!doctype html|<html[\s>]/iu.test(text.trim().slice(0, 256))) throw new Error(`${source.id} ${filePath}가 비어 있거나 HTML입니다.`);
      csvByLanguage[language] = text;
    }
  }
  return csvByLanguage;
}

export async function syncIntlItemSnapshot({
  outputPath = path.join(root, "assets", "data", "items-intl.json"),
  manifestPath = path.join(root, "assets", "data", "items-intl.manifest.json"),
  fetchImpl = globalThis.fetch,
  env = process.env,
  now = () => new Date(),
} = {}) {
  const sources = await resolveIntlSources({ fetchImpl, env });
  const previousManifest = readJson(manifestPath);
  const csvByLanguage = await fetchIntlCsvs(sources, { fetchImpl, localDirectory: String(env.FFXIV_INTL_CSV_DIR || "") });
  const snapshot = buildIntlItemSnapshot(csvByLanguage, { previousManifest });
  const dataText = serializeIntlItemSnapshot(snapshot.records);
  const dataChanged = readText(outputPath) !== dataText;
  const sameSources = previousManifest && sources.every((source) => previousManifest.sources?.[source.key]?.sourceRevision === source.sourceRevision);
  const generatedAt = !dataChanged && sameSources ? String(previousManifest.generatedAt) : now().toISOString();
  const named = validateIntlSnapshot(snapshot.records, { previousManifest: null, coverage: {}, requiredItems: [], minimumTotalRatio: 0 });
  const manifest = {
    schemaVersion: 1,
    languages: [...intlItemLanguages],
    sources: Object.fromEntries(sources.map((source) => [source.key, {
      id: source.id,
      branch: source.branch,
      languages: Object.keys(source.files),
      sourceRevision: source.sourceRevision,
      revisionUrl: source.revisionUrl,
    }])),
    generatedAt,
    total: snapshot.records.length,
    named,
    slots: snapshot.slotCounts,
    dataSha256: sha256Hex(dataText),
  };
  const manifestText = JSON.stringify(manifest, null, 2) + "\n";
  const manifestChanged = readText(manifestPath) !== manifestText;
  if (dataChanged) writeTextAtomically(outputPath, dataText);
  if (manifestChanged) writeTextAtomically(manifestPath, manifestText);
  return { changed: dataChanged || manifestChanged, records: snapshot.records.length, named, slotCounts: snapshot.slotCounts, sources };
}

function readText(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function readJson(filePath) {
  const text = readText(filePath);
  return text === null ? null : JSON.parse(text);
}
