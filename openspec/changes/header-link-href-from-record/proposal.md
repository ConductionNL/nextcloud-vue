# A header link builds its address from fields of the record

A detail page header link takes a token address: `@object.@self.uri|origin/index.php/apps/opencatalogi/publications/@object.id`. The `@object` token reads a path under `@self`, `|origin` keeps only `https://host:port`, and a link whose token stays empty is not shown. A literal `href` is unchanged.

Found while converting OpenCatalogi's FederatedPublication page to manifest config (ConductionNL/opencatalogi#4125).
