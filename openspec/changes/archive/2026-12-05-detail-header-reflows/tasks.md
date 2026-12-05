# Tasks: detail-header-reflows

- [x] 1. `src/css/look-board-detail.css`: the title block and row 2 stretch to the column below 768px, the breadcrumb
      crumbs shrink with an ellipsis (REQ-DHR-001). Verify: a Jest guard over the rules; at 320px in pipelinq's
      ClientDetail, ContactDetail, TicketDetail and LeadDetail no header element passes the right edge.
- [x] 2. `src/css/look-board-index.css`: below 512px the header buttons take the row under the title (as beside an
      open side panel) and the actions bar's view controls wrap (REQ-DHR-002). Verify: Jest guard; at 320px in
      pipelinq's Leads, Tickets and Tasks the title is 196px wide instead of 0 and nothing passes the right edge.
