const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
const load = (file) => import(pathToFileURL(path.join(root, file)).href);

// Global (xivapi) layout: one header row with LevelItem.
function globalCsv(rows) {
  return ["#,Name,Icon,LevelItem,EquipSlotCategory", ...rows.map(([id, name, slot]) => `${id},"${name}",43191,90,${slot}`)].join("\n") + "\n";
}
// Chinese (thewakingsands) layout: key row, then a header with Level{Item}.
function chineseCsv(rows) {
  return ["key,0,1,2,3", "#,Name,Icon,Level{Item},EquipSlotCategory", "int32,str,Image,ItemLevel,EquipSlotCategory", ...rows.map(([id, name, slot]) => `${id},"${name}",43191,90,${slot}`)].join("\n") + "\n";
}

(async () => {
  const { buildIntlItemSnapshot } = await load("scripts/item-names-sync.mjs");
  const { searchMultilingualItems, normaliseItemSearchText } = await load("functions/_shared/item-search.mjs");

  const csv = {
    en: globalCsv([[3263, "Allagan Cuirass of Striking", 4], [100, "Weathered Gladius", 1], [9, "Gil", 0]]),
    de: globalCsv([[3263, "Allagischer Kürass des Schlagens", 4], [100, "Alter Gladius", 1]]),
    fr: globalCsv([[3263, "Cuirasse d'agresseur allagoise", 4], [100, "Glaive ancien", 1]]),
    ja: globalCsv([[3263, "アラガンストライカーキュイラス", 4], [100, "オールド・グラディウス", 1]]),
    zh: chineseCsv([[3263, "亚拉戈强袭胸甲", 4], [100, "旧式短剑", 1]]),
    tc: chineseCsv([[3263, "亞拉戈強襲胸甲", 4]]),
  };
  const required = [{ id: "3263", slot: "body", names: { en: "Allagan Cuirass of Striking", tc: "亞拉戈強襲胸甲" } }];
  const coverage = { en: 1, de: 1, fr: 1, ja: 1, zh: 1, tc: 0.5 };
  const snapshot = buildIntlItemSnapshot(csv, { coverage, requiredItems: required });
  assert.equal(snapshot.records.length, 2, "only equippable items enter the catalog");
  const cuirass = snapshot.records.find((record) => record.id === "3263");
  assert.equal(cuirass.slot, "body");
  assert.equal(cuirass.icon, 43191, "icons are stored as numeric IDs");
  assert.deepEqual(Object.keys(cuirass.names).sort(), ["de", "en", "fr", "ja", "tc", "zh"]);
  assert.equal(snapshot.records.find((record) => record.id === "100").names.tc, undefined, "a name missing upstream stays missing");

  assert.throws(() => buildIntlItemSnapshot(csv, { coverage: { ...coverage, tc: 0.9 }, requiredItems: required }), /tc 이름 수록률/u, "a language below its coverage floor fails the sync");
  assert.throws(() => buildIntlItemSnapshot(csv, { coverage, requiredItems: [{ id: "3263", slot: "body", names: { de: "Falsch" } }] }), /3263의 de 이름/u, "a changed regression name fails the sync");
  assert.throws(() => buildIntlItemSnapshot(csv, { coverage, requiredItems: required, previousManifest: { total: 10 } }), /비정상적으로 감소/u, "a shrinking catalog fails the sync");

  const korean = [{ id: "3263", slot: "body", names: { ko: "알라그 타격대 전투흉갑" }, itemLevel: 90 }];
  const intl = snapshot.records;
  const find = (query, language, slot = "") => searchMultilingualItems(korean, intl, query, language, slot);

  const byKorean = find("알라그 타격대", "ko", "body");
  assert.equal(byKorean[0].id, "3263");
  assert.equal(byKorean[0].names.ko, "알라그 타격대 전투흉갑", "Korean and multilingual names are joined by ID");
  assert.equal(byKorean[0].names.tc, "亞拉戈強襲胸甲");
  assert.equal(byKorean[0].meta.ko, "몸 · i90");
  assert.match(byKorean[0].iconUrl, /ui%2Ficon%2F043000%2F043191\.tex/u);

  assert.equal(find("kurass des schlagens", "de")[0]?.id, "3263", "German search ignores accents");
  assert.equal(find("cuirasse d agresseur", "fr")[0]?.id, "3263", "French search ignores punctuation");
  assert.equal(find("亞拉戈強襲", "tc")[0]?.id, "3263");
  assert.equal(find("Allagan Cuirass", "fr")[0]?.id, "3263", "a name in another language still matches");
  assert.equal(find("3263", "zh")[0]?.meta.zh, "身体 · i90", "ID search labels the slot in the requested language");
  assert.equal(find("gladius", "en", "body").length, 0, "the slot filter applies");
  assert.equal(normaliseItemSearchText("계승자의 두건"), "계승자의두건", "accent stripping keeps Hangul syllables intact");

  const ranked = searchMultilingualItems([], [
    { id: "1", slot: "head", icon: 1, names: { en: "Cap", fr: "Bonnet cap" } },
    { id: "2", slot: "head", icon: 1, names: { en: "Old bonnet", fr: "Cap" } },
  ], "cap", "fr", "head");
  assert.deepEqual(ranked.map((item) => item.id), ["2", "1"], "the requested language ranks first");

  console.log("PASS: multilingual item names build, validate and search across seven languages.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
