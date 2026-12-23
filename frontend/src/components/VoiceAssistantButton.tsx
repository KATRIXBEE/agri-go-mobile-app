import { Ionicons } from "@expo/vector-icons";
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from "expo-audio";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from "react-native";

import { API_URL } from "@/src/api";
import { uploadForm } from "@/src/utils/upload";
import { useTheme } from "@/src/theme";
import type { Language } from "@/src/i18n";

export function VoiceAssistantButton({ language, onText, label }: { language: Language; onText: (text: string) => void; label: string }) {
  const { colors } = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const [recording, setRecording] = useState(false);
  const [working, setWorking] = useState(false);

  const toggle = async () => {
    if (working) return;
    if (recording) {
      setWorking(true);
      try {
        await recorder.stop();
        if (recorder.uri) {
          const response = await uploadForm(`${API_URL}/api/transcribe`, { fields: { language }, files: { audio: { uri: recorder.uri, name: Platform.OS === "web" ? "voice.webm" : "voice.m4a", mimeType: Platform.OS === "web" ? "audio/webm" : "audio/mp4" } } });
          const result = await response.json() as { text?: string };
          if (result.text?.trim()) onText(result.text.trim());
        }
      } finally {
        await setAudioModeAsync({ allowsRecording: false });
        setRecording(false);
        setWorking(false);
      }
      return;
    }
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: 45 });
    setRecording(true);
  };

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={toggle} style={({ pressed }) => [styles.button, { backgroundColor: recording ? colors.error : colors.brandPrimary, opacity: pressed ? 0.78 : 1 }]}>
      {working ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Ionicons name={recording ? "stop" : "mic"} size={22} color={colors.onBrandPrimary} />}
      <Text style={[styles.text, { color: colors.onBrandPrimary }]}>{working ? "…" : label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 18, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  text: { fontSize: 15, fontWeight: "800" },
});