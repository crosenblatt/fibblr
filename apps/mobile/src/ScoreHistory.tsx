import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import {
  explainPlay,
  placementDigits,
  type GameState,
  type Placement,
  type ScoreBreakdown,
} from "../../../src/lib/game";
import { lineFormula, playerHistory, type ScoreEntry } from "./scores";
import { Button, colors, styles } from "./ui";

function Breakdown({ score }: { score: ScoreBreakdown }) {
  return (
    <View
      style={{
        padding: 12,
        backgroundColor: colors.bg,
        borderRadius: 12,
        gap: 10,
      }}
    >
      {score.lines.map((line, i) => (
        <View key={i}>
          <Text style={{ color: colors.cream, fontWeight: "700" }}>
            {line.digits.join(" · ")}
          </Text>
          <Text style={styles.body}>{lineFormula(line)}</Text>
        </View>
      ))}
      {score.bingo > 0 && (
        <Text style={styles.body}>All seven tiles +{score.bingo}</Text>
      )}
      <Text style={{ color: colors.gold, fontWeight: "700" }}>
        Total +{score.total}
      </Text>
    </View>
  );
}

function Turn({
  caption,
  title,
  score,
}: {
  caption: string;
  title: string;
  score: ScoreBreakdown | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: colors.edge,
        paddingBottom: open ? 12 : 0,
      }}
    >
      <Pressable
        disabled={!score}
        accessibilityRole={score ? "button" : "text"}
        accessibilityState={score ? { expanded: open } : undefined}
        onPress={() => setOpen(!open)}
        style={[styles.row, { paddingVertical: 13 }]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{caption}</Text>
          <Text
            style={{ color: colors.cream, fontWeight: "700", fontSize: 17 }}
          >
            {title}
          </Text>
        </View>
        {score && (
          <>
            <Text
              style={{ color: colors.gold, fontSize: 20, fontWeight: "700" }}
            >
              +{score.total}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 18 }}>
              {open ? "▴" : "▾"}
            </Text>
          </>
        )}
      </Pressable>
      {open && score && <Breakdown score={score} />}
    </View>
  );
}

export function ScoreHistory({
  game,
  history,
  draft,
  initialPlayer,
  close,
}: {
  game: GameState;
  history: ScoreEntry[];
  draft: Placement[];
  initialPlayer: string;
  close: () => void;
}) {
  const [id, setId] = useState(initialPlayer);
  const player = game.players.find((p) => p.guestId === id)!;
  const { turns, total } = playerHistory(history, id);
  const adjustment = player.score - total;
  const showDraft = id === "you" && draft.length > 0;
  const pending = showDraft
    ? explainPlay(game.board, draft, game.blanks)
    : null;
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View
        style={{
          flex: 1,
          backgroundColor: "#0009",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Pressable
          accessible={false}
          onPress={close}
          style={{ position: "absolute", inset: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={[styles.card, { maxHeight: "84%", gap: 14 }]}
        >
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Text style={[styles.title, { fontSize: 23 }]}>Score history</Text>
            <Button label="Done" onPress={close} />
          </View>
          <View style={styles.row}>
            {game.players.map((p, i) => {
              const active = id === p.guestId;
              const tint = i ? colors.mint : colors.gold;
              return (
                <Pressable
                  key={p.guestId}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setId(p.guestId)}
                  style={[
                    styles.row,
                    {
                      flex: 1,
                      justifyContent: "space-between",
                      backgroundColor: active ? tint : colors.bg,
                      padding: 12,
                      borderRadius: 12,
                      minHeight: 46,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.bg : tint,
                      fontWeight: "700",
                    }}
                  >
                    {p.name}
                  </Text>
                  <Text
                    style={{
                      color: active ? colors.bg : tint,
                      fontWeight: "800",
                      fontSize: 18,
                    }}
                  >
                    {p.score}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <ScrollView
            key={id}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 6 }}
          >
            {showDraft && (
              <Turn
                caption={
                  pending ? "Draft · not counted" : "Draft · not valid yet"
                }
                title={placementDigits(draft).join(" · ")}
                score={pending}
              />
            )}
            {game.status === "finished" && adjustment !== 0 && (
              <View style={{ paddingVertical: 12 }}>
                <Text style={styles.body}>
                  Final rack adjustment {adjustment > 0 ? "+" : ""}
                  {adjustment}
                </Text>
              </View>
            )}
            {!turns.length && !showDraft && (
              <Text style={styles.body}>No turns yet.</Text>
            )}
            {turns.map(({ entry, turn, total }) => (
              <Turn
                key={turn}
                caption={"Turn " + turn + "  ·  " + total + " total"}
                title={
                  entry.kind === "play"
                    ? placementDigits(entry.placements).join(" · ")
                    : entry.kind === "pass"
                      ? "Passed"
                      : entry.kind === "swap"
                        ? "Swapped tiles"
                        : "Forfeited"
                }
                score={entry.breakdown}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
