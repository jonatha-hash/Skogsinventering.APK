import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import type { InventoryObject, SamplePlot, TreeEntry, InventoryStats } from "@/types";
import { fmt } from "./calculations";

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
    .map((plot) => {
      const entries = entriesByPlot[plot.id] ?? [];
      const treeRows = entries
        .map(
          (e) => `
          <tr>
            <td>${e.species || "–"}</td>
            <td>${e.heightCm > 0 ? e.heightCm + " cm" : "–"}</td>
            <td class="${e.damaged ? "damaged" : "ok"}">${e.damaged ? "Yes" : "No"}</td>
            <td>${e.notes || "–"}</td>
          </tr>`
        )
        .join("");

      const ps = stats.plotStats.find((p) => p.plotId === plot.id);

      return `
        <div class="plot-section">
          <h3>Sample Plot: ${plot.name}</h3>
          <p class="meta">Area: ${plot.areaM2} m² &nbsp;|&nbsp; Trees: ${ps?.treeCount ?? 0} &nbsp;|&nbsp; Damaged: ${ps?.damagedCount ?? 0}</p>
          <p class="meta">Plants/ha: <strong>${fmt(ps?.plantsPerHa ?? 0)}</strong> &nbsp;|&nbsp; Damaged/ha: <strong>${fmt(ps?.damagedPerHa ?? 0)}</strong></p>
          ${
            entries.length > 0
              ? `<table>
                  <thead>
                    <tr><th>Species</th><th>Height</th><th>Damaged</th><th>Notes</th></tr>
                  </thead>
                  <tbody>${treeRows}</tbody>
                </table>`
              : `<p class="empty">No tree entries recorded.</p>`
          }
        </div>`;
    })
    .join("");

  const ciLow = stats.meanPlantsPerHa - stats.ci95;
  const ciHigh = stats.meanPlantsPerHa + stats.ci95;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 11pt; color: #1A2E1E; padding: 32px; }
    h1 { font-size: 22pt; color: #2D6A4F; margin-bottom: 4px; }
    h2 { font-size: 14pt; color: #2D6A4F; margin-top: 28px; margin-bottom: 10px; border-bottom: 2px solid #2D6A4F; padding-bottom: 4px; }
    h3 { font-size: 12pt; color: #2D6A4F; margin-bottom: 6px; }
    .header-meta { color: #6B8F71; font-size: 10pt; margin-bottom: 6px; }
    .comments { background: #F4F7F4; border-left: 3px solid #52B788; padding: 8px 12px; margin-top: 8px; font-size: 10pt; border-radius: 3px; }
    .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
    .stat-box { background: #F4F7F4; border: 1px solid #D4E6D5; border-radius: 6px; padding: 12px; }
    .stat-label { font-size: 9pt; color: #6B8F71; text-transform: uppercase; letter-spacing: 0.5px; }
    .stat-value { font-size: 16pt; font-weight: bold; color: #2D6A4F; margin-top: 2px; }
    .stat-sub { font-size: 9pt; color: #6B8F71; margin-top: 2px; }
    .plot-section { margin-top: 24px; page-break-inside: avoid; }
    .meta { font-size: 10pt; color: #6B8F71; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10pt; }
    th { background: #2D6A4F; color: white; padding: 6px 10px; text-align: left; }
    td { padding: 5px 10px; border-bottom: 1px solid #E8F0E9; }
    tr:nth-child(even) td { background: #F4F7F4; }
    .damaged { color: #C53030; font-weight: bold; }
    .ok { color: #2D6A4F; }
    .empty { color: #6B8F71; font-style: italic; padding: 8px 0; }
    .footer { margin-top: 40px; font-size: 9pt; color: #6B8F71; text-align: center; border-top: 1px solid #D4E6D5; padding-top: 10px; }
    .generated { font-size: 9pt; color: #6B8F71; margin-top: 4px; }
  </style>
</head>
<body>
  <h1>${inventory.name}</h1>
  <p class="header-meta">Area: ${inventory.hectares} hectares &nbsp;|&nbsp; Plots: ${stats.plotCount} &nbsp;|&nbsp; Total Trees: ${stats.totalTrees}</p>
  <p class="generated">Generated: ${new Date().toLocaleDateString("sv-SE")} ${new Date().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}</p>
  ${inventory.comments ? `<div class="comments">${inventory.comments}</div>` : ""}

  <h2>Summary Statistics</h2>
  <div class="stats-grid">
    <div class="stat-box">
      <div class="stat-label">Mean Plants / ha</div>
      <div class="stat-value">${fmt(stats.meanPlantsPerHa, 1)}</div>
      <div class="stat-sub">SD: ${fmt(stats.sdPlantsPerHa, 1)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">95% Confidence Interval</div>
      <div class="stat-value">${fmt(ciLow, 1)} – ${fmt(ciHigh, 1)}</div>
      <div class="stat-sub">±${fmt(stats.ci95, 1)} plants/ha</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">Mean Damaged / ha</div>
      <div class="stat-value">${fmt(stats.meanDamagedPerHa, 1)}</div>
      <div class="stat-sub">SD: ${fmt(stats.sdDamagedPerHa, 1)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-label">Total Damaged Trees</div>
      <div class="stat-value">${stats.totalDamaged}</div>
      <div class="stat-sub">of ${stats.totalTrees} total (${stats.totalTrees > 0 ? fmt((stats.totalDamaged / stats.totalTrees) * 100, 1) : "0.0"}%)</div>
    </div>
  </div>

  <h2>Sample Plots</h2>
  ${plotRows.length > 0 ? plotRows : "<p class='empty'>No sample plots recorded.</p>"}

  <div class="footer">PlantInventering — Regeneration Inventory Report</div>
</body>
</html>`;

  const { uri } = await Print.printToFileAsync({ html, base64: false });

  if (Platform.OS === "web") {
    const link = document.createElement("a");
    link.href = uri;
    link.download = `${inventory.name.replace(/\s+/g, "_")}_rapport.pdf`;
    link.click();
    return;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: `Export: ${inventory.name}`,
      UTI: "com.adobe.pdf",
    });
  }
}
