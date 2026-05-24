import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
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
    .map((plot) => {
      const entries = entriesByPlot[plot.id] ?? [];
      const totalCount = entries.reduce((s, e) => s + e.count, 0);
      const damagedCount = entries.reduce((s, e) => s + e.damaged, 0);
      const deadCount = entries.reduce((s, e) => s + e.dead, 0);
      const species = [...new Set(entries.map((e) => e.species))].join(", ");
      return `
        <tr>
          <td>${plot.number}</td>
          <td>${fmt(plot.radiusM, 2)} m</td>
          <td>${totalCount}</td>
          <td>${damagedCount}</td>
          <td>${deadCount}</td>
          <td>${species || "–"}</td>
          <td>${plot.note || "–"}</td>
        </tr>`;
    })
    .join("");

  const speciesRows = stats.speciesStats
    .sort((a, b) => b.total - a.total)
    .map(
      (s) => `
      <tr>
        <td>${s.species}</td>
        <td>${s.total}</td>
        <td>${fmtInt(s.perHa)}</td>
        <td>${fmt(s.avgPerPlot, 1)}</td>
      </tr>`
    )
    .join("");

  const ciLow = Math.max(0, Math.round(stats.meanPlantsPerHa - stats.ci95));
  const ciHigh = Math.round(stats.meanPlantsPerHa + stats.ci95);
  const damagePct =
    stats.totalTrees > 0
      ? fmt((stats.totalDamaged / stats.totalTrees) * 100, 1)
      : "0.0";

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 10pt; color: #1A1A1A; padding: 28px 32px; }
    h1 { font-size: 20pt; color: #2D6A4F; margin-bottom: 2px; }
    h2 { font-size: 13pt; color: #2D6A4F; margin: 24px 0 8px; border-bottom: 2px solid #2D6A4F; padding-bottom: 4px; }
    .meta-block { background: #F4F7F4; border: 1px solid #D4E6D5; border-radius: 6px; padding: 10px 14px; margin: 12px 0; display: flex; gap: 32px; flex-wrap: wrap; }
    .meta-item { display: flex; flex-direction: column; }
    .meta-label { font-size: 8pt; color: #6B8F71; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-value { font-size: 13pt; font-weight: bold; color: #2D6A4F; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin-bottom: 8px; }
    th { background: #2D6A4F; color: white; padding: 6px 8px; text-align: left; font-size: 9pt; }
    td { padding: 5px 8px; border-bottom: 1px solid #E8F0E9; vertical-align: top; }
    tr:nth-child(even) td { background: #F4F7F4; }
    .stat-table td:first-child { font-weight: 600; color: #333; width: 55%; }
    .stat-table td:last-child { text-align: right; font-weight: bold; color: #2D6A4F; }
    .note-block { background: #fffbf0; border-left: 3px solid #52B788; padding: 8px 12px; margin-bottom: 10px; font-size: 9.5pt; border-radius: 3px; }
    .footer { margin-top: 32px; font-size: 8pt; color: #6B8F71; text-align: center; border-top: 1px solid #D4E6D5; padding-top: 10px; }
    .health-bar { height: 10px; background: #E8F0E9; border-radius: 5px; overflow: hidden; margin-top: 4px; }
    .health-fill { height: 100%; background: #52B788; border-radius: 5px; }
  </style>
</head>
<body>
  <h1>Fältinventering: ${inventory.name}</h1>
  <p style="color:#6B8F71; font-size:9pt; margin-top:3px;">Datum: ${svDate()}</p>

  <div class="meta-block">
    <div class="meta-item">
      <span class="meta-label">Areal</span>
      <span class="meta-value">${inventory.areaHa} ha</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Antal provytor</span>
      <span class="meta-value">${stats.plotCount}/${inventory.targetPlots}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Beståndshälsa</span>
      <span class="meta-value">${stats.healthPercent}% frisk</span>
    </div>
  </div>

  ${inventory.note ? `<div class="note-block"><strong>Anteckning:</strong> ${inventory.note}</div>` : ""}

  <h2>Provytor</h2>
  <table>
    <thead>
      <tr>
        <th>Nr</th><th>Radie</th><th>Antal träd</th><th>Skadade</th><th>Döda</th><th>Arter</th><th>Anteckning</th>
      </tr>
    </thead>
    <tbody>${plotRows || '<tr><td colspan="7" style="color:#6B8F71;font-style:italic;">Inga provytor registrerade.</td></tr>'}</tbody>
  </table>

  <h2>Statistik</h2>
  <table class="stat-table">
    <tbody>
      <tr><td>Plantor/ha (exkl. döda)</td><td>${fmtInt(stats.meanPlantsPerHa)}</td></tr>
      <tr><td>Skadade/ha</td><td>${fmtInt(stats.damagedPerHa)} (${damagePct}% av beståndet)</td></tr>
      <tr><td>Döda plantor/ha</td><td>${fmtInt(stats.deadPerHa)} (totalt ${stats.totalDead} st)</td></tr>
      <tr><td>Medel plantor/provyta</td><td>${fmt(stats.meanPerPlot, 1)}</td></tr>
      <tr><td>Standardavvikelse (s)</td><td>${fmt(stats.sdPlantsPerHa, 2)}</td></tr>
      <tr><td>95% Konfidensintervall</td><td>${fmtInt(stats.meanPlantsPerHa)} ±${fmtInt(stats.ci95)} (${ciLow}–${ciHigh} /ha)</td></tr>
    </tbody>
  </table>

  <h2>Arter</h2>
  <table>
    <thead>
      <tr><th>Art</th><th>Totalt</th><th>St/ha</th><th>Medelyta</th></tr>
    </thead>
    <tbody>${speciesRows || '<tr><td colspan="4" style="color:#6B8F71;font-style:italic;">Inga trädarter registrerade.</td></tr>'}</tbody>
  </table>

  <div class="footer">
    PlantInventering — Genererad ${svDateTime()}
    &nbsp;|&nbsp; Fil: PlantInventering_${inventory.name.replace(/\s+/g, "_")}_${svDate().replace(/-/g, "")}.pdf
  </div>
</body>
</html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });

  if (Platform.OS === "web") {
    const link = document.createElement("a");
    link.href = uri;
    link.download = `PlantInventering_${inventory.name.replace(/\s+/g, "_")}_${svDate().replace(/-/g, "")}.pdf`;
    link.click();
    return;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: `Exportera: ${inventory.name}`,
      UTI: "com.adobe.pdf",
    });
  }
}
