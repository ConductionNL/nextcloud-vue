# Design

- One badge element for both modes: `'picture'` only adds role, aria-label and a modifier class, so every existing
  `--cn-people-list-initials-*` variable keeps working.
- The frame is content-box (border outside the badge size), so a 44px badge with a 2px border is a 48px tile, as the
  boards draw it.
- The label is translated: "Picture of {name}".
