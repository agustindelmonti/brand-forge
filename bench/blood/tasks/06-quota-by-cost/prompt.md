Quotas must follow what a generation costs. A `grid` or `variation` costs 4 units and an `upscale` costs 1.

`DAILY_LIMIT_PER_USER` and `DAILY_LIMIT_GLOBAL` are now units, with defaults 20 and 240. A generation is refused with the
same errors, in the same order, when the units already used in the 24-hour window plus its own cost go over a limit, so
reaching a limit exactly is allowed. `remaining` is the units the user has left after this generation. Update `SPEC.md`.
