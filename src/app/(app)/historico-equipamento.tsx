import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { ApiError, getEquipmentHistory, type EquipmentHistoryEvent } from "@/lib/api";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-dark.svg"),
  },
  light: {
    decor: null,
    back: require("@/assets/images/dados-emprestimo/icon-back-light.svg"),
  },
};
const nodeInUse = require("@/assets/images/historico/icon-node-in-use.svg");
const nodeReturned = require("@/assets/images/historico/icon-node-returned.svg");

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function formatShortDate(iso: string, currentYear: number): string {
  const d = new Date(iso);
  const base = `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === currentYear ? base : `${base} ${d.getFullYear()}`;
}

type LoanHistory = {
  loanId: number;
  studentName: string;
  professorName: string;
  checkoutDate: string | null;
  checkedOut: number;
  returned: number;
  lastReturnDate: string | null;
};

/** A API devolve eventos (RETIRADA/DEVOLUCAO); o protótipo mostra um card por empréstimo. */
function groupByLoan(events: EquipmentHistoryEvent[]): LoanHistory[] {
  const byLoan = new Map<number, LoanHistory>();
  for (const event of events) {
    const entry = byLoan.get(event.loanId) ?? {
      loanId: event.loanId,
      studentName: event.studentName,
      professorName: event.professorName,
      checkoutDate: null,
      checkedOut: 0,
      returned: 0,
      lastReturnDate: null,
    };
    if (event.eventType === "RETIRADA") {
      entry.checkoutDate = event.eventDate;
      entry.checkedOut += event.quantity ?? 0;
    } else if (event.eventType === "DEVOLUCAO") {
      entry.returned += event.quantity ?? 0;
      if (!entry.lastReturnDate || event.eventDate > entry.lastReturnDate) entry.lastReturnDate = event.eventDate;
    }
    byLoan.set(event.loanId, entry);
  }
  return [...byLoan.values()].sort((a, b) => (b.checkoutDate ?? "").localeCompare(a.checkoutDate ?? ""));
}

export default function HistoricoDoEquipamento() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const { equipmentId, equipmentName } = useLocalSearchParams<{ equipmentId: string; equipmentName: string }>();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [result, setResult] = useState<{
    key: string;
    events: EquipmentHistoryEvent[];
    error: string | null;
  } | null>(null);
  const [currentYear] = useState(() => new Date().getFullYear());

  const loading = result?.key !== equipmentId;
  const error = loading ? null : (result?.error ?? null);
  const loans = useMemo(() => groupByLoan(result?.events ?? []), [result]);

  useEffect(() => {
    if (!session || !equipmentId) return;
    let cancelled = false;
    const key = equipmentId;

    getEquipmentHistory(session.token, Number(key))
      .then((page) => {
        if (!cancelled) setResult({ key, events: page.content, error: null });
      })
      .catch((e) => {
        if (cancelled) return;
        setResult({
          key,
          events: [],
          error: e instanceof ApiError ? e.message : "Erro ao carregar o histórico.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [session, equipmentId]);

  const mutedText = isDark ? "rgba(255,255,255,0.5)" : "rgba(15,23,42,0.5)";
  const green = isDark ? "#00b226" : "#008c26";
  const red = isDark ? "#e54738" : "#d13326";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
              <Image source={img.back} style={styles.backIcon} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: colors.title }]}>Histórico</Text>
          </View>
          {!!equipmentName && (
            <Text style={[styles.headerSubtitle, { color: mutedText }]} numberOfLines={1}>
              {equipmentName}
            </Text>
          )}
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.title} />
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={[styles.stateText, { color: colors.error }]}>{error}</Text>
          </View>
        ) : loans.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={[styles.stateText, { color: mutedText }]}>Este equipamento ainda não foi emprestado.</Text>
          </View>
        ) : (
          <FlatList
            data={loans}
            keyExtractor={(loan) => String(loan.loanId)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={isDark ? styles.listDark : styles.listLight}
            style={isDark ? styles.timelineWrapper : undefined}
            renderItem={({ item: loan }) => {
              const done = loan.checkedOut > 0 && loan.returned >= loan.checkedOut;
              const partial = !done && loan.returned > 0;
              const returnText = done
                ? `Devolução: ${loan.lastReturnDate ? formatShortDate(loan.lastReturnDate, currentYear) : "—"}`
                : partial
                  ? `Devolução: ${loan.returned} de ${loan.checkedOut} un.`
                  : "Devolução: pendente";

              return (
                <View style={styles.item}>
                  {isDark && (
                    <View style={[styles.node, { borderColor: colors.background }]}>
                      <Image source={done ? nodeReturned : nodeInUse} style={styles.nodeIcon} />
                    </View>
                  )}
                  <View
                    style={[
                      styles.card,
                      isDark ? { backgroundColor: colors.card } : [{ backgroundColor: "#ffffff" }, styles.shadow],
                    ]}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.cardNames}>
                        <Text style={[styles.studentName, { color: colors.title }]} numberOfLines={1}>
                          {loan.studentName}
                        </Text>
                        <Text style={[styles.smallText, { color: mutedText }]} numberOfLines={1}>
                          {loan.professorName}
                          {loan.checkedOut > 1 ? ` · ${loan.checkedOut} unidades` : ""}
                        </Text>
                      </View>
                      <Text style={[styles.statusText, { color: done ? green : "#6f4de8" }]}>
                        {done ? "Devolvido" : "Em uso"}
                      </Text>
                    </View>
                    <View style={styles.dates}>
                      <Text style={[styles.smallText, { color: mutedText }]}>
                        Saída: {loan.checkoutDate ? formatShortDate(loan.checkoutDate, currentYear) : "—"}
                      </Text>
                      <Text style={[styles.smallText, { color: done ? mutedText : red }]}>{returnText}</Text>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: "hidden",
  },
  decor: {
    position: "absolute",
    left: -8,
    top: -209,
    width: 663.085,
    height: 444.052,
    transform: [{ rotate: "180deg" }, { scaleY: -1 }],
  },
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 3,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  stateText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    textAlign: "center",
  },
  // Tema escuro: linha do tempo à esquerda com um marcador por empréstimo.
  // A lista começa 10px antes da linha para o marcador (que fica à esquerda dela) não ser cortado.
  timelineWrapper: {
    marginLeft: 24,
    marginRight: 20,
    marginBottom: 24,
  },
  listDark: {
    marginLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: "rgba(255,255,255,0.12)",
    paddingLeft: 18,
    paddingTop: 8,
    gap: 16,
  },
  listLight: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 12,
  },
  item: {
    position: "relative",
  },
  node: {
    position: "absolute",
    left: -30,
    top: 2,
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 3,
    backgroundColor: "#0e1130",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  nodeIcon: {
    width: 11,
    height: 11,
  },
  card: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  cardNames: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  statusText: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
  },
  dates: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 2,
  },
  smallText: {
    fontFamily: fonts.regular,
    fontSize: 10,
  },
});
