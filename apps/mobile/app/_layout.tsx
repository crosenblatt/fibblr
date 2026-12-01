import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "../src/AppProviders";
import { AuthGate } from "../src/AuthGate";
import { colors } from "../src/theme";

export default function RootLayout() {
  return (
    <AppProviders>
      <AuthGate>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.background },
            headerStyle: { backgroundColor: colors.panel },
            headerTintColor: colors.text,
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="index" options={{ title: "Fibblr" }} />
          <Stack.Screen name="room/[code]" options={{ title: "Room" }} />
          <Stack.Screen
            name="auth/mobile"
            options={{ title: "Signing in", headerShown: false }}
          />
        </Stack>
      </AuthGate>
    </AppProviders>
  );
}
