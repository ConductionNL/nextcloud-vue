# Design

- A content key, not a prop: the dashboard grid hands placements their `content`
  blob; launchpad's seed sets `folderLine: false` together with its own
  `headerNote`, so the folder is still named once.
- The row height is a CSS variable with the old value as fallback: a token set
  (thematiq) sets it per style, no app changes.
