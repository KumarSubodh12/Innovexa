# MÉDISAVOIR Daily Progress

## Thursday, 24 December 2026

### Completed

- Built the responsive clinical command center and inventory workspace.
- Added a premium landing page with a green anatomical 3D heart, holographic lighting, DNA helix, floating capsules and ECG animation.
- Added a static heart fallback for reduced motion and unavailable WebGL.
- Implemented the FastAPI inventory service and local SQLite schema.
- Added medicine, batch, stock movement, supplier and purchase order forms.
- Added expiry filters, inventory charts, CSV export and workspace search.
- Added a demand regression model with holdout and baseline metrics.
- Added interactive movement filters, a forecast chart with an indicative holdout-error band, an expiry calendar and category-value drill-downs.
- Added API workflow and forecasting tests.

### Verification

- Backend: 2 pytest tests passed, with one TestClient deprecation warning.
- Frontend: TypeScript typecheck passed.
- Production build: passed. Landing page and command center were visually reviewed in the browser.
- Fresh demo seed: 3,040 movements and 14 forecast points verified.


### Additional work prepared locally

- Implemented FEFO allocation previews and multi-batch stock issue, excluding expired stock.
- Added purchase-order receiving into a new batch with a recorded stock movement.
- Added workspace forms for allocation review and order receiving.
- Added tests for allocation order, shortages and duplicate receiving.

### Verification

- Backend: 3 pytest tests passed, with one TestClient deprecation warning.
- Frontend: TypeScript typecheck and production build passed.


### Further work prepared locally

- Added per-medicine forecast selection and replenishment suggestions.
- Accounted for unexpired stock and pending orders in 21-day coverage targets.
- Added a planning test for expired stock, pending orders and insufficient history.

### Verification

- Backend: 4 pytest tests passed, with one TestClient deprecation warning.
- Frontend: TypeScript typecheck and production build passed.

### Additional local completion work

- Added partial purchase receipts with outstanding quantities and batch records.
- Updated replenishment calculations to count only outstanding order units.
- Added ABC and slow-moving stock analysis with Excel and PDF downloads.
- Added inventory notifications and browser-local display preferences.
- Added tests for partial receiving and report exports.

### Verification

- Backend: 6 pytest tests passed, with one TestClient deprecation warning.

### Local completion and release checks

- Added medicine and batch detail editing while keeping quantity changes in stock movements.
- Added a one-command local production-style runner.
- Verified the local homepage, workspace, planning API and Excel/PDF downloads through the running frontend.

### Verification

- Backend: 7 pytest tests passed, with one TestClient deprecation warning.
- Frontend: TypeScript typecheck and production build passed.
- Local release runner: both services started and returned successful responses.

### Supplier lead-time planning

- Added editable supplier lead times and a migration for existing local databases.
- Replenishment targets now use the latest supplier lead time plus a seven-day buffer.
- Displayed the selected supplier and lead time in the planning table.
- Added tests for supplier updates, planning calculations and database migration.

### Verification

- Backend: 10 pytest tests passed, with one TestClient deprecation warning.
- Frontend: TypeScript typecheck and production build passed.

## Friday, 25 December 2026

### Release preparation
- Reviewed the prepared procurement, planning and reporting changes for publication.
- Confirmed the recorded backend test, TypeScript and production build results.
- Prepared the updated README and daily progress log for this release.

### Additional local anatomy preview
- Added a green 3D mannequin above the existing homepage and selectable organ regions.
- Added educational medicine examples with NHS references and a reduced-motion fallback.
- Verified the frontend typecheck and production build, and checked organ selection in the local preview.

### Anatomical atlas and Decision Lab
- Replaced the procedural mannequin with attributed anatomical GLB meshes and selectable organ, muscle, bone, vessel and nerve layers.
- Added rotation and region selection, with educational medicine examples and source links.
- Added 12 Decision Lab tools for scenario planning, expiry review, stock coverage, supplier delays, inventory value, demand signals, batch history and daily briefings.
- Added calculation tests for FEFO expiry and delayed arrivals.

### Verification
- Decision Lab calculation tests: 3 passed.
- Frontend TypeScript check passed.

### MÉDISAVOIR release
- Renamed the product, repository-facing documentation, API and export labels.
- Preserved legacy database and browser preference compatibility.
- Added the attributed anatomical atlas and 12 Decision Lab tools.
- Updated the local project directory and daily schedule to the new repository.

### Verification
- Backend: 10 tests passed, with one TestClient deprecation warning.
- Decision Lab: 3 calculation tests passed, with a Node module-type warning.
- Frontend TypeScript and production build passed.

### Heart visualization
- Added white edge highlights and restrained red accents to the green heart models.
- Added a double-pulse heartbeat animation with reduced-motion support.
- Verified the frontend typecheck and production build. Backend tests passed (10), and Decision Lab tests passed (3).

## Saturday, 26 December 2026

### Heart animation tests
- Added tests for the two heartbeat pulses and their repeating cycle.
- Documented the test command in the README.
- Both heartbeat tests passed, with a Node module-type warning.
