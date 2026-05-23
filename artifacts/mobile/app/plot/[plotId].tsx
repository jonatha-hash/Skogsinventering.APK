import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useInventory } from "@/context/InventoryContext";
import { useColors } from "@/hooks/useColors";
import type { TreeEntry } from "@/types";
import { fmt } from "@/utils/calculations";

interface EntryFormState {
  species: string;
  heightCm: string;
  damaged: boolean;
  notes: string;
}
const DEFAULT_FORM: EntryFormState = { species: "", heightCm: "", damaged: false, notes: "" };

function EntryRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: TreeEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[rowStyles.row, { borderBottomColor: colors.border }]}>
      <View style={[rowStyles.indicator, { backgroundColor: entry.damaged ? colors.destructive : colors.accent }]} />
      <View style={rowStyles.content}>
        <Text style={[rowStyles.species, { color: colors.foreground }]}>
          {entry.species || "Unknown species"}
        </Text>
        <Text style={[rowStyles.meta, { color: colors.mutedForeground }]}>
          {entry.heightCm > 0 ? `${entry.heightCm} cm` : "Height not recorded"}
          {entry.damaged ? "  ·  Damaged" : ""}
        </Text>
        {entry.notes ? (
          <Text style={[rowStyles.notes, { color: colors.mutedForeground }]} numberOfLines={2}>
            {entry.notes}
          </Text>
        ) : null}
      </View>
      <View style={rowStyles.actions}>
        <TouchableOpacity onPress={onEdit} hitSlop={8} style={rowStyles.actionBtn}>
          <Feather name="edit-2" size={15} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onDelete} hitSlop={8} style={rowStyles.actionBtn}>
          <Feather name="trash-2" size={15} color={colors.destructive} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  indicator: { width: 4, height: 36, borderRadius: 2, marginRight: 12 },
  content: { flex: 1 },
  species: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  notes: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: { padding: 4 },
});

