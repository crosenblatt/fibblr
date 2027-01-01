import { Alert, Linking, Pressable, Text } from "react-native";
import { colors, styles } from "./ui";

const policyUrl = "https://fibblr.vercel.app/privacy";

export function PrivacyLink() {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the Fibblr privacy policy in your browser"
      onPress={() => {
        Linking.openURL(policyUrl).catch(() =>
          Alert.alert("Couldn’t open the privacy policy", policyUrl),
        );
      }}
      style={{ alignSelf: "center", minHeight: 44, justifyContent: "center" }}
    >
      <Text
        style={[
          styles.body,
          { color: colors.mint, textDecorationLine: "underline" },
        ]}
      >
        Privacy Policy
      </Text>
    </Pressable>
  );
}
