import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import type { PropsWithChildren } from "react";
import { StyleSheet, Text, View } from "react-native";
import { api } from "../../../convex/_generated/api";
import { authStorage } from "./authStorage";
import { convexUrl } from "./config";
import { colors } from "./theme";

const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export function AppProviders({ children }: PropsWithChildren) {
  if (!convex) {
    return (
      <View style={styles.configError}>
        <Text style={styles.title}>Mobile environment not configured</Text>
        <Text style={styles.body}>
          Copy .env.example to .env.local and set EXPO_PUBLIC_CONVEX_URL.
        </Text>
      </View>
    );
  }

  return (
    <ConvexAuthProvider
      client={convex}
      storage={authStorage}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      {children}
    </ConvexAuthProvider>
  );
}

const styles = StyleSheet.create({
  configError: {
    flex: 1,
    justifyContent: "center",
    padding: 28,
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 10,
  },
  body: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 24,
  },
});
