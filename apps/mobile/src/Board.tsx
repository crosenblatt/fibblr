import { memo, useRef } from "react";
import {
  Text,
  View,
  type GestureResponderEvent,
  type LayoutRectangle,
} from "react-native";
import {
  BOARD_SIZE,
  idx,
  premiumAt,
  premiumLabel,
  type GameState,
  type Placement,
} from "../../../src/lib/game";
import { transform, hit, type Camera, type Point } from "./geometry";
import type { Draft } from "./draft";
import { colors } from "./ui";

const premiumColors = {
  none: "#375448",
  center: "#E58F79",
  tw: "#B55547",
  dw: "#965B50",
  tl: "#366C98",
  dl: "#497B78",
};

type Props = {
  game: Pick<GameState, "board" | "blanks" | "lastMove">;
  owners: ReadonlyMap<string, string>;
  draft: Draft[];
  moving?: number;
  selectedSlot?: number;
  onDrag: (event: GestureResponderEvent, slot: number) => void;
  onDrop: (event: GestureResponderEvent, slot: number) => void;
  onCancel: () => void;
  camera: Camera;
  size: number;
  onCamera: (next: Camera) => void;
  tap: (row: number, col: number) => void;
  onLayout: (layout: LayoutRectangle) => void;
  hover?: number;
};

const Squares = memo(function Squares({
  game,
  owners,
  draft,
  size,
  hover,
  moving,
  selectedSlot,
}: Pick<
  Props,
  "game" | "owners" | "draft" | "size" | "hover" | "moving" | "selectedSlot"
>) {
  const step = size / BOARD_SIZE;
  const recent = new Set(
    game.lastMove?.placements.map((p) => idx(p.row, p.col)),
  );
  return (
    <>
      {game.board.map((value, i) => {
        const row = Math.floor(i / BOARD_SIZE),
          col = i % BOARD_SIZE;
        const pending = draft.find(
          (p) => p.slot !== moving && p.row === row && p.col === col,
        );
        const digit = pending?.digit ?? value;
        const owner = value === null ? undefined : owners.get(`${row},${col}`);
        const accent = owner === "you" ? colors.tileGold : colors.tileMint;
        const premium = premiumAt(row, col);
        const symbol = premiumLabel[premium];
        const background = premiumColors[premium];
        const selected = pending && pending.slot === selectedSlot;
        const fill = selected
          ? colors.bg
          : pending
            ? colors.gold
            : digit === null
              ? background
              : colors.cream;
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              top: row * step + 0.5,
              left: col * step + 0.5,
              width: step - 1,
              height: step - 1,
              backgroundColor:
                hover === i && digit === null ? colors.gold : fill,
              borderRadius: 3,
              borderWidth: selected ? 2 : recent.has(i) ? 1.5 : 0,
              borderBottomWidth: owner ? 3 : selected ? 2 : 0,
              borderColor: owner ? accent : colors.gold,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              allowFontScaling={false}
              style={{
                fontWeight: "800",
                color: selected
                  ? colors.gold
                  : digit === null
                    ? colors.cream
                    : colors.bg,
                fontSize:
                  step * (digit === null && symbol !== "★" ? 0.4 : 0.68),
                textDecorationLine:
                  pending?.blank || game.blanks[i] ? "underline" : "none",
              }}
            >
              {digit ?? symbol}
            </Text>
          </View>
        );
      })}
    </>
  );
});

export function ReviewBoard({
  board,
  blanks,
  placements,
  size,
}: {
  board: GameState["board"];
  blanks: boolean[];
  placements: Placement[];
  size: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        alignSelf: "center",
        backgroundColor: colors.bg,
      }}
    >
      <Squares
        game={{ board, blanks, lastMove: null }}
        owners={new Map()}
        draft={placements.map((p, slot) => ({ ...p, slot }))}
        size={size}
      />
    </View>
  );
}

function fingers(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  const end = b ?? a;
  return {
    point: {
      x: (a.locationX + end.locationX) / 2,
      y: (a.locationY + end.locationY) / 2,
    },
    span: b ? Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY) : 0,
  };
}

export function Board({
  game,
  owners,
  draft,
  size,
  camera,
  onCamera,
  tap,
  onLayout,
  hover,
  moving,
  selectedSlot,
  onDrag,
  onDrop,
  onCancel,
}: Props) {
  const start = useRef<{
    point: Point;
    span: number;
    camera: Camera;
    moved: boolean;
    slot?: number;
  } | null>(null);
  return (
    <View
      style={{ width: size, height: size, overflow: "hidden", borderRadius: 6 }}
      onLayout={(e) => onLayout(e.nativeEvent.layout)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        const touch = fingers(e);
        const cell = hit(touch.point, camera, size);
        const tile =
          cell && draft.find((p) => p.row === cell.row && p.col === cell.col);
        start.current = { ...touch, camera, moved: false, slot: tile?.slot };
      }}
      onResponderStart={(e) => {
        if (e.nativeEvent.touches.length > 1) {
          onCancel();
          start.current = { ...fingers(e), camera, moved: true };
        }
      }}
      onResponderMove={(e) => {
        const initial = start.current;
        if (!initial || !e.nativeEvent.touches.length) return;
        const { point, span } = fingers(e);
        if (!!span !== !!initial.span) {
          onCancel();
          start.current = { point, span, camera, moved: true };
          return;
        }
        if (
          !span &&
          !initial.moved &&
          Math.hypot(point.x - initial.point.x, point.y - initial.point.y) < 6
        )
          return;
        initial.moved = true;
        if (initial.slot !== undefined) {
          onDrag(e, initial.slot);
          return;
        }
        onCamera(
          transform(
            initial.camera,
            initial.point,
            point,
            span ? span / initial.span : 1,
            size,
          ),
        );
      }}
      onResponderTerminate={() => {
        start.current = null;
        onCancel();
      }}
      onResponderRelease={(e) => {
        const initial = start.current;
        start.current = null;
        if (!initial || initial.span) return;
        if (initial.moved) {
          if (initial.slot !== undefined) onDrop(e, initial.slot);
          return;
        }
        const cell = hit(initial.point, camera, size);
        if (cell) tap(cell.row, cell.col);
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: size,
          height: size,
          transform: [
            { translateX: camera.x + (size * (camera.zoom - 1)) / 2 },
            { translateY: camera.y + (size * (camera.zoom - 1)) / 2 },
            { scale: camera.zoom },
          ],
        }}
      >
        <Squares
          game={game}
          owners={owners}
          draft={draft}
          size={size}
          hover={hover}
          selectedSlot={selectedSlot}
          moving={moving}
        />
      </View>
    </View>
  );
}
