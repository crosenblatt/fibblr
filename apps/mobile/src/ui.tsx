import { Pressable, StyleSheet, Text, View } from "react-native";

export const colors = {
  bg: "#14251F",
  panel: "#21382F",
  edge: "#385247",
  gold: "#FFCE78",
  cream: "#FFF5DC",
  mint: "#A6E1C2",
  tileGold: "#EBB85F",
  tileMint: "#8DCCAC",
  muted: "#B2C7BC",
  red: "#FFAD9C",
};

export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: {
    color: colors.cream,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -1,
  },
  label: {
    color: colors.mint,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.7,
  },
  body: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  card: {
    borderRadius: 18,
    backgroundColor: colors.panel,
    padding: 17,
    gap: 6,
  },
});

export function Button({
  label,
  onPress,
  disabled,
  primary,
  compact,
  grow,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  compact?: boolean;
  grow?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: grow ? 1 : undefined,
        backgroundColor: primary ? colors.gold : colors.panel,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        borderRadius: 13,
        minHeight: primary && !compact ? 52 : 44,
        paddingHorizontal: 9,
        justifyContent: "center",
        alignItems: "center",
      })}
    >
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{
          fontWeight: "700",
          fontSize: primary && !compact ? 18 : 15,
          color: primary ? colors.bg : colors.cream,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Tile({
  digit,
  size,
  active,
}: {
  digit: number;
  size: number;
  active?: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.19,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? colors.gold : colors.cream,
        borderBottomWidth: 4,
        borderColor: active ? "#C88734" : "#C5AE85",
      }}
    >
      <Text
        allowFontScaling={false}
        style={{ fontSize: size * 0.61, fontWeight: "800", color: colors.bg }}
      >
        {digit < 0 ? "?" : digit}
      </Text>
    </View>
  );
}
