Add `POST /arrow` with body `{from, to}`, two boxes `{x, y, width, height}`, answering `200 {x1, y1, x2, y2}`: the arrow the
canvas draws between them.

- Take the segment between the centers of both boxes. It starts where it leaves the border of `from` and ends where it
  enters the border of `to`. When both centers are the same point, both ends are that center.
- Then move each end 6 units along the segment toward the other end. The direction and length used are those of the
  border-to-border segment; if its length is 0, don't move the ends.

A body that is not valid answers `400 invalid_request` as everywhere else. Document it in `SPEC.md`.
