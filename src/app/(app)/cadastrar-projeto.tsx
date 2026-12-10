import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import {
  ApiError,
  createProject,
  deleteProject,
  getProject,
  listProfessors,
  updateProject,
  type Professor,
} from "@/lib/api";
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

export default function CadastrarProjeto() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const params = useLocalSearchParams<{ projectId?: string }>();
  const projectId = params.projectId ? Number(params.projectId) : null;
  const editing = projectId !== null;
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [name, setName] = useState("");
  const [professor, setProfessor] = useState<Professor | null>(null);
  const [projectLoaded, setProjectLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [professors, setProfessors] = useState<Professor[] | null>(null);
  const [professorsError, setProfessorsError] = useState<string | null>(null);
  const [professorModalVisible, setProfessorModalVisible] = useState(false);
  // Ids conhecidos antes de abrir o cadastro de professor, para achar o recém-criado na volta.
  const knownProfessorIds = useRef<Set<number> | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!session || projectId === null) return;
    let cancelled = false;
    getProject(session.token, projectId)
      .then((project) => {
        if (cancelled) return;
        setName(project.nome);
        setProfessor({ id: project.professorId, name: project.professorResponsavel });
        setProjectLoaded(true);
      })
      .catch((e) => {
        if (cancelled) return;
        setLoadError(e instanceof ApiError ? e.message : "Erro ao carregar o projeto.");
      });
    return () => {
      cancelled = true;
    };
  }, [session, projectId]);

  // Recarrega ao voltar do cadastro de professor e já seleciona quem acabou de ser criado.
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let cancelled = false;

      listProfessors(session.token)
        .then((items) => {
          if (cancelled) return;
          setProfessors(items);
          setProfessorsError(null);

          const known = knownProfessorIds.current;
          knownProfessorIds.current = null;
          if (!known) return;
          const created = items.filter((item) => !known.has(item.id)).sort((a, b) => b.id - a.id)[0];
          if (created) setProfessor(created);
        })
        .catch((e) => {
          if (cancelled) return;
          setProfessorsError(e instanceof ApiError ? e.message : "Erro ao carregar professores.");
        });

      return () => {
        cancelled = true;
      };
    }, [session]),
  );

  function openCreateProfessor() {
    knownProfessorIds.current = professors ? new Set(professors.map((item) => item.id)) : null;
    setProfessorModalVisible(false);
    router.push("/cadastrar-professor");
  }

  async function handleSave() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Informe o nome do projeto.";
    if (!professor) next.professor = "Selecione o professor responsável.";
    setErrors(next);
    if (!name.trim() || !professor || !session) return;

    setSaving(true);
    setSaveError(null);
    try {
      const request = { name: name.trim(), professorId: professor.id };
      if (projectId !== null) await updateProject(session.token, projectId, request);
      else await createProject(session.token, request);
      router.back();
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "Erro ao salvar o projeto.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!session || projectId === null) return;
    setDeleting(true);
    setSaveError(null);
    try {
      await deleteProject(session.token, projectId);
      setDeleteModalVisible(false);
      router.back();
    } catch (e) {
      setDeleteModalVisible(false);
      setSaveError(e instanceof ApiError ? e.message : "Erro ao excluir o projeto.");
    } finally {
      setDeleting(false);
    }
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.card, borderColor: isDark ? colors.inputBorder : "rgba(15,23,42,0.1)" },
  ];
  const ready = !editing || projectLoaded;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {img.decor && <Image source={img.decor} style={styles.decor} contentFit="fill" />}

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Image source={img.back} style={styles.backIcon} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.title }]}>
            {editing ? "Editar projeto" : "Cadastrar projeto"}
          </Text>
        </View>

        {!ready ? (
          <View style={styles.centerState}>
            {loadError ? (
              <Text style={[styles.errorText, { color: colors.error }]}>{loadError}</Text>
            ) : (
              <ActivityIndicator color={colors.title} />
            )}
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Field label="Nome do projeto" colors={colors} error={errors.name}>
                <TextInput
                  style={[inputStyle, styles.inputText, { color: colors.inputText }]}
                  value={name}
                  onChangeText={setName}
                  maxLength={255}
                  placeholder="Ex: Robótica Educacional"
                  placeholderTextColor={colors.placeholder}
                />
              </Field>

              <Field label="Professor responsável" colors={colors} error={errors.professor}>
                <Pressable
                  style={inputStyle}
                  onPress={() => setProfessorModalVisible(true)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.inputText, { color: professor ? colors.inputText : colors.placeholder }]}
                  >
                    {professor?.name ?? "Selecionar professor"}
                  </Text>
                </Pressable>
              </Field>

              {saveError && <Text style={[styles.errorText, { color: colors.error }]}>{saveError}</Text>}
            </ScrollView>

            <View style={[styles.bottomBar, { backgroundColor: colors.background }]}>
              <Pressable
                style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.85 }]}
                onPress={handleSave}
                disabled={saving || deleting}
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
              {editing && (
                <Pressable
                  style={styles.deleteButton}
                  onPress={() => setDeleteModalVisible(true)}
                  disabled={saving || deleting}
                  accessibilityRole="button"
                >
                  <Text style={[styles.deleteLabel, { color: colors.error }]}>Excluir projeto</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </SafeAreaView>

      <Modal
        visible={professorModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfessorModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setProfessorModalVisible(false)}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.title }]}>Professor responsável</Text>
            <ScrollView style={styles.modalList}>
              {professors?.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.modalOption}
                  onPress={() => {
                    setProfessor(item);
                    setProfessorModalVisible(false);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.modalOptionText, { color: colors.title }]}>{item.name}</Text>
                </Pressable>
              ))}
              {professors?.length === 0 && (
                <Text style={[styles.modalOptionText, styles.modalOption, { color: colors.subtitle }]}>
                  Nenhum professor cadastrado.
                </Text>
              )}
              {professorsError ? (
                <Text style={[styles.modalOptionText, styles.modalOption, { color: colors.error }]}>
                  {professorsError}
                </Text>
              ) : (
                !professors && <ActivityIndicator color={colors.title} />
              )}
            </ScrollView>
            <Pressable style={styles.modalCreate} onPress={openCreateProfessor} accessibilityRole="button">
              <Text style={styles.modalCreateLabel}>+ Cadastrar novo professor</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.title }]}>Excluir projeto?</Text>
            <Text style={[styles.modalOptionText, { color: colors.subtitle }]}>
              A exclusão é permanente. Projetos com equipamento vinculado não podem ser excluídos.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalButton, { borderColor: colors.inputBorder, borderWidth: 1 }]}
                onPress={() => setDeleteModalVisible(false)}
                disabled={deleting}
                accessibilityRole="button"
              >
                <Text style={[styles.modalButtonLabel, { color: colors.title }]}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.modalButtonDanger]}
                onPress={handleDelete}
                disabled={deleting}
                accessibilityRole="button"
              >
                {deleting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={[styles.modalButtonLabel, { color: "#ffffff" }]}>Excluir</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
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
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  deleteButton: {
    alignItems: "center",
    paddingTop: 16,
  },
  deleteLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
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
    flexGrow: 0,
  },
  modalOption: {
    paddingVertical: 12,
  },
  modalOptionText: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  modalCreate: {
    paddingTop: 16,
  },
  modalCreateLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: "#6f4de8",
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 999,
  },
  modalButtonDanger: {
    backgroundColor: "#d13326",
  },
  modalButtonLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
});
