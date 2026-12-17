import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { LoanPickerModal } from "@/components/loan-picker-modal";
import {
  ApiError,
  deleteEquipment,
  getEquipment,
  listActiveLoans,
  listEquipmentUnits,
  resolvePhotoUrl,
  updateUnitStatus,
  type Equipment,
  type EquipmentStatus,
  type EquipmentUnit,
  type Loan,
} from "@/lib/api";
import {
  daysOverdue,
  formatDayMonth,
  groupLoansByEquipmentName,
  isOverdue,
  loansForEquipment,
  startReturn,
} from "@/lib/loans";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-dark.svg"),
    item: require("@/assets/images/detalhe-equipamento/icon-item-dark.svg"),
    status: require("@/assets/images/detalhe-equipamento/icon-status-dark.svg"),
    history: require("@/assets/images/detalhe-equipamento/icon-history-dark.svg"),
    radioOff: require("@/assets/images/detalhe-equipamento/icon-radio-off-dark.svg"),
    edit: require("@/assets/images/detalhe-equipamento/icon-edit-dark.svg"),
  },
  light: {
    decor: null,
    back: require("@/assets/images/dados-emprestimo/icon-back-light.svg"),
    item: require("@/assets/images/detalhe-equipamento/icon-item-light.svg"),
    status: require("@/assets/images/detalhe-equipamento/icon-status-light.svg"),
    history: require("@/assets/images/detalhe-equipamento/icon-history-light.svg"),
    radioOff: require("@/assets/images/detalhe-equipamento/icon-radio-off-light.svg"),
    edit: require("@/assets/images/detalhe-equipamento/icon-edit-light.svg"),
  },
};
const swapIcon = require("@/assets/images/detalhe-equipamento/icon-swap.svg");
const trashIcon = require("@/assets/images/detalhe-equipamento/icon-trash.svg");
const radioOnIcon = require("@/assets/images/detalhe-equipamento/icon-radio-on.svg");

/** Status que o técnico pode escolher manualmente (EMPRESTADO é definido pelo empréstimo). */
const STATUS_OPTIONS: { key: EquipmentStatus; label: string }[] = [
  { key: "DISPONIVEL", label: "Disponível" },
  { key: "MANUTENCAO", label: "Manutenção" },
  { key: "DANIFICADO", label: "Danificado" },
  { key: "INATIVO", label: "Inativo" },
];

function red(scheme: "dark" | "light") {
  return scheme === "dark" ? "#e54738" : "#d13326";
}

const STATUS_BADGE: Record<EquipmentStatus, { label: string; color: string; background: string }> = {
  DISPONIVEL: { label: "Disponível", color: "#00b226", background: "rgba(0,178,38,0.15)" },
  EMPRESTADO: { label: "Emprestado", color: "#6f4de8", background: "rgba(111,77,232,0.15)" },
  MANUTENCAO: { label: "Manutenção", color: "#d1891a", background: "rgba(209,137,26,0.15)" },
  DANIFICADO: { label: "Danificado", color: "#e54738", background: "rgba(229,71,56,0.15)" },
  INATIVO: { label: "Inativo", color: "#969696", background: "rgba(150,150,150,0.15)" },
};

// Atrasado/Disponível/Emprestado seguem o protótipo; os demais reaproveitam as cores da lista.
function statusBadge(equipment: Equipment, loan: Loan | undefined, scheme: "dark" | "light") {
  if (equipment.status === "EMPRESTADO" && loan && isOverdue(loan)) {
    return {
      label: "Atrasado",
      color: red(scheme),
      background: scheme === "dark" ? "rgba(229,71,56,0.15)" : "rgba(209,51,38,0.13)",
    };
  }
  return STATUS_BADGE[equipment.status];
}

type Confirmation = {
  title: string;
  body: string;
  confirmLabel: string;
  danger: boolean;
  run: () => Promise<void>;
};

