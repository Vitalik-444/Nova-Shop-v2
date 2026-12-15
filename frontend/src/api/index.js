const PRODUCTS_URL = "/api/products.php";
const ORDERS_URL = "/api/orders.php";
const REVIEWS_URL = "/api/reviews.php";
const ADMIN_URL = "/api/admin.php";
const AUTH_URL = "/api/auth.php";
const CART_URL = "/api/cart.php";
const FAVORITES_URL = "/api/favorites.php";
const VIEWED_URL = "/api/viewed.php";

const NETWORK_ERROR = { success: false, message: "Ошибка сети" };

async function request(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  return response.json();
}

function send(url, body, method = "POST") {
  return request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

async function safe(task, fallback) {
  try {
    return await task();
  } catch (error) {
    console.error(error);
    return fallback;
  }
}

export function getProducts(limit = 1000) {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}?action=list&limit=${limit}`);
    return data.success ? data.products : [];
  }, []);
}

export function searchProducts(params = {}) {
  return safe(async () => {
    const qs = new URLSearchParams({ action: "list", includeFacets: "1" });
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "" && val !== false) {
        qs.set(key, String(val));
      }
    });
    const data = await request(`${PRODUCTS_URL}?${qs.toString()}`);
    if (!data.success) {
      return { products: [], total: 0, page: 1, pageSize: 12, totalPages: 1, facets: { allCount: 0, categoryCounts: {}, sellers: [] } };
    }
    return data;
  }, { products: [], total: 0, page: 1, pageSize: 12, totalPages: 1, facets: { allCount: 0, categoryCounts: {}, sellers: [] } });
}

let productsPromise = null;

export function getProductsCached() {
  if (!productsPromise) {
    productsPromise = getProducts(1000).then(list => {
      if (!list.length) productsPromise = null;
      return list;
    });
  }
  return productsPromise;
}

export function resetProductsCache() {
  productsPromise = null;
}

export function getProduct(id) {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}?action=get&id=${id}`);
    return data.success ? data.product : null;
  }, null);
}

export function getCategories() {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}?action=categories`);
    return data.success ? data.categories : [];
  }, []);
}

export function addProduct(product) {
  return safe(() => send(`${PRODUCTS_URL}?action=add`, product), { success: false, message: "Помилка мережі" });
}

export function getMyProducts() {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}?action=myProducts`);
    return data.success ? data.products : [];
  }, []);
}

export function deleteMyProduct(id) {
  return safe(() => send(`${PRODUCTS_URL}?action=deleteMyProduct`, { id }), { success: false, message: "Помилка мережі" });
}

export function updateProductDiscount(id, discount) {
  resetProductsCache();
  return safe(() => send(`${PRODUCTS_URL}?action=updateDiscount`, { id, discount }), { success: false, message: "Помилка мережі" });
}

export function getOrders() {
  return safe(async () => {
    const data = await request(`${ORDERS_URL}?action=list`);
    return data.success ? data.orders : [];
  }, []);
}

export function createOrder(customer, items) {
  return safe(() => send(`${ORDERS_URL}?action=create`, { customer, items }), NETWORK_ERROR);
}

export function getProductReviews(productId) {
  return safe(async () => {
    const data = await request(`${REVIEWS_URL}?action=list&product_id=${productId}`);
    return data.success
      ? { reviews: data.reviews, myReview: data.myReview }
      : { reviews: [], myReview: null };
  }, { reviews: [], myReview: null });
}

export function submitProductReview(productId, rating, comment) {
  return safe(() => send(`${REVIEWS_URL}?action=add`, { productId, rating, comment }), NETWORK_ERROR);
}

export function deleteProductReview({ productId, reviewId }) {
  return safe(() => send(`${REVIEWS_URL}?action=delete`, { productId, reviewId }), NETWORK_ERROR);
}

export function fetchMe() {
  return safe(async () => {
    const data = await request(`${AUTH_URL}?action=me`);
    return data.success && data.user ? data.user : null;
  }, null);
}

export function login(email, password) {
  return safe(() => send(`${AUTH_URL}?action=login`, { email, password }), NETWORK_ERROR);
}

