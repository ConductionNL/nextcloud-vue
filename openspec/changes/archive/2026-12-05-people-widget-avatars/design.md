# Design

- Initials: first letter of the first word plus the first letter of the next capitalised word ("Lotte de Graaf" LG,
  "Noor El Idrissi" NE, as on the board), else the last word; one word gives one letter.
- Initials, not avatar images: the board draws initials, and Nextcloud's generated avatars differ in colour per user.
- The row is a flex row with a negative inline-start margin per badge; the row gives the first overlap back so it
  starts flush with the presence line's gap.
- Highlight is configuration (`highlightUsers`), not a role lookup: the widget does not know who leads a team.
- Colours only through CSS variables with Nextcloud defaults; the kvk story sets them in launchpad `styleConfig.cssVars`.
