## ADDED Requirements

### Requirement: The people widget can draw a row of initials

CnPeopleWidget with `content.layout` `avatars` SHALL draw each listed person as a round initials badge linking to their
profile, the signed-in user marked as "me" and the uids in `content.highlightUsers` marked as highlighted. Any other
layout SHALL render as before.

#### Scenario: Initials row

- **GIVEN** a people widget with `layout` `avatars` listing "Sanne Verhoeven" and "Lotte de Graaf"
- **WHEN** it renders
- **THEN** it shows two badges "SV" and "LG", each titled with the name and linking to the profile

#### Scenario: Me and highlighted

- **GIVEN** the signed-in user is `sanne` and `highlightUsers` is `["ruud"]`
- **WHEN** the avatars row renders
- **THEN** sanne's badge is marked `--me` and ruud's badge is marked `--highlight`

#### Scenario: Default unchanged

- **GIVEN** a people widget without `layout`
- **WHEN** it renders
- **THEN** it renders the `grid` layout
