# Proposal: people-plain-rows

## Why
Board kvk/LpTeamLead "Team vandaag" lists seven people as plain text: dark name, grey role, presence at the right.
Live every row is a profile link, so the theme's link rule (nldesign `a { color; text-decoration: underline
!important }`) paints name, role and status blue and underlined, and the list shows all eleven members, longer than
the card on the board (coordinator fix list kvk 20261202-2158).

## What changes
Generic CnPeopleWidget options, defaults unchanged:
- `content.profileLinks: false` draws each row as a `div` instead of a link to the profile (default true).
- `content.limit` caps the rows shown while nobody searches; Load more is off then (default: no cap).
