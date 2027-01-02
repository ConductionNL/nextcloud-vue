# An index page notice and its Add button can depend on the reader

An index page showed `config.notice` to everyone, so a read-only hint for non-administrators needed a
hand-written page. The notice now takes `visibleWhen`, and the Add button takes `addVisibleWhen`, the
conditions a header action already takes. A row action already took `visibleWhen`.

Story: ConductionNL/nextcloud-vue#4004. The manifest schema's `notice` is an open object, so
`notice.visibleWhen` needs no schema change; `addVisibleWhen` is a page config prop.
