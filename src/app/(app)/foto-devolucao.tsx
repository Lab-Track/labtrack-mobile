import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { VERIFICATION_OPTIONS, verificationColor, type VerificationStatus } from "@/lib/return-verification";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    close: require("@/assets/images/devolucao/icon-close-dark.svg"),
    camera: require("@/assets/images/cadastrar-equipamento/icon-camera-dark.svg"),
    check: require("@/assets/images/foto-estado/icon-check-dark.svg"),
  },
  light: {
    decor: null,
    close: require("@/assets/images/devolucao/icon-close-light.svg"),
    camera: require("@/assets/images/cadastrar-equipamento/icon-camera-light.svg"),
    check: require("@/assets/images/foto-estado/icon-check-light.svg"),
  },
};

export default function FotoDeDevolucao() {
  const { scheme, colors } = useTheme();
  const params = useLocalSearchParams<{
    loanId: string;
    equipmentName: string;
    studentName: string;
    studentRegistration: string;
    loanQuantity: string;
    expectedReturnDate: string;
  }>();
  const img = assets[scheme];
  const isDark = scheme === "dark";
  const loanQuantity = Math.max(1, Number(params.loanQuantity) || 1);

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [verification, setVerification] = useState<VerificationStatus>("Funcionando");
  const [quantityText, setQuantityText] = useState("1");
  const [observations, setObservations] = useState("");
  const [errors, setErrors] = useState<{ photo?: string; quantity?: string }>({});

  const quantity = Number(quantityText);
  const partial = Number.isInteger(quantity) && quantity >= 1 && quantity < loanQuantity;

  async function handleTakePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setErrors((prev) => ({ ...prev, photo: "Permissão de câmera negada. Habilite nas configurações do celular." }));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setErrors((prev) => ({ ...prev, photo: undefined }));
    }
  }

  function handleAdvance() {
    const next: typeof errors = {};
    if (!photoUri) next.photo = "Tire a foto do equipamento devolvido para continuar.";
    if (!Number.isInteger(quantity) || quantity < 1) {
      next.quantity = "Quantidade deve ser pelo menos 1.";
    } else if (quantity > loanQuantity) {
      next.quantity = `Só ${loanQuantity === 1 ? "há 1 unidade emprestada" : `há ${loanQuantity} unidades emprestadas`}.`;
    }
    setErrors(next);
    if (!photoUri || next.photo || next.quantity) return;

    router.push({
      pathname: "/resumo-devolucao",
      params: {
        loanId: params.loanId,
        equipmentName: params.equipmentName,
        studentName: params.studentName,
        studentRegistration: params.studentRegistration,
        expectedReturnDate: params.expectedReturnDate,
        quantity: String(quantity),
        verification,
        observations: observations.trim(),
        photoUri,
      },
    });
  }

  const fieldStyle = [
    styles.input,
    {
      backgroundColor: isDark ? colors.card : "#ffffff",
      borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.1)",
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Fechar">
                <Image source={img.close} style={styles.closeIcon} />
              </Pressable>
              <Text style={[styles.headerTitle, { color: colors.title }]}>Foto de devolução</Text>
            </View>
            <Text style={[styles.headerSubtitle, { color: colors.muted }]} numberOfLines={1}>
              {params.equipmentName}
            </Text>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {photoUri ? (
              <Pressable
                style={[styles.photoBox, styles.photoBoxCaptured]}
                onPress={handleTakePhoto}
                accessibilityRole="button"
              >
                <Image source={img.check} style={styles.photoIcon} />
                <Text style={styles.photoTitleCaptured}>Foto capturada</Text>
                <Text style={styles.photoHintCaptured}>Toque para refazer</Text>
              </Pressable>
            ) : (
              <Pressable
                style={[
                  styles.photoBox,
                  {
                    backgroundColor: isDark ? colors.card : "#ffffff",
                    borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.14)",
                  },
                ]}
                onPress={handleTakePhoto}
                accessibilityRole="button"
              >
                <Image source={img.camera} style={styles.cameraIcon} />
                <Text style={[styles.photoTitle, { color: colors.title }]}>
                  Tirar foto do equipamento devolvido
                </Text>
              </Pressable>
            )}
            {!!errors.photo && <Text style={[styles.hint, { color: colors.error }]}>{errors.photo}</Text>}

            <Text style={[styles.label, { color: colors.muted }]}>STATUS DE VERIFICAÇÃO DE FUNCIONAMENTO</Text>
            <View
              style={[
                styles.segmented,
                isDark
                  ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)" }
                  : { backgroundColor: "#ededed", borderColor: "rgba(15,23,42,0.08)" },
              ]}
              accessibilityRole="radiogroup"
            >
              {VERIFICATION_OPTIONS.map((option) => {
                const active = option === verification;
                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.segment,
                      active &&
                        (isDark
                          ? { backgroundColor: "rgba(255,255,255,0.1)" }
                          : [{ backgroundColor: "#ffffff" }, styles.segmentShadow]),
                    ]}
                    onPress={() => setVerification(option)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        active ? styles.segmentLabelActive : styles.segmentLabel,
                        { color: active ? verificationColor(option, scheme, colors.title) : colors.muted },
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>QUANTIDADE DEVOLVIDA</Text>
              <TextInput
                style={[fieldStyle, styles.inputText, { color: colors.inputText }]}
                value={quantityText}
                onChangeText={(text) => setQuantityText(text.replace(/\D/g, ""))}
                keyboardType="number-pad"
                maxLength={4}
              />
              {errors.quantity ? (
                <Text style={[styles.hint, { color: colors.error }]}>{errors.quantity}</Text>
              ) : (
                partial && (
                  <Text style={[styles.hint, { color: colors.muted }]}>O restante continua emprestado.</Text>
                )
              )}
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>OBSERVAÇÕES</Text>
              <TextInput
                style={[fieldStyle, styles.inputText, styles.textArea, { color: colors.inputText }]}
                value={observations}
                onChangeText={setObservations}
                placeholder="Ex: dano encontrado na carcaça"
                placeholderTextColor={isDark ? "rgba(255,255,255,0.4)" : "rgba(15,23,42,0.4)"}
                multiline
                maxLength={1000}
              />
            </View>
          </ScrollView>

          <View style={[styles.bottomBar, { backgroundColor: colors.background }]}>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.85 }]}
              onPress={handleAdvance}
              accessibilityRole="button"
            >
              <Text style={styles.primaryLabel}>Avançar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: "hidden",
  },
  flex: {
    flex: 1,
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
    gap: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  closeIcon: {
    width: 22,
    height: 22,
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 18,
  },
  photoBox: {
    borderWidth: 1,
    borderRadius: 18,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 36,
    gap: 8,
  },
  photoBoxCaptured: {
    borderStyle: "solid",
    borderColor: "#00b226",
    backgroundColor: "rgba(0,178,38,0.08)",
  },
  cameraIcon: {
    width: 26,
    height: 26,
  },
  photoIcon: {
    width: 28,
    height: 28,
  },
  photoTitle: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  photoTitleCaptured: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: "#00b226",
  },
  photoHintCaptured: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: "rgba(0,178,38,0.7)",
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  segmented: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 13,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 10,
  },
  segmentShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentLabel: {
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  segmentLabelActive: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  field: {
    gap: 7,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  inputText: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  textArea: {
    minHeight: 56,
    textAlignVertical: "top",
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 10,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  primaryButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
  },
  primaryLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: "#ffffff",
  },
});
