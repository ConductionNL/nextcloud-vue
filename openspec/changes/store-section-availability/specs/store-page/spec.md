## MODIFIED Requirements

### Requirement: A store page draws its other sources as sections

A section MAY name an item path in `fields.available`; an item where that path reads `false` MUST keep its card, MUST NOT offer the card action and MUST show the section's `unavailableLabel`. A section declared `hideWhenEmpty` that is left out MUST draw its `setupNote` in its place when it declares one, with a button to the note's `linkRoute`.

#### Scenario: an unavailable item keeps its card without the action

- GIVEN the section "Apps on GitHub" with `fields.available` set to `installable` and `unavailableLabel` "Unreadable app descriptor"
- WHEN its route returns a repository with `installable: false`
- THEN that repository's card shows "Unreadable app descriptor" and has no Install action

#### Scenario: a left-out section points to its setup

- GIVEN a section "Shared catalogue" declared `hideWhenEmpty` whose route cannot be read, with a setup note "Connect a shared template catalogue in the Buildiq setup."
- WHEN the page loads
- THEN the note is drawn in place of the section
- AND its button goes to the note's route
