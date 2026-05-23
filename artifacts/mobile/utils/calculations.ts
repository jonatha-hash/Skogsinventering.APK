import type { SamplePlot, TreeEntry, InventoryStats, PlotStats } from "@/types";

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[], avg?: number): number {
  if (values.length < 2) return 0;
  const m = avg ?? mean(values);
  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function calculateInventoryStats(
  plots: SamplePlot[],
  allEntries: TreeEntry[]
): InventoryStats {
  const entriesByPlot: Record<string, TreeEntry[]> = {};
  for (const e of allEntries) {
    if (!entriesByPlot[e.plotId]) entriesByPlot[e.plotId] = [];
    entriesByPlot[e.plotId].push(e);
  }

  const plotStats: PlotStats[] = plots.map((plot) => {
    const entries = entriesByPlot[plot.id] ?? [];
    const treeCount = entries.length;
    const damagedCount = entries.filter((e) => e.damaged).length;
    const plantsPerHa = plot.areaM2 > 0 ? treeCount * (10000 / plot.areaM2) : 0;
    const damagedPerHa =
      plot.areaM2 > 0 ? damagedCount * (10000 / plot.areaM2) : 0;
    return {
      plotId: plot.id,
      plotName: plot.name,
      treeCount,
      damagedCount,
      plantsPerHa,
      damagedPerHa,
    };
  });

  const plantsPerHaValues = plotStats.map((p) => p.plantsPerHa);
  const damagedPerHaValues = plotStats.map((p) => p.damagedPerHa);

  const meanPlantsPerHa = mean(plantsPerHaValues);
  const sdPlantsPerHa = stdDev(plantsPerHaValues, meanPlantsPerHa);
  const meanDamagedPerHa = mean(damagedPerHaValues);
  const sdDamagedPerHa = stdDev(damagedPerHaValues, meanDamagedPerHa);
  const n = plots.length;
  const ci95 = n > 1 ? 1.96 * (sdPlantsPerHa / Math.sqrt(n)) : 0;

  return {
    plotCount: n,
    totalTrees: plotStats.reduce((s, p) => s + p.treeCount, 0),
    totalDamaged: plotStats.reduce((s, p) => s + p.damagedCount, 0),
    plotStats,
    meanPlantsPerHa,
    sdPlantsPerHa,
    ci95,
    meanDamagedPerHa,
    sdDamagedPerHa,
  };
}

export function fmt(value: number, decimals = 1): string {
  return value.toFixed(decimals);
}
