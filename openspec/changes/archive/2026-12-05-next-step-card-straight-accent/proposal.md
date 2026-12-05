# The next-step card keeps its accent edge straight

## Why
The "Wat nu?" next-step card draws a 4px accent edge (an inset shadow) on a card with
rounded corners, so the edge curls round the corner and tapers. Ruben banned that effect on
every screen and in every movie (5 Dec 2026): a coloured edge on a rounded element is allowed
only when it is at least as thick as the radius.

## What changes
- `CnNextStepCard` is square (radius 0) in every look, so the accent edge is a straight bar.
- The board look's fixed 12px corner on `.cn-next-step-card--board` becomes 0.

## Impact
Every app that renders the next-step card (Dossiq, Pipelinq, Decidiq, ...) and every house
style: the card loses its rounded corners. No API change.
