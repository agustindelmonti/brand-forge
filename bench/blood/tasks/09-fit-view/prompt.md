Add `POST /view/fit`, which zooms and pans the canvas so that all boxes fit on screen.

Body: `{boxes:[{x,y,width,height}], surface:{width,height}, insets:{top,right,bottom,left}, limits:{min,max}}`.
Answer: `200 {x, y, scale}`.

- With no boxes, or a surface whose width or height is 0 or less, answer `{"x":0,"y":0,"scale":1}`.
- `bounds` is the smallest box around all boxes. The available area is the surface minus the insets, at least 1 on each side.
- `scale` is the largest one at which the bounds fit in the available area (take a bounds side smaller than 1 as 1), then
  clamped to `limits`.
- `x` and `y` are the pan that centers the bounds in the available area: a canvas point p is drawn at `p * scale + pan`.

Document it in `SPEC.md`.
