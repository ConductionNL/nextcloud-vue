# The people widget can show presence

## Why

A team lead's start page draws "Team vandaag": each colleague with their role
and whether they are in today ("Aanwezig", "Thuis", "Verlof tot 2 dec"), and
"9 van 11 aanwezig" by the title. The people widget lists a group with role,
but not anyone's Nextcloud user status.

## What changes

- `showFields.status: true` on `CnPeopleWidget`: each row (card and list
  layout) ends in the person's user status: their own status message with its
  emoji, else Present, Away, Do not disturb or Offline, coloured success,
  warning, error or muted. Off by default.
- `presenceSummary: true`: "{present} of {total} present" over the list;
  present is online, away or do not disturb.
- Statuses come from the source's optional `fetchStatuses()`, else from the
  user_status app's OCS list, cached for 60 seconds and read again on
  Refresh. A failed read shows everyone offline and never fails the widget.

Generic: any people list (team, department, project members). The group is
the widget's existing `filters`.
