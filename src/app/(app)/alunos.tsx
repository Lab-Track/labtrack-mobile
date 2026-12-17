import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { BottomNavBar } from "@/components/bottom-nav-bar";
import {
  ApiError,
  getStudentActiveLoans,
  getStudentByRegistration,
  listStudents,
  type ActiveLoan,
  type Student,
  type StudentSummary,
} from "@/lib/api";
import { formatDayMonth } from "@/lib/loans";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-dark.svg"),
    idCard: require("@/assets/images/alunos/icon-idcard-dark.svg"),
    reliability: require("@/assets/images/alunos/icon-reliability-dark.svg"),
    item: require("@/assets/images/equipamentos/icon-item-dark.svg"),
  },
  light: {
    decor: null,
    back: require("@/assets/images/dados-emprestimo/icon-back-light.svg"),
    idCard: require("@/assets/images/alunos/icon-idcard-light.svg"),
    reliability: require("@/assets/images/alunos/icon-reliability-light.svg"),
    item: require("@/assets/images/equipamentos/icon-item-light.svg"),
  },
};
const searchIcon = require("@/assets/images/alunos/icon-search.svg");
const addIcon = require("@/assets/images/equipamentos/icon-add.svg");

/** RN07: abaixo de 50% o aluno fica bloqueado para novos empréstimos. */
const MIN_RELIABILITY = 50;
const ITEM_STATUS_LOANED = "loaned";
const PAGE_SIZE = 30;
// Espera o técnico parar de digitar antes de buscar na API.
const SEARCH_DEBOUNCE_MS = 350;

type HeldItem = {
  key: string;
  equipmentId: number;
  equipmentName: string;
  units: number;
  dueDate: string;
  overdueDays: number | null;
};

function overdueDays(iso: string): number | null {
  const diff = Date.now() - new Date(iso).getTime();
  return diff > 0 ? Math.floor(diff / 86_400_000) : null;
}

/** Um card por equipamento de cada empréstimo, só com as unidades ainda emprestadas. */
function heldItems(loans: ActiveLoan[]): HeldItem[] {
  const result: HeldItem[] = [];
  for (const loan of loans) {
    const dueDate = loan.extendedDate ?? loan.expectedReturnDate;
    const byEquipment = new Map<number, HeldItem>();
    for (const item of loan.items ?? []) {
      if (item.itemStatus !== ITEM_STATUS_LOANED) continue;
      const existing = byEquipment.get(item.equipmentId);
      if (existing) {
        existing.units += 1;
      } else {
        byEquipment.set(item.equipmentId, {
          key: `${loan.loanId}-${item.equipmentId}`,
          equipmentId: item.equipmentId,
          equipmentName: item.equipmentName,
          units: 1,
          dueDate,
          overdueDays: overdueDays(dueDate),
        });
      }
    }
    result.push(...byEquipment.values());
  }
  return result.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
}

type StudentList = {
  key: string;
  items: StudentSummary[];
  page: number;
  last: boolean;
  total: number;
  error: string | null;
};

