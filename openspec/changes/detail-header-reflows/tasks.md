# Tasks: detail-header-reflows

- [x] 1. `src/css/look-board-detail.css`: the title block and row 2 stretch to the column below 768px, the breadcrumb
      crumbs shrink with an ellipsis (REQ-DHR-001). Verify: a Jest guard over the rules; at 320px in pipelinq's
      ClientDetail, ContactDetail, TicketDetail and LeadDetail no header element passes the right edge.
