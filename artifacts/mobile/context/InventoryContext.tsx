import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { InventoryObject, SamplePlot, TreeEntry } from "@/types";

const KEYS = {
  inventories: "@pi_inventories",
  plots: "@pi_plots",
  entries: "@pi_entries",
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

  const addInventory = useCallback(async (data: Omit<InventoryObject, "id" | "createdAt">) => {
    const item: InventoryObject = { ...data, id: genId(), createdAt: new Date().toISOString() };
    await saveInventories([...inventories, item]);
    return item;
  }, [inventories, saveInventories]);

  const updateInventory = useCallback(async (id: string, data: Partial<Omit<InventoryObject, "id" | "createdAt">>) => {
    await saveInventories(inventories.map((i) => (i.id === id ? { ...i, ...data } : i)));
  }, [inventories, saveInventories]);

  const deleteInventory = useCallback(async (id: string) => {
    const relatedPlotIds = plots.filter((p) => p.inventoryId === id).map((p) => p.id);
    await saveEntries(entries.filter((e) => !relatedPlotIds.includes(e.plotId)));
    await savePlots(plots.filter((p) => p.inventoryId !== id));
    await saveInventories(inventories.filter((i) => i.id !== id));
  }, [inventories, plots, entries, saveInventories, savePlots, saveEntries]);

  const addPlot = useCallback(async (data: Omit<SamplePlot, "id" | "createdAt">) => {
    const item: SamplePlot = { ...data, id: genId(), createdAt: new Date().toISOString() };
    await savePlots([...plots, item]);
    return item;
  }, [plots, savePlots]);

  const updatePlot = useCallback(async (id: string, data: Partial<Omit<SamplePlot, "id" | "createdAt">>) => {
    await savePlots(plots.map((p) => (p.id === id ? { ...p, ...data } : p)));
  }, [plots, savePlots]);

  const deletePlot = useCallback(async (id: string) => {
    await saveEntries(entries.filter((e) => e.plotId !== id));
    await savePlots(plots.filter((p) => p.id !== id));
  }, [plots, entries, savePlots, saveEntries]);

  const addEntry = useCallback(async (data: Omit<TreeEntry, "id" | "createdAt">) => {
    const item: TreeEntry = { ...data, id: genId(), createdAt: new Date().toISOString() };
    await saveEntries([...entries, item]);
    return item;
  }, [entries, saveEntries]);

  const updateEntry = useCallback(async (id: string, data: Partial<Omit<TreeEntry, "id" | "createdAt">>) => {
    await saveEntries(entries.map((e) => (e.id === id ? { ...e, ...data } : e)));
  }, [entries, saveEntries]);

  const deleteEntry = useCallback(async (id: string) => {
    await saveEntries(entries.filter((e) => e.id !== id));
  }, [entries, saveEntries]);

  const getPlotsForInventory = useCallback((inventoryId: string) =>
    plots.filter((p) => p.inventoryId === inventoryId), [plots]);

  const getEntriesForPlot = useCallback((plotId: string) =>
    entries.filter((e) => e.plotId === plotId), [entries]);

  const getAllEntriesForInventory = useCallback((inventoryId: string) => {
    const plotIds = plots.filter((p) => p.inventoryId === inventoryId).map((p) => p.id);
    return entries.filter((e) => plotIds.includes(e.plotId));
  }, [plots, entries]);

  return (
    <InventoryContext.Provider
      value={{
        inventories, plots, entries, loading,
        addInventory, updateInventory, deleteInventory,
        addPlot, updatePlot, deletePlot,
        addEntry, updateEntry, deleteEntry,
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
