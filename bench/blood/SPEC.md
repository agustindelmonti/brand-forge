# Forge engine: HTTP contract

JSON in and out. The process reads `PORT` (8080), `DAILY_LIMIT_PER_USER` (5) and `DAILY_LIMIT_GLOBAL` (60), listens on
127.0.0.1 and keeps its state in memory. A body that is not the expected JSON answers `400 {"error":"invalid_request"}`,
an unknown path `404 {"error":"not_found"}`. Times are milliseconds sent by the caller, never the machine's clock.

## GET /health
`200 {"ok":true}`

## POST /placement
`{anchor:{x,y}, size:{width,height}, obstacles:[{x,y,width,height}], visibleArea?:{x,y,width,height}}` → `200 {x,y}`

Candidates are `anchor + (dx, dy)` with dx and dy from -1600 to 1600 in steps of 24. A candidate is free when it stays at
least 48 away from every obstacle on some axis (exactly 48 is allowed). The answer is the free candidate closest to the
anchor among those fully inside `visibleArea`; without one, the closest free candidate; without any, the anchor. Ties go to
the smallest dy, then the smallest dx.

## POST /palette/parse
`{text}` → `200 {swatches:[{hex, role, ink}]}`

`text` is split on commas. Each part contributes its first `#RRGGBB` or `#RGB` that is not followed by a letter, digit or
underscore; parts without one are skipped. `hex` is upper case as written, `role` is the rest of the part, trimmed. At most
8 swatches. `ink` is `#0B0B0F` when `0.2126 R + 0.7152 G + 0.0722 B > 0.55` (channels from 0 to 1; `#RGB` doubles each
digit), otherwise `#FFFFFF`.

## POST /prompt
`{brand:{name, pitch?, style?, industry?, audience?, personality?:[], colors?, avoid?}, kind, direction, mode}` →
`200 {prompt}`. `kind` is `logo|icon|pattern|mockup|social`, `mode` is `grid|variation|upscale`. Empty fields are left out.

## POST /generations
`{userId, anonymous, mode, nowMs}` → `201 {id, tiles, remaining}`. Ids start at 1. `tiles` is 1 for `upscale`, otherwise 4.

Refused with `403 anonymous`, `429 user_limit` or `429 global_limit` (checked in that order). A generation counts toward
both limits for 24 hours, both ends included. `remaining` is what the user has left after this one.

## GET /generations/{id}
`200 {id, status, ok, failed}` or `404 not_found`. `status` is `running` until every tile is reported, then `done` if at least
one tile worked, otherwise `failed`.

## POST /generations/{id}/tiles
`{position, ok}` → the same body as `GET`. `404 not_found`, `400 bad_position`, `409 already_reported` (a tile is reported
once).
