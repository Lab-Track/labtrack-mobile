import { createContext, use, useEffect, useState, type PropsWithChildren } from "react";
import { useColorScheme } from "react-native";

import { getItem, setItem } from "@/auth/storage";

const STORAGE_KEY = "labtrack.theme";

type Scheme = "light" | "dark";

type ThemePreferenceContextValue = {
  scheme: Scheme;
  isLoading: boolean;
  toggleScheme: () => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

export function useThemePreference(): ThemePreferenceContextValue {
  const value = use(ThemePreferenceContext);
  if (!value) {
    throw new Error("useThemePreference must be wrapped in a <ThemePreferenceProvider />");
  }
  return value;
}

/** Segue o tema do aparelho até o usuário escolher um no app; a escolha fica salva. */
export function ThemePreferenceProvider({ children }: PropsWithChildren) {
  const systemScheme: Scheme = useColorScheme() === "light" ? "light" : "dark";
  const [preference, setPreference] = useState<Scheme | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const scheme = preference ?? systemScheme;

  useEffect(() => {
    getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === "light" || stored === "dark") setPreference(stored);
      })
      .catch(() => {
        // Sem a preferência salva, continua seguindo o aparelho.
      })
      .finally(() => setIsLoading(false));
  }, []);

  function toggleScheme() {
    const next: Scheme = scheme === "dark" ? "light" : "dark";
    setPreference(next);
    setItem(STORAGE_KEY, next).catch(() => {
      // Não deu para salvar; a escolha vale só até fechar o app.
    });
  }

  return (
    <ThemePreferenceContext value={{ scheme, isLoading, toggleScheme }}>{children}</ThemePreferenceContext>
  );
}
