# Tasks: files-card-lists-related-records-files

- [x] 1. `CnFilesCard` `related` prop (`{ schema, ids }`): the related records' files are read and listed after the object's own, once per file id; `viewUrl` fills from the row's own record.
- [x] 2. `tests/components/CnFilesCardRelated.spec.js`: own + related rows, duplicate file ids once, string id, no related ids, viewUrl of a related row, a failing related read keeps the rest.
