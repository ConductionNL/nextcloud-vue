# Design
`orderedUsers` ranks the loaded users by their index in `content.order` (non-string and empty entries ignored);
unlisted users keep their relative order after the listed ones. `displayedUsers` slices `orderedUsers` instead of
`users`. `presenceUsers` is `users` without a search and `displayedUsers` with one; `presenceLine` counts present
people and the total over it (total stays `max(count, source total)`).

Only boards that combine `limit` with `presenceSummary` see the count change; in the launchpad demo seeds that is
kvk/LpTeamLead alone (Zuiddrecht, Zuidwaard, Voorbeeldzaken and La Frankendesk set no limit, so their shown and
loaded sets are the same).
