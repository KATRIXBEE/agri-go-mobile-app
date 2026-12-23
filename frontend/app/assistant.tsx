import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer } from "expo-audio";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { speak, streamAssistant } from "@/src/api";
import { LanguagePicker } from "@/src/components/LanguagePicker";
import { VoiceAssistantButton } from "@/src/components/VoiceAssistantButton";
import { t, type Language } from "@/src/i18n";
import { storage } from "@/src/utils/storage";
import { makeStyles, useTheme } from "@/src/theme";

type Message = { role: "user" | "assistant"; content: string };

export default function AssistantScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ question?: string; language?: string }>();
  const [language, setLanguage] = useState<Language>(params.language === "hi" || params.language === "mr" ? params.language : "en");
  const [input, setInput] = useState(params.question ?? "");
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const player = useAudioPlayer(null);
  const copy = t(language);

  useEffect(() => { void (async () => { const saved = await storage.getItem("kisan_language", "en"); if (saved === "hi" || saved === "mr" || saved === "en") setLanguage(saved); })(); }, []);
  const ask = async () => { const question = input.trim(); if (!question || streaming) return; setInput(""); setMessages((current) => [...current, { role: "user", content: question }, { role: "assistant", content: "" }]); setStreaming(true); try { const next = await streamAssistant(question, language, sessionId, (delta) => setMessages((current) => current.map((message, index) => index === current.length - 1 ? { ...message, content: message.content + delta } : message))); setSessionId(next); } finally { setStreaming(false); } };
  const readAloud = async (text: string) => { const url = await speak(text, language); player.replace(url); player.play(); };
  const changeLanguage = (next: Language) => { setLanguage(next); void storage.setItem("kisan_language", next); };

  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.root}><View style={[styles.header, { paddingTop: insets.top + 10 }]}><Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color={colors.onSurface} /></Pressable><View style={styles.headerCopy}><Text style={styles.eyebrow}>KISANVIKAS</Text><Text style={styles.heading}>{copy.askAssistant}</Text></View><LanguagePicker value={language} onChange={changeLanguage} /></View><ScrollView contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">{messages.length === 0 ? <View style={styles.welcome}><View style={styles.spark}><Ionicons name="sparkles" size={24} color={colors.onBrandPrimary} /></View><Text style={styles.welcomeTitle}>{copy.healthTitle}</Text><Text style={styles.welcomeText}>{copy.healthHint}</Text><Text style={styles.example}>“My tomato leaves are turning yellow. What should I check first?”</Text></View> : messages.map((message, index) => <View key={`${message.role}-${index}`} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}><Text style={[styles.bubbleText, message.role === "user" ? styles.userText : styles.assistantText]}>{message.content || (streaming ? "…" : "")}</Text>{message.role === "assistant" && message.content ? <Pressable onPress={() => void readAloud(message.content)} style={styles.listen}><Ionicons name="volume-medium-outline" size={17} color={colors.brandPrimary} /><Text style={styles.listenText}>{copy.speakReply}</Text></Pressable> : null}</View>)}</ScrollView><View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}><VoiceAssistantButton language={language} label={copy.startTalking} onText={(text) => setInput(text)} /><View style={styles.inputRow}><TextInput value={input} onChangeText={setInput} placeholder={copy.typeQuestion} placeholderTextColor={colors.muted} style={styles.input} multiline /><Pressable accessibilityRole="button" onPress={() => void ask()} disabled={streaming} style={({ pressed }) => [styles.send, { backgroundColor: colors.brandPrimary, opacity: pressed || streaming ? 0.65 : 1 }]}>{streaming ? <ActivityIndicator color={colors.onBrandPrimary} size="small" /> : <Ionicons name="arrow-up" size={22} color={colors.onBrandPrimary} />}</Pressable></View></View></KeyboardAvoidingView>;
}

const useStyles = makeStyles((colors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.surface }, header: { paddingHorizontal: 18, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: colors.divider }, back: { width: 44, height: 44, justifyContent: "center", alignItems: "center" }, headerCopy: { flex: 1 }, eyebrow: { color: colors.brandPrimary, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 }, heading: { color: colors.onSurface, fontSize: 20, fontWeight: "800", marginTop: 3 }, messages: { padding: 18, gap: 12, flexGrow: 1, justifyContent: "flex-end" }, welcome: { alignItems: "center", paddingHorizontal: 20, paddingVertical: 44, gap: 12 }, spark: { width: 54, height: 54, borderRadius: 20, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" }, welcomeTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "800", textAlign: "center" }, welcomeText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: "center" }, example: { color: colors.onSurfaceSecondary, backgroundColor: colors.surfaceSecondary, borderRadius: 16, padding: 14, lineHeight: 20, fontSize: 13, marginTop: 8 }, bubble: { maxWidth: "88%", borderRadius: 20, padding: 14, gap: 10 }, userBubble: { alignSelf: "flex-end", backgroundColor: colors.brandPrimary, borderBottomRightRadius: 6 }, assistantBubble: { alignSelf: "flex-start", backgroundColor: colors.surfaceSecondary, borderBottomLeftRadius: 6 }, bubbleText: { fontSize: 15, lineHeight: 22 }, userText: { color: colors.onBrandPrimary }, assistantText: { color: colors.onSurfaceSecondary }, listen: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6 }, listenText: { color: colors.brandPrimary, fontSize: 12, fontWeight: "800" }, composer: { paddingHorizontal: 18, paddingTop: 10, gap: 10, borderTopWidth: 1, borderTopColor: colors.divider }, inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 }, input: { flex: 1, minHeight: 50, maxHeight: 110, backgroundColor: colors.surfaceTertiary, borderRadius: 17, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12, color: colors.onSurface, fontSize: 15 }, send: { width: 50, height: 50, borderRadius: 17, justifyContent: "center", alignItems: "center" } }));