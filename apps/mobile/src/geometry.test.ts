import { expect, test } from "vitest";
import { fit, hit, transform } from "./geometry";

const size = 375;
const center = { x: size / 2, y: size / 2 };

test("the full board maps the star and both corners to playable cells", () => {
  expect(hit(center, fit, size)).toEqual({ row: 7, col: 7 });
  expect(hit({ x: 0, y: 0 }, fit, size)).toEqual({ row: 0, col: 0 });
  expect(hit({ x: 374, y: 374 }, fit, size)).toEqual({ row: 14, col: 14 });
});

test("a pinch keeps the original tile under the moving fingers", () => {
  const to = { x: 90, y: 110 };
  const zoomed = transform(fit, center, to, 2, size);
  expect(hit(to, zoomed, size)).toEqual({ row: 7, col: 7 });
  expect(hit({ x: 140, y: 210 }, zoomed, size)).toEqual({ row: 9, col: 8 });
  expect(hit({ x: -1, y: 100 }, zoomed, size)).toBeNull();
  expect(hit({ x: 10, y: size }, zoomed, size)).toBeNull();
});

test("pan stops at the board edge and zooming out restores the full board", () => {
  const zoomed = transform(fit, center, center, 5, size);
  const panned = transform(zoomed, center, { x: 1200, y: -1200 }, 1, size);
  expect(panned).toEqual({ zoom: 3, x: 0, y: -750 });
  expect(transform(panned, center, center, 0.1, size)).toEqual(fit);
});
