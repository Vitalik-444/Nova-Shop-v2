# NovaShop

<p align="left">
  <img src="https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/React_Router-6-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" alt="React Router" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
</p>

A full-stack e-commerce storefront built with **React**, **Node.js / Express** and **PostgreSQL**.

NovaShop provides a complete shopping flow — catalog browsing, favorites, cart, transactional checkout with stock control, order history, product reviews and an admin panel — backed by a versioned PostgreSQL schema with views, functions, triggers and audit logging.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [NPM Scripts](#npm-scripts)
- [Database](#database)
- [API Overview](#api-overview)
- [Frontend Development](#frontend-development)
- [Testing](#testing)
- [Migrating from the Legacy MySQL Version](#migrating-from-the-legacy-mysql-version)
- [Security Notes](#security-notes)
- [License](#license)

---

## Features

**Storefront**
- Product catalog with categories, search, discounts, ratings and image galleries
- Product pages with customer reviews (one review per buyer, updated on resubmission)
- Favorites and a persistent shopping cart synchronized with the server
- Multi-step checkout and order history
- Bilingual interface (Ukrainian / English)
- Responsive layout

**Accounts**
- Registration and login with bcrypt-hashed passwords
- Cookie-based sessions (`express-session`)
- Role-based access: `buyer`, `seller`, `admin`
- Sellers can list and manage their own products

**Admin panel**
- Manage orders and update their status
- Create, edit and delete products
- View users and change their roles

**Data integrity**
- Checkout runs in a **single transaction**: row locks (`SELECT … FOR UPDATE`) → order → order items → stock deduction → cart cleanup
- Insufficient stock returns a clear `409 Conflict`
- Products that appear in orders cannot be deleted (`ON DELETE RESTRICT`)
- Order status changes are recorded automatically in `orders_audit` via a database trigger
- Optional transactional e-mail via SMTP (Nodemailer)

---

## Tech Stack

<p align="left">
  <img src="https://skillicons.dev/icons?i=react,vite,js,nodejs,express,postgres,docker,mysql&perline=8" alt="React, Vite, JavaScript, Node.js, Express, PostgreSQL, Docker, MySQL" />
</p>

| Layer      | Technology                                                   |
| ---------- | ------------------------------------------------------------ |
| Frontend   | React 18, React Router 6, Vite 5                             |
| Backend    | Node.js, Express 5, express-session, bcryptjs, Nodemailer    |
| Database   | PostgreSQL 18 (via `pg`), plain-SQL migrations               |
| Tooling    | Docker Compose, pgAdmin 4, custom migration & smoke-test scripts |

---

## Project Structure

```
.
├── server.js                 # Express app: sessions, static files, API mounting
├── server/
│   ├── db.js                 # PostgreSQL pool + transaction helper (app_user role)
│   ├── mailer.js             # SMTP mailer (no-op if credentials are not set)
│   ├── lib/mapping.js        # Mapping between frontend contract and DB schema
│   └── routes/               # auth, products, cart, favorites, orders, reviews, admin
├── db/
│   ├── sql/                  # Forward-only migrations 001–031
│   ├── backup/               # Backup & restore guide (pg_dump / pg_restore)
│   ├── docker/init/          # Creates the restricted app_user role on first start
│   ├── queries/              # Lab queries (lab4, lab5, lab7)
│   └── docs/                 # Schema diagram and reference SQL
├── scripts/
│   ├── migrate.js            # Migration runner
│   ├── seed.js               # Seed data runner
│   ├── backup.js             # pg_dump -Fc + row-count check
│   ├── restore.js            # Clean DB pg_restore + row-count verification
│   └── smoke.js              # End-to-end API checks
├── frontend/                 # React source (Vite)
│   └── src/                  # pages, components, context, i18n, api, styles
├── assets/, index.html       # Pre-built frontend bundle served by Express
├── images/                   # Static images
├── docker-compose.yml        # PostgreSQL + pgAdmin
└── .env.example              # Environment template
```

---

## Getting Started

### Prerequisites

- **Node.js** 18 or newer
- **PostgreSQL** 14+ — or **Docker** (recommended)
- A running **MySQL** instance with the legacy `novashop` database — only if you want to import existing data

### Installation

```bash
# 1. Configure environment
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Start PostgreSQL (and pgAdmin) in Docker
docker compose up -d

# 4. Apply the database schema (migrations 001–031)
npm run db:migrate

# 5. (Optional) Seed demo data
npm run db:seed

# 6. Start the application
npm start
```

The app is now available at **http://localhost:3000**.

> **Using your own PostgreSQL instead of Docker?** Skip step 3. `npm run db:migrate` creates the database and the `app_user` role automatically if they do not exist.

> **Docker port note:** `docker-compose.yml` publishes PostgreSQL on host port **5433** and pgAdmin on **5051** (http://localhost:5051). When using the Compose database, point `DATABASE_URL` and `DATABASE_MIGRATOR_URL` in `.env` to port `5433`.

---

## Configuration

All settings are read from `.env`.

| Variable                | Description                                                         | Default (`.env.example`)                                    |
| ----------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| `PORT`                  | HTTP port of the server                                             | `3000`                                                      |
| `APP_URL`               | Public base URL for password-reset links (`RENDER_EXTERNAL_URL` is used on Render) | `http://localhost:3000` |
| `SESSION_SECRET`        | Secret used to sign session cookies — **change it in production**   | `change-me`                                                 |
| `DATABASE_URL`          | Runtime connection, uses the restricted `app_user` role             | `postgres://app_user:app_pass@localhost:5432/myproject`     |
| `DATABASE_MIGRATOR_URL` | Privileged connection used by migrations and the importer           | `postgres://postgres:postgres@localhost:5432/myproject`     |
| `MYSQL_HOST`            | Legacy MySQL host (import only)                                     | `localhost`                                                 |
| `MYSQL_USER`            | Legacy MySQL user                                                   | `root`                                                      |
| `MYSQL_PASS`            | Legacy MySQL password                                               | `root`                                                      |
| `MYSQL_DB`              | Legacy MySQL database name                                          | `novashop`                                                  |
| `SMTP_HOST`             | SMTP server (optional)                                              | `smtp.gmail.com`                                            |
| `SMTP_PORT`             | SMTP port (`465` enables TLS)                                       | `587`                                                       |
| `SMTP_USER` / `SMTP_PASS` | SMTP credentials — e-mail is skipped if empty                     | —                                                           |
| `BREVO_API_KEY` / `RESEND_API_KEY` | Optional email delivery providers for account and password-reset emails | — |
| `SMTP_FROM_NAME`        | Sender display name                                                 | `NovaShop`                                                  |

---

## NPM Scripts

| Command                     | Description                                                                   |
| --------------------------- | ----------------------------------------------------------------------------- |
| `npm start`                 | Start the PostgreSQL container (Docker, waits until healthy) and the Express server |
| `npm run start:app`         | Start only the Express server (without Docker)                                |
| `npm run docker:up`         | Start only the PostgreSQL container                                           |
| `npm run docker:down`       | Stop the Docker containers                                                    |
| `npm run db:migrate`        | Apply pending migrations (demo data skipped)                                  |
| `npm run db:migrate:demo`   | Apply migrations including demo seed data (`002`, `005`)                      |
| `npm run db:seed`           | Populate seed data from `db/seed/data.sql`                                    |
| `npm run db:backup`         | Create `pg_dump -Fc` backup and log row counts before dump                    |
| `npm run db:restore`        | Restore dump into a clean database and verify row counts                      |
| `npm run db:smoke`          | Run end-to-end API checks against a running server                            |
| `npm run frontend:dev`      | Start the Vite dev server on `:5173` (proxies `/api` to `:3000`)              |
| `npm run frontend:build`    | Build the React frontend into `dist/`                                         |

---

## Database

### Schema

The core schema consists of 14 tables (including `schema_migrations`):

`users` · `categories` · `products` · `orders` · `order_items` · `user_cart` · `user_favorites` · `user_viewed_products` · `product_reviews` · `password_reset_tokens` · `assistant_logs` · `orders_audit` · `product_discounts_audit` · `schema_migrations`

plus the views `order_totals`, `cart_summary`, `admin_stats_overview`, `admin_stats_category_sales`, the stored functions `product_reviews_history()`, `check_and_reserve_stock()`, `update_product_discount()`, `delete_user_account()`, and integrity/audit triggers.

Flexible storefront data (brand, SKU, thumbnail, gallery, discount, base rating, warranty, shipping and return policy) is stored in `products.attributes` (`jsonb`, GIN-indexed). Customer contact and delivery details are stored in `orders.customer_data` (`jsonb`).

### Migrations

Migrations live in `db/sql/` and follow a strict **forward-only** rule:

- Files are named `NNN_short_name.sql` and applied in numeric order.
- Each migration runs once, in its own transaction; state is tracked in the `schema_migrations` table.
- An already-applied file must never be edited — every schema change is a **new** file.

| Migration | Purpose                                                      |
| --------- | ------------------------------------------------------------ |
| `001`     | Initial schema                                               |
| `002`     | Demo seed data *(skipped by default)*                        |
| `003`     | Review uniqueness                                            |
| `004`     | Constraints                                                  |
| `005`     | Bulk demo data *(skipped by default)*                        |
| `006`     | Views                                                        |
| `007`     | Functions                                                    |
| `008`     | Orders audit table and trigger                               |
| `009`     | Indexes                                                      |
| `010`     | Cart summary view                                            |
| `011`     | Foreign-key indexes                                          |
| `012`     | Storefront fields (`jsonb` columns)                          |
| `013`     | User settings (`settings` jsonb column)                       |
| `014`     | User viewed products (`user_viewed_products` table)          |
| `015`     | Product discounts validation, audit and RBAC function        |
| `016`     | Refine discounts RBAC by seller role (no hardcoded store names) |
| `017`     | Admin statistics views and user management                   |
| `018`     | Assistant search FTS index and `assistant_logs` table        |
| `019`–`020` | Product multilingual descriptions and sync                 |
| `021`–`023` | Community users, brand sellers, and catalog expansion      |
| `024`     | Least-privilege `app_user` grants & `SECURITY DEFINER` audit |
| `025`     | `pg_trgm` title index, composite `(category_id, price)` & partial in-stock index |
| `026`     | Drop duplicate `products.category` column (3NF normalization) |
| `027`     | Password reset tokens table (`password_reset_tokens`)        |
| `028`     | Admin promotion placeholder (credentials moved to `.env` / manual SQL) |
| `029`     | Order status transition integrity trigger + stock return on cancel, `categories` CRUD grants |
| `030`     | `delete_user_account()` `SECURITY DEFINER` function & revoke direct `DELETE ON users` |
| `031`     | Drop unused FTS index `idx_products_title_desc_fts`          |

### Least-privilege access

The application connects as **`app_user`**, which has granular per-table privileges (`024_least_privilege_app_user.sql`): read-only (`SELECT`) on audit tables (`orders_audit`, `product_discounts_audit`), no `DELETE` on `orders` or `order_items`, no access to `schema_migrations`, and no DDL permissions. Audit logging runs inside `SECURITY DEFINER` trigger/functions, and schema changes are performed only by the migrator (`postgres`) role.

---

## API Overview

The API is served under `/api/<resource>.php?action=<action>`. The `.php` URLs are intentionally preserved so the frontend contract remained unchanged during the migration from the original PHP backend.

| Resource            | Actions                                                                          |
| ------------------- | -------------------------------------------------------------------------------- |
| `/api/auth.php`      | `register`, `login`, `me`, `logout`                                              |
| `/api/products.php`  | `list`, `get`, `categories`, `add`, `myProducts`, `deleteMyProduct`              |
| `/api/cart.php`      | `list`, `sync`                                                                   |
| `/api/favorites.php` | `list`, `sync`                                                                   |
| `/api/orders.php`    | `create`, `list`                                                                 |
| `/api/reviews.php`   | `list`, `add`, `delete`                                                          |
| `/api/admin.php`     | `ordersList`, `updateOrderStatus`, `productSave`, `productDelete`, `usersList`, `updateUserRole` |

**Example**

```bash
curl "http://localhost:3000/api/products.php?action=list"
```

---

## Frontend Development

The repository ships with a pre-built bundle (`index.html` + `assets/`), so no frontend build is required to run the app.

To work on the UI:

```bash
npm install
npm --prefix frontend install

npm start                  # terminal 1 — API on :3000
npm run frontend:dev       # terminal 2 — Vite on :5173 with /api proxy
```

Rebuild the production bundle with:

```bash
npm run frontend:build
```

**Application routes:** `/`, `/catalog`, `/product/:id`, `/cart`, `/checkout`, `/favorites`, `/login`, `/register`, `/profile` *(auth)*, `/orders` *(auth)*, `/admin`.

---

## Testing

`scripts/smoke.js` runs 45 end-to-end checks against a live server and database, covering the catalog, registration and sessions, cart, checkout and more.

```bash
npm start                                  # in one terminal
npm run db:smoke                           # in another

# Custom target and admin checks
BASE_URL=http://localhost:3000 ADMIN_EMAIL=admin@example.com ADMIN_PASS=secret npm run db:smoke
```

---

## Migrating from the Legacy MySQL Version

Earlier iterations of NovaShop ran on MySQL. All schema and data have since been migrated to PostgreSQL via `db/sql/001`–`031` and `scripts/seed.js`.

**Schema mapping highlights**

| MySQL                                   | PostgreSQL                                                   |
| --------------------------------------- | ------------------------------------------------------------ |
| `users.name`                            | `users.full_name`                                            |
| `users.role` (`user` / `admin`)         | `buyer` / `admin` (users who listed products become `seller`) |
| `products.category` (slug)              | `categories.name` + `products.category_id`                   |
| `products.seller` (text)                | `products.seller_id → users`                                 |
| `brand`, `sku`, `thumbnail`, `images`, … | `products.attributes` (`jsonb`)                              |
| `orders.total`                          | Computed from `order_items`                                  |
| `orders.status` (`new/processing/shipped/completed/cancelled`) | `pending/paid/shipped/delivered/cancelled` (translated by the API) |
| `product_reviews.user_id`               | `product_reviews.buyer_id` (nullable if the author is deleted) |

**Behavioral changes compared to the MySQL version**

- Stock is now deducted at checkout.
- Products present in orders can no longer be deleted.
- Re-reviewing a product updates the buyer's existing review.
- "My products" is resolved by `seller_id` rather than by name matching.
- Static files are served only from `assets/`, `images/` and `index.html`.

---

## Security Notes

- Passwords are hashed with bcrypt.
- Session cookies are `httpOnly`. When deploying behind HTTPS, set `cookie.secure` to `true` in `server.js`.
- Always set a strong, unique `SESSION_SECRET` and change all default database passwords outside local development.
- Only the built frontend and image directories are exposed as static content; `.env` and server code are never served.
- The runtime database role has no schema-altering privileges.

---

