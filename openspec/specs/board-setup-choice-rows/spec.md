# board-setup-choice-rows Specification

## Purpose

TBD - created by archiving change board-setup-choice-inset. Update Purpose after archive.

## Requirements

### Requirement: A setup choice's radio sits 21px inside its edge

In the board look a setup step's choice option SHALL be padded 12px 20px, and the chosen option, with its 2px border, 11px 19px, so the radio sits 21px inside the option's outer edge either way.

#### Scenario: Voorbeeldgegevens
- GIVEN the setup wizard's example data step in the board look
- THEN the radio of "Voorbeeldgegevens laden" and of "Leeg beginnen" sits 21px from the option's left edge

### Requirement: A setup step's choices are drawn as the board

In the board look a setup step's chosen option SHALL have a 2px border and no inset shadow with its content in place,
and the step's options SHALL draw no icon.

#### Scenario: DqInstellen "Voorbeeldgegevens laden"

- **THEN** the chosen row measures a 2px primary border and no box shadow, and neither row shows an icon
