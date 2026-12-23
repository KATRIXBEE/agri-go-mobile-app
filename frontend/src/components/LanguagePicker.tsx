import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useState } from "react";

import { languageNames, type Language } from "@/src/i18n";
import { useTheme } from "@/src/theme";

export function LanguagePicker({ value, onChange }: { value: Language; onChange: (language: Language) => void }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose language" onPress={() => setOpen(true)} style={({ pressed }) => [styles.trigger, { backgroundColor: colors.brandTertiary, opacity: pressed ? 0.75 : 1 }]}>
        <Ionicons name="language-outline" size={17} color={colors.onBrandTertiary} />
        <Text style={[styles.triggerText, { color: colors.onBrandTertiary }]}>{value.toUpperCase()}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: `${colors.surfaceInverse}88` }]} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.title, { color: colors.onSurface }]}>Choose language</Text>
            {(Object.keys(languageNames) as Language[]).map((language) => (
              <Pressable key={language} onPress={() => { onChange(language); setOpen(false); }} style={[styles.option, { borderBottomColor: colors.divider }]}>
                <Text style={[styles.optionText, { color: colors.onSurface }]}>{languageNames[language]}</Text>
                {language === value ? <Ionicons name="checkmark-circle" size={22} color={colors.brandPrimary} /> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { minHeight: 44, paddingHorizontal: 12, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 6 },
  triggerText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 12 },
  option: { minHeight: 56, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  optionText: { fontSize: 16, fontWeight: "600" },
});