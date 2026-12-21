// Наскрізна перевірка API проти запущеного сервера (npm start) і БД з даними.
//   npm run db:smoke            # BASE_URL=http://localhost:3000, ADMIN_EMAIL/ADMIN_PASS — для адмін-перевірок (необов'язково)
const BASE = process.env.BASE_URL || 'http://localhost:3000';
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) failed++; };

function client() {
    let cookie = '';
    return async function call(path, { method = 'GET', body } = {}) {
        const res = await fetch(`${BASE}/api/${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        const set = res.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0];
        return { status: res.status, ...(await res.json()) };
    };
}

(async () => {
    const u = client();
    const email = `smoke${Date.now()}@test.local`;

    console.log('Каталог');
    const list = await u('products');
    ok(list.success && list.products.length > 0, `products.list: ${list.products?.length} товарів`);
    const pageOne = await u('products?page=1&pageSize=12');
    const pageTwo = await u('products?page=2&pageSize=12');
    ok(pageOne.success && pageOne.products.length === 12 && pageOne.total > 12, 'пагінація: перша сторінка і загальна кількість');
    ok(pageTwo.success && pageTwo.products.length > 0 && !pageOne.products.some(a => pageTwo.products.some(b => a.id === b.id)), 'пагінація: наступна сторінка без повторів');
    const outOfRange = await u('products?page=999&pageSize=12');
    ok(outOfRange.success && outOfRange.total === pageOne.total && outOfRange.products.length === 0, 'пагінація: total зберігається для порожньої сторінки');
    const search = await u(`products?q=${encodeURIComponent(pageOne.products[0]?.title || '')}&page=1&pageSize=12`);
    ok(search.success && search.total > 0 && search.products.some(x => x.id === pageOne.products[0]?.id), 'пошук знаходить товар за назвою');
    const p = list.products.find(x => x.stock >= 2) || list.products[0];
    const keys = ['id','title','price','category','discountPercentage','rating','reviewsCount','stock','brand','seller','thumbnail','images'];
    ok(keys.every(k => k in p), 'форма товару збігається з контрактом фронтенду');
    ok((await u(`products/${p.id}`)).product.id === p.id, 'products.get');
    ok((await u('products/999999')).status === 404, 'products.get неіснуючого → 404');
    ok((await u('products/categories')).categories.length > 0, 'products.categories');

    console.log('Користувач');
    ok((await u('auth/register', { method: 'POST', body: { name: 'Smoke', email, password: '123' } })).status === 422, 'короткий пароль → 422');
    const resetRequest = await u('auth/request-password-reset', { method: 'POST', body: { email: `missing-${Date.now()}@example.test` } });
    ok(resetRequest.success && /якщо|if an account/i.test(resetRequest.message), 'запит скидання не розкриває наявність email');
    const invalidReset = await u('auth/reset-password', { method: 'POST', body: { token: '0'.repeat(64), newPassword: 'new-password-123' } });
    ok(invalidReset.status === 400, 'недійсний токен скидання відхиляється');
    const reg = await u('auth/register', { method: 'POST', body: { name: 'Smoke', email, password: 'secret123' } });
    ok(reg.success && reg.user.role === 'user', 'register');
    ok((await u('auth/register', { method: 'POST', body: { name: 'Smoke', email, password: 'secret123' } })).status === 409, 'дубль email → 409');
    ok((await u('auth/me')).user?.email === email, 'me (сесія)');

    console.log('Відгуки');
    ok((await u('reviews', { method: 'POST', body: { productId: p.id, rating: 4, comment: 'ok' } })).success, 'додати відгук');
    ok((await u('reviews', { method: 'POST', body: { productId: p.id, rating: 2, comment: 'потім передумав' } })).success, 'повторний відгук оновлює (UNIQUE)');
    const rv = await u(`reviews?product_id=${p.id}`);
    ok(rv.myReview?.rating === 2 && rv.reviews.filter(r => r.userId === reg.user.id).length === 1, 'один відгук на пару, myReview');
    ok((await u(`products/${p.id}`)).product.reviewsCount >= 1, 'reviewsCount враховує відгук');
    ok((await u('reviews', { method: 'DELETE', body: { productId: p.id } })).success, 'видалити відгук');

    console.log('Кошик та обране');
    ok((await u('cart', { method: 'PUT', body: [{ id: p.id, quantity: 2 }, { id: p.id, quantity: 1 }, { id: 999999, quantity: 1 }] })).success, 'cart.sync (дубль зливається, невідомий пропущено)');
    const cart = await u('cart');
    ok(cart.cart.length === 1 && cart.cart[0].quantity === 3 && cart.cart[0].title === p.title && cart.summary?.totalItems === 3, 'cart.list повертає товар із quantity=3 і summary');
    ok((await u('favorites', { method: 'PUT', body: [{ id: p.id }] })).success && (await u('favorites')).favorites[0]?.id === p.id, 'favorites sync/list');

    console.log('Замовлення');
    const customer = { name: 'A', surname: 'B', phone: '+380501234567', email, city: 'Kyiv', postcode: '01001', address: 'Main 1', delivery: 'courier', payment: 'card' };
    const tooMany = await u('orders', { method: 'POST', body: { customer, items: [{ id: p.id, quantity: p.stock + 1 }] } });
    ok(tooMany.status === 409, `перевищення залишку → 409 («${tooMany.message}»)`);
    const created = await u('orders', { method: 'POST', body: { customer, items: [{ id: p.id, quantity: 2 }] } });
    ok(created.success && created.order_id, `orders.create → №${created.order_id}`);
    ok((await u(`products/${p.id}`)).product.stock === p.stock - 2, 'залишок списано');
    ok((await u('cart')).cart.length === 0, 'кошик очищено');
    const orders = (await u('orders')).orders;
    ok(orders[0].status === 'new' && Math.abs(orders[0].total - p.price * 2) < 0.005 && orders[0].items[0].title === p.title, 'orders.list: статус new, total, items');

    console.log('Мої товари');
    const add = await u('products', { method: 'POST', body: { title: 'Smoke item', category: 'smoke-cat', price: 10, stock: 3, brand: 'X' } });
    ok(add.success, 'products.add');
    ok((await u('products/my')).products.some(x => x.id === add.id && x.seller === 'Smoke' && x.category === 'smoke-cat'), 'myProducts');
    ok((await u('auth/me')).user.role === 'user', 'роль для фронтенду лишається "user"');
    ok((await u(`products/${add.id}`, { method: 'DELETE' })).success, 'deleteMyProduct');
    ok((await u(`products/${p.id}`, { method: 'DELETE' })).status === 403, 'чужий товар не видалити → 403');

    console.log('Адмінка');
    ok((await u('admin/orders')).status === 403, 'не-адмін → 403');
    if (process.env.ADMIN_EMAIL) {
        const a = client();
        ok((await a('auth/login', { method: 'POST', body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASS } })).user?.role === 'admin', 'вхід адміна');
        const ol = await a('admin/orders');
        ok(ol.success && ol.orders.some(o => o.id === created.order_id), 'admin.ordersList бачить нове замовлення');
        ok((await a(`admin/orders/${created.order_id}/status`, { method: 'PATCH', body: { status: 'processing' } })).success, 'updateOrderStatus processing');
        ok((await u('orders')).orders[0].status === 'processing', 'покупець бачить processing');
        ok((await a(`admin/orders/${created.order_id}/status`, { method: 'PATCH', body: { status: 'bogus' } })).status === 422, 'невідомий статус → 422');
        const save = await a('admin/products', { method: 'POST', body: { title: 'Admin item', category: 'smoke-cat', price: 5, stock: 1, seller: 'NovaShop', brand: 'Z', discountPercentage: 15 } });
        ok(save.success, 'productSave (create)');
        ok((await a(`admin/products/${save.id}`, { method: 'PUT', body: { id: save.id, title: 'Admin item 2', category: 'smoke-cat', price: 6, stock: 2, seller: 'NovaShop', brand: 'Z', thumbnail: 'x.png' } })).success, 'productSave (update)');
        const got = (await u(`products/${save.id}`)).product;
        ok(got.title === 'Admin item 2' && got.discountPercentage === 15 && got.thumbnail === 'x.png' && got.seller === 'NovaShop', 'update зберіг атрибути (merge jsonb)');
        ok((await a(`admin/products/${save.id}`, { method: 'DELETE' })).success, 'productDelete');
        ok((await a(`admin/products/${p.id}`, { method: 'DELETE' })).status === 409, 'товар із замовлень → 409 (ON DELETE RESTRICT)');
        const users = (await a('admin/users')).users;
        ok(users.some(x => x.email === email), 'usersList');
        ok((await a(`admin/users/${reg.user.id}/role`, { method: 'PATCH', body: { role: 'admin' } })).success && (await u('auth/me')).user.role === 'admin', 'updateUserRole → admin');
        ok((await a(`admin/users/${reg.user.id}/role`, { method: 'PATCH', body: { role: 'user' } })).success && (await u('auth/me')).user.role === 'user', 'updateUserRole → user');
    } else console.log('  (пропущено: задайте ADMIN_EMAIL / ADMIN_PASS)');

    await u('auth/logout', { method: 'POST' });
    ok((await u('auth/me')).user === null, 'logout');
    console.log(failed ? `\nПровалено перевірок: ${failed}` : '\nВсе гаразд');
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
