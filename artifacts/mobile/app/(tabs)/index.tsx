import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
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
import type { InventoryObject } from "@/types";

function InventoryCard({
  item,
  plotCount,
  treeCount,
  onPress,
  onDelete,
  onEdit,
}: {
  item: InventoryObject;
  plotCount: number;
  treeCount: number;
  onPress: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
          <Feather name="grid" size={18} color={colors.primary} />
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={onEdit} hitSlop={8} style={styles.actionBtn}>
            <Feather name="edit-2" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} hitSlop={8} style={styles.actionBtn}>
            <Feather name="trash-2" size={16} color={colors.destructive} />
          </TouchableOpacity>
        </View>
      </View>
      <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={2}>
        {item.name}
      </Text>
      <Text style={[styles.cardMeta, { color: colors.mutedForeground }]}>
        {item.hectares} ha
      </Text>
      <View style={styles.cardStats}>
        <View style={[styles.statBadge, { backgroundColor: colors.secondary }]}>
          <Feather name="layers" size={11} color={colors.primary} />
          <Text style={[styles.statText, { color: colors.primary }]}>{plotCount} plots</Text>
        </View>
        <View style={[styles.statBadge, { backgroundColor: colors.secondary }]}>
          <Feather name="git-branch" size={11} color={colors.primary} />
          <Text style={[styles.statText, { color: colors.primary }]}>{treeCount} trees</Text>
        </View>
      </View>
      {item.comments ? (
        <Text style={[styles.comments, { color: colors.mutedForeground }]} numberOfLines={2}>
          {item.comments}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

interface FormState {
  name: string;
  hectares: string;
  comments: string;
}

const DEFAULT_FORM: FormState = { name: "", hectares: "", comments: "" };

export default function InventoriesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { inventories, plots, entries, addInventory, updateInventory, deleteInventory, loading } = useInventory();

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setShowModal(true);
  };

  const openEdit = (item: InventoryObject) => {
    setEditingId(item.id);
    setForm({ name: item.name, hectares: String(item.hectares), comments: item.comments });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return;
    const hectares = parseFloat(form.hectares) || 0;
    setSaving(true);
    try {
      if (editingId) {
        await updateInventory(editingId, { name: form.name.trim(), hectares, comments: form.comments.trim() });
      } else {
        await addInventory({ name: form.name.trim(), hectares, comments: form.comments.trim() });
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setSaving(false);
      setShowModal(false);
    }
  };

  const handleDelete = (item: InventoryObject) => {
    Alert.alert(
      "Delete Inventory",
      `Delete "${item.name}" and all its plots and tree entries? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteInventory(item.id);
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ]
    );
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>PlantInventering</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {inventories.length} {inventories.length === 1 ? "inventory" : "inventories"}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={openAdd}
          activeOpacity={0.8}
        >
          <Feather name="plus" size={20} color={colors.primaryForeground} />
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
          const plotIds = plots.filter((p) => p.inventoryId === item.id).map((p) => p.id);
          const treeCount = entries.filter((e) => plotIds.includes(e.plotId)).length;
          return (
            <InventoryCard
              item={item}
              plotCount={plotCount}
              treeCount={treeCount}
              onPress={() => router.push(`/inventory/${item.id}` as never)}
              onEdit={() => openEdit(item)}
              onDelete={() => handleDelete(item)}
            />
          );
        }}
        ListEmptyComponent={
          loading ? null : (
            <View style={styles.emptyState}>
              <Feather name="inbox" size={48} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No inventories yet</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Tap + to create your first regeneration inventory object
              </Text>
            </View>
          )
        }
      />

      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowModal(false)} hitSlop={8}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingId ? "Edit Inventory" : "New Inventory"}
            </Text>
            <TouchableOpacity onPress={handleSave} disabled={!form.name.trim() || saving} hitSlop={8}>
              <Text style={[styles.modalSave, { color: form.name.trim() ? colors.primary : colors.mutedForeground }]}>
                {saving ? "Saving..." : "Save"}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Name *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder="e.g. Björkäng block A"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
              returnKeyType="next"
            />
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Area (hectares)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.hectares}
              onChangeText={(v) => setForm((f) => ({ ...f, hectares: v }))}
              placeholder="e.g. 12.5"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad"
              returnKeyType="next"
            />
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Comments</Text>
            <TextInput
              style={[styles.input, styles.textarea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              value={form.comments}
              onChangeText={(v) => setForm((f) => ({ ...f, comments: v }))}
              placeholder="Additional notes or metadata..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={4}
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
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 28, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { padding: 16, gap: 12 },
  listEmpty: { flex: 1, justifyContent: "center" },
  card: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  iconWrap: { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  cardActions: { flexDirection: "row", gap: 8 },
  actionBtn: { padding: 4 },
  cardTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  cardMeta: { fontSize: 13, fontFamily: "Inter_400Regular", marginBottom: 10 },
  cardStats: { flexDirection: "row", gap: 8, marginBottom: 8 },
  statBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  comments: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18, marginTop: 4 },
  emptyState: { alignItems: "center", padding: 40, gap: 12 },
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
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6, marginTop: 16 },
  input: { borderRadius: 10, borderWidth: 1, padding: 13, fontSize: 16, fontFamily: "Inter_400Regular" },
  textarea: { minHeight: 100 },
});
