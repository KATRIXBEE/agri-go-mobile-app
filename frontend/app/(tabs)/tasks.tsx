import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiFetch, getClientId, type Task } from "@/src/api";
import { t, type Language } from "@/src/i18n";
import { LanguagePicker } from "@/src/components/LanguagePicker";
import { usesNativeTabs } from "@/src/navigation";
import { storage } from "@/src/utils/storage";
import { makeStyles, useTheme } from "@/src/theme";

export default function TasksScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [language, setLanguage] = useState<Language>("en");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [crop, setCrop] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const copy = t(language);
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;

  const load = async () => { setLoading(true); try { setTasks(await apiFetch<Task[]>("/api/tasks")); } finally { setLoading(false); } };
  useEffect(() => { void load(); void (async () => { const saved = await storage.getItem("kisan_language", "en"); setLanguage((saved === "hi" || saved === "mr" ? saved : "en") as Language); })(); }, []);
  const addTask = async () => { if (!title.trim()) return; await apiFetch<Task>("/api/tasks", { method: "POST", body: JSON.stringify({ client_id: await getClientId(), title: title.trim(), crop: crop.trim(), plot: "", due_date: dueDate.trim(), priority: "medium" }) }); setTitle(""); setCrop(""); setDueDate(""); setShowForm(false); await load(); };
  const toggle = async (task: Task) => { await apiFetch<Task>(`/api/tasks/${task.id}?completed=${!task.completed}&client_id=${encodeURIComponent(await getClientId())}`, { method: "PATCH" }); setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed: !item.completed } : item)); };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: 24 + bottomChrome }]}>
        <View style={styles.header}><View><Text style={styles.eyebrow}>KISANVIKAS</Text><Text style={styles.heading}>{copy.records}</Text><Text style={styles.subtitle}>{copy.today}</Text></View><LanguagePicker value={language} onChange={(next) => { setLanguage(next); void storage.setItem("kisan_language", next); }} /></View>
        {loading ? <ActivityIndicator color={colors.brandPrimary} style={styles.loader} /> : tasks.length === 0 ? <View style={styles.empty}><Ionicons name="notebook-outline" size={38} color={colors.brandPrimary} /><Text style={styles.emptyTitle}>{copy.noTasks}</Text><Text style={styles.emptyText}>{copy.getStarted}</Text></View> : tasks.map((task) => <Pressable key={task.id} onPress={() => void toggle(task)} style={({ pressed }) => [styles.taskCard, { opacity: pressed ? 0.7 : 1 }]}><View style={[styles.checkbox, { borderColor: task.completed ? colors.success : colors.borderStrong, backgroundColor: task.completed ? colors.success : colors.surface }]}>{task.completed ? <Ionicons name="checkmark" size={18} color={colors.onSuccess} /> : null}</View><View style={styles.flex}><Text style={[styles.taskTitle, task.completed && styles.completed]}>{task.title}</Text><Text style={styles.taskMeta}>{task.crop || copy.crop} · {task.due_date || copy.today}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
      </ScrollView>
      <Pressable onPress={() => setShowForm(true)} style={({ pressed }) => [styles.fab, { backgroundColor: colors.brandPrimary, bottom: bottomChrome + 20, opacity: pressed ? 0.8 : 1 }]}><Ionicons name="add" size={24} color={colors.onBrandPrimary} /><Text style={styles.fabText}>{copy.addTask}</Text></Pressable>
      <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalBackdrop}><View style={styles.form}><Text style={styles.formTitle}>{copy.addTask}</Text><TextInput value={title} onChangeText={setTitle} placeholder={copy.addTask} placeholderTextColor={colors.muted} style={styles.input} /><TextInput value={crop} onChangeText={setCrop} placeholder={copy.crop} placeholderTextColor={colors.muted} style={styles.input} /><TextInput value={dueDate} onChangeText={setDueDate} placeholder="Due date (e.g. Friday)" placeholderTextColor={colors.muted} style={styles.input} /><View style={styles.formActions}><Pressable onPress={() => setShowForm(false)} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Pressable><Pressable onPress={() => void addTask()} style={styles.save}><Text style={styles.saveText}>{copy.addTask}</Text></Pressable></View></View></KeyboardAvoidingView></Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 18, gap: 12 }, header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }, eyebrow: { color: colors.brandPrimary, fontSize: 11, fontWeight: "900", letterSpacing: 1.5 }, heading: { color: colors.onSurface, fontSize: 30, fontWeight: "800", marginTop: 6 }, subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 }, loader: { marginTop: 80 }, empty: { alignItems: "center", justifyContent: "center", paddingVertical: 80, gap: 10 }, emptyTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "800" }, emptyText: { color: colors.muted, fontSize: 14, textAlign: "center", maxWidth: 260, lineHeight: 21 }, taskCard: { minHeight: 76, backgroundColor: colors.surfaceSecondary, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 13 }, checkbox: { width: 28, height: 28, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" }, flex: { flex: 1 }, taskTitle: { color: colors.onSurfaceSecondary, fontSize: 15, fontWeight: "800" }, completed: { textDecorationLine: "line-through", color: colors.muted }, taskMeta: { color: colors.muted, fontSize: 12, marginTop: 5 }, fab: { position: "absolute", left: 18, right: 18, minHeight: 56, borderRadius: 18, flexDirection: "row", gap: 8, justifyContent: "center", alignItems: "center" }, fabText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800" }, modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: `${colors.surfaceInverse}66` }, form: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, gap: 12, paddingBottom: 34 }, formTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "800", marginBottom: 4 }, input: { minHeight: 50, backgroundColor: colors.surfaceTertiary, borderRadius: 14, paddingHorizontal: 14, color: colors.onSurface, fontSize: 15 }, formActions: { flexDirection: "row", gap: 10, marginTop: 6 }, cancel: { flex: 1, minHeight: 50, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: colors.surfaceTertiary }, cancelText: { color: colors.onSurfaceSecondary, fontWeight: "800" }, save: { flex: 1, minHeight: 50, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: colors.brandPrimary }, saveText: { color: colors.onBrandPrimary, fontWeight: "800" } }));