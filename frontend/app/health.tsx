import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguagePicker } from "@/src/components/LanguagePicker";
import { t, type Language } from "@/src/i18n";
import { storage } from "@/src/utils/storage";
import { makeStyles, useTheme } from "@/src/theme";

export default function HealthScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("en");
  const copy = t(language);
  useEffect(() => { void (async () => { const saved = await storage.getItem("kisan_language", "en"); setLanguage((saved === "hi" || saved === "mr" ? saved : "en") as Language); })(); }, []);
  const changeLanguage = (next: Language) => { setLanguage(next); void storage.setItem("kisan_language", next); };
  return <View style={styles.root}><ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 24 }]}><View style={styles.header}><Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color={colors.onSurface} /></Pressable><View style={styles.flex}><Text style={styles.eyebrow}>KISANVIKAS</Text><Text style={styles.heading}>{copy.healthTitle}</Text></View><LanguagePicker value={language} onChange={changeLanguage} /></View><View style={styles.hero}><View style={styles.heroIcon}><Ionicons name="leaf" size={30} color={colors.onBrandPrimary} /></View><Text style={styles.heroTitle}>{copy.healthTitle}</Text><Text style={styles.heroText}>{copy.healthHint}</Text></View><View style={styles.card}><View style={styles.cardRow}><Ionicons name="shield-checkmark-outline" size={24} color={colors.success} /><Text style={styles.cardTitle}>Safe first steps</Text></View><Text style={styles.cardText}>Share the crop, the visible symptom, and when you first noticed it. The assistant will help you make a simple checklist before you choose a treatment.</Text></View><Pressable onPress={() => router.push("/assistant")} style={({ pressed }) => [styles.cta, { backgroundColor: colors.brandPrimary, opacity: pressed ? 0.75 : 1 }]}><Ionicons name="sparkles-outline" size={22} color={colors.onBrandPrimary} /><Text style={styles.ctaText}>{copy.openAssistant}</Text></Pressable></ScrollView></View>;
}

const useStyles = makeStyles((colors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 18, gap: 18 }, header: { flexDirection: "row", alignItems: "center", gap: 10 }, back: { width: 44, height: 44, justifyContent: "center", alignItems: "center" }, flex: { flex: 1 }, eyebrow: { color: colors.brandPrimary, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 }, heading: { color: colors.onSurface, fontSize: 21, fontWeight: "800", marginTop: 3 }, hero: { backgroundColor: colors.brandPrimary, borderRadius: 24, padding: 22, gap: 11 }, heroIcon: { width: 54, height: 54, borderRadius: 19, backgroundColor: colors.brandSecondary, justifyContent: "center", alignItems: "center" }, heroTitle: { color: colors.onBrandPrimary, fontSize: 24, fontWeight: "800" }, heroText: { color: colors.onBrandPrimary, opacity: 0.9, fontSize: 15, lineHeight: 22 }, card: { backgroundColor: colors.surfaceSecondary, borderRadius: 20, padding: 18, gap: 12 }, cardRow: { flexDirection: "row", alignItems: "center", gap: 10 }, cardTitle: { color: colors.onSurface, fontSize: 17, fontWeight: "800" }, cardText: { color: colors.onSurfaceSecondary, fontSize: 14, lineHeight: 22 }, cta: { minHeight: 56, borderRadius: 18, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 9 }, ctaText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800" } }));