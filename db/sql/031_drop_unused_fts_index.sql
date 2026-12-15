-- 031_drop_unused_fts_index.sql
-- Видалення невикористаного FTS-індексу idx_products_title_desc_fts із міграції 018:
-- у застосунку використовується підрядковий пошук ILIKE '%...%' з pg_trgm (міграція 025),
-- а FTS-індекс to_tsvector('simple', ...) жодним запитом не використовувався.

DROP INDEX IF EXISTS idx_products_title_desc_fts;
