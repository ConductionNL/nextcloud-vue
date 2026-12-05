## ADDED Requirements

### Requirement: A people list can start each row with initials
The people widget's list layout SHALL draw a filled initials badge at the start of each row instead of the profile
picture when `content.listAvatar` is `'initials'`, and SHALL keep the profile picture otherwise.

#### Scenario: Initials instead of the picture
- GIVEN a people widget with `layout: 'list'` and `listAvatar: 'initials'`
- WHEN it lists Sanne Verhoeven and Lotte de Graaf
- THEN the rows start with the badges SV and LG and no profile picture is drawn

#### Scenario: Default keeps the picture
- GIVEN a people widget with `layout: 'list'` and no `listAvatar`
- THEN each row starts with the profile picture

#### Scenario: Avatar switched off
- GIVEN `listAvatar: 'initials'` and `showFields.avatar: false`
- THEN no badge is drawn

### Requirement: The list row's spacing and type are variables
The list row SHALL read its gap from `--cn-people-list-gap`, and in the board look its padding, name size, name weight
and meta size from `--cn-people-list-row-padding`, `--cn-people-list-name-size`, `--cn-people-list-name-weight` and
`--cn-people-list-sub-size`, each defaulting to the value used before.

#### Scenario: Defaults unchanged
- GIVEN a board-look people list without these variables
- THEN its rows have 10px 0 padding and a 15px bold name over a 13px meta line
