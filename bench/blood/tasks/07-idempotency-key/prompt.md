Clients retry `POST /generations` after a network error and users get charged twice. Accept an optional string field
`idempotencyKey`:

- The first accepted request with a key behaves as today (201).
- Another request from the same user with the same key and the same `mode`, while the first generation is still inside its
  24-hour window (both ends included), starts nothing and answers `200` with exactly the body of the first answer, even if
  the user or global limit is now reached.
- With the same key and a different `mode` it answers `409 {"error":"idempotency_conflict"}`.
- Keys belong to a user: two users can use the same key.
- A refused request does not use up its key. After the window the key can be used again.
- `anonymous` is still refused first.

Without the field nothing changes. Document it in `SPEC.md`.
