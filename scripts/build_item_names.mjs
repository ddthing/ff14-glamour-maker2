import { syncIntlItemSnapshot } from "./item-names-sync.mjs";

const result = await syncIntlItemSnapshot();
console.log(`${result.changed ? "Updated" : "Unchanged"} ${result.records} multilingual item records`);
console.log("Named per language: " + JSON.stringify(result.named));
console.log("Sources: " + result.sources.map((source) => `${source.id}@${source.sourceRevision.slice(0, 7)}`).join(", "));