export default function DetalheDoEquipamento() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const { equipmentId } = useLocalSearchParams<{ equipmentId: string }>();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    equipment: Equipment | null;
    loans: Loan[];
    // null = a API não devolveu as unidades (mostra aviso no cartão, o resto da tela segue).
    units: EquipmentUnit[] | null;
    error: string | null;
  } | null>(null);

  // Unidade cujo status está sendo alterado na folha "Alterar status".
  const [editingUnit, setEditingUnit] = useState<EquipmentUnit | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<EquipmentStatus>("DISPONIVEL");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Guarda a URL que falhou ao carregar, para cair no ícone padrão sem tentar de novo.
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);

  const requestKey = `${equipmentId}|${version}`;
  const loading = result?.key !== requestKey && !result?.equipment;
  const equipment = result?.equipment ?? null;
  const loans = result?.loans ?? [];
  const units = result?.units ?? null;
  const loan = loans[0];
  const loadError = result?.key === requestKey ? result.error : null;

  // Recarrega ao focar a tela (ex.: depois de uma devolução) e depois de cada ação.
  useFocusEffect(
    useCallback(() => {
      if (!session || !equipmentId) return;
      let cancelled = false;

      Promise.all([
        getEquipment(session.token, Number(equipmentId)),
        listActiveLoans(session.token),
        listEquipmentUnits(session.token, Number(equipmentId)).catch((e) => {
          // Sessão expirada vale pra tela toda; outro erro só esconde as unidades.
          if (e instanceof ApiError && e.status === 401) throw e;
          return null;
        }),
      ])
        .then(([item, activeLoans, itemUnits]) => {
          if (cancelled) return;
          const byName = groupLoansByEquipmentName(activeLoans);
          setResult({
            key: requestKey,
            equipment: item,
            loans: loansForEquipment(byName, item.nome),
            units: itemUnits,
            error: null,
          });
        })
        .catch((e) => {
          if (cancelled) return;
          setResult((prev) => ({
            key: requestKey,
            equipment: prev?.equipment ?? null,
            loans: prev?.loans ?? [],
            units: prev?.units ?? null,
            error: e instanceof ApiError ? e.message : "Erro ao carregar o equipamento.",
          }));
        });

      return () => {
        cancelled = true;
      };
    }, [session, equipmentId, requestKey]),
  );

  function openUnitSheet(unit: EquipmentUnit) {
    setActionError(null);
    setSelectedStatus(STATUS_OPTIONS.some((o) => o.key === unit.status) ? unit.status : "DISPONIVEL");
    setEditingUnit(unit);
  }

  async function saveStatus() {
    if (!session || !equipment || !editingUnit) return;
    if (selectedStatus === editingUnit.status) {
      setEditingUnit(null);
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await updateUnitStatus(session.token, equipment.id, editingUnit.id, selectedStatus);
      setEditingUnit(null);
      // Recarrega tudo: o status e a disponibilidade do equipamento são recalculados pela API.
      setVersion((v) => v + 1);
    } catch (e) {
      setEditingUnit(null);
      setActionError(e instanceof ApiError ? e.message : "Erro ao alterar o status da unidade.");
    } finally {
      setBusy(false);
    }
  }

  async function runConfirmation() {
    if (!confirmation) return;
    setBusy(true);
    setActionError(null);
    try {
      await confirmation.run();
      setConfirmation(null);
    } catch (e) {
      setConfirmation(null);
      setActionError(e instanceof ApiError ? e.message : "Não foi possível concluir a operação.");
    } finally {
      setBusy(false);
    }
  }

  function askDelete() {
    if (!session || !equipment) return;
    const token = session.token;
    const id = equipment.id;
    setActionError(null);
    setConfirmation({
      title: "Excluir equipamento?",
      body: "A exclusão é permanente. Equipamentos que já tiveram empréstimos não podem ser excluídos — nesse caso, inative.",
      confirmLabel: "Excluir",
      danger: true,
      run: async () => {
        await deleteEquipment(token, id);
        router.back();
      },
    });
  }

  function handleReturn() {
    if (!equipment || loans.length === 0) return;
    if (loans.length === 1) startReturn(loans[0], equipment.nome);
    else setPickerVisible(true);
  }

  const cardStyle = isDark
    ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)", borderWidth: 1 }
    : [{ backgroundColor: "#ffffff" }, styles.shadow];
  const secondaryButtonStyle = isDark
    ? { backgroundColor: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.14)", borderWidth: 1 }
    : [{ backgroundColor: "#ffffff" }, styles.shadow];
  const labelColor = isDark ? "rgba(255,255,255,0.55)" : "rgba(15,23,42,0.5)";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";

  const hasActiveLoan = loans.length > 0;

  const rows: { label: string; value: string; color?: string }[] = [];
  if (equipment) {
    rows.push({ label: "Patrimônio", value: equipment.codigo });
    if (equipment.categoria) rows.push({ label: "Categoria", value: equipment.categoria });
    if (equipment.laboratorio) rows.push({ label: "Laboratório", value: equipment.laboratorio });
    rows.push({
      label: "Disponibilidade",
      value: `${equipment.qtdDisponivel} de ${equipment.qtdTotal} ${equipment.qtdTotal === 1 ? "unidade" : "unidades"}`,
    });
    if (loan) {
      if (loans.length > 1) rows.push({ label: "Empréstimos ativos", value: String(loans.length) });
      rows.push({ label: "Aluno responsável", value: `${loan.studentName} · ${loan.studentRegistrationNumber}` });
      rows.push({ label: "Professor", value: loan.professorName });
      rows.push({ label: "Técnico que registrou", value: loan.technicianName });
      const overdue = isOverdue(loan);
      const days = daysOverdue(loan);
      rows.push({
        label: "Devolução prevista",
        value: overdue
          ? `${formatDayMonth(loan.expectedReturnDate)} · ${days > 0 ? `${days}d em atraso` : "vence hoje"}`
          : formatDayMonth(loan.expectedReturnDate),
        color: overdue ? red(scheme) : undefined,
      });
    }
  }

  const photoUrl = resolvePhotoUrl(equipment?.fotoUrl);
  const photoFailed = failedPhotoUrl !== null && failedPhotoUrl === photoUrl;
  const setPhotoFailed = () => setFailedPhotoUrl(photoUrl);

  const badge = equipment ? statusBadge(equipment, loan, scheme) : null;
  const subtitle = equipment
    ? [equipment.categoria, equipment.laboratorio].filter(Boolean).join(" · ") || equipment.codigo
    : "";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Image source={img.back} style={styles.backIcon} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.title }]}>Detalhe do equipamento</Text>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.title} />
          </View>
        ) : !equipment ? (
          <View style={styles.centerState}>
            <Text style={[styles.errorText, { color: colors.error }]}>
              {loadError ?? "Equipamento não encontrado."}
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={[styles.heroCard, cardStyle]}>
              {photoUrl && !photoFailed ? (
                <Image
                  source={{ uri: photoUrl }}
                  style={styles.heroPhoto}
                  contentFit="cover"
                  transition={150}
                  onError={setPhotoFailed}
                  accessibilityLabel={`Foto de ${equipment.nome}`}
                />
              ) : (
                <View
                  style={[
                    styles.heroIconBox,
                    { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(111,77,232,0.08)" },
                  ]}
                >
                  <Image source={img.item} style={styles.heroIcon} />
                </View>
              )}
              <Text style={[styles.heroTitle, { color: colors.title }]} numberOfLines={2}>
                {equipment.nome}
              </Text>
              <Text style={[styles.heroSubtitle, { color: labelColor }]} numberOfLines={1}>
                {subtitle}
              </Text>
              {badge && (
                <View style={[styles.badge, { backgroundColor: badge.background }]}>
                  <View style={[styles.badgeDot, { backgroundColor: badge.color }]} />
                  <Text style={[styles.badgeLabel, { color: badge.color }]}>{badge.label}</Text>
                </View>
              )}
            </View>

            <View style={[styles.infoCard, cardStyle, !isDark && { paddingVertical: 4 }]}>
              {rows.map((row, index) => (
                <View
                  key={row.label}
                  style={[
                    styles.infoRow,
                    index < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: divider },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: labelColor }]}>{row.label}</Text>
                  <Text style={[styles.infoValue, { color: row.color ?? colors.title }]} numberOfLines={1}>
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>

            {!!loadError && <Text style={[styles.errorText, { color: colors.error }]}>{loadError}</Text>}
            {!!actionError && <Text style={[styles.errorText, { color: colors.error }]}>{actionError}</Text>}

            {/* Status por unidade: mudar 1 unidade não afeta as outras (igual ao painel web). */}
            <View style={[styles.unitsCard, cardStyle]}>
              <View style={styles.unitsHeader}>
                <Image source={img.status} style={styles.icon16} />
                <Text style={[styles.unitsTitle, { color: colors.title }]}>Status por unidade</Text>
              </View>
              <Text style={[styles.unitsHint, { color: labelColor }]}>
                {equipment.qtdTotal === 1
                  ? "Toque na unidade para alterar o status."
                  : `Cada uma das ${equipment.qtdTotal} unidades tem seu próprio status. Toque numa unidade para alterar.`}
              </Text>
              {units === null ? (
                <Text style={[styles.errorText, { color: colors.error }]}>
                  Não foi possível carregar as unidades.
                </Text>
              ) : (
                units.map((unit, index) => {
                  const unitBadge = STATUS_BADGE[unit.status];
                  const borrowed = unit.status === "EMPRESTADO";
                  return (
                    <Pressable
                      key={unit.id}
                      style={[
                        styles.unitRow,
                        index < units.length - 1 && { borderBottomWidth: 1, borderBottomColor: divider },
                      ]}
                      onPress={() => openUnitSheet(unit)}
                      disabled={borrowed}
                      accessibilityRole="button"
                      accessibilityLabel={`Unidade ${unit.unitNumber}: ${unitBadge.label}${borrowed ? ". Devolva para mudar o status" : ""}`}
                    >
                      <Text style={[styles.unitLabel, { color: colors.title }]}>Unidade #{unit.unitNumber}</Text>
                      <View style={styles.unitRight}>
                        {borrowed && (
                          <Text style={[styles.unitNote, { color: labelColor }]}>Devolva para mudar</Text>
                        )}
                        <View style={[styles.badge, styles.unitBadge, { backgroundColor: unitBadge.background }]}>
                          <View style={[styles.badgeDot, { backgroundColor: unitBadge.color }]} />
                          <Text style={[styles.badgeLabel, { color: unitBadge.color }]}>{unitBadge.label}</Text>
                        </View>
                        {!borrowed && <Text style={[styles.unitChevron, { color: labelColor }]}>›</Text>}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>

            <View style={styles.buttonRow}>
              <Pressable
                style={[styles.button, styles.flex1, secondaryButtonStyle]}
                onPress={() =>
                  router.push({
                    pathname: "/historico-equipamento",
                    params: { equipmentId: String(equipment.id), equipmentName: equipment.nome },
                  })
                }
                accessibilityRole="button"
              >
                <Image source={img.history} style={styles.icon15} />
                <Text style={[styles.buttonLabel, { color: colors.title }]}>Histórico</Text>
              </Pressable>
              {hasActiveLoan && (
                <Pressable
                  style={[styles.button, styles.flex1, styles.primaryButton]}
                  onPress={handleReturn}
                  accessibilityRole="button"
                >
                  <Image source={swapIcon} style={styles.icon15} />
                  <Text style={[styles.buttonLabel, { color: "#ffffff" }]}>Devolver</Text>
                </Pressable>
              )}
            </View>

            {hasActiveLoan && loan && (
              <Pressable
                style={[styles.button, secondaryButtonStyle]}
                onPress={() =>
                  router.push({
                    pathname: "/editar-emprestimo",
                    params: {
                      loanId: String(loan.loanId),
                      equipmentName: equipment.nome,
                      studentName: loan.studentName,
                      studentRegistration: loan.studentRegistrationNumber,
                      quantity: String(loan.quantity),
                      professorId: String(loan.professorId),
                      professorName: loan.professorName,
                      expectedReturnDate: loan.expectedReturnDate,
                      notes: loan.notes ?? "",
                    },
                  })
                }
                accessibilityRole="button"
              >
                <Image source={img.edit} style={styles.icon14} />
                <Text style={[styles.buttonLabel, { color: colors.title }]}>Editar empréstimo</Text>
              </Pressable>
            )}

            {!hasActiveLoan && (
              <Pressable style={[styles.button, styles.dangerButton]} onPress={askDelete} accessibilityRole="button">
                <Image source={trashIcon} style={styles.icon15} />
                <Text style={[styles.buttonLabel, { color: "#d13326" }]}>Excluir equipamento</Text>
              </Pressable>
            )}
          </ScrollView>
        )}
      </SafeAreaView>

      {/* M10. Alterar status */}
      <Modal
        visible={editingUnit !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingUnit(null)}
      >
        <Pressable
          style={[styles.sheetOverlay, { backgroundColor: isDark ? "rgba(0,0,0,0.4)" : "rgba(0,0,0,0.35)" }]}
          onPress={() => !busy && setEditingUnit(null)}
        >
          <Pressable style={[styles.sheet, isDark ? { backgroundColor: "#171a30" } : styles.sheetLight]}>
            <Text style={[styles.sheetTitle, { color: colors.title }]}>
              Alterar status da unidade #{editingUnit?.unitNumber}
            </Text>
            <View style={styles.sheetOptions} accessibilityRole="radiogroup">
              {STATUS_OPTIONS.map((option) => {
                const active = option.key === selectedStatus;
                return (
                  <Pressable
                    key={option.key}
                    style={[
                      styles.sheetOption,
                      active
                        ? isDark
                          ? { backgroundColor: "rgba(111,77,232,0.15)", borderColor: "rgba(111,77,232,0.6)" }
                          : { backgroundColor: "rgba(111,77,232,0.12)", borderColor: "rgba(111,77,232,0.5)" }
                        : { borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.12)" },
                    ]}
                    onPress={() => setSelectedStatus(option.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Image source={active ? radioOnIcon : img.radioOff} style={styles.radio} />
                    <Text style={[styles.sheetOptionLabel, { color: colors.title }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={[
                  styles.modalButtonSecondary,
                  isDark
                    ? { backgroundColor: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.16)" }
                    : { backgroundColor: "#ededed", borderColor: "rgba(15,23,42,0.12)" },
                ]}
                onPress={() => setEditingUnit(null)}
                disabled={busy}
              >
                <Text style={[styles.modalButtonLabel, { color: colors.title }]}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.modalButtonPrimary} onPress={saveStatus} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={[styles.modalButtonLabel, { color: "#ffffff" }]}>Salvar</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Confirmação de inativar/excluir — não existe no protótipo; segue o visual do M4. */}
      <Modal visible={!!confirmation} transparent animationType="fade" onRequestClose={() => setConfirmation(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? "#171a30" : colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.title }]}>{confirmation?.title}</Text>
            <Text style={[styles.modalBody, { color: isDark ? "rgba(255,255,255,0.6)" : colors.subtitle }]}>
              {confirmation?.body}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={[
                  styles.modalButtonSecondary,
                  isDark
                    ? { backgroundColor: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.16)" }
                    : { borderColor: "rgba(15,23,42,0.16)" },
                ]}
                onPress={() => setConfirmation(null)}
                disabled={busy}
              >
                <Text style={[styles.modalButtonLabel, { color: colors.title }]}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButtonPrimary, confirmation?.danger && { backgroundColor: "#d13326" }]}
                onPress={runConfirmation}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={[styles.modalButtonLabel, { color: "#ffffff" }]}>{confirmation?.confirmLabel}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <LoanPickerModal
        equipmentName={pickerVisible && equipment ? equipment.nome : null}
        loans={loans}
        onClose={() => setPickerVisible(false)}
        onSelect={(selected) => {
          setPickerVisible(false);
          if (equipment) startReturn(selected, equipment.nome);
        }}
      />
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
  backIcon: {
    width: 24,
    height: 24,
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 12,
  },
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  heroCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 18,
  },
  heroIconBox: {
    width: 74,
    height: 74,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  heroIcon: {
    width: 32,
    height: 32,
  },
  heroPhoto: {
    width: "100%",
    height: 180,
    borderRadius: 18,
  },
  heroTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    textAlign: "center",
  },
  heroSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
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
    fontSize: 10.5,
  },
  infoCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  infoLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  infoValue: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    maxWidth: "62%",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  primaryButton: {
    backgroundColor: "#6f4de8",
  },
  unitsCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  unitsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  unitsTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  unitsHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 4,
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    gap: 10,
  },
  unitLabel: {
    flexShrink: 0,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  unitRight: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  unitNote: {
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  unitBadge: {
    paddingVertical: 4,
  },
  unitChevron: {
    fontSize: 20,
    lineHeight: 22,
  },
  dangerButton: {
    backgroundColor: "rgba(209,51,38,0.1)",
    borderWidth: 1,
    borderColor: "rgba(209,51,38,0.3)",
  },
  buttonLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  icon16: {
    width: 16,
    height: 16,
  },
  icon15: {
    width: 15,
    height: 15,
  },
  icon14: {
    width: 14,
    height: 14,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 34,
    gap: 16,
  },
  sheetLight: {
    backgroundColor: "#ffffff",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 12,
  },
  sheetTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  sheetOptions: {
    gap: 9,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  radio: {
    width: 18,
    height: 18,
  },
  sheetOptionLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 24,
    gap: 12,
  },
  modalTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  modalBody: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalButtonSecondary: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalButtonPrimary: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
    alignItems: "center",
    justifyContent: "center",
  },
  modalButtonLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
});
