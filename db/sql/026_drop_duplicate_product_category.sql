-- 026_drop_duplicate_product_category.sql
-- Видалення дублюючої текстової колонки products.category (нормалізація до 3НФ):
-- категорія товару зберігається виключно через зовнішній ключ category_id -> categories(id).

DROP INDEX IF EXISTS idx_products_category;
DROP INDEX IF EXISTS idx_products_category_lower;

ALTER TABLE products DROP COLUMN IF EXISTS category;
