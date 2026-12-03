# Proposal: tabs-from-keeps-pinned-tabs

## Why

dossiq's case page lets a case type pick its tabs (`tabsFrom: @context.caseType.tabs`). An administrator can also draw a
widget tab for that case type in buildiq's page layout editor (dossiq REQ-CRS-46); dossiq adds it to the page's tabs.
The case type's pick knows nothing of that tab, so the pick left it out and the drawn tab never showed.

## What changes

- A tab declared `pinned: true` stays when the record's pick leaves it out. It is placed right after the nearest
  declared tab before it that the pick kept, first when there is none. A record without a pick is unchanged, and a
  pinned tab the pick names takes its place in the pick like any other.
