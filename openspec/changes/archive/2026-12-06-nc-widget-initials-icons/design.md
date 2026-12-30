# Design

- The initials come from the shared `initialsOf(title, 2)` (utils/initials.js), the same rule the people and record lists use,
  applied to the title as `itemTitle` templates write it.
- The tile fills the existing 32px (or 44px horizontal) icon box, so row layout and insets stay as they are.
- Look via CSS variables only, no hardcoded colours: square by default (radius 0), `--color-background-dark` and the main text colour.
- The native callback cannot render the tile, so the option takes the items API, like `itemLayout: 'marked'`.
