import { themes, type ThemeColors } from "./colors";
import { useThemePreference } from "./theme-preference";

export function useTheme(): { scheme: "light" | "dark"; colors: ThemeColors } {
  const { scheme } = useThemePreference();
  return { scheme, colors: themes[scheme] };
}
