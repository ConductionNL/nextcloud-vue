# Design
- The mark is a real element (`span.cn-table-row__mark`, aria-hidden) absolutely positioned inside the first data
  cell, which gets `cn-table-col--marked` (position relative, start padding = mark width + gap). Not a row
  `border-left` (layout rule 8: table-row accents never shift cells via borders); the cell padding grows by design.
- State comes from `dueStateForRow`, shared with CnBoardView / CnObjectKanban, so the same rule marks cards and rows.
- Decorative: the state must also be written in the row (the due date column with its variant label).
