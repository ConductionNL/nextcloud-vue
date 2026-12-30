# Proposal: files-compact-row-edges

## Why
Board LpDepartment "Team files" (zuiddrecht and baarn) draws the compact files list's file glyph on the card's content
inset (19px from the card edge) and on the row's text line. Live (launchpad zuiddrecht-boards seed, 5 Dec 2026,
compdiff) drew it 22px in and the first row 3px lower in both styles: the compact row centres its 18px glyph in the
24px cell that list mode keeps for thumbnails.

## What changes
In the compact layout the row icon takes the glyph's own box (width and height auto, start-aligned) instead of the
24px cell. Other layouts keep the cell.
