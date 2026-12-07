import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { ApiError, createStudent } from "@/lib/api";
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
const saveIcon = require("@/assets/images/foto-estado/icon-register.svg");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CadastrarAluno() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [name, setName] = useState("");
  const [registration, setRegistration] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Informe o nome do aluno.";
    if (!registration.trim()) next.registration = "Informe a matrícula.";
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) next.email = "Informe um e-mail válido.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave() {
    if (!validate() || !session) return;
    setSaving(true);
    setSaveError(null);
    try {
      await createStudent(session.token, {
        name: name.trim(),
        registrationNumber: registration.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
      });
      router.back();
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "Erro ao cadastrar o aluno.");
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.card, borderColor: isDark ? colors.inputBorder : "rgba(15,23,42,0.1)" },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Image source={img.back} style={styles.backIcon} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.title }]}>Cadastrar aluno</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Field label="Nome completo" colors={colors} error={errors.name}>
            <TextInput
              style={[inputStyle, styles.inputText, { color: colors.inputText }]}
              value={name}
              onChangeText={setName}
              placeholder="Nome do aluno"
              placeholderTextColor={colors.placeholder}
            />
          </Field>

          <Field label="Matrícula" colors={colors} error={errors.registration}>
            <TextInput
              style={[inputStyle, styles.inputText, { color: colors.inputText }]}
              value={registration}
              onChangeText={setRegistration}
              placeholder="Ex: 2026044"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {!errors.registration && (
              <Text style={[styles.hint, { color: colors.subtitle }]}>
                Chave única do aluno — não pode se repetir no banco.
              </Text>
            )}
          </Field>

          <Field label="E-mail" colors={colors} error={errors.email}>
            <TextInput
              style={[inputStyle, styles.inputText, { color: colors.inputText }]}
              value={email}
              onChangeText={setEmail}
              placeholder="email@escola.edu"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
          </Field>

          <Field label="Telefone" colors={colors}>
            <TextInput
              style={[inputStyle, styles.inputText, { color: colors.inputText }]}
              value={phone}
              onChangeText={setPhone}
              placeholder="(11) 90000-0000"
              placeholderTextColor={colors.placeholder}
              keyboardType="phone-pad"
            />
          </Field>

          {saveError && <Text style={[styles.errorText, { color: colors.error }]}>{saveError}</Text>}
        </ScrollView>

        <View style={[styles.bottomBar, { backgroundColor: colors.background }]}>
          <Pressable
            style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.85 }]}
            onPress={handleSave}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Image source={saveIcon} style={styles.saveIcon} />
                <Text style={styles.saveLabel}>Salvar</Text>
              </>
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Field({
  label,
  colors,
  error,
  children,
}: {
  label: string;
  colors: { subtitle: string; error: string };
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.subtitle }]}>{label.toUpperCase()}</Text>
      {children}
      {!!error && <Text style={[styles.hint, { color: colors.error }]}>{error}</Text>}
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
    paddingBottom: 24,
    gap: 16,
  },
  field: {
    gap: 7,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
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
  hint: {
    fontFamily: fonts.regular,
    fontSize: 10,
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
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
    backgroundColor: "#6f4de8",
  },
  saveIcon: {
    width: 16,
    height: 16,
  },
  saveLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: "#ffffff",
  },
});
