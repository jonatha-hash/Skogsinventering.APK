import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useInventory } from "@/context/InventoryContext";
import { useColors } from "@/hooks/useColors";
import { SPECIES_LIST, type TreeEntry } from "@/types";
import { fmt, plotAreaM2 } from "@/utils/calculations";

interface EntryForm {
  species: string;
  count: string;
  damaged: string;
  dead: string;
  note: string;
}
const DEFAULT_FORM: EntryForm = { species: "Tall", count: "1", damaged: "0", dead: "0", note: "" };

function Counter({
  label,
  value,
  onChange,
  color,
  borderBottom,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  color: string;
  borderBottom?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[counterStyles.wrap, borderBottom && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      <Text style={[counterStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={counterStyles.row}>
        <TouchableOpacity
          style={[counterStyles.btn, { backgroundColor: colors.secondary }]}
          onPress={() => onChange(Math.max(0, value - 1))}
          activeOpacity={0.7}
        >
          <Feather name="minus" size={26} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[counterStyles.value, { color }]}>{value}</Text>
        <TouchableOpacity
          style={[counterStyles.btn, { backgroundColor: color }]}
          onPress={() => onChange(value + 1)}
          activeOpacity={0.7}
        >
          <Feather name="plus" size={26} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const counterStyles = StyleSheet.create({
  wrap: { paddingVertical: 14, paddingHorizontal: 4 },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  btn: { width: 112, height: 56, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  value: { fontSize: 40, fontFamily: "Inter_700Bold", minWidth: 64, textAlign: "center", lineHeight: 48 },
});

function SpeciesPicker({
  visible,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  onSelect: (s: string) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={pickerStyles.container}>
        <TouchableOpacity style={pickerStyles.overlay} onPress={onClose} activeOpacity={1} />
        <View style={[pickerStyles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}>
          <View style={[pickerStyles.handle, { backgroundColor: colors.border }]} />
          <Text style={[pickerStyles.title, { color: colors.foreground }]}>Välj Trädart</Text>
          {SPECIES_LIST.map((s) => (
            <TouchableOpacity
              key={s}
              style={[pickerStyles.option, { borderBottomColor: colors.border }]}
              onPress={() => { onSelect(s); onClose(); }}
            >
              <Text style={[pickerStyles.optionText, { color: colors.foreground }]}>{s}</Text>
              {selected === s && <Feather name="check" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const pickerStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.3)" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingTop: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginBottom: 8, paddingHorizontal: 4 },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  optionText: { fontSize: 16, fontFamily: "Inter_400Regular" },
});

export default function PlotDetailScreen() {
  const { plotId } = useLocalSearchParams<{ plotId: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const { plots, inventories, getEntriesForPlot, addEntry, updateEntry, deleteEntry, updatePlot } = useInventory();

  const plot = plots.find((p) => p.id === plotId);
  const inventory = inventories.find((i) => i.id === plot?.inventoryId);
  const entries = getEntriesForPlot(plotId ?? "");

  const [form, setForm] = useState<EntryForm>(DEFAULT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showSpeciesPicker, setShowSpeciesPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<TreeEntry | null>(null);

  const [noteValue, setNoteValue] = useState(plot?.note ?? "");
  const [noteEditing, setNoteEditing] = useState(false);
  const noteRef = useRef<TextInput>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: plot ? `Provyta ${plot.number}` : "Provyta" });
  }, [plot?.number]);

  if (!plot) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Provyta hittades inte.</Text>
      </View>
    );
  }

  const areaM2 = plotAreaM2(plot.radiusM);
  const totalCount = entries.reduce((s, e) => s + e.count, 0);
  const damagedCount = entries.reduce((s, e) => s + e.damaged, 0);
  const deadCount = entries.reduce((s, e) => s + e.dead, 0);

  const resetForm = () => {
    setForm(DEFAULT_FORM);
    setEditingId(null);
  };

  const openEdit = (entry: TreeEntry) => {
    setEditingId(entry.id);
    setForm({
      species: entry.species,
      count: String(entry.count),
      damaged: String(entry.damaged),
      dead: String(entry.dead),
      note: entry.note,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    const count = parseInt(form.count) || 0;
    const damaged = parseInt(form.damaged) || 0;
    const dead = parseInt(form.dead) || 0;
    setSaving(true);
    try {
      if (editingId) {
        await updateEntry(editingId, { species: form.species, count, damaged, dead, note: form.note.trim() });
      } else {
        await addEntry({ plotId: plot.id, species: form.species, count, damaged, dead, note: form.note.trim() });
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (entry: TreeEntry) => {
    setConfirmDeleteEntry(entry);
  };

  const saveNote = async () => {
    await updatePlot(plot.id, { note: noteValue });
    setNoteEditing(false);
  };

  const startNoteEdit = () => {
    setNoteEditing(true);
    setTimeout(() => noteRef.current?.focus(), 80);
  };

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPad + 20 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Plot header */}
        <View style={[styles.plotHeader, { backgroundColor: colors.primary }]}>
          <Text style={styles.plotHeaderTitle}>
            {"Nr "}{plot.number}{"  ·  r="}{fmt(plot.radiusM, 2)}{"m  ·  Yta "}{fmt(areaM2, 1)}{" m²"}
          </Text>
          {inventory && (
            <Text style={styles.plotHeaderSub}>{inventory.name}</Text>
          )}
          <View style={styles.plotSummary}>
            <SummaryPill icon="git-branch" label={`${totalCount} levande`} />
            <SummaryPill icon="alert-triangle" label={`${damagedCount} skadade`} highlight={damagedCount > 0} />
            <SummaryPill icon="x-circle" label={`${deadCount} döda`} dead={deadCount > 0} />
          </View>
        </View>

        {/* Plot note */}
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
                placeholder="Anteckning yta..."
                placeholderTextColor={colors.mutedForeground}
              />
              <TouchableOpacity onPress={saveNote} style={[styles.noteSaveBtn, { backgroundColor: colors.primary }]}>
                <Feather name="check" size={14} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.noteRow}>
              <Feather name="file-text" size={14} color={noteValue ? colors.primary : colors.mutedForeground} />
              <Text style={[styles.noteText, { color: noteValue ? colors.foreground : colors.mutedForeground }]}>
                {noteValue || "Anteckning yta – klicka för att redigera"}
              </Text>
              <Feather name="edit-2" size={13} color={colors.mutedForeground} />
            </View>
          )}
        </TouchableOpacity>

        {/* Add / Edit form */}
        <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.formToggle}
            onPress={() => { setShowForm((v) => !v); if (editingId) resetForm(); }}
          >
            <Text style={[styles.formToggleText, { color: colors.foreground }]}>
              {editingId ? `Redigera: ${form.species}` : "Registrera Träd"}
            </Text>
            <Feather name={showForm ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          {showForm && (
            <View style={styles.formBody}>
              {/* Species ComboBox — type freely or pick from dropdown */}
              <View style={[styles.speciesBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.speciesBtnLabel, { color: colors.mutedForeground }]}>Trädart</Text>
                <View style={styles.speciesBtnRight}>
                  <TextInput
                    style={[styles.speciesComboInput, { color: colors.foreground }]}
                    value={form.species}
                    onChangeText={(v) => setForm((f) => ({ ...f, species: v }))}
                    placeholder="Ange art..."
                    placeholderTextColor={colors.mutedForeground}
                    returnKeyType="done"
                    selectTextOnFocus
                    autoCapitalize="words"
                  />
                  <TouchableOpacity onPress={() => setShowSpeciesPicker(true)} hitSlop={10}>
                    <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Vertical counters */}
              <View style={[styles.countersCol, { borderColor: colors.border }]}>
                <Counter
                  label="Levande"
                  value={parseInt(form.count) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, count: String(v) }))}
                  color={colors.primary}
                  borderBottom
                />
                <Counter
                  label="Skadade"
                  value={parseInt(form.damaged) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, damaged: String(v) }))}
                  color="#D97706"
                  borderBottom
                />
                <Counter
                  label="Döda"
                  value={parseInt(form.dead) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, dead: String(v) }))}
                  color={colors.destructive}
                />
              </View>

              {/* Entry note */}
              <TextInput
                style={[styles.entryNoteInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                value={form.note}
                onChangeText={(v) => setForm((f) => ({ ...f, note: v }))}
                placeholder="Anteckning träd (valfri)"
                placeholderTextColor={colors.mutedForeground}
                multiline
              />

              {/* Save / Cancel */}
              <View style={styles.formActions}>
                {editingId && (
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={resetForm}
                  >
                    <Text style={[styles.cancelBtnText, { color: colors.mutedForeground }]}>Avbryt</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  <Feather name="check" size={16} color="#fff" />
                  <Text style={styles.saveBtnText}>
                    {saving ? "Sparar..." : editingId ? "Uppdatera träd" : "Spara träd"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Tree entries list */}
        <View style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.listTitle, { color: colors.foreground }]}>
            Registrerade Träd ({entries.length})
          </Text>
          {entries.length === 0 ? (
            <View style={styles.listEmpty}>
              <Text style={[styles.listEmptyText, { color: colors.mutedForeground }]}>
                Inga träd registrerade ännu
              </Text>
            </View>
          ) : (
            entries.map((entry) => (
              <View
                key={entry.id}
                style={[styles.entryRow, { borderBottomColor: colors.border }]}
              >
                <View style={[styles.entryIndicator, {
                  backgroundColor: entry.dead > 0 ? colors.destructive : entry.damaged > 0 ? "#D97706" : colors.accent,
                }]} />
                <View style={styles.entryContent}>
                  <Text style={[styles.entrySpecies, { color: colors.foreground }]}>{entry.species}</Text>
                  <View style={styles.entryStats}>
                    <View style={[styles.entryBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={[styles.entryBadgeText, { color: colors.primary }]}>{entry.count} lev.</Text>
                    </View>
                    {entry.damaged > 0 && (
                      <View style={[styles.entryBadge, { backgroundColor: "#FEF3C7" }]}>
                        <Text style={[styles.entryBadgeText, { color: "#D97706" }]}>{entry.damaged} skad.</Text>
                      </View>
                    )}
                    {entry.dead > 0 && (
                      <View style={[styles.entryBadge, { backgroundColor: "#FEE2E2" }]}>
                        <Text style={[styles.entryBadgeText, { color: colors.destructive }]}>{entry.dead} döda</Text>
                      </View>
                    )}
                  </View>
                  {entry.note ? (
                    <Text style={[styles.entryNote, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {entry.note}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.entryActions}>
                  <TouchableOpacity onPress={() => openEdit(entry)} hitSlop={8} style={styles.entryActionBtn}>
                    <Feather name="edit-2" size={15} color={colors.mutedForeground} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(entry)} hitSlop={8} style={styles.entryActionBtn}>
                    <Feather name="trash-2" size={15} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <SpeciesPicker
        visible={showSpeciesPicker}
        selected={form.species}
        onSelect={(s) => setForm((f) => ({ ...f, species: s }))}
        onClose={() => setShowSpeciesPicker(false)}
      />

      <ConfirmModal
        visible={confirmDeleteEntry !== null}
        title="Ta bort trädinlägg"
        message={confirmDeleteEntry ? `Ta bort ${confirmDeleteEntry.count} st ${confirmDeleteEntry.species}?` : ""}
        onCancel={() => setConfirmDeleteEntry(null)}
        onConfirm={async () => {
          if (!confirmDeleteEntry) return;
          const id = confirmDeleteEntry.id;
          setConfirmDeleteEntry(null);
          await deleteEntry(id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }}
      />
    </View>
  );
}

function SummaryPill({
  icon,
  label,
  highlight,
  dead,
}: {
  icon: string;
  label: string;
  highlight?: boolean;
  dead?: boolean;
}) {
  const bg = dead ? "rgba(239,68,68,0.2)" : highlight ? "rgba(217,119,6,0.2)" : "rgba(255,255,255,0.15)";
  const color = dead ? "#FCA5A5" : highlight ? "#FCD34D" : "rgba(255,255,255,0.85)";
  return (
    <View style={[pillStyles.pill, { backgroundColor: bg }]}>
      <Feather name={icon as never} size={12} color={color} />
      <Text style={[pillStyles.text, { color }]}>{label}</Text>
    </View>
  );
}

const pillStyles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  text: { fontSize: 12, fontFamily: "Inter_500Medium" },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  plotHeader: { padding: 20, paddingTop: 16, paddingBottom: 18 },
  plotHeaderTitle: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  plotHeaderSub: { color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2, marginBottom: 10 },
  plotSummary: { flexDirection: "row", gap: 8, flexWrap: "wrap" },

  noteArea: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, borderRadius: 10, padding: 12, borderWidth: 1, minHeight: 44 },
  noteRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  noteText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  noteEditRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noteInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20, minHeight: 44 },
  noteSaveBtn: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 2 },

  formCard: { margin: 16, marginBottom: 12, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  formToggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  formToggleText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  formBody: { paddingHorizontal: 14, paddingBottom: 14 },
  speciesBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderRadius: 10, borderWidth: 1, padding: 12, marginBottom: 14,
  },
  speciesBtnLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5 },
  speciesBtnRight: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, justifyContent: "flex-end" },
  speciesComboInput: { fontSize: 16, fontFamily: "Inter_600SemiBold", textAlign: "right", flex: 1, padding: 0, minWidth: 60 },

  countersCol: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, marginBottom: 14 },

  entryNoteInput: {
    borderRadius: 10, borderWidth: 1, padding: 12,
    fontSize: 14, fontFamily: "Inter_400Regular",
    marginBottom: 12, minHeight: 44,
  },
  formActions: { flexDirection: "row", gap: 8 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  cancelBtnText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  saveBtn: { flex: 2, height: 48, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  saveBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },

  listCard: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  listTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", padding: 14, paddingBottom: 10 },
  listEmpty: { padding: 20, alignItems: "center" },
  listEmptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  entryRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  entryIndicator: { width: 4, height: 36, borderRadius: 2, marginRight: 10 },
  entryContent: { flex: 1 },
  entrySpecies: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  entryStats: { flexDirection: "row", gap: 5, marginTop: 4, flexWrap: "wrap" },
  entryBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  entryBadgeText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  entryNote: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 3 },
  entryActions: { flexDirection: "row", gap: 8 },
  entryActionBtn: { padding: 4 },
});
