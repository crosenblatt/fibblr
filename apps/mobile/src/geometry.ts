import { BOARD_SIZE, inBounds } from "../../../src/lib/game";

export type Point = { x: number; y: number };
export type Camera = Point & { zoom: number };
export const fit: Camera = { x: 0, y: 0, zoom: 1 };

// Coordinates are local to the visible square, with the origin at its top left.
export function transform(
  start: Camera,
  from: Point,
  to: Point,
  scale: number,
  size: number,
): Camera {
  const zoom = Math.max(1, Math.min(3, start.zoom * scale));
  const clamp = (value: number) =>
    Math.min(0, Math.max(size * (1 - zoom), value));
  return {
    x: clamp(to.x - ((from.x - start.x) * zoom) / start.zoom),
    y: clamp(to.y - ((from.y - start.y) * zoom) / start.zoom),
    zoom,
  };
}

export function hit(point: Point, camera: Camera, size: number) {
  if (point.x < 0 || point.y < 0 || point.x >= size || point.y >= size)
    return null;
  const cell = (size * camera.zoom) / BOARD_SIZE;
  const row = Math.floor((point.y - camera.y) / cell);
  const col = Math.floor((point.x - camera.x) / cell);
  return inBounds(row, col) ? { row, col } : null;
}
