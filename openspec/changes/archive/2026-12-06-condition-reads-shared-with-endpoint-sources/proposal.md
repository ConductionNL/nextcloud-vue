# Proposal: condition-reads-shared-with-endpoint-sources

## Why

A widget gated by an endpoint `visibleWhen` mounts once its condition holds, and when it lists its own data from the
same url (`endpointSource`) it read that url again: pipelinq My work's scope filter reads `GET my-work/team` for its
condition and again for its options, ~350 ms later, every load. The condition's in-flight sharing cannot catch it,
because the second read starts after the first settled.

## What changes

When a condition's endpoint read answers, the answer is handed to the endpoint-source cache
(`rememberEndpointResponse`) under the GET of that url without params, unless that cache already holds or is running
that read. A widget's `endpointSource` read of the same url within the cache's lifetime (5 minutes) is then served
from it. Condition reads themselves are unchanged: they still forget a settled read and ask again next time.
