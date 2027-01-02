# A facts card polls its endpoint source while a job runs

The facts widget read its `endpointSource` once, so a running job's progress card froze. It now
honours the `refreshInterval` and `stopWhen` keys the stat and chart widgets already take.

Story: ConductionNL/nextcloud-vue#4006.
