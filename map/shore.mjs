// Where Moru enters or leaves the water at an island, for a heading of (ux, uy). Shared by the picture and the map page.
export function shore({ at, stands, reach, k, w }, id, ux, uy, leaving) {
  const [x, y] = stands[id];
  // The far side of an island is hidden by what stands on it, so Moru uses the beach at the side there.
  if (leaving ? uy < -0.4 : uy > 0.4) return [at[id][0] + reach[id] * (at[id][0] < w / 4 ? 0.8 : -0.8), at[id][1] + 10 * k];
  return leaving ? [x + ux * reach[id] * (ux > 0 ? 1.3 : 0.9), y + uy * reach[id] * 0.8] : [x - ux * reach[id] * 0.85, y - uy * reach[id] * 0.7];
}
