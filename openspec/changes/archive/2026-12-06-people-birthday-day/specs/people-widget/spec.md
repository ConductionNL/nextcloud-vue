## ADDED Requirements

### Requirement: A people list can end each row with the day of the next birthday
A people placement in the list layout with `content.birthdayDay: true` MUST end the row of every person with a
`birthdate` with the day of their next birthday in the user's language: "Today" for today, "Tomorrow" for tomorrow,
the weekday for two to six days ahead and day and month beyond. Today's label MUST be marked as today. Without the
option no label shows.

#### Scenario: Birthdays on the Today page
- GIVEN Sanne's birthday is today, Kees's tomorrow and Fatima's in three days
- WHEN the Birthdays list renders with `birthdayDay: true`
- THEN Sanne's row ends with "Today", marked as today
- AND Kees's row ends with "Tomorrow"
- AND Fatima's row ends with that day's weekday

#### Scenario: Default
- GIVEN a list placement without `birthdayDay`
- THEN no row shows a birthday day
