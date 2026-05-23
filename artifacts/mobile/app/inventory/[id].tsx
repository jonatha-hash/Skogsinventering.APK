import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useInventory } from "@/context/InventoryContext";
import { useColors } from "@/hooks/useColors";
import type { SamplePlot } from "@/types";
import { calculateInventoryStats, fmt } from "@/utils/calculations";
import { exportInventoryPDF } from "@/utils/pdf";

function StatBox({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  const colors = useColors();
  return (
    <View style={[sStyles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[sStyles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[sStyles.statValue, { color: accent ? colors.accent : colors.primary }]}>{value}</Text>
      {sub ? <Text style={[sStyles.statSub, { color: colors.mutedForeground }]}>{sub}</Text> : null}
    </View>
  );
}

const sStyles = StyleSheet.create({
  statBox: { flex: 1, borderRadius: 12, padding: 14, borderWidth: 1, minWidth: 140 },
  statLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5 },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold", marginTop: 4 },
  statSub: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
});

interface PlotFormState {
  name: string;
  areaM2: string;
}
const DEFAULT_PLOT_FORM: PlotFormState = { name: "", areaM2: "" };

export default function InventoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const {
    inventories,
    getPlotsForInventory,
    getAllEntriesForInventory,
    addPlot,
    updatePlot,
    deletePlot,
  } = useInventory();

  const inventory = inventories.find((i) => i.id === id);
  const plots = getPlotsForInventory(id ?? "");
  const allEntries = getAllEntriesForInventory(id ?? "");

  const [showModal, setShowModal] = useState(false);
  const [editingPlotId, setEditingPlotId] = useState<string | null>(null);
  const [form, setForm] = useState<PlotFormState>(DEFAULT_PLOT_FORM);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: inventory?.name ?? "Inventory",
      headerRight: () => (
        <TouchableOpacity
          onPress={handleExport}
          style={{ marginRight: Platform.OS === "ios" ? 0 : 8 }}
          hitSlop={8}
        >
          <Feather name="share" size={20} color={colors.primary} />
        </TouchableOpacity>
      ),
    });
  }, [inventory, plots, allEntries, colors.primary]);

  if (!inventory) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Inventory not found.</Text>
      </View>
    );
  }

  const stats = calculateInventoryStats(plots, allEntries);
  const ciLow = fmt(Math.max(0, stats.meanPlantsPerHa - stats.ci95), 1);
  const ciHigh = fmt(stats.meanPlantsPerHa + stats.ci95, 1);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportInventoryPDF(inventory, plots, allEntries, stats);
    } catch (e) {
      Alert.alert("Export failed", "Could not generate PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const openAddPlot = () => {
    setEditingPlotId(null);
    setForm(DEFAULT_PLOT_FORM);
    setShowModal(true);
  };

  const openEditPlot = (plot: SamplePlot) => {
    setEditingPlotId(plot.id);
    setForm({ name: plot.name, areaM2: String(plot.areaM2) });
    setShowModal(true);
  };

  const handleSavePlot = async () => {
    if (!form.name.trim()) return;
    const areaM2 = parseFloat(form.areaM2) || 0;
    setSaving(true);
    try {
      if (editingPlotId) {
        await updatePlot(editingPlotId, { name: form.name.trim(), areaM2 });
      } else {
        await addPlot({ inventoryId: id!, name: form.name.trim(), areaM2 });
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setSaving(false);
      setShowModal(false);
    }
  };

  const handleDeletePlot = (plot: SamplePlot) => {
    Alert.alert("Delete Plot", `Delete "${plot.name}" and all its tree entries?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deletePlot(plot.id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={plots}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: bottomPad + 80 }}
        scrollEnabled={plots.length > 0}
        ListHeaderComponent={
          <View>
            {/* Info card */}
            <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.infoRow}>
                <Feather name="map" size={15} color={colors.primary} />
                <Text style={[styles.infoText, { color: colors.foreground }]}>{inventory.hectares} hectares</Text>
              </View>
              {inventory.comments ? (
                <View style={[styles.infoRow, { marginTop: 6 }]}>
                  <Feather name="file-text" size={15} color={colors.primary} />
                  <Text style={[styles.infoText, { color: colors.mutedForeground }]}>{inventory.comments}</Text>
                </View>
              ) : null}
            </View>

            {/* Stats */}
            {plots.length > 0 && (
              <View style={styles.statsSection}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Statistics</Text>
                <View style={styles.statsRow}>
                  <StatBox label="Mean Plants/ha" value={fmt(stats.meanPlantsPerHa, 1)} sub={`SD: ${fmt(stats.sdPlantsPerHa, 1)}`} />
                  <StatBox label="95% CI" value={`${ciLow}–${ciHigh}`} sub={`±${fmt(stats.ci95, 1)}`} accent />
                </View>
                <View style={[styles.statsRow, { marginTop: 10 }]}>
                  <StatBox label="Mean Damaged/ha" value={fmt(stats.meanDamagedPerHa, 1)} sub={`SD: ${fmt(stats.sdDamagedPerHa, 1)}`} />
                  <StatBox
                    label="Total Damaged"
                    value={`${stats.totalDamaged}/${stats.totalTrees}`}
                    sub={stats.totalTrees > 0 ? `${fmt((stats.totalDamaged / stats.totalTrees) * 100, 1)}%` : "0%"}
                  />
                </View>

                {/* Per-plot breakdown */}
                <Text style={[styles.subSectionTitle, { color: colors.mutedForeground }]}>Per plot</Text>
                {stats.plotStats.map((ps) => (
                  <View key={ps.plotId} style={[styles.plotStatRow, { borderBottomColor: colors.border }]}>
                    <Text style={[styles.plotStatName, { color: colors.foreground }]} numberOfLines={1}>{ps.plotName}</Text>
                    <Text style={[styles.plotStatVal, { color: colors.mutedForeground }]}>
                      {fmt(ps.plantsPerHa, 0)}/ha &nbsp;·&nbsp; {ps.damagedCount} dmg
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Plots header */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Sample Plots ({plots.length})
              </Text>
              <TouchableOpacity
                style={[styles.addPlotBtn, { backgroundColor: colors.primary }]}
                onPress={openAddPlot}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={16} color="#fff" />
                <Text style={styles.addPlotBtnText}>Add Plot</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        renderItem={({ item: plot }) => {
          const entries = allEntries.filter((e) => e.plotId === plot.id);
          const ps = stats.plotStats.find((p) => p.plotId === plot.id);
          return (
            <TouchableOpacity
              style={[styles.plotCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push(`/plot/${plot.id}` as never)}
              activeOpacity={0.75}
            >
              <View style={styles.plotCardTop}>
                <View>
                  <Text style={[styles.plotName, { color: colors.foreground }]}>{plot.name}</Text>
                  <Text style={[styles.plotMeta, { color: colors.mutedForeground }]}>{plot.areaM2} m²</Text>
                </View>
                <View style={styles.cardActions}>
                  <TouchableOpacity onPress={() => openEditPlot(plot)} hitSlop={8} style={styles.actionBtn}>
                    <Feather name="edit-2" size={15} color={colors.mutedForeground} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeletePlot(plot)} hitSlop={8} style={styles.actionBtn}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.plotBadges}>
                <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.badgeText, { color: colors.primary }]}>{entries.length} trees</Text>
                </View>
                {(ps?.damagedCount ?? 0) > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.warningBg ?? "#FEF3C7" }]}>
                    <Text style={[styles.badgeText, { color: colors.warning ?? "#D97706" }]}>
                      {ps!.damagedCount} damaged
                    </Text>
                  </View>
                )}
                {ps && ps.treeCount > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                    <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
                      {fmt(ps.plantsPerHa, 0)} /ha
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.plotArrow}>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.plotsEmpty}>
            <Feather name="layers" size={36} color={colors.mutedForeground} />
            <Text style={[styles.plotsEmptyText, { color: colors.mutedForeground }]}>
              No sample plots yet. Tap "Add Plot" to get started.
            </Text>
          </View>
        }
      />

      {exporting && (
        <View style={[styles.exportOverlay, { backgroundColor: colors.primary }]}>
          <ActivityIndicator color="#fff" size="small" />
          <Text style={styles.exportText}>Generating PDF...</Text>
        </View>
      )}

      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowModal(false)} hitSlop={8}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingPlotId ? "Edit Plot" : "New Sample Plot"}
            </Text>
            <TouchableOpacity onPress={handleSavePlot} disabled={!form.name.trim() || saving} hitSlop={8}>
              <Text style={[styles.modalSave, { color: form.name.trim() ? colors.primary : colors.mutedForeground }]}>
                {saving ? "Saving..." : "Save"}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Plot Name *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder="e.g. Plot 1"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
              returnKeyType="next"
            />
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Area (m²)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.areaM2}
              onChangeText={(v) => setForm((f) => ({ ...f, areaM2: v }))}
              placeholder="e.g. 100"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad"
              returnKeyType="done"
            />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  infoCard: {
    margin: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  infoText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  statsSection: { paddingHorizontal: 16, marginBottom: 16 },
  statsRow: { flexDirection: "row", gap: 10 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginBottom: 10 },
  subSectionTitle: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 16, marginBottom: 8 },
  plotStatRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  plotStatName: { fontSize: 14, fontFamily: "Inter_500Medium", flex: 1, marginRight: 8 },
  plotStatVal: { fontSize: 13, fontFamily: "Inter_400Regular" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginBottom: 10 },
  addPlotBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  addPlotBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  plotCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  plotCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  plotName: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  plotMeta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  cardActions: { flexDirection: "row", gap: 8 },
  actionBtn: { padding: 4 },
  plotBadges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  plotArrow: { position: "absolute", right: 14, top: "50%" },
  plotsEmpty: { alignItems: "center", padding: 40, gap: 10 },
  plotsEmptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  exportOverlay: {
    position: "absolute",
    bottom: 30,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  exportText: { color: "#fff", fontSize: 14, fontFamily: "Inter_500Medium" },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  modalCancel: { fontSize: 16, fontFamily: "Inter_400Regular" },
  modalSave: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  modalBody: { padding: 20 },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6, marginTop: 16 },
  input: { borderRadius: 10, borderWidth: 1, padding: 13, fontSize: 16, fontFamily: "Inter_400Regular" },
});
