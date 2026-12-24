import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, "store.db");
export const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA foreign_keys = ON;");
db.exec("PRAGMA journal_mode = WAL;");

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      description TEXT DEFAULT '',
      icon_key TEXT DEFAULT 'grid',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      is_featured INTEGER DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);

    CREATE TABLE IF NOT EXISTS brands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      country TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_unique TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      brand_id INTEGER REFERENCES brands(id) ON DELETE SET NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      current_price INTEGER NOT NULL,
      old_price INTEGER,
      stock INTEGER NOT NULL DEFAULT 10,
      availability TEXT NOT NULL DEFAULT 'instock',
      image_url TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      specs_json TEXT NOT NULL DEFAULT '{}',
      guarantee TEXT DEFAULT '۱۸ ماه گارانتی شرکتی',
      short_desc TEXT DEFAULT '',
      description TEXT DEFAULT '',
      rating REAL DEFAULT 4.6,
      review_count INTEGER DEFAULT 0,
      is_featured INTEGER DEFAULT 0,
      is_special_offer INTEGER DEFAULT 0,
      date_added TEXT NOT NULL,
      date_updated TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand_id);
    CREATE INDEX IF NOT EXISTS idx_products_updated ON products(date_updated);

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      postal_code TEXT DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'cod',
      notes TEXT DEFAULT '',
      subtotal INTEGER NOT NULL,
      shipping_cost INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_title TEXT NOT NULL,
      product_image TEXT DEFAULT '',
      selected_color TEXT DEFAULT '',
      unit_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);
}

export function getAllCategories() {
  return db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
       FROM categories c
       ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all();
}

export function buildCategoryTree(rows) {
  const byId = new Map();
  for (const r of rows) {
    byId.set(r.id, { ...r, children: [], total_product_count: Number(r.product_count || 0) });
  }
  const roots = [];
  for (const node of byId.values()) {
    if (node.parent_id !== null && byId.has(node.parent_id)) {
      byId.get(node.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  }
  const computeTotal = (node) => {
    let sum = Number(node.product_count || 0);
    for (const child of node.children) {
      sum += computeTotal(child);
    }
    node.total_product_count = sum;
    return sum;
  };
  for (const root of roots) computeTotal(root);
  return roots;
}

export function getCategoryTree() {
  return buildCategoryTree(getAllCategories());
}

export function getDescendantCategoryIds(rootId) {
  const rows = db.prepare(`SELECT id, parent_id FROM categories`).all();
  const childrenMap = new Map();
  for (const row of rows) {
    if (row.parent_id !== null) {
      const list = childrenMap.get(row.parent_id) || [];
      list.push(row.id);
      childrenMap.set(row.parent_id, list);
    }
  }
  const result = [];
  const stack = [rootId];
  const visited = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (visited.has(current)) continue;
    visited.add(current);
    result.push(current);
    for (const childId of childrenMap.get(current) || []) {
      stack.push(childId);
    }
  }
  return result;
}

export function getCategoryBreadcrumbs(categoryId) {
  if (!categoryId) return [];
  const stmt = db.prepare(`SELECT id, name, slug, parent_id FROM categories WHERE id = ?`);
  const chain = [];
  let currentId = categoryId;
  const seen = new Set();
  while (currentId !== null && !seen.has(currentId)) {
    seen.add(currentId);
    const row = stmt.get(currentId);
    if (!row) break;
    chain.push({ id: row.id, name: row.name, slug: row.slug });
    currentId = row.parent_id;
  }
  return chain.reverse();
}

export function getSetting(key, fallback = "") {
  const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
  return row ? row.value : fallback;
}

export function getAllSettings() {
  const rows = db.prepare(`SELECT key, value FROM settings`).all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function setSetting(key, value) {
  db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, String(value));
}

// Built-in scrypt hashing (zero npm packages)
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored || "").split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function verifyEnvPasscode(password, envPasscode) {
  const a = Buffer.from(String(password), "utf8");
  const b = Buffer.from(String(envPasscode), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getAdminAuthStatus() {
  const envPass = (process.env.ADMIN_PASSCODE || "").trim();
  if (envPass.length > 0) return { configured: true, source: "env" };
  const row = db.prepare(`SELECT id FROM admin_auth WHERE id = 1`).get();
  if (row) return { configured: true, source: "db" };
  return { configured: false, source: "none" };
}

export function claimAdminPassword(password) {
  const status = getAdminAuthStatus();
  if (status.configured) return false;
  const hash = hashPassword(password);
  const now = new Date().toISOString();
  const res = db
    .prepare(`INSERT OR IGNORE INTO admin_auth (id, password_hash, created_at) VALUES (1, ?, ?)`)
    .run(hash, now);
  return Number(res.changes) > 0;
}

export function verifyAdminLogin(password) {
  const envPass = (process.env.ADMIN_PASSCODE || "").trim();
  if (envPass.length > 0) return verifyEnvPasscode(password, envPass);
  const row = db.prepare(`SELECT password_hash FROM admin_auth WHERE id = 1`).get();
  if (!row) return false;
  return verifyPassword(password, row.password_hash);
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

export function createSession() {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(now);
  db.prepare(`INSERT INTO sessions (token, created_at, expires_at) VALUES (?, ?, ?)`).run(
    token,
    now,
    now + SESSION_TTL_MS
  );
  return token;
}

export function isValidSession(token) {
  if (!token) return false;
  const now = Date.now();
  const row = db.prepare(`SELECT expires_at FROM sessions WHERE token = ?`).get(token);
  if (!row) return false;
  if (row.expires_at < now) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    return false;
  }
  return true;
}

export function deleteSession(token) {
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

export function slugify(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[\u200c\s]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
