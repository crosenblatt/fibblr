import {
  useOauth,
  useSignInWithGoogle,
} from "@convex-dev/auth/methods/google/react";
import { useConvexAuth } from "convex/react";
import * as Linking from "expo-linking";
import { usePathname } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { PropsWithChildren } from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { api } from "../../../convex/_generated/api";
import { authRedirectUrl } from "./config";
import { colors } from "./theme";

WebBrowser.maybeCompleteAuthSession();

function flowErrorMessage(error: string): string {
  switch (error) {
    case "ACCESS_DENIED":
      return "Google sign-in was cancelled.";
    case "EXPIRED":
      return "That sign-in attempt expired. Please try again.";
    case "INVALID_FLOW":
      return "That sign-in attempt is no longer valid. Please try again.";
    default:
      return "Google sign-in failed. Please try again.";
  }
}

function SignInScreen() {
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignIn() {
    setPending(true);
    setError(null);
    try {
      const start = await signIn({ redirectTo: authRedirectUrl });
      if (start.status === "error") {
        setError("Could not start Google sign-in.");
        return;
      }

      const returnUrl = Linking.createURL("auth/mobile");
      const browser = await WebBrowser.openAuthSessionAsync(
        start.redirect.toString(),
        returnUrl,
      );
      if (browser.type !== "success") {
        if (browser.type !== "cancel" && browser.type !== "dismiss") {
          setError("Google sign-in did not finish.");
        }
        return;
      }

      const callback = new URL(browser.url);
      const oauthError = callback.searchParams.get("convexAuthError");
      if (oauthError) {
        setError("Google sign-in was not completed.");
        return;
      }
      const code = callback.searchParams.get("convexAuthCode");
      if (!code) {
        setError("Google returned an invalid sign-in response.");
        return;
      }

      const completed = await signIn({ code });
      if (completed.status === "error") {
        setError(flowErrorMessage(completed.userError.error));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setPending(false);
    }
  }

  const message = error ?? (flowError ? flowErrorMessage(flowError.error) : null);

  return (
    <View style={styles.screen}>
      <Text style={styles.eyebrow}>NUMBER TILES, FIBONACCI WORDS</Text>
      <Text style={styles.title}>Fibblr</Text>
      <Text style={styles.body}>
        Sign in to access the same rooms and games on mobile and web.
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={pending}
        onPress={() => void onSignIn()}
        style={({ pressed }) => [
          styles.googleButton,
          pressed && styles.pressed,
          pending && styles.disabled,
        ]}
      >
        {pending ? (
          <ActivityIndicator color={colors.accentText} />
        ) : (
          <Text style={styles.googleButtonText}>G</Text>
        )}
        <Text style={styles.googleButtonLabel}>
          {pending ? "Opening Google…" : "Sign in with Google"}
        </Text>
      </Pressable>
      {message ? <Text style={styles.error}>{message}</Text> : null}
    </View>
  );
}

export function AuthGate({ children }: PropsWithChildren) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.loadingText}>Restoring session…</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    if (pathname === "/auth/mobile") {
      return children;
    }
    return <SignInScreen />;
  }

  return children;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "center",
    padding: 28,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 15,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 12,
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    color: colors.text,
    fontSize: 52,
    fontWeight: "700",
  },
  body: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 25,
    marginTop: 12,
    marginBottom: 30,
  },
  googleButton: {
    minHeight: 52,
    borderRadius: 8,
    backgroundColor: "#fffaf0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 18,
  },
  googleButtonText: {
    color: colors.accentText,
    fontSize: 20,
    fontWeight: "700",
  },
  googleButtonLabel: {
    color: colors.accentText,
    fontSize: 16,
    fontWeight: "600",
  },
  error: {
    color: colors.danger,
    marginTop: 16,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.6,
  },
});
