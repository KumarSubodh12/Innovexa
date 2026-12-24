<div align="center">

# INNOVEXA

### AI-Powered Smart Pharmacy Intelligence

**Intelligence Behind Every Inventory Decision.**

A proposed healthcare SaaS platform for medicine inventory, batch expiry monitoring, demand forecasting, and pharmacy operations.

**Created & developed by Kumar Subodh**

</div>

---

## Overview

INNOVEXA aims to help pharmacies, medical stores, and hospital pharmacies maintain a clear view of stock availability and expiry risk. The platform is designed to bring inventory workflows, purchasing, analytics, and explainable demand forecasts into one clinical-style workspace.

**Project status:** Planning and architecture. This README describes the intended product. The application, integrations, and deployment are not yet implemented.

## The problem

Manual stock tracking can make it difficult to identify near-expiry batches, prevent shortages, and understand purchasing patterns. INNOVEXA proposes a shared inventory record with timely alerts and data-driven planning tools.

## Product modules

| Module | Planned experience |
| --- | --- |
| Command Center | Stock valuation, medicine counts, low-stock indicators, expiry distribution, and recent activity |
| Medicine Inventory | Searchable medicine catalogue, manufacturers, categories, prices, barcodes, and batch quantities |
| Expiry Intelligence | Batch timelines, 30/60/90-day views, first-expiry-first-out (FEFO) suggestions, and quarantine tracking |
| Forecasting Studio | Demand forecasts, uncertainty estimates, model evaluation, and replenishment suggestions |
| Procurement | Supplier directory, purchase orders, goods received, and purchase history |
| Analytics & Reports | Stock turnover, valuation, expiry losses, and downloadable reports |
| Notifications | Low-stock and approaching-expiry updates |
| Settings | Workspace preferences and activity history |

Forecasts are intended to support inventory planning. They will require evaluation against historical data before their accuracy can be assessed. INNOVEXA does not provide prescribing or clinical recommendations.

## Design direction

The interface should feel like a polished healthcare SaaS product, with a clinical white workspace, a deep navy navigation rail, and medical teal accents.

| Colour | Hex | Use |
| --- | --- | --- |
| Clinical white | `#F8FAFC` | Main background |
| Medical teal | `#0D9488` | Brand and primary actions |
| Deep navy | `#102A43` | Navigation and headings |
| Mint | `#CCFBF1` | Soft highlights |
| Success green | `#16A34A` | Healthy stock |
| Alert amber | `#F59E0B` | Expiry warnings |
| Critical red | `#DC2626` | Critical status |
| Cool grey | `#E2E8F0` | Borders and dividers |

### Landing page

- Brand header with product navigation and a dashboard entry point.
- Hero headline: **Intelligence That Keeps Healthcare Moving.**
- A slowly rotating anatomical heart with teal lighting, subtle pulse, and optional ECG accents.
- Feature sections introducing inventory, expiry tracking, forecasting, procurement, and analytics.
- A static visual fallback for reduced motion and lower-powered devices.

The heart is a decorative visualization. The inventory workspace remains the core product.

### Dashboard layout

- Collapsible sidebar for the main modules.
- Compact top bar with search, notifications, and workspace controls.
- Four headline metrics for medicines, stock value, low stock, and near-expiry batches.
- Inventory movement and expiry distribution charts.
- Forecast summary, critical batches, and recent stock activity.
- Responsive layouts, readable status labels, and clear loading, empty, and error states.

## Proposed technology stack

| Layer | Planned technologies |
| --- | --- |
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui |
| UI & charts | Lucide, Motion, TanStack Query, React Hook Form, Zod, Recharts |
| 3D visuals | Three.js, React Three Fiber, Drei, optimized GLB/GLTF assets |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Data | PostgreSQL, Redis for caching and background queues |
| Background work | Celery for scheduled inventory tasks |
| Forecasting | Pandas, NumPy, scikit-learn, XGBoost where evaluation supports it |
| Model lifecycle | MLflow for experiments, SHAP for model explanations where applicable |
| Delivery | Docker Compose for local development, GitHub Actions for builds and tests |
| Testing | Pytest, Vitest, Playwright |
| Future hosting | AWS ECS, RDS PostgreSQL, and S3-compatible object storage |

The stack is a roadmap. Start with the essentials and add supporting services as the product needs them.

## Architecture

The intended starting point is a modular monolith with separate background workers for scheduled tasks.

```text
Next.js workspace
       |
   FastAPI API
       |
       +-- Medicine and batch inventory
       +-- Expiry and FEFO planning
       +-- Suppliers and procurement
       +-- Forecasting and analytics
       |
   PostgreSQL
       |
   Background workers + Redis
```

The API will own business rules. The frontend will present data and handle user interactions. Forecasting jobs will use historical inventory and sales records, with time-based evaluation and a simple baseline for comparison.

## Development roadmap

1. **Foundation** — Build the responsive interface, API structure, data model, and command center.
2. **Inventory** — Add medicine and batch management, stock movements, expiry tracking, suppliers, and alerts.
3. **Forecasting** — Train and evaluate demand models, then present forecasts and replenishment suggestions.
4. **Workspace** — Expand procurement, analytics, reporting, notifications, and multi-pharmacy workflows.
5. **Delivery** — Add automated tests, local containers, deployment documentation, and operational monitoring.

## Getting started

The application has not been scaffolded yet. Setup commands and environment instructions will be added when the first implementation is available.

## Ownership

INNOVEXA is created and developed by **Kumar Subodh**.

Product credits and project documentation identify Kumar Subodh as the creator. Existing Git history should remain accurate.
