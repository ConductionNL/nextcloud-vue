# Design
`:not([class*='cn-kpi-card__label--'])` keeps the rule's specificity for plain lines and steps aside for variant lines,
so kpi-card.css's variant colour applies. Weight stays 400 inside header figures (the board draws the coloured line at
regular weight).
