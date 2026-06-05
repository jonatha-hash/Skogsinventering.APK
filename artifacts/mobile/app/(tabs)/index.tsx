import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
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
import { ConfirmModal } from "@/components/ConfirmModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useInventory } from "@/context/InventoryContext";
import { useColors } from "@/hooks/useColors";
import type { InventoryObject } from "@/types";

interface FormState {
  name: string;
  areaHa: string;
  targetPlots: string;
  standardRadiusM: string;
  note: string;
}

const DEFAULT_FORM: FormState = {
  name: "",
  areaHa: "",
  targetPlots: "",
  standardRadiusM: "3.99",
  note: "",
};

function ObjectCard({
  item,
  plotCount,
  onPress,
  onDelete,
}: {
  item: InventoryObject;
  plotCount: number;
  onPress: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.cardWrap}>
      <TouchableOpacity
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        <View style={[styles.cardMain, { paddingRight: 52 }]}>
          <View style={[styles.cardIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="map" size={18} color={colors.primary} />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
              {item.areaHa} ha{"  ·  "}Mål: {item.targetPlots} ytor
            </Text>
            <View style={styles.progressRow}>
              <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: colors.accent,
                      width: `${Math.min(100, (plotCount / Math.max(1, item.targetPlots)) * 100)}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                {plotCount}/{item.targetPlots} ytor
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
      {/* Delete sits OUTSIDE the card TouchableOpacity to avoid Android nesting issues */}
      <TouchableOpacity onPress={onDelete} hitSlop={12} style={styles.cardDeleteBtn}>
        <Feather name="trash-2" size={16} color={colors.destructive} />
      </TouchableOpacity>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { inventories, plots, addInventory, updateInventory, deleteInventory } = useInventory();

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<FormState>>({});
  const [confirmDelete, setConfirmDelete] = useState<InventoryObject | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setErrors({});
    setShowModal(true);
  };

  const validate = (): boolean => {
    const e: Partial<FormState> = {};
    if (!form.name.trim()) e.name = "Namn krävs";
    const area = parseFloat(form.areaHa);
    if (!form.areaHa || isNaN(area) || area <= 0) e.areaHa = "Areal måste vara > 0";
    const target = parseInt(form.targetPlots);
    if (!form.targetPlots || isNaN(target) || target < 1) e.targetPlots = "Minst 1 provyta";
    const radius = parseFloat(form.standardRadiusM);
    if (!form.standardRadiusM || isNaN(radius) || radius <= 0) e.standardRadiusM = "Radie måste vara > 0";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const data = {
        name: form.name.trim(),
        areaHa: parseFloat(form.areaHa),
        targetPlots: parseInt(form.targetPlots),
        standardRadiusM: parseFloat(form.standardRadiusM),
        note: form.note.trim(),
      };
      if (editingId) {
        await updateInventory(editingId, data);
      } else {
        await addInventory(data);
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: InventoryObject) => {
    setConfirmDelete(item);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 14, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <View>
          <Text style={[styles.appTitle, { color: colors.primary }]}>Skogsinventering</Text>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Dina Hyggen</Text>
        </View>
        <TouchableOpacity
          style={[styles.newBtn, { backgroundColor: colors.primary }]}
          onPress={openCreate}
          activeOpacity={0.8}
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text style={styles.newBtnText}>Nytt</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={inventories}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: bottomPad + 16 },
          inventories.length === 0 && styles.listEmpty,
        ]}
        scrollEnabled={inventories.length > 0}
        renderItem={({ item }) => {
          const plotCount = plots.filter((p) => p.inventoryId === item.id).length;
          return (
            <ObjectCard
              item={item}
              plotCount={plotCount}
              onPress={() => router.push(`/inventory/${item.id}` as never)}
              onDelete={() => handleDelete(item)}
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="wind" size={52} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Inga hyggen ännu</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Tryck på "+ Nytt" för att skapa ditt första objekt
            </Text>
          </View>
        }
      />

      {/* Create Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowModal(false)} hitSlop={8}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Avbryt</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Skapa nytt hygge
            </Text>
            <TouchableOpacity onPress={handleSave} disabled={saving} hitSlop={8}>
              <Text style={[styles.modalSave, { color: colors.primary }]}>
                {saving ? "Sparar..." : "Skapa"}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Field label="Namn / Traktdirektiv *" error={errors.name}>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: errors.name ? colors.destructive : colors.border, color: colors.foreground }]}
                value={form.name}
                onChangeText={(v) => { setForm((f) => ({ ...f, name: v })); setErrors((e) => ({ ...e, name: undefined })); }}
                placeholder="T.ex. Kallebo 1:4"
                placeholderTextColor={colors.mutedForeground}
                autoFocus
              />
            </Field>

            <Field label="Areal (ha) *" error={errors.areaHa}>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: errors.areaHa ? colors.destructive : colors.border, color: colors.foreground }]}
                value={form.areaHa}
                onChangeText={(v) => { setForm((f) => ({ ...f, areaHa: v })); setErrors((e) => ({ ...e, areaHa: undefined })); }}
                placeholder="T.ex. 5.5"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="decimal-pad"
              />
            </Field>

            <Field label="Mål provytor *" error={errors.targetPlots}>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: errors.targetPlots ? colors.destructive : colors.border, color: colors.foreground }]}
                value={form.targetPlots}
                onChangeText={(v) => { setForm((f) => ({ ...f, targetPlots: v })); setErrors((e) => ({ ...e, targetPlots: undefined })); }}
                placeholder="T.ex. 7"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
              />
            </Field>

            <Field label="Standardradie (m) *" error={errors.standardRadiusM}>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, borderColor: errors.standardRadiusM ? colors.destructive : colors.border, color: colors.foreground }]}
                value={form.standardRadiusM}
                onChangeText={(v) => { setForm((f) => ({ ...f, standardRadiusM: v })); setErrors((e) => ({ ...e, standardRadiusM: undefined })); }}
                placeholder="3.99"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="decimal-pad"
              />
            </Field>

            <Field label="Anteckning objekt">
              <TextInput
                style={[styles.input, styles.textarea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                value={form.note}
                onChangeText={(v) => setForm((f) => ({ ...f, note: v }))}
                placeholder="T.ex. svår terräng"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </Field>
          </ScrollView>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirmDelete !== null}
        title="Ta bort hygge"
        message={confirmDelete ? `Ta bort "${confirmDelete.name}" och alla dess provytor och trädregistreringar? Går ej att ångra.` : ""}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          const id = confirmDelete.id;
          setConfirmDelete(null);
          await deleteInventory(id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }}
      />
    </View>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
      {error ? <Text style={[styles.fieldError, { color: colors.destructive }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  appTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  sectionLabel: { fontSize: 13, fontFamily: "Inter_500Medium", marginTop: 1 },
  newBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  newBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  list: { padding: 16, gap: 10 },
  listEmpty: { flex: 1, justifyContent: "center" },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  cardMain: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  cardSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  progressBg: { flex: 1, height: 5, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  cardWrap: { position: "relative" },
  cardDeleteBtn: { position: "absolute", top: 0, right: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", padding: 40, gap: 12 },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_600SemiBold" },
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
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6, marginTop: 18 },
  fieldError: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 4 },
  input: { borderRadius: 10, borderWidth: 1, padding: 13, fontSize: 16, fontFamily: "Inter_400Regular" },
  textarea: { minHeight: 80 },
});
