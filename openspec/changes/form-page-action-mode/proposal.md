# Form page action mode

## Why
About 20 custom pages (14 in learniq) only differ from a `type: "form"` page in what happens after submit: they call an endpoint and show its answer, with file upload, people pickers and job progress. Story ConductionNL/nextcloud-vue#3768.

## What changes
- `config.mode: "action"`: the form posts to `submitEndpoint`, writes no record itself and shows the answer in a result panel declared in `config.result`.
- A form with a `file` field submits as multipart.
- `user` and `group` picker fields send ids.
- A 202 answer with a job url shows the job's progress, then the result panel.
- A 400 or 422 answer with field findings keeps the form open with the messages on their fields.