export function requestPasswordReset(email) {
  return safe(() => send(`${AUTH_URL}?action=request-password-reset`, { email }), NETWORK_ERROR);
}

export function verifyResetToken(token) {
  return safe(() => request(`${AUTH_URL}?action=verify-reset-token&token=${encodeURIComponent(token)}`), { success: false, valid: false });
}

export function resetPassword(token, newPassword) {
  return safe(() => send(`${AUTH_URL}?action=reset-password`, { token, newPassword }), NETWORK_ERROR);
}

export function register(name, email, password) {
  return safe(() => send(`${AUTH_URL}?action=register`, { name, email, password }), NETWORK_ERROR);
}

export function logout() {
  return safe(() => request(`${AUTH_URL}?action=logout`), null);
}

export function updateProfile(data) {
  return safe(() => send(`${AUTH_URL}?action=update-profile`, data), NETWORK_ERROR);
}

export function updateSettings(settings) {
  return safe(() => send(`${AUTH_URL}?action=update-settings`, { settings }), NETWORK_ERROR);
}

export function changePassword(oldPassword, newPassword) {
  return safe(() => send(`${AUTH_URL}?action=change-password`, { oldPassword, newPassword }), NETWORK_ERROR);
}

export function sendTestEmail(language = "uk") {
  return safe(() => send(`${AUTH_URL}?action=send-test-email`, { language }), NETWORK_ERROR);
}

export function fetchServerCart() {
  return safe(async () => {
    const data = await request(`${CART_URL}?action=list`);
    return data.success && Array.isArray(data.cart) ? data.cart : [];
  }, null);
}

export function syncCart(cart) {
  return safe(() => send(`${CART_URL}?action=sync`, cart), null);
}

export function fetchServerFavorites() {
  return safe(async () => {
    const data = await request(`${FAVORITES_URL}?action=list`);
    return data.success && Array.isArray(data.favorites) ? data.favorites : [];
  }, null);
}

export function syncFavorites(favorites) {
  return safe(() => send(`${FAVORITES_URL}?action=sync`, favorites), null);
}

export function fetchServerViewed() {
  return safe(async () => {
    const data = await request(`${VIEWED_URL}?action=list`);
    return data.success && Array.isArray(data.viewed) ? data.viewed : [];
  }, null);
}

export function recordServerViewed(productId) {
  return safe(() => send(`${VIEWED_URL}?action=add`, { productId }), null);
}

export function clearServerViewed() {
  return safe(() => send(`${VIEWED_URL}?action=clear`, {}), null);
}

export function syncViewed(viewed) {
  return safe(() => send(`${VIEWED_URL}?action=sync`, viewed), null);
}

function adminGet(action) {
  return safe(() => request(`${ADMIN_URL}?action=${action}`), { success: false });
}

function adminPost(action, body) {
  return safe(() => send(`${ADMIN_URL}?action=${action}`, body), NETWORK_ERROR);
}

export async function adminGetOrders() {
  const data = await adminGet("ordersList");
  return data.success ? data.orders : [];
}

export function adminUpdateOrderStatus(id, status) {
  return adminPost("updateOrderStatus", { id, status });
}

export function adminSaveProduct(product) {
  return adminPost("productSave", product);
}

export function adminDeleteProduct(id) {
  return adminPost("productDelete", { id });
}

export async function adminGetStats() {
  const data = await adminGet("statistics");
  return data.success ? data.stats : null;
}

export async function adminGetUsers() {
  const data = await adminGet("usersList");
  return data.success ? data.users : [];
}

export function adminUpdateUserRole(id, role) {
  return adminPost("updateUserRole", { id, role });
}

export function adminDeleteUser(id) {
  return adminPost("userDelete", { id });
}

export async function adminGetCategoriesTree() {
  const data = await adminGet("categoriesTree");
  return data.success ? data.categories : [];
}

export function adminSaveCategory(category) {
  return adminPost("categorySave", category);
}

export function adminDeleteCategory(id) {
  return adminPost("categoryDelete", { id });
}
