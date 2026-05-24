import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useInventory } from "@/context/InventoryContext";
import { useColors } from "@/hooks/useColors";
import { calculateInventoryStats, fmt, fmtInt, plotAreaM2 } from "@/utils/calculations";

export default function StatsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const { inventories, getPlotsForInventory, getAllEntriesForInventory } = useInventory();
  const inventory = inventories.find((i) => i.id === id);
  const plots = getPlotsForInventory(id ?? "");
  const allEntries = getAllEntriesForInventory(id ?? "");

  useLayoutEffect(() => {
    navigation.setOptions({ title: "Statistik" });
  }, []);

  if (!inventory) {
    return (
      <View style={[s.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Hygget hittades inte.</Text>
      </View>
    );
  }

  if (plots.length === 0) {
    return (
      <View style={[s.center, { backgroundColor: colors.background }]}>
        <Feather name="bar-chart-2" size={48} color={colors.mutedForeground} />
        <Text style={[s.emptyTitle, { color: colors.foreground }]}>Ingen data ännu</Text>
        <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
          Lägg till provytor för att se statistik
        </Text>
      </View>
    );
  }

  const stats = calculateInventoryStats(plots, allEntries);
  const ciLow = Math.max(0, Math.round(stats.meanPlantsPerHa - stats.ci95));
  const ciHigh = Math.round(stats.meanPlantsPerHa + stats.ci95);
  const damagePct =
    stats.totalTrees > 0
      ? fmt((stats.totalDamaged / stats.totalTrees) * 100, 1)
      : "0.0";

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const maxPerHa = Math.max(...stats.speciesStats.map((s) => s.perHa + s.damagedPerHa + s.deadPerHa), 1);

  return (
    <ScrollView
      style={[s.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: bottomPad + 24 }}
    >
      {/* Top summary */}
      <View style={[s.summaryCard, { backgroundColor: colors.primary }]}>
        <Text style={s.summaryCardTitle}>Beståndshälsa</Text>
        <View style={s.healthBarBg}>
          <View style={[s.healthBarFill, { width: `${stats.healthPercent}%` }]} />
        </View>
        <Text style={s.healthPct}>{stats.healthPercent}% frisk</Text>

        <View style={s.mainStatsRow}>
          <MainStat
            label="Totalt/ha"
            value={`${fmtInt(stats.meanPlantsPerHa)} ±${fmtInt(stats.ci95)}`}
            sub="95% KI"
          />
          <View style={s.mainStatDiv} />
          <MainStat
            label="Skadade/ha"
            value={fmtInt(stats.damagedPerHa)}
            sub={`${damagePct}% av best.`}
          />
          <View style={s.mainStatDiv} />
          <MainStat
            label="Döda/ha"
            value={fmtInt(stats.deadPerHa)}
            sub={`${stats.totalDead} st tot.`}
          />
        </View>
      </View>

      {/* Species chart */}
      {stats.speciesStats.length > 0 && (
        <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.foreground }]}>
            Fördelning per Trädart (St/ha)
          </Text>
          {stats.speciesStats
            .sort((a, b) => b.perHa - a.perHa)
            .map((sp) => {
              const total = sp.perHa + sp.damagedPerHa + sp.deadPerHa;
              const healthyW = (sp.perHa / maxPerHa) * 100;
              const damagedW = (sp.damagedPerHa / maxPerHa) * 100;
              const deadW = (sp.deadPerHa / maxPerHa) * 100;
              return (
                <View key={sp.species} style={s.barRow}>
                  <Text style={[s.barLabel, { color: colors.foreground }]} numberOfLines={1}>
                    {sp.species}
                  </Text>
                  <View style={s.barTrack}>
                    {healthyW > 0 && (
                      <View style={[s.barSegment, { width: `${healthyW}%`, backgroundColor: colors.accent }]} />
                    )}
                    {damagedW > 0 && (
                      <View style={[s.barSegment, { width: `${damagedW}%`, backgroundColor: "#F59E0B" }]} />
                    )}
                    {deadW > 0 && (
                      <View style={[s.barSegment, { width: `${deadW}%`, backgroundColor: colors.destructive }]} />
                    )}
                  </View>
                  <Text style={[s.barValue, { color: colors.mutedForeground }]}>
                    {fmtInt(total)}
                  </Text>
                </View>
              );
            })}
          <View style={s.legend}>
            <LegendItem color={colors.accent} label="Friska" />
            <LegendItem color="#F59E0B" label="Skadade" />
            <LegendItem color={colors.destructive} label="Döda" />
          </View>
        </View>
      )}

      {/* Per-species table */}
      {stats.speciesStats.length > 0 && (
        <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.foreground }]}>Arter</Text>
          <View style={[s.tableHeader, { borderBottomColor: colors.border }]}>
            {["Art", "Totalt", "St/ha", "Skad/ha", "Döda/ha"].map((h) => (
              <Text key={h} style={[s.tableHead, { color: colors.mutedForeground, flex: h === "Art" ? 2 : 1 }]}>
                {h}
              </Text>
            ))}
          </View>
          {stats.speciesStats
            .sort((a, b) => b.total - a.total)
            .map((sp, i) => (
              <View
                key={sp.species}
                style={[
                  s.tableRow,
                  { borderBottomColor: colors.border },
                  i % 2 === 0 ? { backgroundColor: colors.background } : {},
                ]}
              >
                <Text style={[s.tableCell, { color: colors.foreground, flex: 2 }]}>{sp.species}</Text>
                <Text style={[s.tableCell, { color: colors.foreground }]}>{sp.total}</Text>
                <Text style={[s.tableCell, { color: colors.primary, fontFamily: "Inter_600SemiBold" as const }]}>
                  {fmtInt(sp.perHa)}
                </Text>
                <Text style={[s.tableCell, { color: "#D97706" }]}>{fmtInt(sp.damagedPerHa)}</Text>
                <Text style={[s.tableCell, { color: colors.destructive }]}>{fmtInt(sp.deadPerHa)}</Text>
              </View>
            ))}
        </View>
      )}

      {/* Technical data */}
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[s.cardTitle, { color: colors.foreground }]}>Tekniska data</Text>
        {[
          ["Total areal", `${inventory.areaHa} ha`],
          ["Inlagda provytor", `${stats.plotCount} st`],
          ["Medeltal/provyta", fmt(stats.meanPerPlot, 2)],
          ["Standardavvikelse (s)", fmt(stats.sdPlantsPerHa, 2)],
          ["95% KI (±)", `±${fmtInt(stats.ci95)} plantor/ha`],
          ["KI-intervall", `${ciLow}–${ciHigh} /ha`],
          ["Totalt döda plantor", `${stats.totalDead} st`],
          ["Totalt träd registrerade", `${stats.totalTrees} st`],
        ].map(([label, value]) => (
          <View key={label} style={[s.techRow, { borderBottomColor: colors.border }]}>
            <Text style={[s.techLabel, { color: colors.mutedForeground }]}>{label}</Text>
            <Text style={[s.techValue, { color: colors.foreground }]}>{value}</Text>
          </View>
        ))}
      </View>

      {/* Per-plot breakdown */}
      <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[s.cardTitle, { color: colors.foreground }]}>Per Provyta</Text>
        <View style={[s.tableHeader, { borderBottomColor: colors.border }]}>
          {["Nr", "Yta", "Plantor", "Skad", "Döda", "/ha"].map((h) => (
            <Text key={h} style={[s.tableHead, { color: colors.mutedForeground }]}>{h}</Text>
          ))}
        </View>
        {stats.plotStats.map((ps, i) => (
          <View
            key={ps.plotId}
            style={[
              s.tableRow,
              { borderBottomColor: colors.border },
              i % 2 === 0 ? { backgroundColor: colors.background } : {},
            ]}
          >
            <Text style={[s.tableCell, { color: colors.foreground }]}>{ps.plotNumber}</Text>
            <Text style={[s.tableCell, { color: colors.mutedForeground }]}>{fmt(ps.areaM2, 0)} m²</Text>
            <Text style={[s.tableCell, { color: colors.foreground }]}>{ps.liveCount}</Text>
            <Text style={[s.tableCell, { color: "#D97706" }]}>{ps.damagedCount}</Text>
            <Text style={[s.tableCell, { color: colors.destructive }]}>{ps.deadCount}</Text>
            <Text style={[s.tableCell, { color: colors.primary, fontFamily: "Inter_600SemiBold" as const }]}>
              {fmtInt(ps.plantsPerHa)}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function MainStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.mainStat}>
      <Text style={s.mainStatLabel}>{label}</Text>
      <Text style={s.mainStatValue}>{value}</Text>
      {sub ? <Text style={s.mainStatSub}>{sub}</Text> : null}
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const colors = useColors();
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={[s.legendLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },

  summaryCard: { margin: 16, marginBottom: 12, borderRadius: 14, padding: 16 },
  summaryCardTitle: { color: "rgba(255,255,255,0.7)", fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  healthBarBg: { height: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 4, overflow: "hidden", marginBottom: 4 },
  healthBarFill: { height: "100%", backgroundColor: "#74C69D", borderRadius: 4 },
  healthPct: { color: "#fff", fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 14 },
  mainStatsRow: { flexDirection: "row", justifyContent: "space-around" },
  mainStat: { alignItems: "center" },
  mainStatLabel: { color: "rgba(255,255,255,0.65)", fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.4 },
  mainStatValue: { color: "#fff", fontSize: 18, fontFamily: "Inter_700Bold", marginTop: 2 },
  mainStatSub: { color: "rgba(255,255,255,0.65)", fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  mainStatDiv: { width: 1, backgroundColor: "rgba(255,255,255,0.2)" },

  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 14, borderWidth: 1, padding: 14 },
  cardTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 12 },

  barRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  barLabel: { width: 60, fontSize: 12, fontFamily: "Inter_500Medium" },
  barTrack: { flex: 1, height: 16, borderRadius: 8, flexDirection: "row", overflow: "hidden", backgroundColor: "#E8F0E9" },
  barSegment: { height: "100%" },
  barValue: { width: 36, fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "right" },
  legend: { flexDirection: "row", gap: 14, marginTop: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },

  tableHeader: { flexDirection: "row", paddingBottom: 8, borderBottomWidth: 1, marginBottom: 2 },
  tableHead: { flex: 1, fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.4 },
  tableRow: { flexDirection: "row", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  tableCell: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular" },

  techRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  techLabel: { fontSize: 14, fontFamily: "Inter_400Regular", flex: 1 },
  techValue: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
