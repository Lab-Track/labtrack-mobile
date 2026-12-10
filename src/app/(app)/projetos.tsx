import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useSession } from "@/auth/session";
import { ApiError, listProjects, type Project } from "@/lib/api";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/use-theme";

const assets = {
  dark: {
    decor: require("@/assets/images/menu/decor-dark.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-dark.svg"),
  },
  light: {
    decor: require("@/assets/images/equipamentos/decor-light.svg"),
    back: require("@/assets/images/dados-emprestimo/icon-back-light.svg"),
  },
};
const addIcon = require("@/assets/images/equipamentos/icon-add.svg");

export default function Projetos() {
  const { scheme, colors } = useTheme();
  const { session } = useSession();
  const insets = useSafeAreaInsets();
  const img = assets[scheme];
  const isDark = scheme === "dark";

  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Recarrega ao voltar para a tela (ex.: depois de cadastrar ou editar um projeto).
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let cancelled = false;

      listProjects(session.token)
        .then((items) => {
          if (cancelled) return;
          setProjects([...items].sort((a, b) => a.nome.localeCompare(b.nome)));
          setError(null);
        })
        .catch((e) => {
          if (cancelled) return;
          setError(e instanceof ApiError ? e.message : "Erro ao carregar projetos.");
        });

      return () => {
        cancelled = true;
      };
    }, [session]),
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Image source={img.decor} style={styles.decor} contentFit="fill" />

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Voltar">
            <Image source={img.back} style={styles.backIcon} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.title }]}>Projetos</Text>
        </View>

        {error ? (
          <View style={styles.centerState}>
            <Text style={[styles.stateText, { color: colors.error }]}>{error}</Text>
          </View>
        ) : !projects ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.title} />
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={[styles.stateText, { color: colors.subtitle }]}>Nenhum projeto cadastrado</Text>
          </View>
        ) : (
          <FlatList
            data={projects}
            keyExtractor={(project) => String(project.id)}
            contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 92 }]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item: project }) => (
              <Pressable
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                  !isDark && styles.cardShadow,
                ]}
                onPress={() =>
                  router.push({ pathname: "/cadastrar-projeto", params: { projectId: String(project.id) } })
                }
                accessibilityRole="button"
                accessibilityHint="Abre a edição do projeto"
              >
                <Text style={[styles.projectName, { color: colors.title }]} numberOfLines={2}>
                  {project.nome}
                </Text>
                <Text style={[styles.projectProfessor, { color: colors.subtitle }]} numberOfLines={1}>
                  {project.professorResponsavel}
                </Text>
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>

      <Pressable
        style={[styles.fab, { bottom: insets.bottom + 24 }]}
        onPress={() => router.push("/cadastrar-projeto")}
        accessibilityRole="button"
        accessibilityLabel="Cadastrar projeto"
      >
        <Image source={addIcon} style={styles.fabIcon} />
      </Pressable>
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
  listContent: {
    paddingHorizontal: 20,
    gap: 10,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 2,
  },
  cardShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  projectName: {
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
  },
  projectProfessor: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
  },
  fab: {
    position: "absolute",
    right: 20,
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
