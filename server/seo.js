import { db, getAllCategories, getAllSettings, getCategoryBreadcrumbs } from "./db.js";

export function resolveBaseUrl(reqOrigin) {
  const envUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
  if (envUrl && /^https?:\/\//.test(envUrl)) return envUrl;
  if (reqOrigin && /^https?:\/\//.test(reqOrigin)) return reqOrigin.replace(/\/$/, "");
  return "http://localhost:3000";
}

function toAbsoluteUrl(baseUrl, maybeRelative) {
  if (!maybeRelative) return "";
  if (/^https?:\/\//.test(maybeRelative)) return maybeRelative;
  return `${baseUrl}${maybeRelative.startsWith("/") ? "" : "/"}${maybeRelative}`;
}

export function mapProductRowToTorob(row, baseUrl) {
  let gallery = [];
  try {
    const parsed = JSON.parse(String(row.gallery_json || "[]"));
    if (Array.isArray(parsed)) gallery = parsed.filter((x) => typeof x === "string");
  } catch {
    gallery = [];
  }
  const mainImg = toAbsoluteUrl(baseUrl, String(row.image_url || ""));
  const allImgs = [mainImg, ...gallery.map((g) => toAbsoluteUrl(baseUrl, g))].filter(
    (v, i, arr) => v && arr.indexOf(v) === i
  );
  let specs = {};
  try {
    const parsed = JSON.parse(String(row.specs_json || "{}"));
    if (parsed && typeof parsed === "object") specs = parsed;
  } catch {
    specs = {};
  }
  const currentPrice = Number(row.current_price || 0);
  const oldPrice = row.old_price ? Number(row.old_price) : undefined;
  const stock = Number(row.stock || 0);

  const item = {
    title: String(row.title || ""),
    subtitle: String(row.subtitle || ""),
    page_unique: String(row.page_unique || row.id),
    current_price: currentPrice,
    availability: stock > 0 && row.availability === "instock" ? "instock" : "outofstock",
    category_name: String(row.category_name || "لوازم خانگی"),
    image_link: mainImg,
    image_links: allImgs,
    page_url: `${baseUrl}/product/${encodeURIComponent(String(row.slug || ""))}`,
    short_desc: String(row.short_desc || ""),
    guarantee: String(row.guarantee || ""),
    spec: specs,
    registry: "گارانتی اصالت و سلامت فیزیکی کالا",
    date_added: String(row.date_added || ""),
    date_updated: String(row.date_updated || ""),
  };
  if (oldPrice && oldPrice > currentPrice) item.old_price = oldPrice;
  return item;
}

export function buildTorobResponse({ baseUrl, page = 1, limit = 100, sort = "date_updated_desc", pageUniques, pageUrls }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;
  const baseSelect = `
    SELECT p.*, c.name AS category_name, b.name AS brand_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
  `;

  if (pageUniques && pageUniques.length > 0) {
    const placeholders = pageUniques.map(() => "?").join(",");
    const rows = db.prepare(`${baseSelect} WHERE p.page_unique IN (${placeholders})`).all(...pageUniques);
    const items = rows.map((r) => mapProductRowToTorob(r, baseUrl));
    return { count: items.length, max_pages: 1, products: items };
  }

  if (pageUrls && pageUrls.length > 0) {
    const slugs = pageUrls
      .map((u) => {
        try {
          const parsed = new URL(u, baseUrl);
          const m = parsed.pathname.match(/\/product\/([^/]+)/);
          return m ? decodeURIComponent(m[1]) : "";
        } catch {
          return "";
        }
      })
      .filter(Boolean);
    if (slugs.length === 0) return { count: 0, max_pages: 0, products: [] };
    const placeholders = slugs.map(() => "?").join(",");
    const rows = db.prepare(`${baseSelect} WHERE p.slug IN (${placeholders})`).all(...slugs);
    const items = rows.map((r) => mapProductRowToTorob(r, baseUrl));
    return { count: items.length, max_pages: 1, products: items };
  }

  let orderBy = "ORDER BY p.date_updated DESC, p.id DESC";
  if (sort === "date_added_desc") orderBy = "ORDER BY p.date_added DESC, p.id DESC";
  else if (sort === "price_asc") orderBy = "ORDER BY p.current_price ASC";

  const total = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM products`).get().cnt || 0);
  const rows = db.prepare(`${baseSelect} ${orderBy} LIMIT ? OFFSET ?`).all(safeLimit, offset);
  return {
    count: total,
    max_pages: Math.max(Math.ceil(total / safeLimit), 1),
    products: rows.map((r) => mapProductRowToTorob(r, baseUrl)),
  };
}

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function escapeHtmlAttr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function buildSitemapXml(baseUrl) {
  const categories = getAllCategories();
  const products = db.prepare(`SELECT slug, date_updated FROM products ORDER BY date_updated DESC`).all();
  const today = new Date().toISOString().split("T")[0];
  const urls = [
    `<url><loc>${escapeXml(baseUrl)}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${escapeXml(baseUrl)}/products</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`,
  ];
  for (const cat of categories) {
    urls.push(`<url><loc>${escapeXml(baseUrl)}/category/${encodeURIComponent(cat.slug)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
  }
  for (const prod of products) {
    const mod = String(prod.date_updated || today).split("T")[0];
    urls.push(`<url><loc>${escapeXml(baseUrl)}/product/${encodeURIComponent(prod.slug)}</loc><lastmod>${mod}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
}

export function buildRobotsTxt(baseUrl) {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /checkout",
    "Disallow: /api/admin/",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
  ].join("\n");
}

function safeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function injectSsrSeo(html, pathname, baseUrl) {
  const settings = getAllSettings();
  const storeName = settings.store_name || "دومینو کالا";
  const canonicalUrl = `${baseUrl}${pathname === "/" ? "/" : pathname}`;
  let title = `${storeName} – فروشگاه تخصصی لوازم خانگی و آشپزخانه`;
  let description = "خرید اینترنتی انواع لوازم خانگی و آشپزخانه اصل شامل اسپرسوساز، سرخ‌کن بدون روغن، غذاساز، جاروبرقی، یخچال و لباسشویی با ضمانت اصالت و ارسال سریع.";
  const jsonLdBlocks = [];

  const productMatch = pathname.match(/^\/product\/([^/]+)$/);
  const categoryMatch = pathname.match(/^\/category\/([^/]+)$/);

  if (productMatch) {
    const slug = decodeURIComponent(productMatch[1]);
    const row = db
      .prepare(
        `SELECT p.*, b.name AS brand_name, c.name AS category_name
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.slug = ?`
      )
      .get(slug);
    if (row) {
      title = `${row.title} | ${storeName}`;
      description = String(row.short_desc || row.description || description).slice(0, 160);
      const breadcrumbs = getCategoryBreadcrumbs(row.category_id ? Number(row.category_id) : null);
      jsonLdBlocks.push({
        "@context": "https://schema.org",
        "@type": "Product",
        name: row.title,
        sku: row.page_unique,
        image: [toAbsoluteUrl(baseUrl, row.image_url)],
        description: row.short_desc || "",
        brand: { "@type": "Brand", name: row.brand_name || storeName },
        offers: {
          "@type": "Offer",
          url: canonicalUrl,
          priceCurrency: "IRT",
          price: String(row.current_price),
          availability: Number(row.stock) > 0 && row.availability === "instock" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        },
      });
      jsonLdBlocks.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: storeName, item: `${baseUrl}/` },
          ...breadcrumbs.map((b, idx) => ({ "@type": "ListItem", position: idx + 2, name: b.name, item: `${baseUrl}/category/${encodeURIComponent(b.slug)}` })),
          { "@type": "ListItem", position: breadcrumbs.length + 2, name: row.title, item: canonicalUrl },
        ],
      });
    }
  } else if (categoryMatch) {
    const slug = decodeURIComponent(categoryMatch[1]);
    const cat = db.prepare(`SELECT * FROM categories WHERE slug = ?`).get(slug);
    if (cat) {
      title = `خرید و قیمت ${cat.name} | ${storeName}`;
      description = cat.description || `بررسی مشخصات و خرید اینترنتی انواع ${cat.name} اصل با گارانتی معتبر از ${storeName}.`;
      const breadcrumbs = getCategoryBreadcrumbs(cat.id);
      jsonLdBlocks.push({ "@context": "https://schema.org", "@type": "CollectionPage", name: cat.name, description, url: canonicalUrl });
      jsonLdBlocks.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: storeName, item: `${baseUrl}/` },
          ...breadcrumbs.map((b, idx) => ({ "@type": "ListItem", position: idx + 2, name: b.name, item: `${baseUrl}/category/${encodeURIComponent(b.slug)}` })),
        ],
      });
    }
  } else {
    jsonLdBlocks.push({
      "@context": "https://schema.org",
      "@type": "Store",
      name: storeName,
      description,
      url: baseUrl,
      telephone: settings.store_phone || "",
      address: { "@type": "PostalAddress", streetAddress: settings.store_address || "", addressLocality: "تهران", addressCountry: "IR" },
    });
  }

  const tags = [
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    ...jsonLdBlocks.map((block) => `<script type="application/ld+json">${safeJsonLd(block)}</script>`),
  ].join("\n  ");

  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlAttr(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${escapeHtmlAttr(description)}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`)
    .replace("<!--SSR_SEO_TAGS-->", tags);
}
