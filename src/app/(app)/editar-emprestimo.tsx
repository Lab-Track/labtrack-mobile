import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { ApiError, listProfessors, updateLoan, type Professor } from "@/lib/api";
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

function formatDDMMYYYY(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

function parseDDMMYYYY(text: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day, 23, 59, 59);
  if (date.getDate() !== day || date.getMonth() !== month - 1 || date.getFullYear() !== year) {
    return null;
  }
  return date;
}

type Params = {
  loanId: string;
  equipmentName: string;
  studentName: string;
  studentRegistration: string;
  quantity: string;
  professorId: string;
  professorName: string;
  expectedReturnDate: string;
  notes: string;
};

export default function EditarEmprestimo() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const params = useLocalSearchParams<Params>();
  const img = assets[scheme];
  const isDark = scheme === "dark";
  const loanId = Number(params.loanId);

  const [professors, setProfessors] = useState<Professor[]>([]);
  const [professorId, setProfessorId] = useState<number | null>(
    params.professorId ? Number(params.professorId) : null,
  );
  const [professorName, setProfessorName] = useState(params.professorName ?? "");
  const [professorModalVisible, setProfessorModalVisible] = useState(false);

  const [returnDateText, setReturnDateText] = useState(() =>
    params.expectedReturnDate ? formatDDMMYYYY(new Date(params.expectedReturnDate)) : "",
  );
  const [notes, setNotes] = useState(params.notes ?? "");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    listProfessors(session.token)
      .then(setProfessors)
      .catch(() => {
        // Lista de professores é só pra troca opcional; falha aqui não trava a tela.
      });
  }, [session]);

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!professorId) next.professor = "Selecione o professor responsável.";

    const parsedDate = parseDDMMYYYY(returnDateText);
    if (!parsedDate) next.date = "Data inválida. Use dd/mm/aaaa.";
    else if (parsedDate.getTime() <= Date.now()) next.date = "A previsão de devolução deve ser futura.";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave() {
    if (!validate() || !session) return;
    const parsedDate = parseDDMMYYYY(returnDateText)!;
    setSaving(true);
    setSaveError(null);
    try {
      await updateLoan(session.token, loanId, {
        professorId: professorId!,
        expectedReturnDate: parsedDate.toISOString(),
        notes: notes.trim() || undefined,
      });
      router.back();
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "Erro ao salvar as alterações.");
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.card, borderColor: isDark ? colors.inputBorder : "rgba(15,23,42,0.1)" },
  ];
  const cardStyle = isDark
    ? { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)", borderWidth: 1 }
    : [{ backgroundColor: "#ffffff" }, styles.shadow];
  const labelColor = isDark ? "rgba(255,255,255,0.55)" : "rgba(15,23,42,0.5)";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";

  const readOnlyRows = [
    { label: "Equipamento", value: params.equipmentName },
    { label: "Aluno", value: `${params.studentName} · ${params.studentRegistration}` },
    { label: "Quantidade", value: params.quantity },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
              <Image source={img.back} style={styles.backIcon} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: colors.title }]}>Editar empréstimo</Text>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.sectionTitle, { color: labelColor }]}>NÃO EDITÁVEL</Text>
            <View style={[styles.infoCard, cardStyle]}>
              {readOnlyRows.map((row, index) => (
                <View
                  key={row.label}
                  style={[
                    styles.infoRow,
                    index < readOnlyRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: divider },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: labelColor }]}>{row.label}</Text>
                  <Text style={[styles.infoValue, { color: colors.title }]} numberOfLines={1}>
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { color: labelColor }]}>EDITÁVEL</Text>

            <Field label="Previsão de devolução" colors={colors} error={errors.date}>
              <TextInput
                style={[inputStyle, styles.inputText, { color: colors.inputText }]}
                value={returnDateText}
                onChangeText={setReturnDateText}
                placeholder="dd/mm/aaaa"
                placeholderTextColor={colors.placeholder}
                keyboardType="number-pad"
              />
            </Field>

            <Field label="Professor responsável" colors={colors} error={errors.professor}>
              <Pressable style={inputStyle} onPress={() => setProfessorModalVisible(true)}>
                <Text
                  style={[styles.inputText, { color: professorName ? colors.inputText : colors.placeholder }]}
                >
                  {professorName || "Selecionar professor"}
                </Text>
              </Pressable>
            </Field>

            <Field label="Observações" colors={colors}>
              <TextInput
                style={[inputStyle, styles.inputText, styles.textArea, { color: colors.inputText }]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Observações do empréstimo"
                placeholderTextColor={colors.placeholder}
                multiline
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
                  <Text style={styles.saveLabel}>Salvar alterações</Text>
                </>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal visible={professorModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setProfessorModalVisible(false)}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.title }]}>Professor responsável</Text>
            <ScrollView style={styles.modalList}>
              {professors.map((professor) => (
                <Pressable
                  key={professor.id}
                  style={styles.modalOption}
                  onPress={() => {
                    setProfessorId(professor.id);
                    setProfessorName(professor.name);
                    setProfessorModalVisible(false);
                  }}
                >
                  <Text style={[styles.modalOptionText, { color: colors.title }]}>{professor.name}</Text>
                </Pressable>
              ))}
              {professors.length === 0 && (
                <Text style={[styles.hint, { color: colors.subtitle, padding: 16 }]}>
                  Nenhum professor cadastrado.
                </Text>
              )}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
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
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  infoCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  infoLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  infoValue: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
  },
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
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
  textArea: {
    height: 56,
    textAlignVertical: "top",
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 18,
    padding: 20,
    maxHeight: "70%",
  },
  modalTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    marginBottom: 12,
  },
  modalList: {
    gap: 4,
  },
  modalOption: {
    paddingVertical: 12,
  },
  modalOptionText: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
});
