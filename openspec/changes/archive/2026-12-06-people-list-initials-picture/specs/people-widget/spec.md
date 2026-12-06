## ADDED Requirements

### Requirement: A people list can draw its initials as a picture
With `layout: 'list'` and `content.listAvatar: 'picture'` the people widget SHALL draw each row's initials badge as an
image (role img) named "Picture of <name>", and SHALL read its frame from `--cn-people-list-picture-border`,
`--cn-people-list-picture-ring` and `--cn-people-list-picture-radius`, whose defaults draw no frame and a round badge.
With `'initials'` the badge SHALL stay hidden decoration.

#### Scenario: Initials as a picture
- GIVEN a people widget with `layout: 'list'` and `listAvatar: 'picture'`
- WHEN it lists Yasmina El Amrani
- THEN the row starts with the badge YE, an image named "Picture of Yasmina El Amrani"

#### Scenario: Plain initials unchanged
- GIVEN `listAvatar: 'initials'`
- THEN the badge is hidden from assistive technology and has no picture class

#### Scenario: A framed square picture
- GIVEN `listAvatar: 'picture'`, `--cn-people-list-initials-size: 44px`, `--cn-people-list-picture-border: 2px solid
  #fff` and `--cn-people-list-picture-radius: 0`
- THEN the tile is 48px square with a white frame
