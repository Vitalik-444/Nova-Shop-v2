-- 025_search_indexes.sql
-- Індекси для пришвидшення пошуку та фільтрації товарів:
-- 1) pg_trgm GIN на title — робить ILIKE '%...%' індексованим
-- 2) складений B-tree (category_id, price) — фільтр за категорією та діапазоном цін
-- 3) частковий B-tree (price) WHERE stock > 0 — товари в наявності

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_products_title_trgm
    ON products USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_category_price
    ON products (category_id, price);

CREATE INDEX IF NOT EXISTS idx_products_in_stock_price
    ON products (price)
    WHERE stock > 0;
