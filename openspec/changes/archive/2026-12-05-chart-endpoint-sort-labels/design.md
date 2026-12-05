# Design
Sorting happens on the answer's items before labels and series are read, so labels, values and every series stay
aligned; ties keep the answer order. Only array answers sort (an object answer's parallel arrays are left alone).
`labels` mirrors `dataSource.groupBy.labels`. `mark: false` returns a null mark position, the same path as no norm.
