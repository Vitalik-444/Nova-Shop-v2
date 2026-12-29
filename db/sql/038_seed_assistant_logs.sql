-- 038_seed_assistant_logs.sql
-- Тестові (демо) дані для таблиці assistant_logs:
-- симуляція запитів різних зареєстрованих користувачів та анонімних відвідувачів
-- українською та англійською мовами за останні дні.

DO $$
DECLARE
    v_ivan_id integer;
    v_maria_id integer;
    v_olena_id integer;
    v_dmytro_id integer;
    v_natalia_id integer;
    v_user2_id integer;
    v_user4_id integer;
    v_user5_id integer;
BEGIN
    IF EXISTS (SELECT 1 FROM assistant_logs) THEN
        RAISE NOTICE 'Пропущено 038: таблиця assistant_logs вже містить дані';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users) THEN
        RAISE NOTICE 'Пропущено 038: таблиця users порожня';
        RETURN;
    END IF;

    SELECT id INTO v_olena_id   FROM users WHERE email = 'olena.kovalenko@example.com' LIMIT 1;
    SELECT id INTO v_ivan_id    FROM users WHERE email = 'ivan.petrenko@example.com' LIMIT 1;
    SELECT id INTO v_maria_id   FROM users WHERE email = 'maria.shevchenko@example.com' LIMIT 1;
    SELECT id INTO v_dmytro_id  FROM users WHERE email = 'dmytro.bondarenko@example.com' LIMIT 1;
    SELECT id INTO v_natalia_id FROM users WHERE email = 'natalia.melnyk@example.com' LIMIT 1;
    SELECT id INTO v_user2_id   FROM users WHERE email = 'user2@example.com' LIMIT 1;
    SELECT id INTO v_user4_id   FROM users WHERE email = 'user4@example.com' LIMIT 1;
    SELECT id INTO v_user5_id   FROM users WHERE email = 'user5@example.com' LIMIT 1;

    -- Fallback на випадок, якщо конкретних користувачів немає
    IF v_ivan_id IS NULL THEN SELECT id INTO v_ivan_id FROM users ORDER BY id LIMIT 1; END IF;
    IF v_maria_id IS NULL THEN v_maria_id := v_ivan_id; END IF;
    IF v_olena_id IS NULL THEN v_olena_id := v_ivan_id; END IF;
    IF v_dmytro_id IS NULL THEN v_dmytro_id := v_ivan_id; END IF;
    IF v_natalia_id IS NULL THEN v_natalia_id := v_ivan_id; END IF;
    IF v_user2_id IS NULL THEN v_user2_id := v_ivan_id; END IF;
    IF v_user4_id IS NULL THEN v_user4_id := v_ivan_id; END IF;
    IF v_user5_id IS NULL THEN v_user5_id := v_ivan_id; END IF;

    INSERT INTO assistant_logs (user_id, user_ip, query, reply, found_products_count, created_at) VALUES
        -- День -7
        (v_ivan_id, '192.168.1.14', 'Порадь хороший ноутбук для роботи та навчання',
         'Ось кілька популярних ноутбуків у нашому каталозі: Apple MacBook Air, ASUS Zenbook та HP Pavilion. Можу підказати детальніше за бюджетом!', 4, NOW() - INTERVAL '7 days' + INTERVAL '2 hours'),
        (v_maria_id, '192.168.1.27', 'Looking for wireless headphones with noise cancellation',
         'We have several great wireless headphones with ANC, including Sony WH-1000XM5 and Apple AirPods Pro. Would you like to compare prices?', 3, NOW() - INTERVAL '7 days' + INTERVAL '5 hours'),
        (NULL, '91.214.12.88', 'бездротові навушники',
         'Знайдено 5 моделей бездротових навушників у різних цінових категоріях. Перегляньте добірку нижче.', 5, NOW() - INTERVAL '7 days' + INTERVAL '8 hours'),

        -- День -6
        (v_ivan_id, '192.168.1.14', 'Які умови доставки по Україні?',
         'Ми доставляємо замовлення Новою Поштою та Укрпоштою протягом 1–3 робочих днів. При замовленні від 2000 грн доставка безкоштовна.', 0, NOW() - INTERVAL '6 days' + INTERVAL '1 hour'),
        (v_user2_id, '178.95.44.10', 'Show me smartphones under 1000 dollars',
         'Here are the best smartphones under $1000 currently in stock, including Samsung Galaxy and Xiaomi models.', 6, NOW() - INTERVAL '6 days' + INTERVAL '4 hours'),
        (v_dmytro_id, '192.168.1.41', 'бездротові навушники',
         'Ось актуальні пропозиції бездротових навушників: Sony, Logitech та Apple.', 5, NOW() - INTERVAL '6 days' + INTERVAL '6 hours'),

        -- День -5
        (v_maria_id, '192.168.1.27', 'Чи є в наявності кросівки Nike?',
         'Так, у каталозі є кілька моделей кросівок Nike для бігу та повсякденного носіння.', 4, NOW() - INTERVAL '5 days' + INTERVAL '3 hours'),
        (v_user4_id, '46.118.203.5', 'gaming chair',
         'На жаль, за запитом "gaming chair" зараз не знайдено товарів у каталозі. Спробуйте переглянути категорію меблів для дому.', 0, NOW() - INTERVAL '5 days' + INTERVAL '7 hours'),
        (NULL, '185.15.72.19', 'What is your return policy?',
         'You can return any unused item in its original packaging within 14 days of delivery for a full refund or exchange.', 0, NOW() - INTERVAL '5 days' + INTERVAL '9 hours'),

        -- День -4
        (v_ivan_id, '192.168.1.14', 'ноутбук',
         'У нашому магазині доступно 4 моделі ноутбуків від Apple, ASUS та HP.', 4, NOW() - INTERVAL '4 days' + INTERVAL '2 hours'),
        (v_olena_id, '192.168.1.8', 'Потрібен зволожувач або очищувач повітря Dyson',
         'Знайдено техніку Dyson для дому — перегляньте доступні моделі та їх характеристики.', 2, NOW() - INTERVAL '4 days' + INTERVAL '4 hours'),
        (v_user5_id, '77.120.51.33', 'Recommend a gift for my sister, maybe perfume or skincare',
         'Great idea! Here are top-rated fragrances and skincare sets from Chanel, Dior, YSL, and La Roche-Posay.', 7, NOW() - INTERVAL '4 days' + INTERVAL '7 hours'),

        -- День -3
        (v_maria_id, '192.168.1.27', 'холодильник samsung',
         'На жаль, великої побутової техніки (холодильників) наразі немає в асортименті.', 0, NOW() - INTERVAL '3 days' + INTERVAL '1 hour'),
        (v_user2_id, '178.95.44.10', 'smartwatch for running and fitness',
         'Check out these smartwatches and fitness trackers from Apple, Samsung, and Garmin.', 4, NOW() - INTERVAL '3 days' + INTERVAL '5 hours'),
        (v_natalia_id, '192.168.1.55', 'Де знайти сонцезахисні окуляри Ray-Ban?',
         'Ось доступні моделі сонцезахисних окулярів Ray-Ban та Oakley у розділі аксесуарів.', 3, NOW() - INTERVAL '3 days' + INTERVAL '8 hours'),

        -- День -2
        (v_ivan_id, '192.168.1.14', 'бездротові навушники',
         'Знайдено 5 моделей бездротових навушників. Найпопулярніші зараз — Sony та Apple.', 5, NOW() - INTERVAL '2 days' + INTERVAL '3 hours'),
        (v_user4_id, '46.118.203.5', 'Can I pay with Apple Pay or card?',
         'Yes, we accept Visa, Mastercard, Apple Pay, Google Pay, and cash on delivery.', 0, NOW() - INTERVAL '2 days' + INTERVAL '6 hours'),
        (NULL, '93.74.112.40', 'кавоварка або френч-прес для кухні',
         'Знайдено кілька товарів для приготування кави та кухонного приладдя.', 3, NOW() - INTERVAL '2 days' + INTERVAL '10 hours'),

        -- День -1 (вчора)
        (v_maria_id, '192.168.1.27', 'парфуми Dior або Chanel',
         'Ось добірка ароматів від Dior, Chanel та Yves Saint Laurent у наявності.', 4, NOW() - INTERVAL '1 day' + INTERVAL '2 hours'),
        (v_user2_id, '178.95.44.10', 'PlayStation 6',
         'Sorry, PlayStation 6 is not available in our catalog at the moment.', 0, NOW() - INTERVAL '1 day' + INTERVAL '4 hours'),
        (v_dmytro_id, '192.168.1.41', 'механічна клавіатура Logitech',
         'Знайдено ігрову та офісну периферію Logitech, зокрема бездротові клавіатури та миші.', 3, NOW() - INTERVAL '1 day' + INTERVAL '7 hours'),
        (v_user5_id, '77.120.51.33', 'wireless headphones',
         'Here are 5 wireless headphone options available for fast shipping.', 5, NOW() - INTERVAL '1 day' + INTERVAL '9 hours'),

        -- Сьогодні
        (v_ivan_id, '192.168.1.14', 'Привіт! Що нового є з електроніки?',
         'Вітаю! Сьогодні серед новинок електроніки — смартфони Sony Xperia, планшети Apple iPad та аксесуари Anker.', 6, NOW() - INTERVAL '5 hours'),
        (v_user2_id, '178.95.44.10', 'Compare iPad and Xiaomi Pad tablets',
         'Here are the available tablets from Apple, Samsung, Lenovo, and Xiaomi so you can compare specs and prices.', 4, NOW() - INTERVAL '3 hours'),
        (v_olena_id, '192.168.1.8', 'набір конструктор LEGO для подарунка',
         'Знайдено кілька популярних наборів LEGO у наявності — чудовий варіант для подарунка!', 3, NOW() - INTERVAL '1 hour');
END $$;
