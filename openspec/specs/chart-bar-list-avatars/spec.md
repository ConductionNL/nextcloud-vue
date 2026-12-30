# chart-bar-list-avatars Specification

## Purpose

TBD - created by archiving change chart-bar-list-avatars. Update Purpose after archive.

## Requirements

### Requirement: a bar list can show an avatar per row

A `bar-list` chart with `barListAvatars: true` MUST draw, before each row label, a 28px round avatar with the label's initials (the first letter of the first word and of the next word that starts with a capital) and MUST set its rows 14px apart. Without it the bar list MUST draw labels only, with its existing spacing.

#### Scenario: LpTeamLead Werkvoorraad per medewerker
- GIVEN open cases grouped by assignee, drawn as display names "Yusuf Demir", "Lotte de Graaf" and "Noor El Idrissi"
- WHEN the bar list has `barListAvatars: true`
- THEN each row shows an avatar reading YD, LG and NE before the name, and the rows stand 42px apart

#### Scenario: a bar list without avatars
- GIVEN a bar list without `barListAvatars`
- THEN no avatar is drawn and the rows keep 10px between them
