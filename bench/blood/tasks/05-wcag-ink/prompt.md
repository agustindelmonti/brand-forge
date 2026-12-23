Change how `POST /palette/parse` picks the ink and report its contrast, following WCAG 2.

- Relative luminance L = 0.2126 R + 0.7152 G + 0.0722 B, where each channel c (0 to 1) is first linearized: c / 12.92 when
  c <= 0.04045, otherwise ((c + 0.055) / 1.055) ^ 2.4.
- The contrast of two colors is (Llighter + 0.05) / (Ldarker + 0.05).
- `ink` is whichever of `#0B0B0F` and `#FFFFFF` has the higher contrast with the swatch; `#0B0B0F` on a tie.
- Each swatch gets a new field `contrast`: the contrast between the swatch and its ink, rounded to 2 decimals.

This replaces the luminance rule in `SPEC.md`; update that section too. Everything else stays the same.
