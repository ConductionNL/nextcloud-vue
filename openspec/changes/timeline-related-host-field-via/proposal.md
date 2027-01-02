# A timeline's related rows match a host field and reach rows through an intermediate schema

`related` entries matched only the host record's id. `hostField` matches another field of the host, and `via`
reaches the rows through an intermediate schema, so a dossier timeline keyed on a person's user id is config.

Story: ConductionNL/nextcloud-vue#4011. The `related` entries are an open object in the manifest schema, so no schema change.
