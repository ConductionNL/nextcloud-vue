# An extended relation shows its name

## Why

pipelinq's contact page (board PqContactpersoon) reads the contact with
`_extend[]=client`, so OpenRegister returns the client object inline instead
of its uuid. CnObjectDataWidget treated that object as an id: the name lookup
went to `/objects/{reg}/{sch}/[object Object]`, failed, cached the object
itself as the label, and the Client field printed the whole client as JSON
(found live by the pipelinq live lane, 30 Nov 2026).

## What changes

A relation value may be an inlined object. CnObjectDataWidget takes its id from
`@self.id` / `id`, names it from the object itself (no extra read), and the
inline picker selects it by that id.
