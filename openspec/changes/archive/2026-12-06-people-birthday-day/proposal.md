# A people list can end each row with the day of the next birthday

## Why
Board LpToday's Birthdays card (zuiddrecht, also with `&ds=baarn`) ends each row with a chip: "Today" in the primary
light, "Tomorrow" and the weekday in grey. CnPeopleWidget has no such label; the people source now sorts by birthday
(launchpad#3570) and already sends each person's `birthdate`.

## What changes
List option `content.birthdayDay` (boolean, default absent = no chip). When true each row whose person has a
`birthdate` ends with the day of the next birthday in the user's language: "Today", "Tomorrow", the weekday up to six
days ahead, else day and month. Today's chip is drawn in `--cn-people-day-today-bg/-fg` (primary element light), the
others in `--cn-people-day-bg/-fg`; padding and radius are `--cn-people-day-padding` / `--cn-people-day-radius`.
