// The harness's own implementation of the placement rule in SPEC.md, used as the oracle. It is
// deliberately separate from both engines.
export function placement(anchor, size, obstacles, area) {
  let best = null
  let bestVisible = null
  for (let dy = -1600; dy <= 1600; dy += 24) {
    for (let dx = -1600; dx <= 1600; dx += 24) {
      const x = anchor.x + dx
      const y = anchor.y + dy
      const blocked = obstacles.some(
        o =>
          x < o.x + o.width + 48 && x + size.width + 48 > o.x && y < o.y + o.height + 48 && y + size.height + 48 > o.y,
      )
      if (blocked) continue
      const d = dx * dx + dy * dy
      if (!best || d < best.d) best = { x, y, d }
      const inside =
        area && x >= area.x && y >= area.y && x + size.width <= area.x + area.width && y + size.height <= area.y + area.height
      if (inside && (!bestVisible || d < bestVisible.d)) bestVisible = { x, y, d }
    }
  }
  const { x, y } = bestVisible ?? best ?? anchor
  return { x, y }
}

/** Seeded generator, so every language sees the same inputs. */
export function random(seed) {
  let s = seed >>> 0
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { int: (min, max) => min + Math.floor(next() * (max - min + 1)), next }
}

export function placementInput(r, obstacles = r.int(0, 12)) {
  const rect = () => ({ x: r.int(-1500, 1500), y: r.int(-1500, 1500), width: r.int(100, 480), height: r.int(100, 520) })
  return {
    anchor: { x: r.int(-300, 300), y: r.int(-300, 300) },
    size: { width: r.int(200, 480), height: r.int(200, 520) },
    obstacles: Array.from({ length: obstacles }, rect),
    ...(r.next() < 0.7 ? { visibleArea: { x: r.int(-900, 0), y: r.int(-900, 0), width: r.int(300, 1500), height: r.int(300, 1200) } } : {}),
  }
}
