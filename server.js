import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  claimAdminPassword,
  createSession,
  db,
  deleteSession,
  getAdminAuthStatus,
  getAllCategories,
  getAllSettings,
  getCategoryBreadcrumbs,
  getCategoryTree,
  getDescendantCategoryIds,
  getSetting,
  initSchema,
  isValidSession,
  setSetting,
  slugify,
  verifyAdminLogin,
} from "./server/db.js";
import { seedIfEmpty } from "./server/seed.js";
import {
  buildRobotsTxt,
  buildSitemapXml,
  buildTorobResponse,
  injectSsrSeo,
  resolveBaseUrl,
} from "./server/seo.js";

// Initialize and seed embedded Node.js SQLite database
initSchema();
seedIfEmpty();

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const PRODUCT_SELECT = `
  SELECT p.*,
    b.name AS brand_name, b.slug AS brand_slug,
    c.name AS category_name, c.slug AS category_slug
  FROM products p
  LEFT JOIN brands b ON b.id = p.brand_id
  LEFT JOIN categories c ON c.id = p.category_id
`;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, status, body, contentType, extraHeaders = {}) {
  res.writeHead(status, { "Content-Type": contentType, ...extraHeaders });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (total === 0) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return reject(new Error("INVALID_JSON"));
        }
        resolve(parsed);
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return undefined;
  return auth.slice(7).trim() || undefined;
}

function requireAdmin(req, res) {
  if (!isValidSession(getBearerToken(req))) {
    sendJson(res, 401, { error: "لطفاً ابتدا وارد پنل مدیریت شوید." });
    return false;
  }
  return true;
}

function getRequestOrigin(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || `localhost:${PORT}`).split(",")[0].trim();
  return `${proto === "https" ? "https" : "http"}://${host}`;
}

function isSafeImageUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

function hydrateProduct(row, includeBreadcrumbs = false) {
  const stock = Number(row.stock || 0);
  const base = {
    id: Number(row.id),
    page_unique: String(row.page_unique),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    brand_id: row.brand_id ? Number(row.brand_id) : null,
    brand_name: String(row.brand_name || ""),
    brand_slug: String(row.brand_slug || ""),
    category_id: row.category_id ? Number(row.category_id) : null,
    category_name: String(row.category_name || ""),
    category_slug: String(row.category_slug || ""),
    current_price: Number(row.current_price),
    old_price: row.old_price ? Number(row.old_price) : null,
    stock,
    availability: stock > 0 && row.availability === "instock" ? "instock" : "outofstock",
    image_url: String(row.image_url || ""),
    gallery: parseJsonSafe(row.gallery_json, []),
    colors: parseJsonSafe(row.colors_json, []),
    specs: parseJsonSafe(row.specs_json, {}),
    guarantee: String(row.guarantee || ""),
    short_desc: String(row.short_desc || ""),
    description: String(row.description || ""),
    rating: Number(row.rating || 0),
    review_count: Number(row.review_count || 0),
    is_featured: Number(row.is_featured || 0),
    is_special_offer: Number(row.is_special_offer || 0),
    date_added: String(row.date_added || ""),
    date_updated: String(row.date_updated || ""),
  };
  if (includeBreadcrumbs) {
    base.breadcrumbs = getCategoryBreadcrumbs(base.category_id);
  }
  return base;
}

