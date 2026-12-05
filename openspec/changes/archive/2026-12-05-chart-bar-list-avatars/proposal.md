# A bar list of people with avatars

## Why
Board kvk/LpTeamLead "Werkvoorraad per medewerker" draws one row per employee: a 28px round avatar with the person's initials (light primary background, primary text, 11px bold) before the name, rows 42px apart (7px padding around a 28px avatar). The library bar list only draws the label, so the live rows sit 30px apart and carry no avatar (coordinator fix list from reports/kvk/20261202-0756).

## What changes
- CnChartWidget `barListAvatars` (bar-list, default false): an initials avatar before each label and 14px between rows. Initials come from the label (first letter of the first word and of the next capitalised word), so it works on any grouped-by-user list (`groupBy.users` already draws display names).
- CnDashboardPage hands `barListAvatars` through as a chart option.
- Colours are theme variables only; the default bar list is unchanged.
