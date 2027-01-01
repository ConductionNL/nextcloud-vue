# Gantt widget accessibility

The dependency arrows of the Gantt chart are hidden from assistive technology, so a screen reader user cannot tell which records a bar waits on (WCAG 1.3.1). Each bar is now described by the records it waits on, arrows touch a collapsed group's summary bar at its edge, and the move announcement reads "{name} now runs from {from} to {to}".
