import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { ApiError, getStudentActiveLoans, resolvePhotoUrl, returnLoan, uploadPhoto } from "@/lib/api";
import { isVerificationStatus, verificationColor } from "@/lib/return-verification";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-dark.svg"),
    warning: require("@/assets/images/devolucao/icon-warning-dark.svg"),
    image: require("@/assets/images/devolucao/icon-image-dark.svg"),
  },
  light: {
    decor: null,
    back: require("@/assets/images/dados-emprestimo/icon-back-light.svg"),
    warning: require("@/assets/images/devolucao/icon-warning-light.svg"),
    image: require("@/assets/images/devolucao/icon-image-light.svg"),
  },
};
const confirmButtonIcon = require("@/assets/images/foto-estado/icon-register.svg");
const confirmModalIcon = require("@/assets/images/devolucao/icon-confirm-return.svg");
const successIcon = require("@/assets/images/foto-estado/icon-success.svg");

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDateTime(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} · ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function ResumoDaDevolucao() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const params = useLocalSearchParams<{
    loanId: string;
    equipmentName: string;
    studentName: string;
    studentRegistration: string;
    expectedReturnDate: string;
    quantity: string;
    verification: string;
    observations: string;
    photoUri: string;
  }>();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [now] = useState(() => new Date());
  const [checkoutPhoto, setCheckoutPhoto] = useState<string | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const verification = isVerificationStatus(params.verification) ? params.verification : "Não testado";
  const overdue =
    !!params.expectedReturnDate && new Date(params.expectedReturnDate).getTime() < now.getTime();

  // A foto de retirada só vem pelas pendências do aluno (a listagem de empréstimos não a inclui).
  // Se não der para carregar, o quadro "Na saída" fica com o placeholder do protótipo.
  useEffect(() => {
    if (!session || !params.studentRegistration) return;
    let cancelled = false;
    getStudentActiveLoans(session.token, params.studentRegistration)
      .then((loans) => {
        if (cancelled) return;
        const loan = loans.find((item) => String(item.loanId) === params.loanId);
        const photo = loan?.items?.find((item) => item.checkoutPhoto)?.checkoutPhoto;
        setCheckoutPhoto(resolvePhotoUrl(photo));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session, params.studentRegistration, params.loanId]);

  async function handleConfirmReturn() {
    if (!session) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const fotoUrl = await uploadPhoto(session.token, params.photoUri);
      const observations = params.observations?.trim();
      await returnLoan(session.token, Number(params.loanId), {
        quantity: Math.max(1, Number(params.quantity) || 1),
        returnPhoto: fotoUrl,
        verificationStatus: verification,
        // "Estado na devolução" é obrigatório na API, mas o protótipo só tem o campo Observações.
        returnCondition: observations || "Sem observações",
        notes: observations || undefined,
      });
      setConfirmVisible(false);
      setSuccessVisible(true);
    } catch (e) {
      setConfirmVisible(false);
      setSubmitError(e instanceof ApiError ? e.message : "Erro ao registrar a devolução.");
    } finally {
      setSubmitting(false);
    }
  }

  const summaryRows: { label: string; value: string; color?: string }[] = [
    { label: "Equipamento", value: params.equipmentName },
    { label: "Quantidade devolvida", value: params.quantity || "1" },
    {
      label: "Aluno",
      value: params.studentRegistration
        ? `${params.studentName} · ${params.studentRegistration}`
        : params.studentName,
    },
    {
      label: "Status de funcionamento",
      value: verification,
      color: verificationColor(verification, scheme, colors.title),
    },
    { label: "Data/hora", value: formatDateTime(now) },
  ];

  const photoBoxStyle = [
    styles.photoBox,
    isDark
      ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)" }
      : { backgroundColor: "#ffffff", borderColor: "rgba(15,23,42,0.08)" },
  ];
  const mutedText = isDark ? "rgba(255,255,255,0.5)" : "rgba(15,23,42,0.5)";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Image source={img.back} style={styles.backIcon} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.title }]}>Resumo da devolução</Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {overdue && (
            <View
              style={[
                styles.warning,
                isDark
                  ? { backgroundColor: "rgba(229,71,56,0.1)", borderColor: "rgba(229,71,56,0.3)" }
                  : { backgroundColor: "rgba(209,51,38,0.08)", borderColor: "rgba(209,51,38,0.25)" },
              ]}
            >
              <Image source={img.warning} style={styles.warningIcon} />
              <Text style={[styles.warningText, { color: isDark ? "#e54738" : "#d13326" }]}>
                Devolução em atraso — o aluno será marcado automaticamente, afetando a taxa de confiabilidade.
              </Text>
            </View>
          )}

          <Text style={[styles.sectionTitle, { color: mutedText }]}>FOTOS COMPARADAS</Text>
          <View style={styles.photoRow}>
            <PhotoSlot uri={checkoutPhoto} label="Na saída" style={photoBoxStyle} icon={img.image} color={mutedText} />
            <PhotoSlot
              uri={params.photoUri || null}
              label="Na devolução"
              style={photoBoxStyle}
              icon={img.image}
              color={mutedText}
            />
          </View>

          <View
            style={[
              styles.summaryCard,
              isDark
                ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)", borderWidth: 1 }
                : [{ backgroundColor: "#ffffff", paddingVertical: 4 }, styles.cardShadow],
            ]}
          >
            {summaryRows.map((row, index) => (
              <View
                key={row.label}
                style={[
                  styles.summaryRow,
                  !isDark && { paddingVertical: 10 },
                  index < summaryRows.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)",
                  },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: isDark ? "rgba(255,255,255,0.55)" : mutedText }]}>
                  {row.label}
                </Text>
                <Text style={[styles.summaryValue, { color: row.color ?? colors.title }]} numberOfLines={1}>
                  {row.value}
                </Text>
              </View>
            ))}
          </View>

          {submitError && <Text style={[styles.errorText, { color: colors.error }]}>{submitError}</Text>}
        </ScrollView>

        <View style={[styles.bottomBar, { backgroundColor: colors.background }]}>
          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.85 }]}
            onPress={() => setConfirmVisible(true)}
            accessibilityRole="button"
          >
            <Image source={confirmButtonIcon} style={styles.primaryIcon} />
            <Text style={styles.primaryLabel}>Confirmar</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <Modal visible={confirmVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? "#171a30" : colors.card }]}>
            <View style={styles.modalIconCircle}>
              <Image source={confirmModalIcon} style={styles.modalIcon} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.title }]}>Confirmar devolução?</Text>
            <Text style={[styles.modalBody, { color: isDark ? "rgba(255,255,255,0.6)" : colors.subtitle }]}>
              O equipamento será marcado como devolvido e ficará disponível novamente.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={[
                  styles.modalButtonSecondary,
                  isDark
                    ? { backgroundColor: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.16)" }
                    : { borderColor: "rgba(15,23,42,0.16)" },
                ]}
                onPress={() => setConfirmVisible(false)}
                disabled={submitting}
              >
                <Text style={[styles.modalButtonSecondaryLabel, { color: colors.title }]}>Não</Text>
              </Pressable>
              <Pressable style={styles.modalButtonPrimary} onPress={handleConfirmReturn} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.modalButtonPrimaryLabel}>Sim</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={successVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalCard, styles.modalCardCentered, { backgroundColor: isDark ? "#171a30" : colors.card }]}
          >
            <View style={styles.modalIconCircleSuccess}>
              <Image source={successIcon} style={styles.modalIconSuccess} />
            </View>
            <Text style={[styles.modalTitle, styles.textCenter, { color: colors.title }]}>
              Registrado com sucesso!
            </Text>
            <Text style={[styles.modalBody, styles.textCenter, { color: colors.subtitle }]}>
              A operação foi salva. Você pode conferir no histórico do equipamento a qualquer momento.
            </Text>
            <Pressable
              style={[styles.modalButtonPrimary, styles.modalButtonFull]}
              onPress={() => router.dismissTo("/")}
            >
              <Text style={styles.modalButtonPrimaryLabel}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function PhotoSlot({
  uri,
  label,
  style,
  icon,
  color,
}: {
  uri: string | null;
  label: string;
  style: object[];
  icon: number;
  color: string;
}) {
  if (uri) {
    return (
      <View style={[...style, styles.photoBoxFilled]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.photoCaption}>
          <Text style={styles.photoCaptionText}>{label}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={style}>
      <Image source={icon} style={styles.photoIcon} />
      <Text style={[styles.photoLabel, { color }]}>{label}</Text>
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
    fontSize: 17,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  warning: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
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
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  photoRow: {
    flexDirection: "row",
    gap: 8,
  },
  photoBox: {
    flex: 1,
    height: 110,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    overflow: "hidden",
  },
  photoBoxFilled: {
    justifyContent: "flex-end",
  },
  photoIcon: {
    width: 20,
    height: 20,
  },
  photoLabel: {
    fontFamily: fonts.regular,
    fontSize: 10,
  },
  photoCaption: {
    alignSelf: "stretch",
    paddingVertical: 4,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
  },
  photoCaptionText: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: "#ffffff",
  },
  summaryCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  cardShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    gap: 12,
  },
  summaryLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  summaryValue: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    maxWidth: "60%",
  },
  errorText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: "center",
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
  },
  primaryIcon: {
    width: 16,
    height: 16,
  },
  primaryLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: "#ffffff",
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
  modalCardCentered: {
    alignItems: "center",
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "rgba(111,77,232,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalIcon: {
    width: 22,
    height: 22,
  },
  modalIconCircleSuccess: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: "rgba(33,191,89,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalIconSuccess: {
    width: 24,
    height: 24,
  },
  modalTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  modalBody: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  textCenter: {
    textAlign: "center",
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
  modalButtonSecondaryLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  modalButtonPrimary: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
    alignItems: "center",
    justifyContent: "center",
  },
  modalButtonFull: {
    width: "100%",
  },
  modalButtonPrimaryLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: "#ffffff",
  },
});
