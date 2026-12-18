# LinkedIn Post Draft

Built a responsive product catalog storefront for Task 01 of my Frontend Developer Internship with @SWYNEX Technologies!

### What I Built
- Rendered a responsive retail catalog from the supplied 24-record synthetic dataset (`practice-data.csv` & `mock-input.json`) using semantic HTML5, CSS Grid/Flexbox (`4` columns desktop, `2` columns tablet, `1` column mobile), and modular Vanilla JavaScript.
- Preserved the exact documented schema (`product_id`, `name`, `category`, `price`, `stock`) with search, category/stock filters, and sorting.
- Implemented strict schema & constraint validation without silent replacements: missing fields, negative prices, or non-integer stock values are surfaced in a live Validation Diagnostics table instead of defaulting to `0` or `"Unknown"`.
- Preserved repeating `product_id` entries (`PRODUCT-001`–`PRODUCT-008`) as distinct catalog records keyed by input row, and handled `stock = 0` explicitly as "Out of stock".

### Validation & Evidence
- Tested 6 automated cases with `node --test` (all 6 passing), covering normal CSV/JSON input (`T01`), empty/missing input (`T02`), and constraint violations (`T03`).
- Verified responsive grid column transitions and zero horizontal overflow across Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`) viewports.

Check out the full repository, assumptions log, and validation screenshots here: https://github.com/samuel838383/SWYNEX-Build-responsive-catalog

#SWYNEX #Internship #FrontendDevelopment #WebDevelopment #ResponsiveDesign