function serveStaticFile(res, reqPath) {
  const safeRel = reqPath.replace(/^\/+/, "");
  const resolved = path.resolve(PUBLIC_DIR, safeRel);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) return false;
  if (!fs.existsSync(resolved)) return false;
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) return false;
  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const cacheControl =
    ext === ".woff2" || ext === ".jpg" || ext === ".png" || ext === ".svg"
      ? "public, max-age=86400"
      : "no-cache";
  res.writeHead(200, { "Content-Type": contentType, "Cache-Control": cacheControl });
  fs.createReadStream(resolved).pipe(res);
  return true;
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = (req.method || "GET").toUpperCase();
  const baseUrl = resolveBaseUrl(getRequestOrigin(req));

  // Public SEO & Torob feeds
  if (pathname === "/sitemap.xml" && method === "GET") {
    sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8");
    return true;
  }

  if (pathname === "/robots.txt" && method === "GET") {
    sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8");
    return true;
  }

  if (
    (pathname === "/api/torob/products" ||
      pathname === "/torob/products" ||
      pathname === "/torob/v3/products") &&
    (method === "GET" || method === "POST")
  ) {
    let body = {};
    if (method === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "Invalid JSON body" });
        return true;
      }
    }
    const page = Number(body.page || url.searchParams.get("page") || 1);
    const sort = String(body.sort || url.searchParams.get("sort") || "date_updated_desc");
    const limit = Number(body.limit || url.searchParams.get("limit") || 100);
    const pq = url.searchParams.get("page_unique");
    const pageUniques = Array.isArray(body.page_unique) ? body.page_unique.map(String) : pq ? [pq] : undefined;
    const pu = url.searchParams.get("page_url");
    const pageUrls = Array.isArray(body.page_url) ? body.page_url.map(String) : pu ? [pu] : undefined;
    sendJson(res, 200, buildTorobResponse({ baseUrl, page, limit, sort, pageUniques, pageUrls }));
    return true;
  }

  if (!pathname.startsWith("/api/")) return false;

  if (pathname === "/api/store/bootstrap" && method === "GET") {
    const categoriesFlat = getAllCategories();
    const categoryTree = getCategoryTree();
    const brands = db
      .prepare(
        `SELECT b.*, (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.id) AS product_count
         FROM brands b ORDER BY b.id ASC`
      )
      .all();
    const featured = db
      .prepare(`${PRODUCT_SELECT} WHERE p.is_featured = 1 ORDER BY p.date_updated DESC LIMIT 8`)
      .all()
      .map((r) => hydrateProduct(r));
    const specialOffers = db
      .prepare(
        `${PRODUCT_SELECT} WHERE p.is_special_offer = 1 OR (p.old_price IS NOT NULL AND p.old_price > p.current_price) ORDER BY p.date_updated DESC LIMIT 10`
      )
      .all()
      .map((r) => hydrateProduct(r));
    const newest = db
      .prepare(`${PRODUCT_SELECT} ORDER BY p.date_added DESC LIMIT 8`)
      .all()
      .map((r) => hydrateProduct(r));
    sendJson(res, 200, { categoriesFlat, categoryTree, brands, featured, specialOffers, newest, settings: getAllSettings() });
    return true;
  }

  if (pathname === "/api/categories" && method === "GET") {
    sendJson(res, 200, { flat: getAllCategories(), tree: getCategoryTree() });
    return true;
  }

  if (pathname === "/api/brands" && method === "GET") {
    const brands = db
      .prepare(
        `SELECT b.*, (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.id) AS product_count
         FROM brands b ORDER BY b.id ASC`
      )
      .all();
    sendJson(res, 200, { brands });
    return true;
  }

  if (pathname === "/api/products" && method === "GET") {
    const q = (url.searchParams.get("q") || "").trim();
    const categorySlug = (url.searchParams.get("category") || "").trim();
    const brandSlug = (url.searchParams.get("brand") || "").trim();
    const inStock = url.searchParams.get("inStock") === "1";
    const special = url.searchParams.get("special") === "1";
    const sort = url.searchParams.get("sort") || "newest";
    const page = Math.max(Number(url.searchParams.get("page") || 1), 1);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 24), 1), 100);

    const conditions = [];
    const params = [];
    let activeCategory = null;
    let breadcrumbs = [];

    if (categorySlug) {
      const cat = db.prepare(`SELECT id, name, slug, description FROM categories WHERE slug = ?`).get(categorySlug);
      if (cat) {
        activeCategory = cat;
        breadcrumbs = getCategoryBreadcrumbs(cat.id);
        const ids = getDescendantCategoryIds(cat.id);
        conditions.push(`p.category_id IN (${ids.map(() => "?").join(",")})`);
        params.push(...ids);
      } else {
        conditions.push("1 = 0");
      }
    }

    if (brandSlug) {
      conditions.push("b.slug = ?");
      params.push(brandSlug);
    }

    if (q) {
      const like = `%${q}%`;
      conditions.push("(p.title LIKE ? OR p.subtitle LIKE ? OR p.short_desc LIKE ? OR p.page_unique LIKE ? OR b.name LIKE ? OR b.name_en LIKE ? OR c.name LIKE ?)");
      params.push(like, like, like, like, like, like, like);
    }

    if (inStock) conditions.push("p.stock > 0 AND p.availability = 'instock'");
    if (special) conditions.push("(p.is_special_offer = 1 OR (p.old_price IS NOT NULL AND p.old_price > p.current_price))");

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    let orderBy = "ORDER BY p.date_updated DESC, p.id DESC";
    if (sort === "price_asc") orderBy = "ORDER BY p.current_price ASC";
    else if (sort === "price_desc") orderBy = "ORDER BY p.current_price DESC";
    else if (sort === "popular") orderBy = "ORDER BY p.rating DESC, p.review_count DESC";
    else if (sort === "discount") {
      orderBy = "ORDER BY CASE WHEN p.old_price IS NOT NULL AND p.old_price > p.current_price THEN (p.old_price - p.current_price) * 1.0 / p.old_price ELSE 0 END DESC";
    }

    const total = Number(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM products p
           LEFT JOIN brands b ON b.id = p.brand_id
           LEFT JOIN categories c ON c.id = p.category_id
           ${whereClause}`
        )
        .get(...params).cnt || 0
    );
    const offset = (page - 1) * limit;
    const rows = db.prepare(`${PRODUCT_SELECT} ${whereClause} ${orderBy} LIMIT ? OFFSET ?`).all(...params, limit, offset);
    sendJson(res, 200, {
      products: rows.map((r) => hydrateProduct(r)),
      total,
      page,
      limit,
      maxPages: Math.max(Math.ceil(total / limit), 1),
      activeCategory,
      breadcrumbs,
    });
    return true;
  }

  const productReviewMatch = pathname.match(/^\/api\/products\/([^/]+)\/reviews$/);
  if (productReviewMatch && method === "POST") {
    const slug = decodeURIComponent(productReviewMatch[1]);
    const prod = db.prepare(`SELECT id FROM products WHERE slug = ?`).get(slug);
    if (!prod) {
      sendJson(res, 404, { error: "محصول مورد نظر یافت نشد." });
      return true;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "درخواست نامعتبر است." });
      return true;
    }
    const authorName = String(body.author_name || "").trim().slice(0, 80);
    const comment = String(body.comment || "").trim().slice(0, 1000);
    const rating = Math.round(Number(body.rating || 5));
    if (!authorName || !comment || rating < 1 || rating > 5) {
      sendJson(res, 400, { error: "لطفاً نام، امتیاز و متن دیدگاه را به‌درستی وارد کنید." });
      return true;
    }
    const now = new Date().toISOString();
    const resIns = db
      .prepare(`INSERT INTO reviews (product_id, author_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)`)
      .run(prod.id, authorName, rating, comment, now);
    const stats = db.prepare(`SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?`).get(prod.id);
    db.prepare(`UPDATE products SET rating = ?, review_count = ?, date_updated = ? WHERE id = ?`).run(
      Number((stats.avg_rating || 5).toFixed(1)),
      Number(stats.cnt || 1),
      now,
      prod.id
    );
    sendJson(res, 201, {
      review: { id: Number(resIns.lastInsertRowid), product_id: prod.id, author_name: authorName, rating, comment, created_at: now },
    });
    return true;
  }

  const productDetailMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (productDetailMatch && method === "GET") {
    const slug = decodeURIComponent(productDetailMatch[1]);
    const row = db.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).get(slug);
    if (!row) {
      sendJson(res, 404, { error: "محصول یافت نشد." });
      return true;
    }
    const product = hydrateProduct(row, true);
    const reviews = db.prepare(`SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC`).all(product.id);
    const related = db
      .prepare(`${PRODUCT_SELECT} WHERE p.id != ? AND (p.category_id = ? OR p.brand_id = ?) ORDER BY p.rating DESC LIMIT 4`)
      .all(product.id, product.category_id ?? -1, product.brand_id ?? -1)
      .map((r) => hydrateProduct(r));
    sendJson(res, 200, { product, reviews, related });
    return true;
  }

  if (pathname === "/api/orders" && method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "اطلاعات سفارش نامعتبر است." });
      return true;
    }
    const customerName = String(body.customer_name || "").trim().slice(0, 120);
    const phone = String(body.phone || "").trim().slice(0, 20);
    const province = String(body.province || "").trim().slice(0, 60);
    const city = String(body.city || "").trim().slice(0, 60);
    const address = String(body.address || "").trim().slice(0, 500);
    const postalCode = String(body.postal_code || "").trim().slice(0, 20);
    const notes = String(body.notes || "").trim().slice(0, 400);
    const paymentMethod = ["cod", "card", "gateway"].includes(String(body.payment_method)) ? String(body.payment_method) : "cod";
    const items = Array.isArray(body.items) ? body.items : [];
    if (!customerName || !phone || !province || !city || !address || items.length === 0) {
      sendJson(res, 400, { error: "لطفاً تمام فیلدهای ضروری و حداقل یک کالا را وارد کنید." });
      return true;
    }

    let subtotal = 0;
    const validatedItems = [];
    for (const raw of items) {
      if (!raw || typeof raw !== "object") continue;
      const pid = Number(raw.product_id);
      const qty = Math.max(1, Math.min(20, Math.floor(Number(raw.quantity || 1))));
      const color = String(raw.selected_color || "").trim().slice(0, 60);
      const prod = db.prepare(`SELECT id, title, image_url, current_price, stock, availability FROM products WHERE id = ?`).get(pid);
      if (!prod) {
        sendJson(res, 400, { error: "یکی از کالاهای سبد خرید در فروشگاه موجود نیست." });
        return true;
      }
      if (prod.stock < qty || prod.availability !== "instock") {
        sendJson(res, 400, { error: `موجودی کالای «${prod.title}» کافی نیست.` });
        return true;
      }
      subtotal += prod.current_price * qty;
      validatedItems.push({ product_id: prod.id, title: prod.title, image_url: prod.image_url, unit_price: prod.current_price, quantity: qty, selected_color: color });
    }

    const freeThreshold = Number(getSetting("free_shipping_threshold", "15000000"));
    const flatShipping = Number(getSetting("flat_shipping_cost", "180000"));
    const shippingCost = subtotal >= freeThreshold ? 0 : flatShipping;
    const totalAmount = subtotal + shippingCost;
    const orderCode = `DK-${crypto.randomInt(100000, 999999)}`;
    const now = new Date().toISOString();

    db.exec("BEGIN TRANSACTION;");
    try {
      const orderRes = db
        .prepare(
          `INSERT INTO orders (order_code, customer_name, phone, province, city, address, postal_code, payment_method, notes, subtotal, shipping_cost, total_amount, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
        )
        .run(orderCode, customerName, phone, province, city, address, postalCode, paymentMethod, notes, subtotal, shippingCost, totalAmount, now);
      const orderId = Number(orderRes.lastInsertRowid);
      const itemInsert = db.prepare(
        `INSERT INTO order_items (order_id, product_id, product_title, product_image, selected_color, unit_price, quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const stockUpdate = db.prepare(
        `UPDATE products SET stock = stock - ?, availability = CASE WHEN stock - ? <= 0 THEN 'outofstock' ELSE 'instock' END, date_updated = ? WHERE id = ?`
      );
      for (const vi of validatedItems) {
        itemInsert.run(orderId, vi.product_id, vi.title, vi.image_url, vi.selected_color, vi.unit_price, vi.quantity);
        stockUpdate.run(vi.quantity, vi.quantity, now, vi.product_id);
      }
      db.exec("COMMIT;");
      sendJson(res, 201, { order: { id: orderId, order_code: orderCode, phone, subtotal, shipping_cost: shippingCost, total_amount: totalAmount, status: "pending", created_at: now, items: validatedItems } });
    } catch {
      db.exec("ROLLBACK;");
      sendJson(res, 500, { error: "خطا در ثبت سفارش." });
    }
    return true;
  }

  if (pathname === "/api/orders/track" && method === "GET") {
    const code = (url.searchParams.get("code") || "").trim().toUpperCase();
    const phone = (url.searchParams.get("phone") || "").trim();
    if (!code || !phone) {
      sendJson(res, 400, { error: "کد سفارش و شماره موبایل را وارد کنید." });
      return true;
    }
    const order = db.prepare(`SELECT * FROM orders WHERE UPPER(order_code) = ? AND phone = ?`).get(code, phone);
    if (!order) {
      sendJson(res, 404, { error: "سفارشی با این مشخصات یافت نشد." });
      return true;
    }
    const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(order.id);
    sendJson(res, 200, { order: { ...order, items } });
    return true;
  }

  // Admin Auth
  if (pathname === "/api/admin/auth/status" && method === "GET") {
    sendJson(res, 200, { ...getAdminAuthStatus(), loggedIn: isValidSession(getBearerToken(req)) });
    return true;
  }

  if (pathname === "/api/admin/auth/claim" && method === "POST") {
    if (getAdminAuthStatus().configured) {
      sendJson(res, 403, { error: "رمز عبور مدیریت قبلاً تنظیم شده است." });
      return true;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "درخواست نامعتبر است." });
      return true;
    }
    const password = String(body.password || "");
    if (password.length < 6) {
      sendJson(res, 400, { error: "رمز عبور باید حداقل ۶ کاراکتر باشد." });
      return true;
    }
    if (!claimAdminPassword(password)) {
      sendJson(res, 403, { error: "رمز عبور قبلاً ثبت شده است." });
      return true;
    }
    sendJson(res, 201, { token: createSession() });
    return true;
  }

  if (pathname === "/api/admin/auth/login" && method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "درخواست نامعتبر است." });
      return true;
    }
    if (!verifyAdminLogin(String(body.password || ""))) {
      sendJson(res, 401, { error: "رمز عبور اشتباه است." });
      return true;
    }
    sendJson(res, 200, { token: createSession() });
    return true;
  }

  if (pathname === "/api/admin/auth/logout" && method === "POST") {
    const token = getBearerToken(req);
    if (token) deleteSession(token);
    sendJson(res, 200, { ok: true });
    return true;
  }

  // Protected Admin Endpoints
  if (pathname.startsWith("/api/admin/")) {
    if (!requireAdmin(req, res)) return true;

    if (pathname === "/api/admin/overview" && method === "GET") {
      const productCount = Number(db.prepare(`SELECT COUNT(*) AS c FROM products`).get().c);
      const inStockCount = Number(db.prepare(`SELECT COUNT(*) AS c FROM products WHERE stock > 0 AND availability = 'instock'`).get().c);
      const categoryCount = Number(db.prepare(`SELECT COUNT(*) AS c FROM categories`).get().c);
      const orderCount = Number(db.prepare(`SELECT COUNT(*) AS c FROM orders`).get().c);
      sendJson(res, 200, {
        stats: { productCount, inStockCount, categoryCount, orderCount },
        torobEndpoint: `${baseUrl}/api/torob/products`,
        sitemapUrl: `${baseUrl}/sitemap.xml`,
        robotsUrl: `${baseUrl}/robots.txt`,
        torobSample: buildTorobResponse({ baseUrl, page: 1, limit: 5 }),
        settings: getAllSettings(),
        categoriesFlat: getAllCategories(),
        brands: db.prepare(`SELECT * FROM brands ORDER BY id ASC`).all(),
      });
      return true;
    }

    if (pathname === "/api/admin/products" && method === "POST") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "داده نامعتبر است." });
        return true;
      }
      const title = String(body.title || "").trim();
      const currentPrice = Math.max(0, Math.floor(Number(body.current_price || 0)));
      const oldPriceRaw = body.old_price ? Math.floor(Number(body.old_price)) : null;
      const oldPrice = oldPriceRaw && oldPriceRaw > currentPrice ? oldPriceRaw : null;
      const stock = Math.max(0, Math.floor(Number(body.stock ?? 5)));
      const imageUrl = String(body.image_url || "/assets/appliances/cookware.svg").trim();
      if (!title || currentPrice <= 0 || !isSafeImageUrl(imageUrl)) {
        sendJson(res, 400, { error: "عنوان، قیمت معتبر و آدرس تصویر صحیح ضروری است." });
        return true;
      }
      const sku = String(body.page_unique || `DK-${crypto.randomInt(2000, 99999)}`).trim();
      const slugBase = slugify(String(body.slug || title)) || `product-${Date.now()}`;
      const slug = `${slugBase}-${crypto.randomInt(100, 999)}`;
      const now = new Date().toISOString();
      const resIns = db
        .prepare(
          `INSERT INTO products (
            page_unique, slug, title, subtitle, brand_id, category_id,
            current_price, old_price, stock, availability, image_url, gallery_json,
            colors_json, specs_json, guarantee, short_desc, description,
            rating, review_count, is_featured, is_special_offer, date_added, date_updated
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.7, 0, ?, ?, ?, ?)`
        )
        .run(
          sku, slug, title, String(body.subtitle || "").trim(),
          body.brand_id ? Number(body.brand_id) : null,
          body.category_id ? Number(body.category_id) : null,
          currentPrice, oldPrice, stock, stock > 0 ? "instock" : "outofstock",
          imageUrl, JSON.stringify([imageUrl]), "[]", "{}",
          String(body.guarantee || "۱۸ ماه گارانتی شرکتی").trim(),
          String(body.short_desc || "").trim(),
          String(body.description || body.short_desc || "").trim(),
          body.is_featured ? 1 : 0, body.is_special_offer ? 1 : 0, now, now
        );
      sendJson(res, 201, { id: Number(resIns.lastInsertRowid), slug });
      return true;
    }

    const adminProdMatch = pathname.match(/^\/api\/admin\/products\/(\d+)$/);
    if (adminProdMatch && method === "PUT") {
      const id = Number(adminProdMatch[1]);
      const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id);
      if (!existing) {
        sendJson(res, 404, { error: "محصول یافت نشد." });
        return true;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "داده نامعتبر است." });
        return true;
      }
      const stock = Math.max(0, Math.floor(Number(body.stock ?? existing.stock)));
      const price = Math.max(0, Math.floor(Number(body.current_price ?? existing.current_price)));
      db.prepare(
        `UPDATE products SET stock = ?, current_price = ?, availability = ?, date_updated = ? WHERE id = ?`
      ).run(stock, price, stock > 0 ? "instock" : "outofstock", new Date().toISOString(), id);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (adminProdMatch && method === "DELETE") {
      db.prepare(`DELETE FROM products WHERE id = ?`).run(Number(adminProdMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === "/api/admin/categories" && method === "POST") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "داده نامعتبر است." });
        return true;
      }
      const name = String(body.name || "").trim();
      if (!name) {
        sendJson(res, 400, { error: "نام دسته‌بندی ضروری است." });
        return true;
      }
      const slugBase = slugify(String(body.slug || name)) || `cat-${Date.now()}`;
      const slug = db.prepare(`SELECT id FROM categories WHERE slug = ?`).get(slugBase)
        ? `${slugBase}-${crypto.randomInt(10, 999)}`
        : slugBase;
      const resIns = db
        .prepare(
          `INSERT INTO categories (name, slug, parent_id, description, icon_key, image_url, sort_order, is_featured)
           VALUES (?, ?, ?, ?, 'grid', '/assets/appliances/cookware.svg', 0, 0)`
        )
        .run(name, slug, body.parent_id ? Number(body.parent_id) : null, String(body.description || "").trim());
      sendJson(res, 201, { id: Number(resIns.lastInsertRowid), slug });
      return true;
    }

    const adminCatMatch = pathname.match(/^\/api\/admin\/categories\/(\d+)$/);
    if (adminCatMatch && method === "DELETE") {
      db.prepare(`DELETE FROM categories WHERE id = ?`).run(Number(adminCatMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === "/api/admin/orders" && method === "GET") {
      const orders = db.prepare(`SELECT * FROM orders ORDER BY id DESC LIMIT 100`).all();
      const itemsStmt = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`);
      sendJson(res, 200, { orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })) });
      return true;
    }

    const adminOrderStatusMatch = pathname.match(/^\/api\/admin\/orders\/(\d+)\/status$/);
    if (adminOrderStatusMatch && method === "PATCH") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "داده نامعتبر است." });
        return true;
      }
      const allowed = ["pending", "processing", "shipped", "delivered", "cancelled"];
      const status = String(body.status || "");
      if (!allowed.includes(status)) {
        sendJson(res, 400, { error: "وضعیت سفارش نامعتبر است." });
        return true;
      }
      db.prepare(`UPDATE orders SET status = ? WHERE id = ?`).run(status, Number(adminOrderStatusMatch[1]));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === "/api/admin/settings" && method === "PUT") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "داده نامعتبر است." });
        return true;
      }
      const keys = ["store_name", "store_tagline", "store_phone", "store_mobile", "store_address", "working_hours", "free_shipping_threshold", "flat_shipping_cost"];
      for (const k of keys) {
        if (body[k] !== undefined) setSetting(k, String(body[k]).trim().slice(0, 300));
      }
      sendJson(res, 200, { settings: getAllSettings() });
      return true;
    }
  }

  sendJson(res, 404, { error: "مسیر API یافت نشد." });
  return true;
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", getRequestOrigin(req));
  const pathname = reqUrl.pathname;

  try {
    if (await handleApi(req, res, reqUrl)) return;
  } catch (err) {
    console.error("API error:", err);
    if (!res.headersSent) sendJson(res, 500, { error: "خطای داخلی سرور" });
    return;
  }

  // Hidden dedicated admin route (NOT linked anywhere on storefront!)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const adminHtmlPath = path.join(PUBLIC_DIR, "admin.html");
    if (fs.existsSync(adminHtmlPath)) {
      sendText(res, 200, fs.readFileSync(adminHtmlPath, "utf8"), "text/html; charset=utf-8", {
        "X-Robots-Tag": "noindex, nofollow",
      });
      return;
    }
  }

  // Serve static files from /public (fonts, images, SVGs, CSS, JS)
  if (pathname !== "/" && path.extname(pathname)) {
    if (serveStaticFile(res, pathname)) return;
    sendText(res, 404, "Not found", "text/plain; charset=utf-8");
    return;
  }

  // Storefront HTML with dynamic SSR SEO + Schema.org JSON-LD injection
  const indexHtmlPath = path.join(PUBLIC_DIR, "index.html");
  const baseUrl = resolveBaseUrl(getRequestOrigin(req));
  const html = injectSsrSeo(fs.readFileSync(indexHtmlPath, "utf8"), pathname, baseUrl);
  sendText(res, 200, html, "text/html; charset=utf-8");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`DominoKala pure zero-dependency Node.js + SQLite server running on http://localhost:${PORT}`);
});
