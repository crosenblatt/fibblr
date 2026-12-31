import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutRectangle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BLANK,
  idx,
  passMove,
  playMove,
  previewPlay,
  rankedPlays,
  shuffle,
  startGame,
  swapMove,
  type EngineResult,
  type GameState,
} from "../../../src/lib/game";
import { Coach } from "./Coach";
import {
  botTurn,
  turnOf,
  type Turn,
  type Difficulty,
} from "../../../src/lib/game/bot";
import { RulesModal } from "./RulesModal";
import { deriveTileOwners } from "../../../src/lib/game/standings";
import {
  moveDraft,
  sortVisibleRack,
  tapDraft,
  type Selection,
  type Draft,
} from "./draft";
import { ScoreHistory } from "./ScoreHistory";
import { scoreEntry, type ScoreEntry } from "./scores";
import { Board } from "./Board";
import { fit, hit, transform, type Point } from "./geometry";
import { Button, colors, styles, Tile } from "./ui";

function deal() {
  return startGame([
    { guestId: "you", name: "You", score: 0, rack: [] },
    { guestId: "bot", name: "Bot", score: 0, rack: [] },
  ]);
}

type Target = { row: number; col: number; slot: number };

export function Match({
  coach,
  difficulty,
  exit,
}: {
  coach: boolean;
  difficulty: Difficulty;
  exit: () => void;
}) {
  const [review, setReview] = useState<Turn | null>(null);
  const [game, setGame] = useState(deal);
  const [you, bot] = game.players;
  const [history, setHistory] = useState<ScoreEntry[]>([]);
  const owners = useMemo(() => deriveTileOwners(history), [history]);
  const [showRules, setShowRules] = useState(false);
  const [historyPlayer, setHistoryPlayer] = useState<string | null>(null);

  function record(before: GameState, next: GameState) {
    if (next.lastMove) {
      const entry = scoreEntry(before, next.lastMove);
      setHistory((entries) => [...entries, entry]);
    }
    setGame(next);
  }

  const [selection, select] = useState<Selection>(null);
  const selected = selection?.slot ?? null;
  const [draft, setDraft] = useState<Draft[]>([]);
  const [blank, setBlank] = useState<Target | null>(null);
  const [swap, setSwap] = useState<number[] | null>(null);
  const [camera, setCamera] = useState(fit);
  const [drag, setDrag] = useState<(Point & { slot: number }) | null>(null);
  const origin = useRef<Point | null>(null);
  const [layout, setLayout] = useState<LayoutRectangle | null>(null);
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const availableWidth = width - inset.left - inset.right;
  const tileSize = Math.min(52, Math.floor(availableWidth * 0.11));
  // Reserve the controls, selection lift and a little space between rows.
  const controlsHeight = 44 * 3 + 6 * 2 + 8;
  const boardHeight =
    height - inset.top - inset.bottom - tileSize - 161 - controlsHeight;
  const size = Math.floor(Math.min(availableWidth - 8, boardHeight, 590));
  const ended = game.status === "finished";
  const mine = !ended && game.turnGuestId === "you";
  const preview = useMemo(
    () => (draft.length ? previewPlay(game.board, draft, game.blanks) : null),
    [draft, game],
  );
  const last = game.lastMove;

  useEffect(() => {
    if (ended || mine) return;
    const timer = setTimeout(() => {
      const ranked = rankedPlays(game.board, bot.rack, game.blanks);
      const result = botTurn(game, "bot", ranked, difficulty);
      if (result.ok) record(game, result.state);
      else Alert.alert("Bot couldn’t play", result.error);
    }, 550);
    return () => clearTimeout(timer);
  }, [game, bot, difficulty, mine, ended]);

  function clear() {
    setDraft([]);
    select(null);
    setSwap(null);
    setBlank(null);
    setDrag(null);
  }

  function submit(result: EngineResult<{ state: GameState }>) {
    if (!result.ok) return Alert.alert("Try again", result.error);
    const move = result.state.lastMove;
    if (coach && move && move.kind !== "forfeit") {
      setReview(turnOf(game, "you", move.kind, move.placements, move.score));
    }
    clear();
    record(game, result.state);
    setCamera(fit);
  }

  function place(row: number, col: number, slot: number | null) {
    if (!mine || swap || game.board[idx(row, col)] !== null) return;
    if (slot === null || draft.some((p) => p.row === row && p.col === col))
      return;
    const digit = you.rack[slot];
    if (digit === BLANK) setBlank({ row, col, slot });
    else setDraft([...draft, { row, col, slot, digit }]);
    select(null);
  }

  function point(e: GestureResponderEvent) {
    return {
      x: e.nativeEvent.pageX - inset.left,
      y: e.nativeEvent.pageY - inset.top,
    };
  }

  function target(p: Point) {
    const board = layout;
    return board
      ? hit({ x: p.x - board.x, y: p.y - board.y }, camera, size)
      : null;
  }

  function tap(row: number, col: number) {
    const tile = draft.find((p) => p.row === row && p.col === col);
    if (tile) {
      const next = tapDraft(draft, tile, selection, Date.now());
      setDraft(next.draft);
      select(next.selection);
    } else if (selected !== null && selectedDraft) {
      const next = moveDraft(draft, game.board, selected, { row, col });
      if (next !== draft) {
        setDraft(next);
        select(null);
      } else {
        select({ slot: selected });
      }
    } else place(row, col, selected);
  }

  function drop(e: GestureResponderEvent, slot: number) {
    const cell = target(point(e));
    setDrag(null);
    select(null);
    if (!mine || swap) return;
    if (draft.some((p) => p.slot === slot)) {
      setDraft(moveDraft(draft, game.board, slot, cell));
    } else if (cell) {
      place(cell.row, cell.col, slot);
    }
  }

  function toggle(slot: number) {
    if (swap)
      setSwap(
        swap.includes(slot) ? swap.filter((i) => i !== slot) : [...swap, slot],
      );
    else select(selected === slot ? null : { slot });
  }

  const selectedDraft = draft.find((p) => p.slot === selected);
  const over = drag && target(drag);
  const moving = drag && draft.find((p) => p.slot === drag.slot);
  const middle = { x: size / 2, y: size / 2 };
  const error = preview && !preview.ok ? preview.error : null;
  const status = ended
    ? game.winnerGuestId === "you"
      ? "You win!"
      : game.winnerGuestId
        ? "Bot wins"
        : "Draw"
    : !mine
      ? "Bot is thinking…"
      : swap
        ? swap.length + " selected"
        : !last
          ? "Your turn"
          : last.kind === "play"
            ? "Bot +" + last.score + "  ·  Your turn"
            : last.kind === "swap"
              ? "Bot swapped tiles"
              : "Bot passed";

  return (
    <View
      style={{ flex: 1, alignItems: "center", justifyContent: "space-evenly" }}
    >
      <View
        style={[styles.row, { width: "94%", justifyContent: "space-between" }]}
      >
        <Button
          label="‹ Exit"
          onPress={() =>
            ended
              ? exit()
              : Alert.alert("Leave practice?", "This game won’t be saved.", [
                  { text: "Stay", style: "cancel" },
                  { text: "Leave", style: "destructive", onPress: exit },
                ])
          }
        />
        {review ? (
          <Coach turn={review} />
        ) : (
          <Text style={[styles.title, { fontSize: 24 }]}>Fibblr</Text>
        )}
        <Button label="Rules" onPress={() => setShowRules(true)} />
      </View>
      <View
        style={[styles.row, { width: "93%", justifyContent: "space-between" }]}
      >
        {[you, bot].map((p, i) => {
          const accent = i ? colors.mint : colors.gold;
          return (
            <Pressable
              key={p.guestId}
              accessibilityRole="button"
              accessibilityLabel={
                p.name + ", " + p.score + " points, score history"
              }
              accessibilityHint="Opens the list of turns and scoring details"
              onPress={() => setHistoryPlayer(p.guestId)}
              style={({ pressed }) => [
                styles.row,
                {
                  flex: 1,
                  justifyContent: "space-between",
                  backgroundColor: pressed ? colors.edge : colors.panel,
                  borderWidth: 1,
                  borderColor: pressed ? accent : colors.edge,
                  borderRadius: 14,
                  paddingHorizontal: 11,
                  height: 50,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                  style={[styles.label, { color: accent }]}
                >
                  {i ? difficulty.toUpperCase() : "YOU"}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                  style={{
                    color: colors.cream,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  History ›
                </Text>
              </View>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[styles.title, { fontSize: 24, maxWidth: "46%" }]}
              >
                {p.score}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View
        style={[styles.row, { width: "93%", justifyContent: "space-between" }]}
      >
        <Text
          accessibilityLiveRegion="polite"
          adjustsFontSizeToFit
          numberOfLines={2}
          style={[
            styles.body,
            { flex: 1, color: error ? colors.red : colors.mint },
          ]}
        >
          {error ?? status + "  ·  " + game.bag.length + " in bag"}
        </Text>
        <Button
          label={camera.zoom === 1 ? "Zoom  +" : "Fit board"}
          onPress={() =>
            setCamera(
              camera.zoom === 1 ? transform(fit, middle, middle, 2, size) : fit,
            )
          }
        />
      </View>
      <Board
        game={game}
        owners={owners}
        draft={draft}
        camera={camera}
        size={size}
        tap={tap}
        selectedSlot={selectedDraft?.slot}
        moving={moving?.slot}
        onDrag={(e, slot) => setDrag({ ...point(e), slot })}
        onDrop={drop}
        onCancel={() => setDrag(null)}
        onCamera={setCamera}
        onLayout={setLayout}
        hover={over ? idx(over.row, over.col) : undefined}
      />
      <View style={[styles.row, { gap: 4, height: tileSize + 7 }]}>
        {you.rack.map((digit, slot) => {
          const used = draft.some((p) => p.slot === slot);
          const active = (!used && selected === slot) || swap?.includes(slot);
          return (
            <View
              key={slot}
              hitSlop={2}
              accessible
              accessibilityRole="button"
              accessibilityLabel={digit === BLANK ? "Blank" : String(digit)}
              accessibilityState={{
                selected: !!active,
                disabled: used || !mine,
              }}
              onAccessibilityTap={() => {
                if (mine && !used) toggle(slot);
              }}
              style={{
                width: tileSize,
                height: tileSize,
                borderRadius: 9,
                backgroundColor: colors.panel,
                top: active ? -6 : 0,
              }}
              onStartShouldSetResponder={() => mine && !used}
              onResponderGrant={(e) => {
                origin.current = point(e);
              }}
              onResponderMove={(e) => {
                const p = point(e),
                  start = origin.current;
                if (
                  !swap &&
                  start &&
                  (drag || Math.hypot(p.x - start.x, p.y - start.y) > 6)
                )
                  setDrag({ ...p, slot });
              }}
              onResponderTerminate={() => setDrag(null)}
              onResponderRelease={(e) => {
                const start = origin.current;
                const p = point(e);
                origin.current = null;
                if (
                  !swap &&
                  start &&
                  (drag || Math.hypot(p.x - start.x, p.y - start.y) > 6)
                )
                  drop(e, slot);
                else toggle(slot);
              }}
            >
              {!used && drag?.slot !== slot && (
                <Tile digit={digit} size={tileSize} active={active} />
              )}
            </View>
          );
        })}
      </View>
      <View
        style={{
          width: "94%",
          height: controlsHeight,
          gap: 6,
          justifyContent: "flex-end",
        }}
      >
        {ended ? (
          <View style={styles.row}>
            <Button
              grow
              primary
              label="Play again"
              onPress={() => {
                clear();
                setReview(null);
                setHistory([]);
                setGame(deal());
                setCamera(fit);
              }}
            />
          </View>
        ) : swap ? (
          <View style={styles.row}>
            <Button grow label="Cancel" onPress={clear} />
            <Button
              grow
              primary
              disabled={!swap.length}
              label={"Swap " + swap.length}
              onPress={() =>
                submit(
                  swapMove(
                    game,
                    "you",
                    swap.map((i) => you.rack[i]),
                  ),
                )
              }
            />
          </View>
        ) : (
          <>
            <View style={styles.row}>
              <Button
                grow
                label="Sort"
                disabled={
                  !mine ||
                  !!swap ||
                  !!drag ||
                  you.rack.length - draft.length < 2
                }
                onPress={() => {
                  select(null);
                  setGame({
                    ...game,
                    players: [
                      { ...you, rack: sortVisibleRack(you.rack, draft) },
                      bot,
                    ],
                  });
                }}
              />
              <Button
                grow
                label="Shuffle"
                disabled={!mine || !!swap || !!drag || draft.length > 0}
                onPress={() => {
                  select(null);
                  setGame({
                    ...game,
                    players: [{ ...you, rack: shuffle(you.rack) }, bot],
                  });
                }}
              />
            </View>
            <View style={styles.row}>
              <Button
                grow
                label="Swap"
                disabled={!mine || draft.length > 0}
                onPress={() => {
                  select(null);
                  setSwap([]);
                }}
              />
              <Button
                grow
                label="Recall"
                disabled={!draft.length}
                onPress={clear}
              />
            </View>
            <View style={[styles.row, { marginTop: 8 }]}>
              <Button
                grow
                label="Pass"
                disabled={!mine}
                onPress={() =>
                  Alert.alert(
                    "Pass this turn?",
                    draft.length
                      ? "Your draft tiles will return to your rack and the bot will play."
                      : "You’ll skip your turn without scoring.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Confirm",
                        onPress: () => submit(passMove(game, "you")),
                      },
                    ],
                  )
                }
              />
              <Button
                grow
                primary
                compact
                label={preview?.ok ? "Play +" + preview.score : "Play"}
                disabled={!mine || !preview?.ok}
                onPress={() => submit(playMove(game, "you", draft))}
              />
            </View>
          </>
        )}
      </View>
      {drag && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: drag.x - tileSize / 2,
            top: drag.y - tileSize / 2,
            opacity: 0.78,
          }}
        >
          <Tile
            digit={moving?.digit ?? you.rack[drag.slot]}
            size={tileSize}
            active
          />
        </View>
      )}
      {showRules && <RulesModal close={() => setShowRules(false)} />}
      {historyPlayer && (
        <ScoreHistory
          game={game}
          history={history}
          draft={draft}
          initialPlayer={historyPlayer}
          close={() => setHistoryPlayer(null)}
        />
      )}
      <Modal
        visible={!!blank}
        transparent
        animationType="fade"
        onRequestClose={() => setBlank(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#0009",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View style={[styles.card, { gap: 14 }]}>
            <Text style={styles.label}>CHOOSE A BLANK DIGIT</Text>
            {[0, 5].map((base) => (
              <View key={base} style={styles.row}>
                {[0, 1, 2, 3, 4].map((n) => (
                  <Button
                    grow
                    key={n}
                    label={String(base + n)}
                    onPress={() => {
                      if (blank)
                        setDraft([
                          ...draft,
                          { ...blank, digit: base + n, blank: true },
                        ]);
                      setBlank(null);
                    }}
                  />
                ))}
              </View>
            ))}
            <Button label="Cancel" onPress={() => setBlank(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
