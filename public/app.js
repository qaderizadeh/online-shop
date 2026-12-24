(() => {
  "use strict";

  const CART_KEY = "dominokala_cart_v1";
  const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

  const STATUS_LABELS = {
    pending: "در انتظار تایید",
    processing: "در حال آماده‌سازی",
    shipped: "تحویل به پست / پیک",
    delivered: "تحویل داده شد",
    cancelled: "لغو شده",
  };
  const PAYMENT_LABELS = {
    cod: "پرداخت در محل (ویژه تهران و کرج)",
    card: "کارت به کارت و ثبت رسید",
    gateway: "پرداخت اینترنتی (شاپرک)",
  };

  const HERO_SLIDES = [
    {
      kicker: "مجموعه جدید لوازم خانگی و آشپزخانه",
      title: "انتخاب مطمئن برای آشپزخانه مدرن شما",
      desc: "انواع اسپرسوساز، سرخ‌کن بدون روغن، همزن حرفه‌ای و لوازم برقی منزل با ضمانت اصالت کالا و قیمت به‌روز.",
      cta: "مشاهده محصولات",
      href: "/products",
      img: "/images/hero.jpg",
    },
    {
      kicker: "پیشنهادهای شگفت‌انگیز دومینو کالا",
      title: "اسپرسوساز و نوشیدنی‌ساز با تخفیف ویژه",
      desc: "تجربه طعم واقعی قهوه کافی‌شاپی در خانه با برندهای معتبر دلونگی و اسمگ با گارانتی شرکتی.",
      cta: "مشاهده نوشیدنی‌سازها",
      href: "/category/beverage-makers",
      img: "/images/espresso.jpg",
    },
    {
      kicker: "پخت سالم با ۹۰ درصد روغن کمتر",
      title: "سرخ‌کن‌های بدون روغن و آماده‌سازی غذا",
      desc: "مدل‌های تک‌سبد و دوسِبد فیلیپس و نینجا با ظرفیت بالا و ارسال سریع به سراسر ایران.",
      cta: "خرید سرخ‌کن بدون روغن",
      href: "/category/air-fryers",
      img: "/images/airfryer.jpg",
    },
  ];

  const state = {
    route: location.pathname + location.search,
    boot: null,
    heroIndex: 0,
    megaOpen: false,
    activeRootId: null,
    mobileMenuOpen: false,
    mobileFilterOpen: false,
    cartOpen: false,
    compareOpen: false,
    cart: loadCart(),
    compare: [],
    toast: "",
    // Catalog filters
    catalog: { products: [], total: 0, activeCategory: null, breadcrumbs: [], loading: false },
    brand: "",
    inStock: false,
    special: false,
    sort: "newest",
    expandedCats: new Set(),
    // PDP
    pdp: null,
    pdpImg: "",
    pdpColor: "",
    pdpQty: 1,
    pdpTab: "specs",
    pdpReviewMsg: "",
    // Checkout / Order Tracking
    confirmedOrder: null,
    trackedOrder: null,
    trackError: "",
  };

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch {}
  }

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    const s = String(u || "").trim();
    if (s.startsWith("/") && !s.startsWith("//")) return s;
    try {
      const p = new URL(s);
      if (p.protocol === "http:" || p.protocol === "https:") return s;
    } catch {}
    return "/assets/appliances/cookware.svg";
  }
  function fa(n) {
    return String(n ?? "").replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
  }
  function priceFa(n) {
    return fa(Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-US"));
  }
  function discPct(cur, old) {
    if (!old || old <= cur) return 0;
    return Math.round(((old - cur) / old) * 100);
  }
  function dateFa(iso) {
    try { return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); }
    catch { return ""; }
  }

  let toastTimer = null;
  function showToast(msg) {
    state.toast = msg;
    renderToast();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.toast = "";
      renderToast();
    }, 2400);
  }
  function renderToast() {
    let el = document.getElementById("toast-el");
    if (!state.toast) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.id = "toast-el";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = state.toast;
  }

  function logoSvg(size = 30) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#D92638"/>
      <rect x="14" y="14" width="36" height="36" rx="8" stroke="#FFFFFF" stroke-width="3.5"/>
      <line x1="14" y1="32" x2="50" y2="32" stroke="#FFFFFF" stroke-width="3"/>
      <circle cx="24" cy="23" r="3.5" fill="#FFFFFF"/>
      <circle cx="40" cy="41" r="3.5" fill="#FFFFFF"/>
    </svg>`;
  }

  function iconSearch() {
    return `<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>`;
  }

  function navigate(path, push = true) {
    if (push) history.pushState({}, "", path);
    state.route = path;
    state.megaOpen = false;
    state.mobileMenuOpen = false;
    state.mobileFilterOpen = false;
    state.confirmedOrder = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
    syncRouteData();
  }

  async function loadBootstrap() {
    const res = await fetch("/api/store/bootstrap");
    state.boot = await res.json();
    if (state.boot.categoryTree?.length && !state.activeRootId) {
      state.activeRootId = state.boot.categoryTree[0].id;
      state.expandedCats.add(state.boot.categoryTree[0].id);
    }
    syncRouteData();
  }

  async function syncRouteData() {
    const url = new URL(state.route, location.origin);
    const pathname = url.pathname;
    const baseName = state.boot?.settings?.store_name || "دومینو کالا";

    const catMatch = pathname.match(/^\/category\/([^/]+)$/);
    const prodMatch = pathname.match(/^\/product\/([^/]+)$/);

    if (prodMatch) {
      const slug = decodeURIComponent(prodMatch[1]);
      state.pdp = null;
      state.pdpTab = "specs";
      state.pdpQty = 1;
      state.pdpReviewMsg = "";
      render();
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = await res.json();
        state.pdp = data;
        state.pdpImg = data.product.image_url;
        state.pdpColor = data.product.colors?.[0]?.name || "";
        document.title = `${data.product.title} | ${baseName}`;
      } else {
        state.pdp = { notFound: true };
      }
      render();
      return;
    }

    if (pathname === "/products" || catMatch) {
      const catSlug = catMatch ? decodeURIComponent(catMatch[1]) : "";
      const q = url.searchParams.get("q") || "";
      if (url.searchParams.has("brand")) state.brand = url.searchParams.get("brand") || "";
      if (url.searchParams.get("special") === "1") state.special = true;

      state.catalog.loading = true;
      render();
      const params = new URLSearchParams();
      if (catSlug) params.set("category", catSlug);
      if (q) params.set("q", q);
      if (state.brand) params.set("brand", state.brand);
      if (state.inStock) params.set("inStock", "1");
      if (state.special) params.set("special", "1");
      params.set("sort", state.sort);
      params.set("limit", "48");
      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      state.catalog = { ...data, loading: false };
      if (data.activeCategory) {
        document.title = `خرید و قیمت ${data.activeCategory.name} | ${baseName}`;
      } else {
        document.title = `محصولات فروشگاه | ${baseName}`;
      }
      render();
      return;
    }

    if (pathname === "/checkout") document.title = `تکمیل خرید | ${baseName}`;
    else if (pathname === "/orders") document.title = `پیگیری سفارش | ${baseName}`;
    else document.title = `${baseName} – فروشگاه تخصصی لوازم خانگی و آشپزخانه`;

    render();
  }

  function addToCart(product, color, qty = 1) {
    if (!product || product.stock <= 0 || product.availability !== "instock") return;
    const selectedColor = color ?? product.colors?.[0]?.name ?? "";
    const existing = state.cart.find((i) => i.product_id === product.id && i.selected_color === selectedColor);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + qty);
    } else {
      state.cart.push({
        product_id: product.id,
        slug: product.slug,
        title: product.title,
        image_url: product.image_url,
        price: product.current_price,
        quantity: Math.min(product.stock, qty),
        selected_color: selectedColor,
        max_stock: product.stock,
      });
    }
    saveCart();
    state.cartOpen = true;
    showToast("کالا به سبد خرید اضافه شد.");
    render();
  }

  function toggleCompare(product) {
    const idx = state.compare.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
    } else if (state.compare.length >= 4) {
      showToast("حداکثر ۴ محصول قابل مقایسه است.");
      return;
    } else {
      state.compare.push(product);
      showToast("به لیست مقایسه اضافه شد.");
    }
    render();
  }

  function renderCategoryTreeHtml(nodes, activeSlug = "", depth = 0) {
    if (!nodes || !nodes.length) return "";
    return `<ul class="${depth === 0 ? "tree-list" : "tree-children"}">
      ${nodes
        .map((n) => {
          const hasKids = n.children && n.children.length > 0;
          const isActive = n.slug === activeSlug;
          const expanded = state.expandedCats.has(n.id) || isActive;
          return `<li>
            <div class="tree-row ${isActive ? "active" : ""}">
              <button class="tree-select" data-nav="/category/${encodeURIComponent(n.slug)}">
                <span>${esc(n.name)}</span>
                <span style="font-size:11px;color:#9ca3af">${fa(n.total_product_count || 0)}</span>
              </button>
              ${
                hasKids
                  ? `<button class="tree-toggle" data-toggle-cat="${n.id}" aria-label="باز/بسته کردن ${esc(n.name)}">${expanded ? "▾" : "◂"}</button>`
                  : ""
              }
            </div>
            ${hasKids && expanded ? renderCategoryTreeHtml(n.children, activeSlug, depth + 1) : ""}
          </li>`;
        })
        .join("")}
    </ul>`;
  }

  function renderProductCard(p) {
    const disc = discPct(p.current_price, p.old_price);
    const inStock = p.stock > 0 && p.availability === "instock";
    const compared = state.compare.some((c) => c.id === p.id);
    return `<article class="pcard">
      <button class="pcard-img" data-nav="/product/${encodeURIComponent(p.slug)}">
        <img src="${esc(safeUrl(p.image_url))}" alt="${esc(p.title)}" loading="lazy" />
        ${!inStock ? `<div class="pcard-out">ناموجود</div>` : ""}
      </button>
      <div class="pcard-body">
        <div class="pcard-meta">
          <span>${esc(p.brand_name || "دومینو کالا")} · ${esc(p.category_name)}</span>
          ${disc > 0 ? `<span class="disc-text">${fa(disc)}٪ تخفیف</span>` : ""}
        </div>
        <button class="pcard-title" data-nav="/product/${encodeURIComponent(p.slug)}">${esc(p.title)}</button>
        <div class="pcard-foot">
          <div>
            ${p.old_price && p.old_price > p.current_price ? `<span class="price-old">${priceFa(p.old_price)} تومان</span>` : `<span class="price-old" style="visibility:hidden">0</span>`}
            <div class="price-main">${priceFa(p.current_price)} <span style="font-size:11px;font-weight:400;color:#6b7280">تومان</span></div>
          </div>
          <div class="pcard-actions">
            <button class="pcard-cmp ${compared ? "active" : ""}" data-compare-id="${p.id}" title="مقایسه">${compared ? "✓" : "⇄"}</button>
            <button class="pcard-buy" ${!inStock ? "disabled" : ""} data-buy-id="${p.id}">خرید</button>
          </div>
        </div>
      </div>
    </article>`;
  }

  function findProductById(id) {
    const num = Number(id);
    const pools = [
      state.boot?.featured || [],
      state.boot?.specialOffers || [],
      state.boot?.newest || [],
      state.catalog?.products || [],
      state.pdp?.product ? [state.pdp.product] : [],
      state.pdp?.related || [],
    ];
    for (const pool of pools) {
      const found = pool.find((p) => Number(p.id) === num);
      if (found) return found;
    }
    return null;
  }

  function renderHeader() {
    const storeName = state.boot?.settings?.store_name || "دومینو کالا";
    const tree = state.boot?.categoryTree || [];
    const activeRoot = tree.find((c) => c.id === state.activeRootId) || tree[0];
    const cartCount = state.cart.reduce((s, i) => s + i.quantity, 0);
    const pathname = new URL(state.route, location.origin).pathname;

    return `<header class="site-header">
      <div class="container header-top">
        <div style="display:flex;align-items:center;gap:8px">
          <button class="icon-btn menu-btn" id="open-mobile-menu" aria-label="منو">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
          <button class="brand-btn" data-nav="/">
            ${logoSvg(30)}
            <span class="brand-name">${esc(storeName)}</span>
          </button>
        </div>

        <div class="header-search">
          <form id="desktop-search-form">
            ${iconSearch()}
            <input type="search" id="desktop-search-input" autocomplete="off" placeholder="جستجو در محصولات، برندها یا کد کالا..." />
          </form>
          <div id="search-dropdown" class="search-dropdown hidden"></div>
        </div>

        <div class="header-actions">
          <button class="btn btn-light" style="height:40px;padding:0 12px;display:none" id="hdr-track-btn" data-nav="/orders">پیگیری سفارش</button>
          <button class="cart-btn" id="open-cart-btn">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 016 0"/></svg>
            <span>سبد خرید</span>
            <span class="cart-badge">${fa(cartCount)}</span>
          </button>
        </div>
      </div>

      <div class="desktop-nav">
        <div class="container nav-row">
          <button class="nav-link mega-trigger ${state.megaOpen ? "open" : ""}" id="mega-toggle">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            <span>دسته‌بندی کالاها</span>
            <span>▾</span>
          </button>
          <button class="nav-link ${pathname === "/products" ? "active" : ""}" data-nav="/products">همه محصولات</button>
          <button class="nav-link" data-nav="/products?special=1">پیشنهاد شگفت‌انگیز</button>
          <button class="nav-link" data-nav="/category/espresso-coffee">اسپرسوساز و قهوه</button>
          <button class="nav-link" data-nav="/category/air-fryers">سرخ‌کن بدون روغن</button>
          <button class="nav-link ${pathname === "/orders" ? "active" : ""}" data-nav="/orders">پیگیری سفارش</button>
        </div>

        ${
          state.megaOpen && activeRoot
            ? `<div class="mega-panel" id="mega-panel">
                <div class="mega-grid">
                  <div class="mega-roots">
                    ${tree
                      .map(
                        (r) => `<button class="mega-root-btn ${r.id === activeRoot.id ? "active" : ""}" data-mega-root="${r.id}" data-nav="/category/${encodeURIComponent(r.slug)}">
                          <span>${esc(r.name)}</span><span>◂</span>
                        </button>`
                      )
                      .join("")}
                  </div>
                  <div class="mega-content">
                    <div class="mega-header">
                      <button data-nav="/category/${encodeURIComponent(activeRoot.slug)}">همه محصولات ${esc(activeRoot.name)} ◂</button>
                      <span style="font-size:12px;color:#6b7280">${fa(activeRoot.total_product_count || 0)} کالا</span>
                    </div>
                    <div class="mega-cols">
                      ${(activeRoot.children || [])
                        .map(
                          (l2) => `<div>
                            <button class="mega-col-title" data-nav="/category/${encodeURIComponent(l2.slug)}">${esc(l2.name)} ◂</button>
                            ${
                              l2.children?.length
                                ? `<ul class="mega-col-list">${l2.children
                                    .map((l3) => `<li><button data-nav="/category/${encodeURIComponent(l3.slug)}">${esc(l3.name)}</button></li>`)
                                    .join("")}</ul>`
                                : ""
                            }
                          </div>`
                        )
                        .join("")}
                    </div>
                  </div>
                </div>
              </div>`
            : ""
        }
      </div>
    </header>
    <div class="mobile-search">
      <form class="mobile-search-wrap" id="mobile-search-form">
        ${iconSearch()}
        <input type="search" id="mobile-search-input" placeholder="جستجو در محصولات، برندها..." />
      </form>
    </div>`;
  }

  function renderHome() {
    const slide = HERO_SLIDES[state.heroIndex % HERO_SLIDES.length];
    const roots = state.boot?.categoryTree || [];
    const specials = state.boot?.specialOffers || [];
    const featured = state.boot?.featured || [];
    const brands = state.boot?.brands || [];

    return `<div class="container hero-section">
      <div class="hero-slider">
        <div class="hero-copy">
          <div class="hero-kicker">${esc(slide.kicker)}</div>
          <h1 class="hero-title">${esc(slide.title)}</h1>
          <p class="hero-desc">${esc(slide.desc)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            <button class="btn btn-primary" data-nav="${esc(slide.href)}">${esc(slide.cta)} ◂</button>
            <button class="btn btn-light" data-nav="/products?special=1">پیشنهادهای ویژه</button>
          </div>
          <div class="hero-dots">
            ${HERO_SLIDES.map((_, idx) => `<button class="hero-dot ${idx === state.heroIndex ? "active" : ""}" data-hero-dot="${idx}" aria-label="اسلاید ${idx + 1}"></button>`).join("")}
          </div>
        </div>
        <div class="hero-media">
          <img src="${esc(slide.img)}" alt="${esc(slide.title)}" />
        </div>
      </div>

      <div class="quick-cats">
        ${roots
          .slice(0, 7)
          .map(
            (c) => `<button class="quick-cat" data-nav="/category/${encodeURIComponent(c.slug)}">
              <img src="${esc(safeUrl(c.image_url))}" alt="${esc(c.name)}" />
              <span>${esc(c.name)}</span>
            </button>`
          )
          .join("")}
      </div>

      ${
        specials.length
          ? `<div class="special-shelf">
              <div class="special-intro">
                <h2>پیشنهادهای شگفت‌انگیز</h2>
                <p>تخفیف‌های منتخب لوازم خانگی و آشپزخانه اصل</p>
                <button class="btn" style="background:#fff;color:#d92638;width:fit-content" data-nav="/products?special=1">مشاهده همه ◂</button>
              </div>
              <div class="special-scroll">
                ${specials
                  .map((p) => {
                    const d = discPct(p.current_price, p.old_price);
                    return `<button class="special-card" data-nav="/product/${encodeURIComponent(p.slug)}">
                      <div class="special-card-img"><img src="${esc(safeUrl(p.image_url))}" alt="${esc(p.title)}" loading="lazy" /></div>
                      <div class="special-card-body">
                        <div class="special-card-title">${esc(p.title)}</div>
                        <div class="special-card-footer">
                          ${d > 0 ? `<span class="disc-text">${fa(d)}٪</span>` : `<span></span>`}
                          <div style="text-align:left">
                            ${p.old_price ? `<span class="price-old">${priceFa(p.old_price)}</span>` : ""}
                            <div class="price-main">${priceFa(p.current_price)} <span style="font-size:10px;font-weight:400">تومان</span></div>
                          </div>
                        </div>
                      </div>
                    </button>`;
                  })
                  .join("")}
              </div>
            </div>`
          : ""
      }

      <section class="section">
        <div class="section-head">
          <div>
            <h2>محصولات منتخب و پرفروش</h2>
            <p>برترین مدل‌های اسپرسوساز، ایرفرایر، همزن و لوازم شستشو</p>
          </div>
          <button class="link-more" data-nav="/products">مشاهده همه ◂</button>
        </div>
        <div class="product-grid">
          ${featured.slice(0, 8).map(renderProductCard).join("")}
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <div>
            <h2>دسته‌بندی‌های درختی محصولات</h2>
            <p>دسترسی سریع به تمام گروه‌ها و زیرمجموعه‌های تخصصی</p>
          </div>
        </div>
        <div class="cat-cards">
          ${roots
            .slice(0, 6)
            .map(
              (cat) => `<div class="cat-card">
                <img src="${esc(safeUrl(cat.image_url))}" alt="${esc(cat.name)}" data-nav="/category/${encodeURIComponent(cat.slug)}" />
                <div style="min-width:0;flex:1">
                  <button class="cat-card-title" data-nav="/category/${encodeURIComponent(cat.slug)}">${esc(cat.name)}</button>
                  <div style="font-size:11px;color:#6b7280;margin-top:2px">${fa(cat.total_product_count || 0)} محصول</div>
                  <div class="cat-card-sub">
                    ${(cat.children || []).slice(0, 4).map((s) => `<button data-nav="/category/${encodeURIComponent(s.slug)}">${esc(s.name)}</button>`).join("")}
                  </div>
                </div>
              </div>`
            )
            .join("")}
        </div>
      </section>

      <section class="section">
        <div class="brands-box">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <h2 style="margin:0;font-size:17px">محبوب‌ترین برندها</h2>
            <span style="font-size:12px;color:#6b7280">عرضه مستقیم با گارانتی اصالت کالا</span>
          </div>
          <div class="brands-grid">
            ${brands
              .map(
                (b) => `<button class="brand-tile" data-nav="/products?brand=${encodeURIComponent(b.slug)}">
                  <strong>${esc(b.name)}</strong>
                  <span>${esc(b.name_en)}</span>
                </button>`
              )
              .join("")}
          </div>
        </div>

        <div class="trust-grid">
          <div class="trust-item"><strong>ضمانت اصالت کالا</strong><span>تمامی محصولات با گارانتی معتبر</span></div>
          <div class="trust-item"><strong>ارسال سریع سراسری</strong><span>تحویل فوری تهران و شهرستان‌ها</span></div>
          <div class="trust-item"><strong>۷ روز ضمانت بازگشت</strong><span>تضمین سلامت فیزیکی کالا</span></div>
          <div class="trust-item"><strong>مشاوره تخصصی خرید</strong><span>پاسخگویی مستقیم کارشناسان فروش</span></div>
        </div>
      </section>
    </div>`;
  }

  function renderFilterControls(activeSlug) {
    const brands = state.boot?.brands || [];
    return `<div>
      <h3>دسته‌بندی کالاها</h3>
      ${renderCategoryTreeHtml(state.boot?.categoryTree || [], activeSlug)}
      <div class="filter-divider">
        <label class="filter-check"><span>فقط کالاهای موجود</span><input type="checkbox" id="flt-instock" ${state.inStock ? "checked" : ""} /></label>
        <label class="filter-check"><span>فقط پیشنهاد شگفت‌انگیز</span><input type="checkbox" id="flt-special" ${state.special ? "checked" : ""} /></label>
      </div>
      <div class="filter-divider">
        <h3>برند</h3>
        <select class="select" style="width:100%" id="flt-brand">
          <option value="">همه برندها</option>
          ${brands.map((b) => `<option value="${esc(b.slug)}" ${state.brand === b.slug ? "selected" : ""}>${esc(b.name)} (${esc(b.name_en)})</option>`).join("")}
        </select>
      </div>
    </div>`;
  }

  function renderCatalog() {
    const url = new URL(state.route, location.origin);
    const catMatch = url.pathname.match(/^\/category\/([^/]+)$/);
    const activeSlug = catMatch ? decodeURIComponent(catMatch[1]) : "";
    const q = url.searchParams.get("q") || "";
    const title = state.catalog.activeCategory
      ? state.catalog.activeCategory.name
      : q
        ? `نتایج جستجو برای «${q}»`
        : state.special
          ? "پیشنهادهای شگفت‌انگیز"
          : "همه محصولات";

    return `<div class="container">
      <nav class="breadcrumbs">
        <button data-nav="/">صفحه اصلی</button><span>◂</span>
        <button data-nav="/products">محصولات</button>
        ${(state.catalog.breadcrumbs || []).map((b) => `<span>◂</span><button data-nav="/category/${encodeURIComponent(b.slug)}">${esc(b.name)}</button>`).join("")}
      </nav>

      <div class="catalog-layout">
        <aside class="sidebar sidebar-desktop">${renderFilterControls(activeSlug)}</aside>
        <div>
          <div class="catalog-bar">
            <div>
              <h1>${esc(title)}</h1>
              ${state.catalog.activeCategory?.description ? `<p>${esc(state.catalog.activeCategory.description)}</p>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:10px">
              <button class="btn btn-outline menu-btn" id="open-mobile-filter" style="height:38px;padding:0 12px">فیلترها</button>
              <span style="font-size:12px;color:#6b7280">${fa(state.catalog.total || 0)} کالا</span>
              <select class="select" id="flt-sort">
                <option value="newest" ${state.sort === "newest" ? "selected" : ""}>جدیدترین</option>
                <option value="popular" ${state.sort === "popular" ? "selected" : ""}>محبوب‌ترین</option>
                <option value="price_asc" ${state.sort === "price_asc" ? "selected" : ""}>ارزان‌ترین</option>
                <option value="price_desc" ${state.sort === "price_desc" ? "selected" : ""}>گران‌ترین</option>
                <option value="discount" ${state.sort === "discount" ? "selected" : ""}>بیشترین تخفیف</option>
              </select>
            </div>
          </div>

          ${
            state.catalog.loading
              ? `<div class="panel" style="text-align:center;padding:60px">در حال بارگذاری محصولات...</div>`
              : state.catalog.products.length === 0
                ? `<div class="panel" style="text-align:center;padding:60px">
                    <p style="font-weight:700;margin:0 0 8px">محصولی با این فیلترها یافت نشد</p>
                    <button class="btn btn-dark" id="reset-filters-btn">مشاهده همه محصولات</button>
                  </div>`
                : `<div class="product-grid cols-3">${state.catalog.products.map(renderProductCard).join("")}</div>`
          }
        </div>
      </div>
    </div>`;
  }

  function renderPdp() {
    if (!state.pdp) return `<div class="container" style="padding:40px 16px"><div class="panel">در حال بارگذاری محصول...</div></div>`;
    if (state.pdp.notFound) {
      return `<div class="container" style="padding:80px 16px;text-align:center">
        <h1>محصول مورد نظر یافت نشد</h1>
        <button class="btn btn-primary" data-nav="/products">بازگشت به فروشگاه</button>
      </div>`;
    }
    const p = state.pdp.product;
    const reviews = state.pdp.reviews || [];
    const related = state.pdp.related || [];
    const gallery = Array.from(new Set([p.image_url, ...(p.gallery || [])])).filter(Boolean);
    const disc = discPct(p.current_price, p.old_price);
    const inStock = p.stock > 0 && p.availability === "instock";
    const compared = state.compare.some((c) => c.id === p.id);

    return `<div class="container" style="padding-bottom:72px">
      <nav class="breadcrumbs">
        <button data-nav="/">صفحه اصلی</button>
        ${(p.breadcrumbs || []).map((b) => `<span>◂</span><button data-nav="/category/${encodeURIComponent(b.slug)}">${esc(b.name)}</button>`).join("")}
      </nav>

      <div class="pdp-box">
        <div>
          <div class="pdp-main-img"><img src="${esc(safeUrl(state.pdpImg || p.image_url))}" alt="${esc(p.title)}" /></div>
          ${
            gallery.length > 1
              ? `<div class="pdp-thumbs">${gallery.map((g) => `<button class="pdp-thumb ${state.pdpImg === g ? "active" : ""}" data-pdp-img="${esc(g)}"><img src="${esc(safeUrl(g))}" alt="" /></button>`).join("")}</div>`
              : ""
          }
        </div>
        <div>
          <div style="font-size:12px;color:#6b7280">${esc(p.brand_name)} · کد کالا: ${esc(p.page_unique)} · امتیاز ${fa(p.rating)} (${fa(p.review_count)} نظر)</div>
          <h1 class="pdp-title">${esc(p.title)}</h1>
          ${p.subtitle ? `<p class="pdp-subtitle" dir="ltr" style="text-align:right">${esc(p.subtitle)}</p>` : ""}
          <p class="pdp-desc">${esc(p.short_desc)}</p>

          ${
            p.colors?.length
              ? `<div style="margin-bottom:16px">
                  <div style="font-size:12px;font-weight:600">رنگ: ${esc(state.pdpColor)}</div>
                  <div class="swatches">
                    ${p.colors.map((c) => `<button class="swatch ${state.pdpColor === c.name ? "active" : ""}" data-pdp-color="${esc(c.name)}"><span class="swatch-dot" style="background:${esc(c.hex)}"></span>${esc(c.name)}</button>`).join("")}
                  </div>
                </div>`
              : ""
          }

          <div style="font-size:13px;color:#374151;line-height:2;padding-top:12px;border-top:1px solid #f2f4f7">
            <div>✓ ${esc(p.guarantee)}</div>
            <div>${inStock ? `✓ موجود در انبار (${fa(p.stock)} عدد) · آماده ارسال` : "✕ در حال حاضر ناموجود"}</div>
          </div>

          <div class="pdp-buy-box">
            <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:14px">
              <div>
                ${p.old_price && p.old_price > p.current_price ? `<div style="display:flex;gap:8px;align-items:center"><span class="price-old">${priceFa(p.old_price)} تومان</span><span class="disc-text">${fa(disc)}٪ تخفیف</span></div>` : ""}
                <div class="pdp-price">${priceFa(p.current_price)} <span style="font-size:13px;font-weight:400;color:#6b7280">تومان</span></div>
              </div>
              ${
                inStock
                  ? `<div class="qty-box" style="background:#fff">
                      <button id="pdp-qty-plus">+</button>
                      <span>${fa(state.pdpQty)}</span>
                      <button id="pdp-qty-minus">−</button>
                    </div>`
                  : ""
              }
            </div>
            <div style="display:flex;gap:10px">
              <button class="btn btn-primary" style="flex:1;height:46px" id="pdp-add-btn" ${!inStock ? "disabled" : ""}>${inStock ? "افزودن به سبد خرید" : "ناموجود"}</button>
              <button class="btn ${compared ? "btn-dark" : "btn-outline"}" style="height:46px" data-compare-id="${p.id}">${compared ? "در مقایسه" : "مقایسه"}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="tabs-card">
        <div class="tabs-bar">
          <button class="tab-btn ${state.pdpTab === "specs" ? "active" : ""}" data-pdp-tab="specs">مشخصات فنی</button>
          <button class="tab-btn ${state.pdpTab === "desc" ? "active" : ""}" data-pdp-tab="desc">معرفی و بررسی</button>
          <button class="tab-btn ${state.pdpTab === "reviews" ? "active" : ""}" data-pdp-tab="reviews">دیدگاه خریداران (${fa(reviews.length)})</button>
        </div>
        <div class="tabs-body">
          ${
            state.pdpTab === "specs"
              ? Object.entries(p.specs || {}).map(([k, v]) => `<div class="spec-row"><strong>${esc(k)}</strong><span>${esc(v)}</span></div>`).join("") || "<p>مشخصات ثبت نشده است.</p>"
              : state.pdpTab === "desc"
                ? `<p style="max-width:740px;line-height:2;color:#374151;margin:0">${esc(p.description || p.short_desc)}</p>`
                : `<div class="form-grid-2" style="gap:24px;align-items:start">
                    <div>
                      ${
                        reviews.length
                          ? reviews.map((r) => `<div style="background:#f6f7f9;border:1px solid #e4e7ec;border-radius:12px;padding:14px;margin-bottom:12px">
                              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px">
                                <strong>${esc(r.author_name)}</strong>
                                <span style="color:#6b7280">${dateFa(r.created_at)}</span>
                              </div>
                              <div style="color:#d97706;font-size:12px;margin-bottom:6px">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>
                              <p style="margin:0;font-size:13px;color:#374151">${esc(r.comment)}</p>
                            </div>`).join("")
                          : "<p style='color:#6b7280'>هنوز دیدگاهی ثبت نشده است.</p>"
                      }
                    </div>
                    <form id="review-form" class="panel" style="background:#fafafa">
                      <h3 style="margin:0 0 12px;font-size:14px">ثبت دیدگاه جدید</h3>
                      <div class="field"><label>نام شما</label><input class="input" name="author_name" required /></div>
                      <div class="field"><label>امتیاز</label>
                        <select class="input" name="rating">
                          <option value="5">۵ از ۵ – عالی</option>
                          <option value="4">۴ از ۵ – خوب</option>
                          <option value="3">۳ از ۵ – متوسط</option>
                          <option value="2">۲ از ۵ – ضعیف</option>
                          <option value="1">۱ از ۵ – بسیار ضعیف</option>
                        </select>
                      </div>
                      <div class="field"><label>متن دیدگاه</label><textarea class="textarea" rows="3" name="comment" required></textarea></div>
                      ${state.pdpReviewMsg ? `<div class="alert alert-ok">${esc(state.pdpReviewMsg)}</div>` : ""}
                      <button class="btn btn-dark" style="width:100%">ثبت دیدگاه</button>
                    </form>
                  </div>`
          }
        </div>
      </div>

      ${
        related.length
          ? `<section class="section"><div class="section-head"><h2>محصولات مرتبط</h2></div><div class="product-grid">${related.map(renderProductCard).join("")}</div></section>`
          : ""
      }

      <div class="pdp-mobile-bar">
        <div>
          <div style="font-size:11px;color:#6b7280">قیمت کالا</div>
          <div style="font-size:15px;font-weight:700">${priceFa(p.current_price)} تومان</div>
        </div>
        <button class="btn btn-primary" id="pdp-add-btn-mobile" ${!inStock ? "disabled" : ""}>${inStock ? "افزودن به سبد" : "ناموجود"}</button>
      </div>
    </div>`;
  }

  function renderCheckout() {
    if (state.confirmedOrder) {
      const o = state.confirmedOrder;
      return `<div class="container" style="padding-top:44px;max-width:640px">
        <div class="panel" style="text-align:center;padding:40px 24px">
          <div style="font-size:44px;color:#059669;margin-bottom:8px">✓</div>
          <h1 style="margin:0 0 8px;font-size:22px">سفارش شما با موفقیت ثبت شد</h1>
          <p style="color:#5b6472;font-size:13px">جهت هماهنگی ارسال با شماره ${esc(o.phone)} تماس گرفته می‌شود.</p>
          <div style="background:#f6f7f9;border:1px solid #e4e7ec;border-radius:12px;padding:16px;margin:20px 0;font-size:14px">
            کد پیگیری: <strong dir="ltr" style="color:#d92638">${esc(o.order_code)}</strong>
            <span style="margin:0 12px;color:#d1d5db">|</span>
            مبلغ کل: <strong>${priceFa(o.total_amount)} تومان</strong>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-dark" data-nav="/orders">پیگیری سفارش</button>
            <button class="btn btn-outline" data-nav="/">بازگشت به فروشگاه</button>
          </div>
        </div>
      </div>`;
    }
    if (!state.cart.length) {
      return `<div class="container" style="padding:70px 16px;text-align:center">
        <h1>سبد خرید شما خالی است</h1>
        <button class="btn btn-primary" data-nav="/products">مشاهده محصولات</button>
      </div>`;
    }
    const subtotal = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const threshold = Number(state.boot?.settings?.free_shipping_threshold || 15000000);
    const flatShip = Number(state.boot?.settings?.flat_shipping_cost || 180000);
    const shipping = subtotal >= threshold ? 0 : flatShip;

    return `<div class="container" style="padding-top:24px">
      <h1 style="margin:0 0 20px;font-size:22px">تکمیل اطلاعات و ثبت سفارش</h1>
      <form id="checkout-form" class="catalog-layout" style="grid-template-columns:1fr;gap:20px">
        <div class="form-grid-2" style="grid-template-columns:1fr;align-items:start">
          <div class="panel">
            <h2 style="margin:0 0 16px;font-size:16px">مشخصات گیرنده و آدرس</h2>
            <div class="form-grid-2">
              <div class="field"><label>نام و نام خانوادگی *</label><input class="input" name="customer_name" required /></div>
              <div class="field"><label>شماره موبایل *</label><input class="input" name="phone" dir="ltr" required placeholder="09120000000" /></div>
            </div>
            <div class="form-grid-3">
              <div class="field"><label>استان *</label>
                <select class="input" name="province">
                  <option>تهران</option><option>البرز</option><option>اصفهان</option><option>فارس</option><option>خراسان رضوی</option><option>آذربایجان شرقی</option><option>مازندران</option><option>گیلان</option>
                </select>
              </div>
              <div class="field"><label>شهر *</label><input class="input" name="city" required /></div>
              <div class="field"><label>کد پستی</label><input class="input" name="postal_code" dir="ltr" /></div>
            </div>
            <div class="field"><label>نشانی کامل *</label><textarea class="textarea" name="address" rows="3" required></textarea></div>
            <div class="field"><label>روش پرداخت</label>
              <select class="input" name="payment_method">
                <option value="cod">پرداخت در محل (ویژه تهران و کرج)</option>
                <option value="card">کارت به کارت</option>
                <option value="gateway">درگاه پرداخت اینترنتی</option>
              </select>
            </div>
            <div class="field"><label>توضیحات (اختیاری)</label><input class="input" name="notes" /></div>
          </div>

          <div class="panel" style="margin-top:0">
            <h2 style="margin:0 0 14px;font-size:16px">خلاصه سفارش</h2>
            ${state.cart.map((i) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #f2f4f7;font-size:13px">
              <span>${esc(i.title)} × ${fa(i.quantity)}</span>
              <strong style="white-space:nowrap">${priceFa(i.price * i.quantity)} تومان</strong>
            </div>`).join("")}
            <div style="display:flex;justify-content:space-between;padding:10px 0;font-size:13px;color:#5b6472"><span>هزینه ارسال</span><span>${shipping === 0 ? "رایگان" : `${priceFa(shipping)} تومان`}</span></div>
            <div style="display:flex;justify-content:space-between;padding:12px 0;font-size:16px;font-weight:700;border-top:1px solid #e4e7ec"><span>مبلغ نهایی</span><span style="color:#d92638">${priceFa(subtotal + shipping)} تومان</span></div>
            <div id="checkout-error"></div>
            <button type="submit" class="btn btn-primary" style="width:100%;height:46px">ثبت نهایی سفارش</button>
          </div>
        </div>
      </form>
    </div>`;
  }

  function renderOrderTracking() {
    return `<div class="container" style="padding-top:40px;max-width:680px">
      <div class="panel">
        <h1 style="margin:0 0 6px;font-size:20px">پیگیری وضعیت سفارش</h1>
        <p style="margin:0 0 20px;font-size:13px;color:#6b7280">کد سفارش و شماره موبایل خود را وارد کنید.</p>
        <form id="track-form" class="form-grid-3">
          <input class="input" name="code" dir="ltr" placeholder="DK-123456" required />
          <input class="input" name="phone" dir="ltr" placeholder="09120000000" required />
          <button type="submit" class="btn btn-dark">بررسی وضعیت</button>
        </form>
        ${state.trackError ? `<div class="alert alert-error" style="margin-top:16px">${esc(state.trackError)}</div>` : ""}
        ${
          state.trackedOrder
            ? `<div style="margin-top:24px;padding-top:20px;border-top:1px solid #e4e7ec">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                  <div><div style="font-size:12px;color:#6b7280">کد سفارش</div><strong dir="ltr">${esc(state.trackedOrder.order_code)}</strong></div>
                  <div style="text-align:left"><div style="font-size:12px;color:#6b7280">وضعیت</div><strong style="color:#d92638">${esc(STATUS_LABELS[state.trackedOrder.status] || state.trackedOrder.status)}</strong></div>
                </div>
                <div style="font-size:12px;color:#5b6472;margin-bottom:14px">
                  گیرنده: ${esc(state.trackedOrder.customer_name)} · روش پرداخت: ${esc(PAYMENT_LABELS[state.trackedOrder.payment_method] || state.trackedOrder.payment_method)}
                </div>
                ${(state.trackedOrder.items || []).map((i) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f2f4f7;font-size:13px">
                  <span>${esc(i.product_title)} × ${fa(i.quantity)}</span>
                  <strong>${priceFa(i.unit_price * i.quantity)} تومان</strong>
                </div>`).join("")}
                <div style="display:flex;justify-content:space-between;padding-top:12px;font-weight:700"><span>جمع کل</span><span style="color:#d92638">${priceFa(state.trackedOrder.total_amount)} تومان</span></div>
              </div>`
            : ""
        }
      </div>
    </div>`;
  }

  function renderFooter() {
    const s = state.boot?.settings || {};
    return `<footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
              ${logoSvg(26)}
              <strong style="font-size:17px;color:#fff">${esc(s.store_name || "دومینو کالا")}</strong>
            </div>
            <p>مرجع تخصصی فروش اینترنتی لوازم خانگی و آشپزخانه اصل با ضمانت اصالت کالا، ارسال سریع و مشاوره پیش از خرید.</p>
          </div>
          <div>
            <h3>دسترسی سریع</h3>
            <ul>
              <li><button data-nav="/products">همه محصولات</button></li>
              <li><button data-nav="/products?special=1">پیشنهادهای شگفت‌انگیز</button></li>
              <li><button data-nav="/category/beverage-makers">نوشیدنی‌ساز و اسپرسوساز</button></li>
              <li><button data-nav="/category/cooking-prep">سرخ‌کن و آماده‌سازی غذا</button></li>
              <li><button data-nav="/orders">پیگیری سفارش</button></li>
            </ul>
          </div>
          <div>
            <h3>اطلاعات تماس</h3>
            <p>${esc(s.store_address || "")}</p>
            <p>تلفن فروش: ${esc(s.store_phone || "")}</p>
            <p>پشتیبانی: ${esc(s.store_mobile || "")}</p>
            <p style="font-size:12px;color:#8a94a6">${esc(s.working_hours || "")}</p>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${fa(1405)} ${esc(s.store_name || "دومینو کالا")} · تمامی حقوق محفوظ است.</span>
          <span>تمامی تصاویر و فونت‌ها به‌صورت محلی بارگذاری می‌شوند.</span>
        </div>
      </div>
    </footer>`;
  }

  function renderDrawers() {
    let html = "";
    if (state.mobileMenuOpen) {
      html += `<div class="overlay" id="mobile-menu-overlay">
        <aside class="drawer drawer-narrow">
          <div class="drawer-head"><h2>منوی فروشگاه</h2><button class="icon-btn" id="close-mobile-menu">✕</button></div>
          <div class="drawer-body">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:18px">
              <button class="btn btn-light" style="height:38px;padding:0" data-nav="/products">همه محصولات</button>
              <button class="btn btn-light" style="height:38px;padding:0;color:#d92638" data-nav="/products?special=1">شگفت‌انگیز</button>
              <button class="btn btn-light" style="height:38px;padding:0;grid-column:span 2" data-nav="/orders">پیگیری سفارش</button>
            </div>
            <h3 style="font-size:12px;color:#6b7280;margin:0 0 8px">دسته‌بندی درختی کالاها</h3>
            ${renderCategoryTreeHtml(state.boot?.categoryTree || [])}
          </div>
        </aside>
      </div>`;
    }
    if (state.mobileFilterOpen) {
      html += `<div class="overlay" id="mobile-filter-overlay">
        <aside class="drawer drawer-narrow">
          <div class="drawer-head"><h2>فیلترها</h2><button class="icon-btn" id="close-mobile-filter">✕</button></div>
          <div class="drawer-body">${renderFilterControls("")}</div>
        </aside>
      </div>`;
    }
    if (state.cartOpen) {
      const subtotal = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
      const threshold = Number(state.boot?.settings?.free_shipping_threshold || 15000000);
      const flatShip = Number(state.boot?.settings?.flat_shipping_cost || 180000);
      const ship = !state.cart.length || subtotal >= threshold ? 0 : flatShip;
      html += `<div class="overlay start" id="cart-overlay">
        <aside class="drawer">
          <div class="drawer-head"><h2>سبد خرید (${fa(state.cart.reduce((s, i) => s + i.quantity, 0))})</h2><button class="icon-btn" id="close-cart">✕</button></div>
          <div class="drawer-body">
            ${
              state.cart.length === 0
                ? `<div style="text-align:center;padding:60px 16px;color:#6b7280">سبد خرید شما خالی است.</div>`
                : state.cart
                    .map(
                      (item, idx) => `<div class="cart-row">
                        <img src="${esc(safeUrl(item.image_url))}" alt="${esc(item.title)}" />
                        <div style="flex:1;min-width:0">
                          <div style="font-size:13px;font-weight:600;line-height:1.5">${esc(item.title)}</div>
                          ${item.selected_color ? `<div style="font-size:11px;color:#6b7280">رنگ: ${esc(item.selected_color)}</div>` : ""}
                          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
                            <div class="qty-box">
                              <button data-cart-inc="${idx}">+</button>
                              <span>${fa(item.quantity)}</span>
                              <button data-cart-dec="${idx}">−</button>
                            </div>
                            <div>
                              <strong style="font-size:13px">${priceFa(item.price * item.quantity)} تومان</strong>
                              <button style="background:none;border:0;color:#9ca3af;cursor:pointer;margin-right:6px" data-cart-del="${idx}">✕</button>
                            </div>
                          </div>
                        </div>
                      </div>`
                    )
                    .join("")
            }
          </div>
          ${
            state.cart.length
              ? `<div class="drawer-foot">
                  <div style="display:flex;justify-content:space-between;font-size:13px;color:#5b6472;margin-bottom:6px"><span>هزینه ارسال</span><span>${ship === 0 ? "رایگان" : `${priceFa(ship)} تومان`}</span></div>
                  <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;margin-bottom:14px"><span>جمع قابل پرداخت</span><span style="color:#d92638">${priceFa(subtotal + ship)} تومان</span></div>
                  <button class="btn btn-primary" style="width:100%;height:46px" id="go-checkout">ادامه و ثبت سفارش ◂</button>
                </div>`
              : ""
          }
        </aside>
      </div>`;
    }
    if (state.compareOpen) {
      const specKeys = Array.from(new Set(state.compare.flatMap((p) => Object.keys(p.specs || {}))));
      html += `<div class="overlay center" id="compare-overlay">
        <div class="modal">
          <div class="drawer-head"><h2>مقایسه فنی محصولات</h2><button class="icon-btn" id="close-compare">✕</button></div>
          <div class="drawer-body table-wrap">
            <table class="data-table">
              <thead><tr><th>مشخصات</th>${state.compare.map((p) => `<th><div style="min-width:170px"><img src="${esc(safeUrl(p.image_url))}" style="width:120px;height:90px;object-fit:cover;border-radius:8px;margin-bottom:8px" /><div style="color:#111827">${esc(p.title)}</div><div style="color:#d92638;margin-top:4px">${priceFa(p.current_price)} تومان</div></div></th>`).join("")}</tr></thead>
              <tbody>
                <tr><td>گارانتی</td>${state.compare.map((p) => `<td>${esc(p.guarantee)}</td>`).join("")}</tr>
                ${specKeys.map((k) => `<tr><td>${esc(k)}</td>${state.compare.map((p) => `<td>${esc(p.specs?.[k] || "—")}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
    }
    if (state.compare.length > 0 && !new URL(state.route, location.origin).pathname.startsWith("/product/")) {
      html += `<button class="cmp-fab" id="open-compare-fab">⇄ مقایسه (${fa(state.compare.length)})</button>`;
    }
    return html;
  }

  function render() {
    const root = document.getElementById("app");
    if (!state.boot) {
      root.innerHTML = `<div class="container" style="padding:60px 16px;text-align:center">در حال بارگذاری فروشگاه...</div>`;
      return;
    }
    const pathname = new URL(state.route, location.origin).pathname;
    let main = "";
    if (pathname.startsWith("/product/")) main = renderPdp();
    else if (pathname === "/products" || pathname.startsWith("/category/")) main = renderCatalog();
    else if (pathname === "/checkout") main = renderCheckout();
    else if (pathname === "/orders") main = renderOrderTracking();
    else main = renderHome();

    root.innerHTML = `${renderHeader()}<main>${main}</main>${renderFooter()}${renderDrawers()}`;
    bindEvents();
  }

  let searchTimer = null;
  function bindEvents() {
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-nav"));
      });
    });

    document.querySelectorAll("[data-toggle-cat]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = Number(el.getAttribute("data-toggle-cat"));
        if (state.expandedCats.has(id)) state.expandedCats.delete(id);
        else state.expandedCats.add(id);
        render();
      });
    });

    document.querySelectorAll("[data-buy-id]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const p = findProductById(el.getAttribute("data-buy-id"));
        if (p) addToCart(p);
      });
    });

    document.querySelectorAll("[data-compare-id]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const p = findProductById(el.getAttribute("data-compare-id"));
        if (p) toggleCompare(p);
      });
    });

    const megaToggle = document.getElementById("mega-toggle");
    if (megaToggle) megaToggle.addEventListener("click", () => { state.megaOpen = !state.megaOpen; render(); });
    document.querySelectorAll("[data-mega-root]").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        state.activeRootId = Number(el.getAttribute("data-mega-root"));
        render();
      });
    });

    const openMob = document.getElementById("open-mobile-menu");
    if (openMob) openMob.addEventListener("click", () => { state.mobileMenuOpen = true; render(); });
    const closeMob = document.getElementById("close-mobile-menu");
    if (closeMob) closeMob.addEventListener("click", () => { state.mobileMenuOpen = false; render(); });
    const mobOv = document.getElementById("mobile-menu-overlay");
    if (mobOv) mobOv.addEventListener("click", (e) => { if (e.target === mobOv) { state.mobileMenuOpen = false; render(); } });

    const openMobF = document.getElementById("open-mobile-filter");
    if (openMobF) openMobF.addEventListener("click", () => { state.mobileFilterOpen = true; render(); });
    const closeMobF = document.getElementById("close-mobile-filter");
    if (closeMobF) closeMobF.addEventListener("click", () => { state.mobileFilterOpen = false; render(); });
    const mobFOv = document.getElementById("mobile-filter-overlay");
    if (mobFOv) mobFOv.addEventListener("click", (e) => { if (e.target === mobFOv) { state.mobileFilterOpen = false; render(); } });

    const openCart = document.getElementById("open-cart-btn");
    if (openCart) openCart.addEventListener("click", () => { state.cartOpen = true; render(); });
    const closeCart = document.getElementById("close-cart");
    if (closeCart) closeCart.addEventListener("click", () => { state.cartOpen = false; render(); });
    const cartOv = document.getElementById("cart-overlay");
    if (cartOv) cartOv.addEventListener("click", (e) => { if (e.target === cartOv) { state.cartOpen = false; render(); } });
    const goCheckout = document.getElementById("go-checkout");
    if (goCheckout) goCheckout.addEventListener("click", () => { state.cartOpen = false; navigate("/checkout"); });

    document.querySelectorAll("[data-cart-inc]").forEach((el) => {
      el.addEventListener("click", () => {
        const i = state.cart[Number(el.getAttribute("data-cart-inc"))];
        if (i) { i.quantity = Math.min(i.max_stock, i.quantity + 1); saveCart(); render(); }
      });
    });
    document.querySelectorAll("[data-cart-dec]").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-cart-dec"));
        const i = state.cart[idx];
        if (!i) return;
        if (i.quantity <= 1) state.cart.splice(idx, 1);
        else i.quantity -= 1;
        saveCart();
        render();
      });
    });
    document.querySelectorAll("[data-cart-del]").forEach((el) => {
      el.addEventListener("click", () => {
        state.cart.splice(Number(el.getAttribute("data-cart-del")), 1);
        saveCart();
        render();
      });
    });

    const openCmp = document.getElementById("open-compare-fab");
    if (openCmp) openCmp.addEventListener("click", () => { state.compareOpen = true; render(); });
    const closeCmp = document.getElementById("close-compare");
    if (closeCmp) closeCmp.addEventListener("click", () => { state.compareOpen = false; render(); });
    const cmpOv = document.getElementById("compare-overlay");
    if (cmpOv) cmpOv.addEventListener("click", (e) => { if (e.target === cmpOv) { state.compareOpen = false; render(); } });

    // Hero dots
    document.querySelectorAll("[data-hero-dot]").forEach((el) => {
      el.addEventListener("click", () => { state.heroIndex = Number(el.getAttribute("data-hero-dot")); render(); });
    });

    // Live Search
    const dForm = document.getElementById("desktop-search-form");
    const dInput = document.getElementById("desktop-search-input");
    const dDrop = document.getElementById("search-dropdown");
    if (dForm && dInput) {
      dForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = dInput.value.trim();
        navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
      });
      dInput.addEventListener("input", () => {
        clearTimeout(searchTimer);
        const q = dInput.value.trim();
        if (q.length < 2) { dDrop.classList.add("hidden"); return; }
        searchTimer = setTimeout(async () => {
          const res = await fetch(`/api/products?q=${encodeURIComponent(q)}&limit=5`);
          const data = await res.json();
          const items = data.products || [];
          if (!items.length) { dDrop.classList.add("hidden"); return; }
          dDrop.innerHTML = items.map((it) => `<button class="search-item" data-drop-nav="/product/${encodeURIComponent(it.slug)}">
            <img src="${esc(safeUrl(it.image_url))}" alt="" />
            <div class="search-item-info"><div class="search-item-title">${esc(it.title)}</div><div class="search-item-cat">${esc(it.category_name)}</div></div>
            <span class="search-item-price">${priceFa(it.current_price)} تومان</span>
          </button>`).join("");
          dDrop.classList.remove("hidden");
          dDrop.querySelectorAll("[data-drop-nav]").forEach((b) => {
            b.addEventListener("click", () => navigate(b.getAttribute("data-drop-nav")));
          });
        }, 180);
      });
    }
    const mForm = document.getElementById("mobile-search-form");
    const mInput = document.getElementById("mobile-search-input");
    if (mForm && mInput) {
      mForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = mInput.value.trim();
        navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
      });
    }

    // Catalog filters
    const fStock = document.getElementById("flt-instock");
    if (fStock) fStock.addEventListener("change", () => { state.inStock = fStock.checked; syncRouteData(); });
    const fSpec = document.getElementById("flt-special");
    if (fSpec) fSpec.addEventListener("change", () => { state.special = fSpec.checked; syncRouteData(); });
    const fBrand = document.getElementById("flt-brand");
    if (fBrand) fBrand.addEventListener("change", () => { state.brand = fBrand.value; syncRouteData(); });
    const fSort = document.getElementById("flt-sort");
    if (fSort) fSort.addEventListener("change", () => { state.sort = fSort.value; syncRouteData(); });
    const resetBtn = document.getElementById("reset-filters-btn");
    if (resetBtn) resetBtn.addEventListener("click", () => { state.brand = ""; state.inStock = false; state.special = false; navigate("/products"); });

    // PDP events
    document.querySelectorAll("[data-pdp-img]").forEach((el) => {
      el.addEventListener("click", () => { state.pdpImg = el.getAttribute("data-pdp-img"); render(); });
    });
    document.querySelectorAll("[data-pdp-color]").forEach((el) => {
      el.addEventListener("click", () => { state.pdpColor = el.getAttribute("data-pdp-color"); render(); });
    });
    document.querySelectorAll("[data-pdp-tab]").forEach((el) => {
      el.addEventListener("click", () => { state.pdpTab = el.getAttribute("data-pdp-tab"); render(); });
    });
    const qp = document.getElementById("pdp-qty-plus");
    if (qp) qp.addEventListener("click", () => { state.pdpQty = Math.min(state.pdp.product.stock, state.pdpQty + 1); render(); });
    const qm = document.getElementById("pdp-qty-minus");
    if (qm) qm.addEventListener("click", () => { state.pdpQty = Math.max(1, state.pdpQty - 1); render(); });
    const addMain = document.getElementById("pdp-add-btn");
    if (addMain) addMain.addEventListener("click", () => addToCart(state.pdp.product, state.pdpColor, state.pdpQty));
    const addMob = document.getElementById("pdp-add-btn-mobile");
    if (addMob) addMob.addEventListener("click", () => addToCart(state.pdp.product, state.pdpColor, state.pdpQty));

    const revForm = document.getElementById("review-form");
    if (revForm) {
      revForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(revForm);
        const res = await fetch(`/api/products/${encodeURIComponent(state.pdp.product.slug)}/reviews`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ author_name: fd.get("author_name"), rating: Number(fd.get("rating")), comment: fd.get("comment") }),
        });
        const data = await res.json();
        if (res.ok) {
          state.pdp.reviews.unshift(data.review);
          state.pdp.product.review_count += 1;
          state.pdpReviewMsg = "دیدگاه شما با موفقیت ثبت شد.";
          render();
        }
      });
    }

    const chkForm = document.getElementById("checkout-form");
    if (chkForm) {
      chkForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(chkForm);
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: fd.get("customer_name"),
            phone: fd.get("phone"),
            province: fd.get("province"),
            city: fd.get("city"),
            postal_code: fd.get("postal_code"),
            address: fd.get("address"),
            payment_method: fd.get("payment_method"),
            notes: fd.get("notes"),
            items: state.cart.map((i) => ({ product_id: i.product_id, quantity: i.quantity, selected_color: i.selected_color })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          document.getElementById("checkout-error").innerHTML = `<div class="alert alert-error">${esc(data.error || "خطا در ثبت سفارش")}</div>`;
          return;
        }
        state.confirmedOrder = data.order;
        state.cart = [];
        saveCart();
        render();
      });
    }

    const trkForm = document.getElementById("track-form");
    if (trkForm) {
      trkForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(trkForm);
        const res = await fetch(`/api/orders/track?code=${encodeURIComponent(fd.get("code"))}&phone=${encodeURIComponent(fd.get("phone"))}`);
        const data = await res.json();
        if (!res.ok) {
          state.trackedOrder = null;
          state.trackError = data.error || "سفارش یافت نشد.";
        } else {
          state.trackError = "";
          state.trackedOrder = data.order;
        }
        render();
      });
    }
  }

  window.addEventListener("popstate", () => {
    state.route = location.pathname + location.search;
    syncRouteData();
  });

  // Auto-advance hero banner subtly
  setInterval(() => {
    if (location.pathname === "/" && !state.megaOpen && !state.cartOpen && !state.mobileMenuOpen) {
      state.heroIndex = (state.heroIndex + 1) % HERO_SLIDES.length;
      render();
    }
  }, 6500);

  loadBootstrap();
})();
