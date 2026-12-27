-- 036_fix_sony_xperia_image.sql
-- Оновлення зображення для Sony Xperia 1 VI (SMA-SNY-336) на реальне фото моделі

UPDATE products
SET attributes = attributes || jsonb_build_object(
    'thumbnail', '/images/products/sony-xperia-1-vi.jpg',
    'images', jsonb_build_array('/images/products/sony-xperia-1-vi.jpg')
)
WHERE attributes->>'sku' = 'SMA-SNY-336';
