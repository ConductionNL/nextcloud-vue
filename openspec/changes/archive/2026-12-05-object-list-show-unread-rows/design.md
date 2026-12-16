# Design

The option mirrors CnIndexPage's `showUnreadRows` name so manifests read alike. A computed `showUnreadRows` returns
`content.showUnreadRows !== false` and is bound to `showUnread` on both CnDataTable instances of the widget. The
default stays true, so Zuiddrecht, La Frankendesk and every other consumer render as before.
