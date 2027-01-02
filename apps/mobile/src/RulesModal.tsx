import { BLANK } from "../../../src/lib/game";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  BAG_DESCRIPTION,
  GAME_RULES,
  TILE_COUNTS,
} from "../../../src/lib/game/rules";
import { PrivacyLink } from "./PrivacyLink";
import { Button, colors, styles, Tile } from "./ui";

export function RulesModal({ close }: { close: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View style={rules.backdrop}>
        <Pressable
          accessible={false}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[styles.card, rules.card]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.title, { fontSize: 27 }]}
          >
            How to play
          </Text>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ gap: 16 }}
          >
            <Text
              style={[styles.body, { color: colors.cream, lineHeight: 22 }]}
            >
              {GAME_RULES}
            </Text>
            <View style={rules.example}>
              <View
                accessible
                accessibilityLabel="1, 2, 3, 5, 8, 3"
                style={[styles.row, { gap: 5 }]}
              >
                {[1, 2, 3, 5, 8, 3].map((digit, index) => (
                  <Tile
                    key={index}
                    digit={digit}
                    size={32}
                    active={index === 5}
                  />
                ))}
              </View>
              <Text style={[styles.body, { textAlign: "center" }]}>
                5 + 8 = 13, so the next tile is{" "}
                <Text style={{ color: colors.gold, fontWeight: "800" }}>3</Text>
                .
              </Text>
            </View>
            <View style={{ gap: 10 }}>
              <Text
                style={[styles.body, { color: colors.mint, fontWeight: "700" }]}
              >
                {BAG_DESCRIPTION}
              </Text>
              <View style={rules.bag}>
                {TILE_COUNTS.map(({ label, count }) => (
                  <View
                    key={label}
                    accessible
                    accessibilityLabel={label + ", " + count + " tiles"}
                    style={rules.count}
                  >
                    <Tile
                      digit={label === "Blank" ? BLANK : Number(label)}
                      size={26}
                    />
                    <Text style={styles.body}>×{count}</Text>
                  </View>
                ))}
              </View>
            </View>
            <PrivacyLink />
          </ScrollView>
          <Button primary label="Got it" onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const rules = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#07110DD9",
    paddingHorizontal: 16,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "84%",
    gap: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 24,
  },
  example: {
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 9,
  },
  bag: { flexDirection: "row", flexWrap: "wrap", rowGap: 10 },
  count: { minWidth: "25%", flexDirection: "row", alignItems: "center", gap: 5 },
});
