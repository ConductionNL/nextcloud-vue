# Wiki page reads a register and shows a book

`CnWikiPage` takes `article` and `tree` as props and fetches nothing, so apps hand-build wiki pages. It now reads both from `register` and `schema` when `parentField` or `mode: "book"` is set, and shows a category as one ordered book with a table of contents and a print view.