export default function Alunos() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [list, setList] = useState<StudentList | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Matrícula do aluno aberto; vazia mostra a lista.
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    key: string;
    student: Student | null;
    loans: ActiveLoan[];
    error: string | null;
  } | null>(null);

  const loading = !!query && result?.key !== query;
  const current = !loading && result?.key === query ? result : null;
  const items = useMemo(() => heldItems(current?.loans ?? []), [current]);

  useEffect(() => {
    if (!session || !query) return;
    let cancelled = false;
    const key = query;

    Promise.all([getStudentByRegistration(session.token, key), getStudentActiveLoans(session.token, key)])
      .then(([student, loans]) => {
        if (!cancelled) setResult({ key, student, loans, error: null });
      })
      .catch((e) => {
        if (cancelled) return;
        setResult({
          key,
          student: null,
          loans: [],
          error: e instanceof ApiError ? e.message : "Erro ao consultar o aluno.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [session, query]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  // Busca ao focar a tela, pra incluir alunos cadastrados em outra tela.
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let cancelled = false;
      const key = search;

      listStudents(session.token, { search: key || undefined, size: PAGE_SIZE })
        .then((page) => {
          if (cancelled) return;
          setList({ key, items: page.content, page: 0, last: page.last, total: page.totalElements, error: null });
        })
        .catch((e) => {
          if (cancelled) return;
          setList({
            key,
            items: [],
            page: 0,
            last: true,
            total: 0,
            error: e instanceof ApiError ? e.message : "Erro ao carregar alunos.",
          });
        });

      return () => {
        cancelled = true;
      };
    }, [session, search]),
  );

  async function loadMore() {
    if (!session || !list || list.last || loadingMore) return;
    const key = list.key;
    setLoadingMore(true);
    try {
      const page = await listStudents(session.token, { search: key || undefined, page: list.page + 1, size: PAGE_SIZE });
      setList((prev) =>
        prev && prev.key === key
          ? { ...prev, items: [...prev.items, ...page.content], page: list.page + 1, last: page.last }
          : prev,
      );
    } catch (e) {
      setList((prev) =>
        prev && prev.key === key
          ? { ...prev, error: e instanceof ApiError ? e.message : "Erro ao carregar mais alunos." }
          : prev,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  const listLoading = list?.key !== search;

  // Botão voltar do Android fecha o aluno aberto em vez de sair da aba.
  useEffect(() => {
    if (!query) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setQuery("");
      return true;
    });
    return () => subscription.remove();
  }, [query]);

  function searchNow() {
    setQuery("");
    setSearch(input.trim());
  }

  const mutedText = isDark ? "rgba(255,255,255,0.5)" : "rgba(15,23,42,0.5)";
  const red = isDark ? "#e54738" : "#d13326";
  const green = isDark ? "#00b226" : "#008c26";
  const redBackground = isDark ? "rgba(229,71,56,0.15)" : "rgba(209,51,38,0.13)";
  const cardStyle = isDark ? { backgroundColor: colors.card } : [{ backgroundColor: "#ffffff" }, styles.shadow];

  const student = current?.student ?? null;
  const hasPendency = items.some((item) => item.overdueDays !== null);
  const reliability = student?.reliabilityRate ?? null;
  const reliabilityLow = reliability !== null && reliability < MIN_RELIABILITY;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          {!!query && (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Voltar para a lista de alunos"
            >
              <Image source={img.back} style={styles.backIcon} />
            </Pressable>
          )}
          <Text style={[styles.headerTitle, { color: colors.title }]}>{query ? "Aluno" : "Alunos"}</Text>
        </View>

        {!query && (
          <View style={styles.searchArea}>
            <View
              style={[
                styles.searchBar,
                isDark
                  ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.12)", borderWidth: 1 }
                  : [{ backgroundColor: "#ffffff" }, styles.shadow],
              ]}
            >
              <Image source={img.idCard} style={styles.icon16} />
              <TextInput
                style={[styles.searchInput, { color: colors.inputText }]}
                placeholder="Buscar por nome ou matrícula"
                placeholderTextColor={colors.placeholder}
                value={input}
                onChangeText={(text) => {
                  setInput(text);
                  setQuery("");
                }}
                onSubmitEditing={searchNow}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
              />
              <Pressable onPress={searchNow} hitSlop={8} accessibilityRole="button" accessibilityLabel="Buscar">
                <Image source={searchIcon} style={styles.icon16} />
              </Pressable>
            </View>
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {!query ? (
            listLoading && !list ? (
              <ActivityIndicator color={colors.title} style={styles.loader} />
            ) : list?.error && list.items.length === 0 ? (
              <Text style={[styles.stateText, { color: colors.error }]}>{list.error}</Text>
            ) : (
              <>
                <Text style={[styles.sectionTitle, { color: mutedText }]}>
                  {listLoading
                    ? "BUSCANDO..."
                    : search
                      ? `${list?.total ?? 0} ${list?.total === 1 ? "ALUNO ENCONTRADO" : "ALUNOS ENCONTRADOS"}`
                      : `${list?.total ?? 0} ${list?.total === 1 ? "ALUNO CADASTRADO" : "ALUNOS CADASTRADOS"}`}
                </Text>
                {!listLoading && list?.items.length === 0 ? (
                  <Text style={[styles.stateText, { color: mutedText }]}>
                    {search ? `Nenhum aluno encontrado para "${search}".` : "Nenhum aluno cadastrado."}
                  </Text>
                ) : (
                  list?.items.map((item) => (
                    <Pressable
                      key={item.id}
                      style={[styles.itemCard, cardStyle, listLoading && styles.stale]}
                      onPress={() => setQuery(item.registrationNumber)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.name}, matrícula ${item.registrationNumber}${item.overdue ? ", com pendência" : ""}`}
                    >
                      <View style={styles.itemInfo}>
                        <Text style={[styles.itemName, { color: colors.title }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={[styles.itemSubtitle, { color: mutedText }]} numberOfLines={1}>
                          {[`Matrícula ${item.registrationNumber}`, item.professorName].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                      {item.overdue ? (
                        <View style={[styles.badge, { backgroundColor: redBackground }]}>
                          <View style={[styles.badgeDot, { backgroundColor: red }]} />
                          <Text style={[styles.badgeLabel, { color: red }]}>Pendência</Text>
                        </View>
                      ) : (
                        <View style={[styles.badge, { backgroundColor: "rgba(0,178,38,0.15)" }]}>
                          <View style={[styles.badgeDot, { backgroundColor: green }]} />
                          <Text style={[styles.badgeLabel, { color: green }]}>Em dia</Text>
                        </View>
                      )}
                    </Pressable>
                  ))
                )}
                {!!list?.error && list.items.length > 0 && (
                  <Text style={[styles.stateText, { color: colors.error }]}>{list.error}</Text>
                )}
                {!listLoading && list && !list.last && (
                  <Pressable
                    style={[styles.loadMore, cardStyle]}
                    onPress={loadMore}
                    disabled={loadingMore}
                    accessibilityRole="button"
                  >
                    {loadingMore ? (
                      <ActivityIndicator color={colors.title} />
                    ) : (
                      <Text style={[styles.loadMoreText, { color: colors.title }]}>Carregar mais</Text>
                    )}
                  </Pressable>
                )}
              </>
            )
          ) : loading ? (
            <ActivityIndicator color={colors.title} style={styles.loader} />
          ) : current?.error ? (
            <Text style={[styles.stateText, { color: colors.error }]}>{current.error}</Text>
          ) : !student ? (
            <Text style={[styles.stateText, { color: mutedText }]}>Nenhum aluno com a matrícula {query}.</Text>
          ) : (
            <>
              <View style={styles.studentRow}>
                <View style={styles.studentInfo}>
                  <Text style={[styles.studentName, { color: colors.title }]} numberOfLines={1}>
                    {student.name}
                  </Text>
                  <Text style={[styles.contact, { color: mutedText }]} numberOfLines={2}>
                    {[student.email, student.phone].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                {hasPendency ? (
                  <View style={[styles.badge, { backgroundColor: redBackground }]}>
                    <View style={[styles.badgeDot, { backgroundColor: red }]} />
                    <Text style={[styles.badgeLabel, { color: red }]}>Pendência</Text>
                  </View>
                ) : (
                  <View style={[styles.badge, { backgroundColor: "rgba(0,178,38,0.15)" }]}>
                    <View style={[styles.badgeDot, { backgroundColor: green }]} />
                    <Text style={[styles.badgeLabel, { color: green }]}>Em dia</Text>
                  </View>
                )}
              </View>

              {reliability !== null && (
                <View style={styles.reliabilityRow}>
                  <Image
                    source={img.reliability}
                    style={styles.icon14}
                    tintColor={reliabilityLow ? undefined : green}
                  />
                  <Text style={[styles.reliabilityText, { color: reliabilityLow ? red : green }]}>
                    Taxa de confiabilidade: {Math.round(reliability)}%
                  </Text>
                </View>
              )}

              <Text style={[styles.sectionTitle, { color: mutedText }]}>EQUIPAMENTOS EM MÃOS</Text>
              {items.length === 0 ? (
                <Text style={[styles.emptySection, { color: mutedText }]}>Nenhum equipamento emprestado.</Text>
              ) : (
                items.map((item) => {
                  const overdue = item.overdueDays !== null;
                  const due = formatDayMonth(item.dueDate);
                  const subtitle = [
                    item.units > 1 ? `${item.units} un.` : null,
                    overdue ? `venceu ${due}` : `vence ${due}`,
                    (item.overdueDays ?? 0) > 0 ? `${item.overdueDays}d atraso` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <Pressable
                      key={item.key}
                      style={[styles.itemCard, cardStyle]}
                      onPress={() =>
                        router.push({
                          pathname: "/detalhe-equipamento",
                          params: { equipmentId: String(item.equipmentId) },
                        })
                      }
                      accessibilityRole="button"
                    >
                      {isDark ? (
                        <Image source={img.item} style={styles.itemIconDark} />
                      ) : (
                        <View style={styles.itemIconCircle}>
                          <Image source={img.item} style={styles.itemIconLight} />
                        </View>
                      )}
                      <View style={styles.itemInfo}>
                        <Text style={[styles.itemName, { color: colors.title }]} numberOfLines={1}>
                          {item.equipmentName}
                        </Text>
                        <Text style={[styles.itemSubtitle, { color: mutedText }]} numberOfLines={1}>
                          {subtitle}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: overdue ? redBackground : "rgba(111,77,232,0.15)" },
                        ]}
                      >
                        <View style={[styles.badgeDot, { backgroundColor: overdue ? red : "#6f4de8" }]} />
                        <Text style={[styles.badgeLabel, { color: overdue ? red : "#6f4de8" }]}>
                          {overdue ? "Atrasado" : "Emprestado"}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      <Pressable
        style={styles.fab}
        onPress={() => router.push("/cadastrar-aluno")}
        accessibilityRole="button"
        accessibilityLabel="Cadastrar aluno"
      >
        <Image source={addIcon} style={styles.fabIcon} />
      </Pressable>

      <BottomNavBar active="alunos" />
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
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    // Espaço pro botão "+" não cobrir o último item.
    paddingBottom: 96,
    gap: 14,
  },
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  searchArea: {
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13,
    padding: 0,
  },
  icon16: {
    width: 16,
    height: 16,
  },
  icon14: {
    width: 14,
    height: 14,
  },
  loader: {
    marginTop: 24,
  },
  stateText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 24,
    paddingHorizontal: 12,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  studentInfo: {
    flex: 1,
    gap: 2,
  },
  studentName: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  contact: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeLabel: {
    fontFamily: fonts.medium,
    fontSize: 10,
  },
  reliabilityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reliabilityText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  emptySection: {
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
  },
  itemIconDark: {
    width: 40,
    height: 40,
  },
  itemIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: "rgba(111,77,232,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  itemIconLight: {
    width: 18,
    height: 18,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
  },
  itemSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  stale: {
    opacity: 0.5,
  },
  loadMore: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 14,
  },
  loadMoreText: {
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 96,
    width: 52,
    height: 52,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
    alignItems: "center",
    justifyContent: "center",
  },
  fabIcon: {
    width: 22,
    height: 22,
  },
});
