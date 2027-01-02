# A chart takes its series from the endpoint answer

A chart whose series are data (one per workflow column, per team, per category) could not be declared in a
manifest, because `endpointSource.series[]` names each series. `seriesFrom` takes them from the answer.

Story: ConductionNL/nextcloud-vue#4001.
