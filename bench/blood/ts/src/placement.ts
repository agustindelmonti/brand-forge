export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Rect = Point & Size

const GAP = 48
const STEP = 24
const RADIUS = 1600

function intersectsWithGap(candidate: Rect, obstacle: Rect): boolean {
  return (
    candidate.x < obstacle.x + obstacle.width + GAP &&
    candidate.x + candidate.width + GAP > obstacle.x &&
    candidate.y < obstacle.y + obstacle.height + GAP &&
    candidate.y + candidate.height + GAP > obstacle.y
  )
}

function isInside(candidate: Rect, area: Rect): boolean {
  return (
    candidate.x >= area.x &&
    candidate.y >= area.y &&
    candidate.x + candidate.width <= area.x + area.width &&
    candidate.y + candidate.height <= area.y + area.height
  )
}

/** Free grid position closest to the anchor, preferring positions fully inside visibleArea. */
export function findFreePosition(anchor: Point, size: Size, obstacles: Rect[], visibleArea: Rect | null): Point {
  let nearest = anchor
  let nearestDistance = Infinity
  let nearestVisible: Point | null = null
  let nearestVisibleDistance = Infinity

  for (let offsetY = -RADIUS; offsetY <= RADIUS; offsetY += STEP) {
    for (let offsetX = -RADIUS; offsetX <= RADIUS; offsetX += STEP) {
      const candidate: Rect = { x: anchor.x + offsetX, y: anchor.y + offsetY, width: size.width, height: size.height }
      if (obstacles.some(rect => intersectsWithGap(candidate, rect))) continue
      const distance = offsetX * offsetX + offsetY * offsetY
      if (distance < nearestDistance) {
        nearest = { x: candidate.x, y: candidate.y }
        nearestDistance = distance
      }
      if (visibleArea && isInside(candidate, visibleArea) && distance < nearestVisibleDistance) {
        nearestVisible = { x: candidate.x, y: candidate.y }
        nearestVisibleDistance = distance
      }
    }
  }
  return nearestVisible ?? nearest
}
