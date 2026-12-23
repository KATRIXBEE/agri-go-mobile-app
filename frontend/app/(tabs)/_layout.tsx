import { Ionicons } from "@expo/vector-icons";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { Tabs } from "expo-router";
import { Platform } from "react-native";

import { usesNativeTabs } from "@/src/navigation";
import { useTheme } from "@/src/theme";

export default function TabsLayout() {
  const { colors } = useTheme();
  if (usesNativeTabs) {
    return (
      <NativeTabs>
        <NativeTabs.Trigger name="index"><NativeTabs.Trigger.Icon sf="house.fill" /><NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label></NativeTabs.Trigger>
        <NativeTabs.Trigger name="tasks"><NativeTabs.Trigger.Icon sf="checklist" /><NativeTabs.Trigger.Label>Tasks</NativeTabs.Trigger.Label></NativeTabs.Trigger>
        <NativeTabs.Trigger name="market"><NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" /><NativeTabs.Trigger.Label>Market</NativeTabs.Trigger.Label></NativeTabs.Trigger>
        <NativeTabs.Trigger name="notes"><NativeTabs.Trigger.Icon sf="camera.fill" /><NativeTabs.Trigger.Label>Notes</NativeTabs.Trigger.Label></NativeTabs.Trigger>
      </NativeTabs>
    );
  }
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.brandPrimary, tabBarInactiveTintColor: colors.muted, tabBarStyle: { ...(Platform.OS === "web" ? { height: 64 } : {}), backgroundColor: colors.surface, borderTopColor: colors.divider }, tabBarItemStyle: { alignSelf: "center" } }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks", tabBarIcon: ({ color, size }) => <Ionicons name="checkbox-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="market" options={{ title: "Market", tabBarIcon: ({ color, size }) => <Ionicons name="trending-up-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="notes" options={{ title: "Notes", tabBarIcon: ({ color, size }) => <Ionicons name="images-outline" size={size} color={color} /> }} />
    </Tabs>
  );
}