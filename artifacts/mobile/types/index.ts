export interface InventoryObject {
  id: string;
  name: string;
  areaHa: number;
  targetPlots: number;
  standardRadiusM: number;
  note: string;
  createdAt: string;
}

export interface SamplePlot {
  id: string;
  inventoryId: string;
  number: number;
  radiusM: number;
  note: string;
  createdAt: string;
}

export interface TreeEntry {
  id: string;
  plotId: string;
  species: string;
  count: number;
  damaged: number;
  dead: number;
  note: string;
  createdAt: string;
}

export const SPECIES_LIST = [
  "Tall",
  "Gran",
  "Björk",
  "Ek",
  "Fågelbär",
  "Asp",
  "Al",
  "Lärk",
  "Bok",
];

export interface PlotStats {
  plotId: string;
  plotNumber: number;
  radiusM: number;
  areaM2: number;
  totalCount: number;
  damagedCount: number;
  deadCount: number;
  liveCount: number;
  plantsPerHa: number;
  damagedPerHa: number;
  deadPerHa: number;
}

export interface SpeciesStats {
  species: string;
  total: number;
  perHa: number;
  damagedPerHa: number;
  deadPerHa: number;
  avgPerPlot: number;
}

export interface InventoryStats {
  plotCount: number;
  totalTrees: number;
  totalDamaged: number;
  totalDead: number;
  totalLive: number;
  plotStats: PlotStats[];
  meanPlantsPerHa: number;
  sdPlantsPerHa: number;
  ci95: number;
  damagedPerHa: number;
  deadPerHa: number;
  meanPerPlot: number;
  healthPercent: number;
  speciesStats: SpeciesStats[];
}
