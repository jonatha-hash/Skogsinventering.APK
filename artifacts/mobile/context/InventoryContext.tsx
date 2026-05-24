import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { InventoryObject, SamplePlot, TreeEntry } from "@/types";

const KEYS = {
  inventories: "@pi_inventories_v2",
  plots: "@pi_plots_v2",
  entries: "@pi_entries_v2",
};

function genId(): string {
  return Date.now().toString() + Math.random().toString(36).substring(2, 9);
}

interface InventoryContextType {
  inventories: InventoryObject[];
  plots: SamplePlot[];
  entries: TreeEntry[];
  loading: boolean;
  addInventory: (data: Omit<InventoryObject, "id" | "createdAt">) => Promise<InventoryObject>;
  updateInventory: (id: string, data: Partial<Omit<InventoryObject, "id" | "createdAt">>) => Promise<void>;
  deleteInventory: (id: string) => Promise<void>;
  addPlot: (data: Omit<SamplePlot, "id" | "createdAt">) => Promise<SamplePlot>;
  updatePlot: (id: string, data: Partial<Omit<SamplePlot, "id" | "createdAt">>) => Promise<void>;
  deletePlot: (id: string) => Promise<void>;
  addEntry: (data: Omit<TreeEntry, "id" | "createdAt">) => Promise<TreeEntry>;
  updateEntry: (id: string, data: Partial<Omit<TreeEntry, "id" | "createdAt">>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  copyLastPlot: (inventoryId: string) => Promise<SamplePlot | null>;
  getPlotsForInventory: (inventoryId: string) => SamplePlot[];
  getEntriesForPlot: (plotId: string) => TreeEntry[];
  getAllEntriesForInventory: (inventoryId: string) => TreeEntry[];
}

const InventoryContext = createContext<InventoryContextType | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [inventories, setInventories] = useState<InventoryObject[]>([]);
  const [plots, setPlots] = useState<SamplePlot[]>([]);
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [invRaw, plotRaw, entryRaw] = await Promise.all([
          AsyncStorage.getItem(KEYS.inventories),
          AsyncStorage.getItem(KEYS.plots),
          AsyncStorage.getItem(KEYS.entries),
        ]);
        if (invRaw) setInventories(JSON.parse(invRaw));
        if (plotRaw) setPlots(JSON.parse(plotRaw));
        if (entryRaw) setEntries(JSON.parse(entryRaw));
      } catch (_) {}
      setLoading(false);
    }
    load();
  }, []);

  const saveInventories = useCallback(async (data: InventoryObject[]) => {
    setInventories(data);
    await AsyncStorage.setItem(KEYS.inventories, JSON.stringify(data));
  }, []);

  const savePlots = useCallback(async (data: SamplePlot[]) => {
    setPlots(data);
    await AsyncStorage.setItem(KEYS.plots, JSON.stringify(data));
  }, []);

  const saveEntries = useCallback(async (data: TreeEntry[]) => {
    setEntries(data);
    await AsyncStorage.setItem(KEYS.entries, JSON.stringify(data));
  }, []);

  const addInventory = useCallback(
    async (data: Omit<InventoryObject, "id" | "createdAt">) => {
      const item: InventoryObject = { ...data, id: genId(), createdAt: new Date().toISOString() };
      await saveInventories([...inventories, item]);
      return item;
    },
    [inventories, saveInventories]
  );

  const updateInventory = useCallback(
    async (id: string, data: Partial<Omit<InventoryObject, "id" | "createdAt">>) => {
      await saveInventories(inventories.map((i) => (i.id === id ? { ...i, ...data } : i)));
    },
    [inventories, saveInventories]
  );

  const deleteInventory = useCallback(
    async (id: string) => {
      const relatedPlotIds = plots.filter((p) => p.inventoryId === id).map((p) => p.id);
      const newEntries = entries.filter((e) => !relatedPlotIds.includes(e.plotId));
      const newPlots = plots.filter((p) => p.inventoryId !== id);
      const newInv = inventories.filter((i) => i.id !== id);
      setEntries(newEntries);
      setPlots(newPlots);
      setInventories(newInv);
      await Promise.all([
        AsyncStorage.setItem(KEYS.entries, JSON.stringify(newEntries)),
        AsyncStorage.setItem(KEYS.plots, JSON.stringify(newPlots)),
        AsyncStorage.setItem(KEYS.inventories, JSON.stringify(newInv)),
      ]);
    },
    [inventories, plots, entries, saveInventories, savePlots, saveEntries]
  );

  const addPlot = useCallback(
    async (data: Omit<SamplePlot, "id" | "createdAt">) => {
      const item: SamplePlot = { ...data, id: genId(), createdAt: new Date().toISOString() };
      await savePlots([...plots, item]);
      return item;
    },
    [plots, savePlots]
  );

  const updatePlot = useCallback(
    async (id: string, data: Partial<Omit<SamplePlot, "id" | "createdAt">>) => {
      await savePlots(plots.map((p) => (p.id === id ? { ...p, ...data } : p)));
    },
    [plots, savePlots]
  );

  const deletePlot = useCallback(
    async (id: string) => {
      const newEntries = entries.filter((e) => e.plotId !== id);
      const newPlots = plots.filter((p) => p.id !== id);
      setEntries(newEntries);
      setPlots(newPlots);
      await Promise.all([
        AsyncStorage.setItem(KEYS.entries, JSON.stringify(newEntries)),
        AsyncStorage.setItem(KEYS.plots, JSON.stringify(newPlots)),
      ]);
    },
    [plots, entries, savePlots, saveEntries]
  );

  const addEntry = useCallback(
    async (data: Omit<TreeEntry, "id" | "createdAt">) => {
      const item: TreeEntry = { ...data, id: genId(), createdAt: new Date().toISOString() };
      await saveEntries([...entries, item]);
      return item;
    },
    [entries, saveEntries]
  );

  const updateEntry = useCallback(
    async (id: string, data: Partial<Omit<TreeEntry, "id" | "createdAt">>) => {
      await saveEntries(entries.map((e) => (e.id === id ? { ...e, ...data } : e)));
    },
    [entries, saveEntries]
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      await saveEntries(entries.filter((e) => e.id !== id));
    },
    [entries, saveEntries]
  );

  const copyLastPlot = useCallback(
    async (inventoryId: string) => {
      const invPlots = plots
        .filter((p) => p.inventoryId === inventoryId)
        .sort((a, b) => b.number - a.number);
      if (invPlots.length === 0) return null;
      const lastPlot = invPlots[0];
      const lastEntries = entries.filter((e) => e.plotId === lastPlot.id);
      const newNumber = lastPlot.number + 1;
      const newPlot: SamplePlot = {
        id: genId(),
        inventoryId,
        number: newNumber,
        radiusM: lastPlot.radiusM,
        note: "",
        createdAt: new Date().toISOString(),
      };
      const newEntries: TreeEntry[] = lastEntries.map((e) => ({
        ...e,
        id: genId(),
        plotId: newPlot.id,
        createdAt: new Date().toISOString(),
      }));
      const updatedPlots = [...plots, newPlot];
      const updatedEntries = [...entries, ...newEntries];
      setPlots(updatedPlots);
      setEntries(updatedEntries);
      await Promise.all([
        AsyncStorage.setItem(KEYS.plots, JSON.stringify(updatedPlots)),
        AsyncStorage.setItem(KEYS.entries, JSON.stringify(updatedEntries)),
      ]);
      return newPlot;
    },
    [plots, entries]
  );

  const getPlotsForInventory = useCallback(
    (inventoryId: string) =>
      plots.filter((p) => p.inventoryId === inventoryId).sort((a, b) => a.number - b.number),
    [plots]
  );

  const getEntriesForPlot = useCallback(
    (plotId: string) => entries.filter((e) => e.plotId === plotId),
    [entries]
  );

  const getAllEntriesForInventory = useCallback(
    (inventoryId: string) => {
      const plotIds = plots.filter((p) => p.inventoryId === inventoryId).map((p) => p.id);
      return entries.filter((e) => plotIds.includes(e.plotId));
    },
    [plots, entries]
  );

  return (
    <InventoryContext.Provider
      value={{
        inventories, plots, entries, loading,
        addInventory, updateInventory, deleteInventory,
        addPlot, updatePlot, deletePlot,
        addEntry, updateEntry, deleteEntry,
        copyLastPlot,
        getPlotsForInventory, getEntriesForPlot, getAllEntriesForInventory,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used inside InventoryProvider");
  return ctx;
}
