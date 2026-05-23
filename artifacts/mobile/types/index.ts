export interface InventoryObject {
  id: string;
  name: string;
  hectares: number;
  comments: string;
  createdAt: string;
}

export interface SamplePlot {
  id: string;
  inventoryId: string;
  name: string;
  areaM2: number;
  createdAt: string;
}

export interface TreeEntry {
  id: string;
  plotId: string;
  species: string;
  heightCm: number;
  damaged: boolean;
  notes: string;
  createdAt: string;
}

export interface PlotStats {
  plotId: string;
  plotName: string;
  treeCount: number;
  damagedCount: number;
  plantsPerHa: number;
  damagedPerHa: number;
}

export interface InventoryStats {
  plotCount: number;
  totalTrees: number;
  totalDamaged: number;
  plotStats: PlotStats[];
  meanPlantsPerHa: number;
  sdPlantsPerHa: number;
  ci95: number;
  meanDamagedPerHa: number;
  sdDamagedPerHa: number;
}
