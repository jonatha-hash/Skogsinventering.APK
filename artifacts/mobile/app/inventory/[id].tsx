import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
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
import { calculateInventoryStats, fmt, plotAreaM2 } from "@/utils/calculations";
import { exportInventoryPDF } from "@/utils/pdf";

interface PlotFormState {
  radiusM: string;
  note: string;
}

export default function InventoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const {
    inventories,
    updateInventory,
    getPlotsForInventory,
    getAllEntriesForInventory,
    addPlot,
    updatePlot,
    deletePlot,
    copyLastPlot,
  } = useInventory();

  const inventory = inventories.find((i) => i.id === id);
  const plots = getPlotsForInventory(id ?? "");
  const allEntries = getAllEntriesForInventory(id ?? "");

  const [showPlotModal, setShowPlotModal] = useState(false);
  const [plotForm, setPlotForm] = useState<PlotFormState>({ radiusM: "3.99", note: "" });
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [noteEditing, setNoteEditing] = useState(false);
  const [noteValue, setNoteValue] = useState("");
  const noteRef = useRef<TextInput>(null);

  useLayoutEffect(() => {
    if (!inventory) return;
    navigation.setOptions({ title: inventory.name });
  }, [inventory?.name]);

  if (!inventory) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Hygget hittades inte.</Text>
      </View>
    );
  }

  const stats = calculateInventoryStats(plots, allEntries);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportInventoryPDF(inventory, plots, allEntries, stats);
    } catch {
      Alert.alert("Export misslyckades", "Kunde inte generera PDF. Försök igen.");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyLast = async () => {
    if (plots.length === 0) {
      Alert.alert("Inga ytor", "Det finns inga provytor att kopiera.");
      return;
    }
    const newPlot = await copyLastPlot(inventory.id);
    if (newPlot) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push(`/plot/${newPlot.id}` as never);
    }
  };

  const openNyYta = () => {
    setPlotForm({ radiusM: String(inventory.standardRadiusM), note: "" });
    setShowPlotModal(true);
  };

  const handleCreatePlot = async () => {
    const radiusM = parseFloat(plotForm.radiusM);
    if (!plotForm.radiusM || isNaN(radiusM) || radiusM <= 0) return;
    setSaving(true);
    try {
      const nextNumber = plots.length > 0 ? Math.max(...plots.map((p) => p.number)) + 1 : 1;
      const newPlot = await addPlot({
        inventoryId: inventory.id,
        number: nextNumber,
        radiusM,
        note: plotForm.note.trim(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowPlotModal(false);
      router.push(`/plot/${newPlot.id}` as never);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlot = (plot: SamplePlot) => {
    Alert.alert("Ta bort provyta", `Ta bort provyta nr ${plot.number}?`, [
      { text: "Avbryt", style: "cancel" },
      {
        text: "Ta bort",
        style: "destructive",
        onPress: async () => {
          await deletePlot(plot.id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  const saveNote = async () => {
    await updateInventory(inventory.id, { note: noteValue });
    setNoteEditing(false);
  };

  const startNoteEdit = () => {
    setNoteValue(inventory.note ?? "");
    setNoteEditing(true);
    setTimeout(() => noteRef.current?.focus(), 100);
  };

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={plots}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: bottomPad + 20 }}
        scrollEnabled={true}
        ListHeaderComponent={
          <View>
            {/* Summary card */}
            <View style={[styles.summaryCard, { backgroundColor: colors.primary }]}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Areal</Text>
                  <Text style={styles.summaryValue}>{inventory.areaHa} ha</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Provytor</Text>
                  <Text style={styles.summaryValue}>
                    {plots.length}/{inventory.targetPlots}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Träd totalt</Text>
                  <Text style={styles.summaryValue}>{stats.totalTrees}</Text>
                </View>
              </View>
            </View>

            {/* Note area */}
            <TouchableOpacity
              style={[styles.noteArea, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={startNoteEdit}
              activeOpacity={0.7}
            >
              {noteEditing ? (
                <View style={styles.noteEditRow}>
                  <TextInput
                    ref={noteRef}
                    style={[styles.noteInput, { color: colors.foreground }]}
                    value={noteValue}
                    onChangeText={setNoteValue}
                    multiline
                    autoFocus
                    onBlur={saveNote}
                    returnKeyType="done"
                    blurOnSubmit
                  />
                  <TouchableOpacity onPress={saveNote} style={[styles.noteSaveBtn, { backgroundColor: colors.primary }]}>
                    <Feather name="check" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.noteRow}>
                  <Feather name="file-text" size={14} color={inventory.note ? colors.primary : colors.mutedForeground} />
                  <Text
                    style={[
                      styles.noteText,
                      { color: inventory.note ? colors.foreground : colors.mutedForeground },
                    ]}
                  >
                    {inventory.note || "Klicka för att lägga till anteckning"}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Action buttons */}
            <View style={styles.actionsRow}>
              <ActionButton
                icon="copy"
                label="Kopiera senaste"
                onPress={handleCopyLast}
                colors={colors}
                variant="secondary"
              />
              <ActionButton
                icon="plus-circle"
                label="Ny Yta"
                onPress={openNyYta}
                colors={colors}
                variant="primary"
              />
              <ActionButton
                icon={exporting ? "loader" : "share"}
                label="Exportera PDF"
                onPress={handleExport}
                colors={colors}
                variant="secondary"
                loading={exporting}
              />
            </View>

            {plots.length > 0 && (
              <TouchableOpacity
                style={[styles.statsBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                onPress={() => router.push(`/inventory/${id}/stats` as never)}
                activeOpacity={0.8}
              >
                <Feather name="bar-chart-2" size={16} color={colors.primary} />
                <Text style={[styles.statsBtnText, { color: colors.primary }]}>
                  Visa Statistik  {fmtInt(stats.meanPlantsPerHa)} ±{fmtInt(stats.ci95)} /ha
                </Text>
                <Feather name="chevron-right" size={16} color={colors.primary} />
              </TouchableOpacity>
            )}

            {/* Plots header */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Provytor ({plots.length})
              </Text>
            </View>
          </View>
        }
        renderItem={({ item: plot }) => {
          const entries = allEntries.filter((e) => e.plotId === plot.id);
          const totalCount = entries.reduce((s, e) => s + e.count, 0);
          const damagedCount = entries.reduce((s, e) => s + e.damaged, 0);
          const deadCount = entries.reduce((s, e) => s + e.dead, 0);
          const areaM2 = plotAreaM2(plot.radiusM);
          const species = [...new Set(entries.map((e) => e.species))];

          return (
            <TouchableOpacity
              style={[styles.plotCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push(`/plot/${plot.id}` as never)}
              activeOpacity={0.75}
            >
              <View style={styles.plotCardTop}>
                <View style={[styles.plotNumber, { backgroundColor: colors.primary }]}>
                  <Text style={styles.plotNumberText}>{plot.number}</Text>
                </View>
                <View style={styles.plotInfo}>
                  <Text style={[styles.plotTitle, { color: colors.foreground }]}>
                    Provyta {plot.number}  ·  r={fmt(plot.radiusM, 2)}m  ·  {fmt(areaM2, 1)} m²
                  </Text>
                  <View style={styles.plotBadges}>
                    <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                      <Text style={[styles.badgeText, { color: colors.primary }]}>{totalCount} träd</Text>
                    </View>
                    {damagedCount > 0 && (
                      <View style={[styles.badge, { backgroundColor: "#FEF3C7" }]}>
                        <Text style={[styles.badgeText, { color: "#D97706" }]}>{damagedCount} skadade</Text>
                      </View>
                    )}
                    {deadCount > 0 && (
                      <View style={[styles.badge, { backgroundColor: "#FEE2E2" }]}>
                        <Text style={[styles.badgeText, { color: colors.destructive }]}>{deadCount} döda</Text>
                      </View>
                    )}
                  </View>
                  {species.length > 0 && (
                    <Text style={[styles.plotSpecies, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {species.join(", ")}
                    </Text>
                  )}
                </View>
                <TouchableOpacity onPress={() => handleDeletePlot(plot)} hitSlop={10} style={styles.deleteBtn}>
                  <Feather name="trash-2" size={15} color={colors.destructive} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.plotsEmpty}>
            <Feather name="layers" size={36} color={colors.mutedForeground} />
            <Text style={[styles.plotsEmptyText, { color: colors.mutedForeground }]}>
              Inga provytor ännu. Tryck "Ny Yta" för att börja.
            </Text>
          </View>
        }
      />

      {/* Create Plot Modal */}
      <Modal visible={showPlotModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPlotModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowPlotModal(false)} hitSlop={8}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Avbryt</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Skapa ny Provyta</Text>
            <TouchableOpacity onPress={handleCreatePlot} disabled={saving} hitSlop={8}>
              <Text style={[styles.modalSave, { color: colors.primary }]}>
                {saving ? "Skapar..." : "Skapa & Starta"}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Cirkelradie (m)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={plotForm.radiusM}
              onChangeText={(v) => setPlotForm((f) => ({ ...f, radiusM: v }))}
              keyboardType="decimal-pad"
              autoFocus
            />
            {plotForm.radiusM ? (
              <Text style={[styles.areaPreview, { color: colors.mutedForeground }]}>
                Yta: {fmt(plotAreaM2(parseFloat(plotForm.radiusM) || 0), 1)} m²
              </Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Anteckning yta</Text>
            <TextInput
              style={[styles.input, styles.textarea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={plotForm.note}
              onChangeText={(v) => setPlotForm((f) => ({ ...f, note: v }))}
              placeholder="Valfri anteckning..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  colors,
  variant,
  loading,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
  variant: "primary" | "secondary";
  loading?: boolean;
}) {
  const bg = variant === "primary" ? colors.primary : colors.card;
  const fg = variant === "primary" ? "#fff" : colors.foreground;
  const border = variant === "primary" ? colors.primary : colors.border;
  return (
    <TouchableOpacity
      style={[styles.actionBtn, { backgroundColor: bg, borderColor: border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Feather name={icon as never} size={15} color={fg} />
      )}
      <Text style={[styles.actionBtnText, { color: fg }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function fmtInt(v: number) {
  return Math.round(v).toString();
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  summaryCard: {
    margin: 16,
    marginBottom: 12,
    borderRadius: 14,
    padding: 16,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-around" },
  summaryItem: { alignItems: "center" },
  summaryLabel: { fontSize: 11, color: "rgba(255,255,255,0.7)", fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5 },
  summaryValue: { fontSize: 22, color: "#fff", fontFamily: "Inter_700Bold", marginTop: 3 },
  summaryDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.2)" },
  noteArea: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    minHeight: 44,
  },
  noteRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  noteText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  noteEditRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noteInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20, minHeight: 44 },
  noteSaveBtn: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 2 },
  actionsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 8, marginBottom: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
  statsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  statsBtnText: { flex: 1, fontSize: 14, fontFamily: "Inter_600SemiBold", marginHorizontal: 8 },
  sectionHeader: { paddingHorizontal: 16, paddingBottom: 8 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  plotCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  plotCardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  plotNumber: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  plotNumberText: { color: "#fff", fontSize: 14, fontFamily: "Inter_700Bold" },
  plotInfo: { flex: 1 },
  plotTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  plotBadges: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 6 },
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 },
  badgeText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  plotSpecies: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 5 },
  deleteBtn: { padding: 4 },
  plotsEmpty: { alignItems: "center", padding: 40, gap: 10 },
  plotsEmptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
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
  textarea: { minHeight: 80 },
  areaPreview: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 6, marginLeft: 4 },
});
