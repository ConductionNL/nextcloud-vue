# Tasks

- [x] Registry keeps `chrome: "card"` on a descriptor
- [x] CnDetailWidgetHost wraps a carded mount-mode leaf in CnWidgetWrapper with title, icon, count, actions and empty state
- [x] Leaf reports through the `onHeader` mount prop; the header parser takes `count` and `empty`
- [x] Spec: card drawn on opt-in only, not in a tab panel; count, actions and empty state follow the reports
- [x] Adopt in planninq's projects leaf, then shillinq, decidesk and portaliq leaves that draw no card
  - Checked 5 Dec 2026 (humaniq, overflow) on each app's development head: planninq 7339f1c `src/integrations/registerProjectsLeaf.js:114`,
    shillinq `registerContractLeaf.js:45`, `registerFinancialDocumentsLeaf.js:41`, `registerPaymentRequestsLeaf.js:51` and
    portaliq `registerProposalQueueLeaf.js:143` declare `chrome: 'card'` and report through `onHeader`. decidiq's two leaves
    (decisions, approval chain) draw their own `CnDetailCard`, so they are not leaves that draw no card and keep their rendering.
