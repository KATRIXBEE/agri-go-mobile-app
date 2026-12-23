import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiFetch, type Task } from "@/src/api";
import { LanguagePicker } from "@/src/components/LanguagePicker";
import { VoiceAssistantButton } from "@/src/components/VoiceAssistantButton";
import { t, type Language } from "@/src/i18n";
import { usesNativeTabs } from "@/src/navigation";
import { storage } from "@/src/utils/storage";
import { makeStyles, useTheme } from "@/src/theme";

type Weather = { current: { temperature_2m?: number; rain?: number; relative_humidity_2m?: number }; daily: { date: string; max: number; min: number; rain_probability: number; rain_sum: number }[] };

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [language, setLanguage] = useState<Language>("en");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(true);
  const copy = t(language);
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;

  useEffect(() => { void (async () => { const saved = await storage.getItem("kisan_language", "en"); setLanguage((saved === "hi" || saved === "mr" ? saved : "en") as Language); })(); }, []);
  useEffect(() => { void (async () => { try { const [taskData, weatherData] = await Promise.all([apiFetch<Task[]>("/api/tasks"), apiFetch<Weather>("/api/weather")]); setTasks(taskData); setWeather(weatherData); } catch { setWeather(null); } finally { setLoading(false); } })(); }, []);
  const changeLanguage = (next: Language) => { setLanguage(next); void storage.setItem("kisan_language", next); };

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: 24 + bottomChrome }]}>
        <View style={styles.header}><View><Text style={styles.eyebrow}>KISANVIKAS</Text><Text style={styles.greeting}>{copy.goodMorning}</Text><Text style={styles.subtitle}>{copy.overview}</Text></View><LanguagePicker value={language} onChange={changeLanguage} /></View>
        <View style={styles.weatherCard}>
          <View style={styles.weatherTop}><View><Text style={styles.cardKicker}>{copy.weather}</Text><Text style={styles.temperature}>{loading ? "—" : `${Math.round(weather?.current.temperature_2m ?? 0)}°`}</Text><Text style={styles.weatherMeta}>{weather?.current.rain ?? 0} mm rain · {weather?.current.relative_humidity_2m ?? 0}% humidity</Text></View><Ionicons name="partly-sunny-outline" size={58} color={colors.onBrandPrimary} /></View>
          <View style={styles.forecastRow}>{(weather?.daily.slice(0, 3) ?? []).map((day) => <View key={day.date} style={styles.forecast}><Text style={styles.forecastDay}>{new Date(day.date).toLocaleDateString(undefined, { weekday: "short" })}</Text><Text style={styles.forecastValue}>{day.rain_probability}% rain</Text></View>)}</View>
        </View>
        <Text style={styles.sectionTitle}>{copy.quickActions}</Text>
        <View style={styles.grid}>{[["clipboard-outline", copy.records, "/(tabs)/tasks"], ["leaf-outline", copy.health, "/health"], ["trending-up-outline", copy.sell, "/(tabs)/market"], ["camera-outline", copy.photoNote, "/(tabs)/notes"]].map(([icon, label, route]) => <Pressable key={label} onPress={() => router.push(route as "/health" | "/(tabs)/tasks" | "/(tabs)/market" | "/(tabs)/notes")} style={({ pressed }) => [styles.action, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }]}><View style={[styles.actionIcon, { backgroundColor: colors.brandTertiary }]}><Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={21} color={colors.onBrandTertiary} /></View><Text style={styles.actionText}>{label}</Text></Pressable>)}</View>
        <View style={styles.assistantCard}><View style={styles.assistantTitle}><View style={[styles.assistantIcon, { backgroundColor: colors.brandTertiary }]}><Ionicons name="sparkles-outline" size={22} color={colors.brandPrimary} /></View><View style={styles.flex}><Text style={styles.assistantHeading}>{copy.askAssistant}</Text><Text style={styles.assistantHint}>{copy.assistantHint}</Text></View></View><VoiceAssistantButton language={language} label={copy.startTalking} onText={(text) => router.push({ pathname: "/assistant", params: { question: text, language } })} /></View>
        <Text style={styles.sectionTitle}>{copy.reminders}</Text>
        <View style={styles.reminderCard}>{loading ? <ActivityIndicator color={colors.brandPrimary} /> : tasks.filter((task) => !task.completed).slice(0, 3).map((task) => <View key={task.id} style={styles.taskRow}><View style={[styles.dot, { backgroundColor: task.priority === "high" ? colors.warning : colors.brandSecondary }]} /><View style={styles.flex}><Text style={styles.taskTitle}>{task.title}</Text><Text style={styles.taskMeta}>{task.crop || copy.field} · {task.due_date || copy.today}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></View>)}{!loading && tasks.filter((task) => !task.completed).length === 0 ? <Text style={styles.empty}>{copy.noTasks}. {copy.getStarted}</Text> : null}</View>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 18, gap: 18 }, header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }, eyebrow: { color: colors.brandPrimary, fontSize: 11, fontWeight: "900", letterSpacing: 1.5 }, greeting: { color: colors.onSurface, fontSize: 28, fontWeight: "800", marginTop: 5 }, subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 }, weatherCard: { backgroundColor: colors.brandPrimary, borderRadius: 24, padding: 20 }, weatherTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, cardKicker: { color: colors.onBrandPrimary, opacity: 0.8, fontSize: 13, fontWeight: "700" }, temperature: { color: colors.onBrandPrimary, fontSize: 48, fontWeight: "800", marginTop: 5 }, weatherMeta: { color: colors.onBrandPrimary, opacity: 0.9, fontSize: 12 }, forecastRow: { flexDirection: "row", gap: 8, marginTop: 20 }, forecast: { flex: 1, backgroundColor: colors.brandSecondary, borderRadius: 14, padding: 10 }, forecastDay: { color: colors.onBrandSecondary, fontSize: 12, fontWeight: "800" }, forecastValue: { color: colors.onBrandSecondary, fontSize: 11, marginTop: 5 }, sectionTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "800", marginTop: 4 }, grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, action: { width: "47.8%", minHeight: 108, borderRadius: 18, padding: 14, justifyContent: "space-between" }, actionIcon: { width: 40, height: 40, borderRadius: 14, justifyContent: "center", alignItems: "center" }, actionText: { color: colors.onSurfaceSecondary, fontSize: 14, fontWeight: "800" }, assistantCard: { backgroundColor: colors.surfaceSecondary, borderRadius: 22, padding: 16, gap: 16 }, assistantTitle: { flexDirection: "row", alignItems: "center", gap: 12 }, assistantIcon: { width: 42, height: 42, borderRadius: 15, justifyContent: "center", alignItems: "center" }, assistantHeading: { color: colors.onSurface, fontSize: 17, fontWeight: "800" }, assistantHint: { color: colors.muted, fontSize: 13, marginTop: 4 }, flex: { flex: 1 }, reminderCard: { backgroundColor: colors.surfaceSecondary, borderRadius: 20, padding: 16, gap: 14, minHeight: 76 }, taskRow: { flexDirection: "row", alignItems: "center", gap: 11 }, dot: { width: 10, height: 10, borderRadius: 5 }, taskTitle: { color: colors.onSurfaceSecondary, fontSize: 14, fontWeight: "700" }, taskMeta: { color: colors.muted, fontSize: 12, marginTop: 3 }, empty: { color: colors.muted, fontSize: 14, lineHeight: 21 } }));