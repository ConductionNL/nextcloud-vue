# Proposal: people-status-look

## Why
Board kvk/LpTeamLead "Team vandaag" draws each person's presence as a coloured dot followed by the word: Aanwezig in
green, Thuis in petrol, Verlof in grey, without an emoji. Live the status is text only, a status message keeps its
emoji ("🏠 Thuis"), and the tone follows the Nextcloud status alone, so Thuis (online) is green and Verlof (away) is
orange (coordinator fix list kvk 20261202-2158).

## What changes
Generic CnPeopleWidget options, defaults unchanged:
- `content.statusMarker: 'dot'` draws a dot in the status colour before the status (`--cn-people-status-dot-size`).
- `content.statusTones` maps a status message or a status to a tone: success, warning, error, muted or info. A
  message wins over the status.
- `content.statusIcons: false` leaves out the emoji of a status message.
- `--cn-people-status-<tone>-color` sets the colour of each tone; the new `info` tone defaults to the primary colour.
