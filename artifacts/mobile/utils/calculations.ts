import type {
  SamplePlot,
  TreeEntry,
  InventoryStats,
  PlotStats,
  SpeciesStats,
} from "@/types";

const PI = Math.PI;

export function plotAreaM2(radiusM: number): number {
  return PI * radiusM * radiusM;
}

export function plotAreaHa(radiusM: number): number {
  return plotAreaM2(radiusM) / 10000;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sampleStdDev(values: number[], avg?: number): number {
  if (values.length < 2) return 0;
  const m = avg ?? mean(values);
  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) /
    (values.length - 1);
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
    const totalCount = entries.reduce((s, e) => s + e.count, 0);
    const damagedCount = entries.reduce((s, e) => s + e.damaged, 0);
    const deadCount = entries.reduce((s, e) => s + e.dead, 0);
    const liveCount = totalCount - deadCount;
    const areaM2 = plotAreaM2(plot.radiusM);
    const areaHa = areaM2 / 10000;

    return {
      plotId: plot.id,
      plotNumber: plot.number,
      radiusM: plot.radiusM,
      areaM2,
      totalCount,
      damagedCount,
      deadCount,
      liveCount,
      plantsPerHa: areaHa > 0 ? liveCount / areaHa : 0,
      damagedPerHa: areaHa > 0 ? damagedCount / areaHa : 0,
      deadPerHa: areaHa > 0 ? deadCount / areaHa : 0,
    };
  });

  const plantsPerHaValues = plotStats.map((p) => p.plantsPerHa);
  const damagedPerHaValues = plotStats.map((p) => p.damagedPerHa);
  const deadPerHaValues = plotStats.map((p) => p.deadPerHa);

  const meanPlantsPerHa = mean(plantsPerHaValues);
  const sdPlantsPerHa = sampleStdDev(plantsPerHaValues, meanPlantsPerHa);
  const n = plots.length;
  const ci95 = n > 1 ? 1.96 * (sdPlantsPerHa / Math.sqrt(n)) : 0;

  const totalTrees = plotStats.reduce((s, p) => s + p.totalCount, 0);
  const totalDamaged = plotStats.reduce((s, p) => s + p.damagedCount, 0);
  const totalDead = plotStats.reduce((s, p) => s + p.deadCount, 0);
  const totalLive = plotStats.reduce((s, p) => s + p.liveCount, 0);

  const meanDamagedPerHa = mean(damagedPerHaValues);
  const meanDeadPerHa = mean(deadPerHaValues);
  const meanPerPlot = mean(plotStats.map((p) => p.liveCount));

  const healthPercent =
    totalTrees > 0
      ? Math.round(((totalTrees - totalDamaged - totalDead) / totalTrees) * 100)
      : 100;

  const speciesMap: Record<
    string,
    { total: number; damaged: number; dead: number; perHaArr: number[] }
  > = {};
  for (const plot of plots) {
    const areaHa = plotAreaHa(plot.radiusM);
    const entries = entriesByPlot[plot.id] ?? [];
    for (const e of entries) {
      if (!speciesMap[e.species]) {
        speciesMap[e.species] = { total: 0, damaged: 0, dead: 0, perHaArr: [] };
      }
      speciesMap[e.species].total += e.count;
      speciesMap[e.species].damaged += e.damaged;
      speciesMap[e.species].dead += e.dead;
      if (areaHa > 0) {
        speciesMap[e.species].perHaArr.push(
          (e.count - e.dead) / areaHa
        );
      }
    }
  }

  const speciesStats: SpeciesStats[] = Object.entries(speciesMap).map(
    ([species, d]) => ({
      species,
      total: d.total,
      perHa: Math.round(mean(d.perHaArr)),
      damagedPerHa: Math.round(
        n > 0
          ? d.damaged /
            (plots.reduce((s, p) => s + plotAreaHa(p.radiusM), 0) || 1)
          : 0
      ),
      deadPerHa: Math.round(
        n > 0
          ? d.dead /
            (plots.reduce((s, p) => s + plotAreaHa(p.radiusM), 0) || 1)
          : 0
      ),
      avgPerPlot: mean(d.perHaArr),
    })
  );

  return {
    plotCount: n,
    totalTrees,
    totalDamaged,
    totalDead,
    totalLive,
    plotStats,
    meanPlantsPerHa,
    sdPlantsPerHa,
    ci95,
    damagedPerHa: meanDamagedPerHa,
    deadPerHa: meanDeadPerHa,
    meanPerPlot,
    healthPercent,
    speciesStats,
  };
}

export function fmt(value: number, decimals = 1): string {
  return value.toFixed(decimals);
}

export function fmtInt(value: number): string {
  return Math.round(value).toString();
}
