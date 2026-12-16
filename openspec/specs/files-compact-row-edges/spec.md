---
status: reviewed
---

# files-compact-row-edges

## Purpose

Where the compact files list draws its row glyph, as the LpDepartment board draws it.

## Requirements

### Requirement: a compact files row sits on the card's content inset

In the compact layout the file glyph MUST take its own box (18px), so it starts on the card's content inset and on the
row's text line; list mode keeps its 24px thumbnail cell.

#### Scenario: Team files on a department dashboard
- GIVEN `content: { layout: 'compact' }` in a card with an 18px content inset
- THEN the first glyph starts 18px in from the content edge and sits on the first row's text line
