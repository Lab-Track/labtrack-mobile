import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { BottomNavBar } from "@/components/bottom-nav-bar";
import { WrenchIcon } from "@/components/wrench-icon";
import {
  ApiError,
  getStudentByRegistration,
  listActiveLoans,
  listEquipment,
  type Equipment,
  type Loan,
} from "@/lib/api";
import { daysOverdue, isOverdue } from "@/lib/loans";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    warning: require("@/assets/images/devolucao/icon-warning-dark.svg"),
    item: require("@/assets/images/equipamentos/icon-item-dark.svg"),
    phone: require("@/assets/images/detalhe-equipamento/icon-phone-dark.svg"),
  },
  light: {
    decor: null,
    warning: require("@/assets/images/devolucao/icon-warning-light.svg"),
    item: require("@/assets/images/equipamentos/icon-item-light.svg"),
    phone: require("@/assets/images/detalhe-equipamento/icon-phone-light.svg"),
  },
};

// Mesmo limite do painel web: a lista de equipamentos em manutenção costuma ser pequena.
const MAINTENANCE_LIMIT = 50;
const AMBER = "#d1891a";

type AlertItem = {
  loanId: number;
  studentName: string;
  equipmentName: string;
  quantity: number;
  phone: string | null;
  days: number;
};

/** Um card por aluno+equipamento com telefone, buscando o contato só uma vez por matrícula. */
async function buildAlerts(token: string, overdueLoans: Loan[]): Promise<AlertItem[]> {
  const registrations = [
    ...new Set(overdueLoans.map((loan) => loan.studentRegistrationNumber).filter(Boolean)),
  ];
  const phoneByRegistration = new Map<string, string | null>();
  await Promise.all(
    registrations.map(async (registration) => {
      const student = await getStudentByRegistration(token, registration).catch(() => null);
      phoneByRegistration.set(registration, student?.phone ?? null);
    }),
  );

  return overdueLoans
    .map((loan) => ({
      loanId: loan.loanId,
      studentName: loan.studentName,
      equipmentName: loan.equipmentName,
      quantity: loan.quantity,
      phone: loan.studentRegistrationNumber ? (phoneByRegistration.get(loan.studentRegistrationNumber) ?? null) : null,
      days: daysOverdue(loan),
    }))
    .sort((a, b) => b.days - a.days);
}

