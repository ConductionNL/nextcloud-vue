# A visibleWhen condition can be negated

The `visibleWhen` grammar had `readerGroups`, the three modes with `eq` / `neq` / `in` / `contains`,
and `all` / `any`, but no way to say "the reader is not in this group". opencatalogi's Catalogs page
shows "This page is read-only. Only administrators can create, edit, or delete entries here." to
non-administrators only, and no endpoint the app knows returns an administrator flag, so the hint
could not be manifest config.

A condition now takes `{ not: <condition> }`. It shows the element when the inner condition is
decided false. It stays fail-safe: while the inner condition is pending, fails or cannot be decided,
the element stays hidden, so negating a failed group lookup never shows it.

Story: ConductionNL/nextcloud-vue#4043. Manifest schema 2.297.0 adds the `not` key.
