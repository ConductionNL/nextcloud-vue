# Design: nc-widget-item-sort
- Reuses `itemFields(item).since` from nc-widget-item-templates; no new parsing.
- Stable: ties and items without a moment keep the app's order.
- Forces the API list (a native callback paints its own order).