export default function PlotDetailScreen() {
  const { plotId } = useLocalSearchParams<{ plotId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const { plots, inventories, getEntriesForPlot, addEntry, updateEntry, deleteEntry } = useInventory();

  const plot = plots.find((p) => p.id === plotId);
  const inventory = inventories.find((i) => i.id === plot?.inventoryId);
  const entries = getEntriesForPlot(plotId ?? "");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EntryFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: plot?.name ?? "Sample Plot" });
  }, [plot]);

  const damagedCount = entries.filter((e) => e.damaged).length;
  const plantsPerHa = plot && plot.areaM2 > 0 ? entries.length * (10000 / plot.areaM2) : 0;
  const damagedPerHa = plot && plot.areaM2 > 0 ? damagedCount * (10000 / plot.areaM2) : 0;

  const openAdd = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setShowModal(true);
  };

  const openEdit = (entry: TreeEntry) => {
    setEditingId(entry.id);
    setForm({
      species: entry.species,
      heightCm: entry.heightCm > 0 ? String(entry.heightCm) : "",
      damaged: entry.damaged,
      notes: entry.notes,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    const heightCm = parseFloat(form.heightCm) || 0;
    setSaving(true);
    try {
      if (editingId) {
        await updateEntry(editingId, {
          species: form.species.trim(),
          heightCm,
          damaged: form.damaged,
          notes: form.notes.trim(),
        });
      } else {
        await addEntry({
          plotId: plotId!,
          species: form.species.trim(),
          heightCm,
          damaged: form.damaged,
          notes: form.notes.trim(),
        });
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setSaving(false);
      setShowModal(false);
    }
  };

  const handleDelete = (entry: TreeEntry) => {
    Alert.alert("Delete Entry", "Remove this tree entry?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteEntry(entry.id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  if (!plot) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Plot not found.</Text>
      </View>
    );
  }

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: bottomPad + 80 }}
        scrollEnabled={entries.length > 0}
        ListHeaderComponent={
          <View>
            {/* Plot info card */}
            <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.invName, { color: colors.mutedForeground }]}>{inventory?.name}</Text>
              <View style={styles.infoRow}>
                <View style={[styles.infoItem, { backgroundColor: colors.secondary }]}>
                  <Feather name="maximize-2" size={13} color={colors.primary} />
                  <Text style={[styles.infoVal, { color: colors.foreground }]}>{plot.areaM2} m²</Text>
                </View>
                <View style={[styles.infoItem, { backgroundColor: colors.secondary }]}>
                  <Feather name="git-branch" size={13} color={colors.primary} />
                  <Text style={[styles.infoVal, { color: colors.foreground }]}>{entries.length} trees</Text>
                </View>
                {damagedCount > 0 && (
                  <View style={[styles.infoItem, { backgroundColor: "#FEF3C7" }]}>
                    <Feather name="alert-triangle" size={13} color="#D97706" />
                    <Text style={[styles.infoVal, { color: "#D97706" }]}>{damagedCount} damaged</Text>
                  </View>
                )}
              </View>

              {entries.length > 0 && (
                <View style={[styles.statsRow, { marginTop: 12, borderTopColor: colors.border }]}>
                  <View style={styles.statItem}>
                    <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Plants/ha</Text>
                    <Text style={[styles.statVal, { color: colors.primary }]}>{fmt(plantsPerHa, 1)}</Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Damaged/ha</Text>
                    <Text style={[styles.statVal, { color: damagedCount > 0 ? colors.destructive : colors.mutedForeground }]}>
                      {fmt(damagedPerHa, 1)}
                    </Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.statItem}>
                    <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Dmg rate</Text>
                    <Text style={[styles.statVal, { color: colors.foreground }]}>
                      {entries.length > 0 ? fmt((damagedCount / entries.length) * 100, 1) : "0.0"}%
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Add button + header */}
            <View style={styles.listHeader}>
              <Text style={[styles.listTitle, { color: colors.foreground }]}>
                Tree Entries ({entries.length})
              </Text>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
                onPress={openAdd}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={16} color="#fff" />
                <Text style={styles.addBtnText}>Add Tree</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <EntryRow
            entry={item}
            onEdit={() => openEdit(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="git-branch" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No tree entries yet. Tap "Add Tree" to start recording.
            </Text>
          </View>
        }
      />

      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowModal(false)} hitSlop={8}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingId ? "Edit Tree Entry" : "Add Tree Entry"}
            </Text>
            <TouchableOpacity onPress={handleSave} disabled={saving} hitSlop={8}>
              <Text style={[styles.modalSave, { color: colors.primary }]}>
                {saving ? "Saving..." : "Save"}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Species</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.species}
              onChangeText={(v) => setForm((f) => ({ ...f, species: v }))}
              placeholder="e.g. Pinus sylvestris"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
              returnKeyType="next"
            />

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Height (cm)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.heightCm}
              onChangeText={(v) => setForm((f) => ({ ...f, heightCm: v }))}
              placeholder="e.g. 45"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad"
              returnKeyType="next"
            />

            <View style={[styles.toggleRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.toggleLabel}>
                <Feather name="alert-triangle" size={16} color={form.damaged ? colors.destructive : colors.mutedForeground} />
                <View>
                  <Text style={[styles.toggleTitle, { color: colors.foreground }]}>Damaged</Text>
                  <Text style={[styles.toggleSub, { color: colors.mutedForeground }]}>Mark as damaged / unhealthy</Text>
                </View>
              </View>
              <Switch
                value={form.damaged}
                onValueChange={(v) => setForm((f) => ({ ...f, damaged: v }))}
                trackColor={{ false: colors.border, true: colors.destructive }}
                thumbColor="#fff"
              />
            </View>

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Notes</Text>
            <TextInput
              style={[styles.input, styles.textarea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.notes}
              onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))}
              placeholder="Additional observations..."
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
  invName: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 8 },
  infoRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  infoVal: { fontSize: 13, fontFamily: "Inter_500Medium" },
  statsRow: { flexDirection: "row", paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  statItem: { flex: 1, alignItems: "center" },
  statLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.4 },
  statVal: { fontSize: 18, fontFamily: "Inter_700Bold", marginTop: 2 },
  statDivider: { width: 1 },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  listTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  addBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", padding: 40, gap: 10 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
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
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    marginTop: 20,
  },
  toggleLabel: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  toggleTitle: { fontSize: 16, fontFamily: "Inter_500Medium" },
  toggleSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
});
