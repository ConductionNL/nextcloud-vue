# Proposal: saved-view-link-narrows

## Why

A link that names a saved view and also carries a filter opened the view with the filter dropped. dossiq redirects
`/queue?caseType=<id>` to `/cases?savedView=default:team-queue&caseType=<id>`: the list first asked OpenRegister for
that case type, then the saved views loaded, the view was applied, and its own filters replaced the whole filter set.
The team queue then showed every waiting case, and `/queue?caseType=__none__` showed rows instead of the empty state
(found live in dossiq `tests/e2e/spec-coverage/queue.spec.ts`).

## What changes

When the address names a saved view, the filters it carries beside `savedView` are laid over the view's own filters
(the address wins on a shared key), through the same `resolveQueryFilters` the list uses for a deep link without a
view. The address keeps naming the view. A menu entry links to the view alone, so it still opens the view as saved;
applying a view from the toolbar or the panel is unchanged.
