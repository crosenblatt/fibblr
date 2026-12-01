import { useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { api } from "../../../../convex/_generated/api";
import { colors } from "../../src/theme";

export default function MobileAuthCallback() {
  const params = useLocalSearchParams<{
    convexAuthCode?: string;
    convexAuthError?: string;
  }>();
  const { signIn } = useSignInWithGoogle(api.auth);
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (params.convexAuthError) {
      setError("Google sign-in was not completed.");
      return;
    }
    if (!params.convexAuthCode) {
      setError("The sign-in callback is missing its authorization code.");
      return;
    }

    void signIn({ code: params.convexAuthCode })
      .then((result) => {
        if (result.status === "complete") {
          router.replace("/");
        } else {
          setError("That sign-in attempt expired. Please try again.");
        }
      })
      .catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Could not sign in.");
      });
  }, [params.convexAuthCode, params.convexAuthError, signIn]);

  return (
    <View style={styles.screen}>
      {error ? (
        <>
          <Text style={styles.title}>Couldn’t sign in</Text>
          <Text style={styles.body}>{error}</Text>
          <Pressable onPress={() => router.replace("/")} style={styles.button}>
            <Text style={styles.buttonLabel}>Try again</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.body}>Finishing Google sign-in…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 28,
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "700",
  },
  body: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
  },
  button: {
    minHeight: 46,
    minWidth: 140,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: colors.accent,
    paddingHorizontal: 18,
  },
  buttonLabel: {
    color: colors.accentText,
    fontWeight: "700",
  },
});
