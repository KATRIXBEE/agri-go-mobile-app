import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  surface: "#FDFBF7",
  onSurface: "#1B2A1C",
  surfaceSecondary: "#F4EFE6",
  onSurfaceSecondary: "#2C3E2D",
  surfaceTertiary: "#EAE3D2",
  onSurfaceTertiary: "#3B4E3C",
  surfaceInverse: "#142215",
  onSurfaceInverse: "#FDFBF7",
  muted: "#6E7A6F",
  brand: "#2E5A36",
  onBrand: "#FFFFFF",
  brandPrimary: "#2E5A36",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#4E7C55",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#D6E5D8",
  onBrandTertiary: "#1B2A1C",
  success: "#3B7A57",
  onSuccess: "#FFFFFF",
  warning: "#C27A2B",
  onWarning: "#FFFFFF",
  error: "#B84A39",
  onError: "#FFFFFF",
  info: "#3A6B80",
  onInfo: "#FFFFFF",
  border: "#E2DAC8",
  borderStrong: "#2E5A36",
  divider: "#E8E2D2",
};

export type ThemeColors = typeof light;
export const defaultScheme = "light" satisfies ColorScheme;
export const themes: { light: ThemeColors; dark?: ThemeColors } = { light };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = (system === "light" || system === "dark") && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}