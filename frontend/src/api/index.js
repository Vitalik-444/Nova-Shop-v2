const PRODUCTS_URL = "/api/products";
const ORDERS_URL = "/api/orders";
const REVIEWS_URL = "/api/reviews";
const ADMIN_URL = "/api/admin";
const AUTH_URL = "/api/auth";
const CART_URL = "/api/cart";
const FAVORITES_URL = "/api/favorites";
const VIEWED_URL = "/api/viewed";
const FEEDBACK_URL = "/api/feedback";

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
    const data = await request(`${PRODUCTS_URL}?limit=${limit}`);
    return data.success ? data.products : [];
  }, []);
}

export function searchProducts(params = {}) {
  return safe(async () => {
    const qs = new URLSearchParams({ includeFacets: "1" });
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
    const data = await request(`${PRODUCTS_URL}/${id}`);
    return data.success ? data.product : null;
  }, null);
}

export function getCategories() {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}/categories`);
    return data.success ? data.categories : [];
  }, []);
}

export function addProduct(product) {
  return safe(() => send(PRODUCTS_URL, product), { success: false, message: "Помилка мережі" });
}

export function getMyProducts() {
  return safe(async () => {
    const data = await request(`${PRODUCTS_URL}/my`);
    return data.success ? data.products : [];
  }, []);
}

export function deleteMyProduct(id) {
  return safe(() => send(`${PRODUCTS_URL}/${id}`, {}, "DELETE"), { success: false, message: "Помилка мережі" });
}

export function updateProductDiscount(id, discount) {
  resetProductsCache();
  return safe(() => send(`${PRODUCTS_URL}/${id}/discount`, { discount }, "PATCH"), { success: false, message: "Помилка мережі" });
}

export function getOrders() {
  return safe(async () => {
    const data = await request(ORDERS_URL);
    return data.success ? data.orders : [];
  }, []);
}

export function createOrder(customer, items) {
  return safe(() => send(ORDERS_URL, { customer, items }), NETWORK_ERROR);
}

export function getProductReviews(productId) {
  return safe(async () => {
    const data = await request(`${REVIEWS_URL}?product_id=${productId}`);
    return data.success
      ? { reviews: data.reviews, myReview: data.myReview }
      : { reviews: [], myReview: null };
  }, { reviews: [], myReview: null });
}

export function submitProductReview(productId, rating, comment) {
  return safe(() => send(REVIEWS_URL, { productId, rating, comment }), NETWORK_ERROR);
}

export function deleteProductReview({ productId, reviewId }) {
  return safe(() => send(REVIEWS_URL, { productId, reviewId }, "DELETE"), NETWORK_ERROR);
}

export function fetchMe() {
  return safe(async () => {
    const data = await request(`${AUTH_URL}/me`);
    return data.success && data.user ? data.user : null;
  }, null);
}

export function login(email, password) {
  return safe(() => send(`${AUTH_URL}/login`, { email, password }), NETWORK_ERROR);
}

export function requestPasswordReset(email) {
  return safe(() => send(`${AUTH_URL}/request-password-reset`, { email }), NETWORK_ERROR);
}

export function verifyResetToken(token) {
  return safe(() => request(`${AUTH_URL}/verify-reset-token?token=${encodeURIComponent(token)}`), { success: false, valid: false });
}

export function resetPassword(token, newPassword) {
  return safe(() => send(`${AUTH_URL}/reset-password`, { token, newPassword }), NETWORK_ERROR);
}

export function register(name, email, password) {
  return safe(() => send(`${AUTH_URL}/register`, { name, email, password }), NETWORK_ERROR);
}

export function logout() {
  return safe(() => send(`${AUTH_URL}/logout`, {}), null);
}

export function updateProfile(data) {
  return safe(() => send(`${AUTH_URL}/profile`, data, "PATCH"), NETWORK_ERROR);
}

export function updateSettings(settings) {
  return safe(() => send(`${AUTH_URL}/settings`, { settings }, "PATCH"), NETWORK_ERROR);
}

export function changePassword(oldPassword, newPassword) {
  return safe(() => send(`${AUTH_URL}/change-password`, { oldPassword, newPassword }), NETWORK_ERROR);
}

export function sendTestEmail(language = "uk") {
  return safe(() => send(`${AUTH_URL}/send-test-email`, { language }), NETWORK_ERROR);
}

export function fetchServerCart() {
  return safe(async () => {
    const data = await request(CART_URL);
    return data.success && Array.isArray(data.cart) ? data.cart : [];
  }, null);
}

export function syncCart(cart) {
  return safe(() => send(CART_URL, cart, "PUT"), null);
}

export function fetchServerFavorites() {
  return safe(async () => {
    const data = await request(FAVORITES_URL);
    return data.success && Array.isArray(data.favorites) ? data.favorites : [];
  }, null);
}

export function addFavorite(productId) {
  return safe(() => send(`${FAVORITES_URL}/${productId}`, {}, "POST"), null);
}

export function removeFavorite(productId) {
  return safe(() => send(`${FAVORITES_URL}/${productId}`, {}, "DELETE"), null);
}

export function clearServerFavorites() {
  return safe(() => send(FAVORITES_URL, {}, "DELETE"), null);
}

export function syncFavorites(favorites) {
  return safe(() => send(FAVORITES_URL, favorites, "PUT"), null);
}

export function fetchServerViewed() {
  return safe(async () => {
    const data = await request(VIEWED_URL);
    return data.success && Array.isArray(data.viewed) ? data.viewed : [];
  }, null);
}

export function recordServerViewed(productId) {
  return safe(() => send(VIEWED_URL, { productId }), null);
}

export function clearServerViewed() {
  return safe(() => send(VIEWED_URL, {}, "DELETE"), null);
}

export function syncViewed(viewed) {
  return safe(() => send(VIEWED_URL, viewed, "PUT"), null);
}

function adminRequest(path, method = "GET", body = undefined) {
  if (method === "GET") {
    return safe(() => request(`${ADMIN_URL}${path}`), { success: false });
  }
  return safe(() => send(`${ADMIN_URL}${path}`, body, method), NETWORK_ERROR);
}

export async function adminGetOrders() {
  const data = await adminRequest("/orders");
  return data.success ? data.orders : [];
}

export function adminUpdateOrderStatus(id, status) {
  return adminRequest(`/orders/${id}/status`, "PATCH", { status });
}

export function adminSaveProduct(product) {
  return product.id
    ? adminRequest(`/products/${product.id}`, "PUT", product)
    : adminRequest("/products", "POST", product);
}

export function adminDeleteProduct(id) {
  return adminRequest(`/products/${id}`, "DELETE", {});
}

export async function adminGetStats() {
  const data = await adminRequest("/statistics");
  return data.success ? data.stats : null;
}

export async function adminGetUsers() {
  const data = await adminRequest("/users");
  return data.success ? data.users : [];
}

export function adminUpdateUserRole(id, role) {
  return adminRequest(`/users/${id}/role`, "PATCH", { role });
}

export function adminDeleteUser(id) {
  return adminRequest(`/users/${id}`, "DELETE", {});
}

export async function adminGetCategoriesTree() {
  const data = await adminRequest("/categories");
  return data.success ? data.categories : [];
}

export function adminSaveCategory(category) {
  return category.id
    ? adminRequest(`/categories/${category.id}`, "PUT", category)
    : adminRequest("/categories", "POST", category);
}

export function adminDeleteCategory(id) {
  return adminRequest(`/categories/${id}`, "DELETE", {});
}

export function submitFeedback(payload) {
  return safe(() => send(FEEDBACK_URL, payload, "POST"), NETWORK_ERROR);
}

export async function adminGetFeedback() {
  const data = await adminRequest("/feedback");
  return data.success ? data.feedback : [];
}

export function adminDeleteFeedback(id) {
  return adminRequest(`/feedback/${id}`, "DELETE", {});
}
