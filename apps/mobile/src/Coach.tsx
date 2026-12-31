import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  bestPlay,
  placementDigits,
  sortRackTiles,
  type BestPlay,
} from "../../../src/lib/game";
import { judge, type Turn } from "../../../src/lib/game/bot";
import { HEADLINES, whatYouDid } from "../../../src/lib/game/coach";
import { ReviewBoard } from "./Board";
import { Button, colors, styles, Tile } from "./ui";

type Review =
  { turn: Turn; best: BestPlay | null } | { turn: Turn; failed: true };

export function Coach({ turn }: { turn: Turn }) {
  const [review, setReview] = useState<Review | null>(null);
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 68, 400);

  useEffect(() => {
    // Let the submitted tiles render before searching the previous position.
    const timer = setTimeout(() => {
      try {
        setReview({ turn, best: bestPlay(turn.board, turn.rack, turn.blanks) });
      } catch {
        setReview({ turn, failed: true });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [turn]);

  if (review?.turn !== turn || "failed" in review) {
    return (
      <Text style={[styles.body, { flex: 1, textAlign: "center" }]}>
        {review?.turn === turn ? "Coach unavailable" : "Checking your move…"}
      </Text>
    );
  }

  const { best } = review;
  const headline = HEADLINES[judge(turn.score, best)];
  const better = best && best.score > turn.score ? best : null;
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityHint="Review your last turn"
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flex: 1,
          height: 44,
          justifyContent: "center",
          alignItems: "center",
          borderRadius: 12,
          backgroundColor: pressed ? colors.edge : colors.panel,
        })}
      >
        <Text
          style={[styles.label, { color: colors.gold }]}
          maxFontSizeMultiplier={1.2}
        >
          COACH ›
        </Text>
        <Text
          style={{
            color: colors.cream,
            fontWeight: "600",
            fontSize: 14,
            paddingHorizontal: 6,
          }}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {headline}
        </Text>
      </Pressable>
      {open && (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#07110DD9",
            }}
          >
            <Pressable
              accessible={false}
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={close}
              style={[
                styles.card,
                { width: boardSize + 36, maxHeight: "86%", gap: 14 },
              ]}
            >
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <Text style={styles.label}>COACH FEEDBACK</Text>
                <Button label="Done" onPress={close} />
              </View>
              <ScrollView
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ gap: 12 }}
              >
                <Text
                  accessibilityRole="header"
                  style={[styles.title, { fontSize: 24 }]}
                >
                  {headline}
                </Text>
                <Text style={styles.body}>
                  {whatYouDid(turn)}{" "}
                  {better
                    ? `Playing ${placementDigits(better.placements).join("-")} would have scored ${better.score} (+${better.score - turn.score}).`
                    : best
                      ? "No play scored more."
                      : "Nothing on your rack fit the board."}
                </Text>
                {better && (
                  <>
                    <View
                      style={[styles.row, { justifyContent: "center", gap: 4 }]}
                    >
                      {sortRackTiles(turn.rack.map((digit) => ({ digit }))).map(
                        ({ digit }, i) => (
                          <Tile
                            key={i}
                            digit={digit}
                            size={Math.min(
                              37,
                              Math.floor((boardSize - 24) / 7),
                            )}
                          />
                        ),
                      )}
                    </View>
                    <Text style={styles.body}>
                      Gold tiles show the best play on the board before your
                      turn.
                    </Text>
                    <ReviewBoard
                      board={turn.board}
                      blanks={turn.blanks}
                      placements={better.placements}
                      size={boardSize}
                    />
                    <Text style={styles.body}>
                      Coach compares points for this turn only. Saving a blank
                      may pay off later.
                    </Text>
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
