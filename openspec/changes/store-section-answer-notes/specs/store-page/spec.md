## MODIFIED Requirements

### Requirement: A store page draws its other sources as sections

A section MAY declare `notes`, each `{ when, equals?, type?, text }`. After a read, the section MUST draw above its cards every note whose path `when` in the response equals `equals`, or, when the note has no `equals`, reads truthy; it MUST draw none after a failed read. A section declared `hideWhenEmpty` that draws such a note MUST NOT be left out. A section MAY declare `badges`, each `{ when, equals?, label }`; a card MUST show the label of every badge whose rule holds for its item.

#### Scenario: a catalogue that cannot be reached says so instead of leaving itself out

- GIVEN a section "Shared catalogue" declared `hideWhenEmpty`, with a setup note and a note "The shared catalogue could not be reached." for `outcome` `store_unreachable`
- WHEN its route answers no items with `outcome: store_unreachable`
- THEN the section is drawn with that note
- AND the setup note is not drawn

#### Scenario: no catalogue configured still points to the setup

- GIVEN the same section
- WHEN its route answers no items with `outcome: not_configured`
- THEN the section is left out and its setup note is drawn

#### Scenario: an organisation template carries its badge

- GIVEN a section with the badge "Organisation template" for `isSeeded` equal to `false`
- WHEN its route returns a seeded template and an organisation template
- THEN only the organisation template's card shows "Organisation template"
