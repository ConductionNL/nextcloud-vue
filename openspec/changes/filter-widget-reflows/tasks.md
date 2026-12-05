# Tasks: filter-widget-reflows

- [x] 1. `CnWorkspaceFilterWidget`: the phone select rule outranks NcSelect's 260px minimum, the chips row takes
      `min-width: 0; max-width: 100%` (REQ-FWR-001). Verify: a Jest guard over the rules; at 320px on pipelinq's My
      work no select passes the page edge.