export default function AlertasDeAtraso() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [result, setResult] = useState<{
    items: AlertItem[];
    maintenance: Equipment[];
    error: string | null;
  } | null>(null);
  const loading = result === null;

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let cancelled = false;

      // Mesmos alertas do painel web: devoluções atrasadas e equipamentos em manutenção.
      Promise.all([
        listActiveLoans(session.token),
        listEquipment(session.token, { status: "MANUTENCAO", size: MAINTENANCE_LIMIT }),
      ])
        .then(async ([loans, maintenancePage]) => {
          const alerts = await buildAlerts(session.token, loans.filter(isOverdue));
          if (!cancelled) setResult({ items: alerts, maintenance: maintenancePage.content, error: null });
        })
        .catch((e) => {
          if (cancelled) return;
          setResult({
            items: [],
            maintenance: [],
            error: e instanceof ApiError ? e.message : "Erro ao carregar os alertas.",
          });
        });

      return () => {
        cancelled = true;
      };
    }, [session]),
  );

  const items = result?.items ?? [];
  const maintenance = result?.maintenance ?? [];
  const mutedText = isDark ? "rgba(255,255,255,0.5)" : "rgba(15,23,42,0.5)";
  const red = isDark ? "#e54738" : "#d13326";
  const cardStyle = isDark ? { backgroundColor: colors.card } : [{ backgroundColor: "#ffffff" }, styles.shadow];

  const subtitle = useMemo(() => {
    if (loading) return " ";
    const parts: string[] = [];
    if (items.length > 0) {
      parts.push(`${items.length} ${items.length === 1 ? "devolução atrasada" : "devoluções atrasadas"}`);
    }
    if (maintenance.length > 0) {
      parts.push(`${maintenance.length} em manutenção`);
    }
    return parts.length > 0 ? parts.join(" · ") : "Nenhum alerta no momento";
  }, [loading, items.length, maintenance.length]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.title }]}>Alertas</Text>
          <Text style={[styles.headerSubtitle, { color: mutedText }]}>{subtitle}</Text>
        </View>

        {result?.error ? (
          <View style={styles.centerState}>
            <Text style={[styles.errorText, { color: colors.error }]}>{result.error}</Text>
          </View>
        ) : loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.title} />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.loanId)}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              items.length > 0 ? (
                <View
                  style={[
                    styles.warning,
                    isDark
                      ? { backgroundColor: "rgba(229,71,56,0.1)", borderColor: "rgba(229,71,56,0.3)" }
                      : { backgroundColor: "rgba(209,51,38,0.08)", borderColor: "rgba(209,51,38,0.25)" },
                  ]}
                >
                  <Image source={img.warning} style={styles.warningIcon} />
                  <Text style={[styles.warningText, { color: red }]}>
                    Itens abaixo passaram da data de devolução prevista.
                  </Text>
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              maintenance.length === 0 ? (
                <View style={styles.centerState}>
                  <Text style={[styles.emptyText, { color: mutedText }]}>Nenhum alerta no momento.</Text>
                </View>
              ) : undefined
            }
            ListFooterComponent={
              maintenance.length > 0 ? (
                <View style={[styles.section, items.length > 0 && styles.sectionSpaced]}>
                  <Text style={[styles.sectionTitle, { color: colors.title }]}>Em manutenção</Text>
                  {maintenance.map((equipment) => (
                    <Pressable
                      key={equipment.id}
                      style={[styles.card, cardStyle]}
                      onPress={() =>
                        router.push({
                          pathname: "/detalhe-equipamento",
                          params: { equipmentId: String(equipment.id) },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${equipment.nome} está em manutenção. Abrir detalhe`}
                    >
                      <View style={[styles.itemIconCircle, { backgroundColor: "rgba(209,137,26,0.15)" }]}>
                        <WrenchIcon size={18} color={AMBER} />
                      </View>
                      <View style={styles.cardInfo}>
                        <Text style={[styles.studentName, { color: colors.title }]} numberOfLines={1}>
                          Manutenção necessária
                        </Text>
                        <Text style={[styles.equipmentLine, { color: mutedText }]} numberOfLines={2}>
                          {equipment.nome} está em manutenção
                        </Text>
                      </View>
                      <Text style={[styles.chevron, { color: mutedText }]}>›</Text>
                    </Pressable>
                  ))}
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <View style={[styles.card, cardStyle]}>
                {isDark ? (
                  <Image source={img.item} style={styles.itemIconDark} />
                ) : (
                  <View style={styles.itemIconCircle}>
                    <Image source={img.item} style={styles.itemIconLight} />
                  </View>
                )}
                <View style={styles.cardInfo}>
                  <Text style={[styles.studentName, { color: colors.title }]} numberOfLines={1}>
                    {item.studentName}
                  </Text>
                  <Text style={[styles.equipmentLine, { color: mutedText }]} numberOfLines={1}>
                    {item.equipmentName}
                    {item.quantity > 1 ? ` · ${item.quantity} un.` : ""}
                  </Text>
                  {!!item.phone && (
                    <Text style={[styles.equipmentLine, { color: mutedText }]} numberOfLines={1}>
                      {item.phone}
                    </Text>
                  )}
                </View>
                <View style={styles.cardAside}>
                  <View style={styles.daysBlock}>
                    <Text style={[styles.daysNumber, { color: red }]}>{item.days}d</Text>
                    <Text style={[styles.daysLabel, { color: mutedText }]}>atraso</Text>
                  </View>
                  {!!item.phone && (
                    <Pressable
                      style={[
                        styles.callButton,
                        isDark
                          ? { backgroundColor: "rgba(229,71,56,0.15)", borderColor: "rgba(229,71,56,0.3)" }
                          : { backgroundColor: "rgba(209,51,38,0.12)", borderColor: "rgba(209,51,38,0.25)" },
                      ]}
                      onPress={() => Linking.openURL(`tel:${item.phone}`)}
                      accessibilityRole="button"
                      accessibilityLabel={`Ligar para ${item.studentName}`}
                    >
                      <Image source={img.phone} style={styles.callIcon} />
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          />
        )}
      </SafeAreaView>

      <BottomNavBar active="alertas" />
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
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 12,
  },
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  warning: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  warningIcon: {
    width: 18,
    height: 18,
  },
  warningText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 11.5,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
  },
  itemIconDark: {
    width: 42,
    height: 42,
  },
  itemIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: "rgba(111,77,232,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  itemIconLight: {
    width: 18,
    height: 18,
  },
  cardInfo: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  equipmentLine: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
  },
  cardAside: {
    alignItems: "flex-end",
    gap: 7,
  },
  daysBlock: {
    alignItems: "flex-end",
  },
  daysNumber: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  daysLabel: {
    fontFamily: fonts.regular,
    fontSize: 9,
  },
  callButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    gap: 12,
  },
  sectionSpaced: {
    marginTop: 12,
  },
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  chevron: {
    fontSize: 22,
    lineHeight: 24,
  },
  callIcon: {
    width: 14,
    height: 14,
  },
});
