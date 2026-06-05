import { Platform } from "react-native";
import type { InventoryObject, SamplePlot, TreeEntry, InventoryStats } from "@/types";
import { fmt, fmtInt, plotAreaM2 } from "./calculations";

function svDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function svDateTime(): string {
  const d = new Date();
  return `${svDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export async function exportInventoryPDF(
  inventory: InventoryObject,
  plots: SamplePlot[],
  allEntries: TreeEntry[],
  stats: InventoryStats
): Promise<void> {
  const entriesByPlot: Record<string, TreeEntry[]> = {};
  for (const e of allEntries) {
    if (!entriesByPlot[e.plotId]) entriesByPlot[e.plotId] = [];
    entriesByPlot[e.plotId].push(e);
  }

  const plotRows = plots
    .sort((a, b) => a.number - b.number)
    .map((p) => {
      const entries = entriesByPlot[p.id] ?? [];
      const live = entries.reduce((s, e) => s + e.count, 0);
      const damaged = entries.reduce((s, e) => s + e.damaged, 0);
      const dead = entries.reduce((s, e) => s + e.dead, 0);
      const areaM2 = plotAreaM2(p.radiusM);
      const areaHa = areaM2 / 10000;
      const perHa = areaHa > 0 ? Math.round((live + damaged) / areaHa) : 0;
      return `<tr>
        <td>${p.number}</td>
        <td>${fmt(p.radiusM, 2)}</td>
        <td>${fmt(areaM2, 1)}</td>
        <td>${live}</td>
        <td>${damaged}</td>
        <td>${dead}</td>
        <td>${perHa}</td>
        <td>${p.note || ""}</td>
      </tr>`;
    })
    .join("");

  const speciesRows = stats.speciesStats
    .sort((a, b) => b.total - a.total)
    .map((s) => `<tr>
      <td>${s.species}</td>
      <td>${s.total}</td>
      <td>${s.perHa}</td>
      <td>${s.damagedPerHa}</td>
      <td>${s.deadPerHa}</td>
    </tr>`)
    .join("");

  const objectNote = inventory.note ? inventory.note : "–";

  const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="UTF-8"/>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #1A2E1E; padding: 20px; }
  h1 { font-size: 20px; color: #2D6A4F; margin-bottom: 4px; }
  h2 { font-size: 14px; color: #2D6A4F; margin-top: 20px; margin-bottom: 6px; }
  .meta { color: #6B8F71; font-size: 11px; margin-bottom: 8px; }
  .object-note { font-size: 12px; color: #1A2E1E; margin-bottom: 16px; }
  .object-note strong { color: #2D6A4F; }
  .summary { display: flex; gap: 24px; margin-bottom: 16px; padding: 12px; background: #E8F0E9; border-radius: 6px; }
  .stat { display: flex; flex-direction: column; }
  .stat-label { font-size: 10px; color: #6B8F71; text-transform: uppercase; }
  .stat-value { font-size: 18px; font-weight: bold; color: #2D6A4F; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; table-layout: fixed; }
  th { background: #2D6A4F; color: #fff; padding: 6px 8px; text-align: left; font-size: 11px; word-wrap: break-word; overflow-wrap: break-word; }
  td { padding: 5px 8px; border-bottom: 1px solid #D4E6D5; font-size: 11px; word-wrap: break-word; overflow-wrap: break-word; white-space: pre-wrap; }
  tr:nth-child(even) td { background: #F4F7F4; }
  p, .meta, .object-note { word-wrap: break-word; overflow-wrap: break-word; white-space: pre-wrap; }
</style>
</head>
<body>
  <h1>${inventory.name}</h1>
  <p class="meta">Exportdatum: ${svDateTime()} &nbsp;|&nbsp; Areal: ${inventory.areaHa} ha &nbsp;|&nbsp; Antal provytor: ${stats.plotCount}</p>
  <p class="object-note"><strong>Anteckning objekt:</strong> ${objectNote}</p>

  <div class="summary">
    <div class="stat"><span class="stat-label">Medel träd/ha</span><span class="stat-value">${fmtInt(stats.meanPlantsPerHa)}</span></div>
    <div class="stat"><span class="stat-label">95% KI ±</span><span class="stat-value">${fmtInt(stats.ci95)}</span></div>
    <div class="stat"><span class="stat-label">Skadade/ha</span><span class="stat-value">${fmtInt(stats.damagedPerHa)}</span></div>
    <div class="stat"><span class="stat-label">Döda/ha</span><span class="stat-value">${fmtInt(stats.deadPerHa)}</span></div>
    <div class="stat"><span class="stat-label">Hälsa</span><span class="stat-value">${stats.healthPercent}%</span></div>
  </div>

  <h2>Provytor</h2>
  <table>
    <thead><tr><th>Nr</th><th>Radie (m)</th><th>Yta (m²)</th><th>Levande</th><th>Skadade</th><th>Döda</th><th>St/ha</th><th>Anteckning</th></tr></thead>
    <tbody>${plotRows}</tbody>
  </table>

  <h2>Artsfördelning</h2>
  <table>
    <thead><tr><th>Art</th><th>Totalt</th><th>St/ha</th><th>Skad/ha</th><th>Döda/ha</th></tr></thead>
    <tbody>${speciesRows}</tbody>
  </table>
</body>
</html>`;

  if (Platform.OS === "web") {
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      w.print();
    }
    return;
  }

  try {
    const Print = await import("expo-print");
    const Sharing = await import("expo-sharing");
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `Inventering – ${inventory.name}`,
        UTI: "com.adobe.pdf",
      });
    }
  } catch (err) {
    throw err;
  }
}
