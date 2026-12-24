(() => {
  "use strict";

  const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  const STATUS_LABELS = {
    pending: "در انتظار تایید",
    processing: "در حال آماده‌سازی",
    shipped: "تحویل به پست/پیک",
    delivered: "تحویل داده شد",
    cancelled: "لغو شده",
  };
  const IMAGE_PRESETS = [
    { label: "اسپرسوساز استیل", url: "/images/espresso.jpg" },
    { label: "سرخ‌کن بدون روغن", url: "/images/airfryer.jpg" },
    { label: "همزن کاسه‌دار", url: "/images/mixer.jpg" },
    { label: "مخلوط‌کن شیشه‌ای", url: "/images/blender.jpg" },
    { label: "جارو شارژی", url: "/images/vacuum.jpg" },
    { label: "یخچال ساید بای ساید", url: "/assets/appliances/fridge.svg" },
    { label: "ماشین لباسشویی", url: "/assets/appliances/washing_machine.svg" },
    { label: "ماشین ظرفشویی", url: "/assets/appliances/dishwasher.svg" },
    { label: "مایکروویو", url: "/assets/appliances/microwave.svg" },
    { label: "فر توکار", url: "/assets/appliances/oven.svg" },
    { label: "کتری برقی", url: "/assets/appliances/kettle.svg" },
    { label: "سرویس قابلمه", url: "/assets/appliances/cookware.svg" },
  ];

  // Bearer token held strictly in memory (never localStorage)
  const state = {
    token: "",
    authStatus: null,
    authError: "",
    tab: "overview",
    overview: null,
    products: [],
    orders: [],
    notice: "",
  };

  function esc(v) {
    return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fa(n) { return String(n ?? "").replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]); }
  function priceFa(n) { return fa(Math.round(Number(n) || 0).toLocaleString("en-US")); }

  async function api(url, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(url, { ...opts, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطای ارتباط با سرور");
    return data;
  }

  function showNotice(msg) {
    state.notice = msg;
    render();
    setTimeout(() => { state.notice = ""; render(); }, 2800);
  }

  async function loadAll() {
    const [ov, pr, or] = await Promise.all([
      api("/api/admin/overview"),
      fetch("/api/products?limit=100").then((r) => r.json()),
      api("/api/admin/orders"),
    ]);
    state.overview = ov;
    state.products = pr.products || [];
    state.orders = or.orders || [];
    render();
  }

  function render() {
    const root = document.getElementById("admin-app");
    if (!state.token) {
      const claimMode = state.authStatus && !state.authStatus.configured;
      root.innerHTML = `<div style="max-width:420px;margin:70px auto;padding:0 16px">
        <div class="panel">
          <h1 style="margin:0 0 8px;font-size:20px">${claimMode ? "راه‌اندازی اولیه پنل مدیریت" : "ورود به پنل مدیریت"}</h1>
          <p style="margin:0 0 20px;font-size:13px;color:#5b6472;line-height:1.8">
            ${claimMode ? "برای اولین ورود، یک رمز عبور قوی (حداقل ۶ کاراکتر) تعیین کنید تا دسترسی مدیریت فروشگاه ایمن شود." : "رمز عبور مدیریت فروشگاه را وارد کنید."}
          </p>
          <form id="auth-form">
            <div class="field"><label>رمز عبور</label><input class="input" type="password" name="password" dir="ltr" required /></div>
            ${claimMode ? `<div class="field"><label>تکرار رمز عبور</label><input class="input" type="password" name="confirm" dir="ltr" required /></div>` : ""}
            ${state.authError ? `<div class="alert alert-error">${esc(state.authError)}</div>` : ""}
            <button type="submit" class="btn btn-dark" style="width:100%">${claimMode ? "ثبت رمز و ورود" : "ورود به پنل"}</button>
          </form>
        </div>
      </div>`;
      document.getElementById("auth-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const password = String(fd.get("password") || "");
        if (claimMode && password !== String(fd.get("confirm") || "")) {
          state.authError = "رمز عبور و تکرار آن یکسان نیستند.";
          render();
          return;
        }
        try {
          const data = await api(claimMode ? "/api/admin/auth/claim" : "/api/admin/auth/login", {
            method: "POST",
            body: JSON.stringify({ password }),
          });
          state.token = data.token;
          state.authError = "";
          await loadAll();
        } catch (err) {
          state.authError = err.message;
          render();
        }
      });
      return;
    }

    const ov = state.overview;
    if (!ov) {
      root.innerHTML = `<div class="admin-shell">در حال بارگذاری...</div>`;
      return;
    }

    let content = "";
    if (state.tab === "overview") {
      content = `<div class="stats-grid">
          <div class="stat-card"><span>کل محصولات</span><strong>${fa(ov.stats.productCount)}</strong></div>
          <div class="stat-card"><span>محصولات موجود</span><strong>${fa(ov.stats.inStockCount)}</strong></div>
          <div class="stat-card"><span>دسته‌بندی‌های درختی</span><strong>${fa(ov.stats.categoryCount)}</strong></div>
          <div class="stat-card"><span>سفارش‌های ثبت‌شده</span><strong>${fa(ov.stats.orderCount)}</strong></div>
        </div>
        <div class="panel">
          <h2 style="margin:0 0 8px;font-size:16px">وضعیت اتصال به ترب و گوگل</h2>
          <p style="font-size:13px;color:#5b6472;margin:0 0 14px">دیتابیس SQLite داخلی فعال است و تمامی تغییرات بلافاصله روی سایت و خروجی ترب اعمال می‌شوند.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn btn-outline" href="${esc(ov.torobEndpoint)}" target="_blank" rel="noreferrer">فید ترب (/api/torob/products)</a>
            <a class="btn btn-outline" href="${esc(ov.sitemapUrl)}" target="_blank" rel="noreferrer">نقشه سایت (/sitemap.xml)</a>
            <a class="btn btn-outline" href="/" target="_blank">مشاهده فروشگاه</a>
          </div>
        </div>`;
    } else if (state.tab === "products") {
      content = `<form id="add-prod-form" class="panel" style="margin-bottom:20px">
          <h2 style="margin:0 0 14px;font-size:16px">افزودن محصول جدید</h2>
          <div class="form-grid-3">
            <div class="field"><label>نام محصول *</label><input class="input" name="title" required /></div>
            <div class="field"><label>کد کالا (SKU)</label><input class="input" name="page_unique" dir="ltr" /></div>
            <div class="field"><label>قیمت فروش (تومان) *</label><input class="input" name="current_price" type="number" required /></div>
            <div class="field"><label>قیمت قبل تخفیف</label><input class="input" name="old_price" type="number" /></div>
            <div class="field"><label>موجودی</label><input class="input" name="stock" type="number" value="10" /></div>
            <div class="field"><label>دسته‌بندی</label>
              <select class="input" name="category_id">${ov.categoriesFlat.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
            </div>
            <div class="field"><label>برند</label>
              <select class="input" name="brand_id">${ov.brands.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join("")}</select>
            </div>
            <div class="field"><label>تصویر محلی</label>
              <select class="input" name="image_url">${IMAGE_PRESETS.map((p) => `<option value="${esc(p.url)}">${esc(p.label)}</option>`).join("")}</select>
            </div>
            <div class="field"><label>گارانتی</label><input class="input" name="guarantee" value="۱۸ ماه گارانتی شرکتی" /></div>
          </div>
          <div class="field"><label>توضیح کوتاه (برای سئو و ترب)</label><input class="input" name="short_desc" /></div>
          <button type="submit" class="btn btn-primary">ذخیره محصول</button>
        </form>
        <div class="panel table-wrap" style="padding:0">
          <table class="data-table">
            <thead><tr><th>کد</th><th>محصول</th><th>دسته‌بندی</th><th>قیمت (تومان)</th><th>موجودی</th><th>عملیات</th></tr></thead>
            <tbody>
              ${state.products.map((p) => `<tr>
                <td dir="ltr" style="font-size:12px">${esc(p.page_unique)}</td>
                <td><strong>${esc(p.title)}</strong></td>
                <td>${esc(p.category_name)}</td>
                <td>${priceFa(p.current_price)}</td>
                <td><button class="btn btn-light" style="height:30px;padding:0 10px;font-size:11px;color:${p.stock > 0 ? "#065f46" : "#b91c2c"}" data-toggle-stock="${p.id}" data-cur-stock="${p.stock}">${p.stock > 0 ? `موجود (${fa(p.stock)})` : "ناموجود"}</button></td>
                <td><button class="btn btn-outline" style="height:30px;padding:0 10px;font-size:11px" data-del-prod="${p.id}">حذف</button></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>`;
    } else if (state.tab === "categories") {
      content = `<div class="form-grid-2" style="align-items:start">
        <form id="add-cat-form" class="panel">
          <h2 style="margin:0 0 14px;font-size:16px">افزودن دسته یا زیردسته جدید</h2>
          <div class="field"><label>نام دسته *</label><input class="input" name="name" required /></div>
          <div class="field"><label>دسته والد (درختی)</label>
            <select class="input" name="parent_id"><option value="">دسته اصلی (سطح ۱)</option>${ov.categoriesFlat.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
          </div>
          <div class="field"><label>توضیحات سئو</label><textarea class="textarea" name="description" rows="2"></textarea></div>
          <button type="submit" class="btn btn-primary" style="width:100%">ثبت در درخت دسته‌بندی</button>
        </form>
        <div class="panel" style="padding:0">
          <div style="padding:14px 18px;border-bottom:1px solid #e4e7ec;font-weight:700">دسته‌بندی‌های فعلی (${fa(ov.categoriesFlat.length)})</div>
          <div style="max-height:460px;overflow-y:auto">
            ${ov.categoriesFlat.map((c) => {
              const parent = ov.categoriesFlat.find((x) => x.id === c.parent_id);
              return `<div style="padding:11px 18px;border-bottom:1px solid #f2f4f7;display:flex;justify-content:space-between;align-items:center">
                <div><strong>${esc(c.name)}</strong><div style="font-size:11px;color:#6b7280">${parent ? `زیرمجموعه: ${esc(parent.name)}` : "سطح ۱"} · ${fa(c.product_count || 0)} کالا</div></div>
                <button class="btn btn-outline" style="height:28px;padding:0 10px;font-size:11px" data-del-cat="${c.id}">حذف</button>
              </div>`;
            }).join("")}
          </div>
        </div>
      </div>`;
    } else if (state.tab === "orders") {
      content = `<div class="panel table-wrap" style="padding:0">
        ${state.orders.length === 0 ? `<div style="padding:48px;text-align:center;color:#6b7280">هنوز سفارشی ثبت نشده است.</div>` : `
          <table class="data-table">
            <thead><tr><th>کد سفارش</th><th>مشتری</th><th>شهر</th><th>مبلغ کل</th><th>وضعیت</th></tr></thead>
            <tbody>
              ${state.orders.map((o) => `<tr>
                <td dir="ltr"><strong>${esc(o.order_code)}</strong></td>
                <td>${esc(o.customer_name)}<div style="font-size:11px;color:#6b7280">${esc(o.phone)}</div></td>
                <td>${esc(o.province)}، ${esc(o.city)}</td>
                <td>${priceFa(o.total_amount)} تومان</td>
                <td><select class="select" data-order-status="${o.id}">${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></td>
              </tr>`).join("")}
            </tbody>
          </table>`}
      </div>`;
    } else if (state.tab === "torob") {
      content = `<div class="panel" style="margin-bottom:20px">
          <h2 style="margin:0 0 8px;font-size:16px">آدرس‌های رسمی ترب و سئو</h2>
          <p style="font-size:13px;color:#5b6472;margin:0 0 16px">آدرس اول را در پنل فروشگاه‌های ترب ثبت کنید. ساختار خروجی مطابق استاندارد API نسخه ۳ ترب است.</p>
          ${[
            ["وب‌سرویس محصولات ترب", ov.torobEndpoint],
            ["نقشه سایت گوگل", ov.sitemapUrl],
            ["فایل Robots.txt", ov.robotsUrl],
          ].map(([label, url]) => `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:12px;background:#f6f7f9;border:1px solid #e4e7ec;border-radius:10px;margin-bottom:10px">
            <div><strong style="font-size:13px">${esc(label)}</strong><div dir="ltr" style="font-size:12px;color:#4b5563">${esc(url)}</div></div>
            <a class="btn btn-dark" style="height:34px;font-size:12px" href="${esc(url)}" target="_blank" rel="noreferrer">مشاهده</a>
          </div>`).join("")}
        </div>
        <div class="panel">
          <h3 style="margin:0 0 12px;font-size:14px">پیش‌نمایش زنده JSON ترب</h3>
          <pre class="code-pre">${esc(JSON.stringify(ov.torobSample, null, 2))}</pre>
        </div>`;
    } else if (state.tab === "settings") {
      const s = ov.settings;
      content = `<form id="settings-form" class="panel" style="max-width:640px">
        <h2 style="margin:0 0 16px;font-size:16px">تنظیمات عمومی فروشگاه</h2>
        ${[
          ["store_name", "نام فروشگاه"],
          ["store_phone", "تلفن ثابت"],
          ["store_mobile", "شماره پشتیبانی"],
          ["store_address", "نشانی فروشگاه"],
          ["working_hours", "ساعات کاری"],
          ["free_shipping_threshold", "حداقل خرید برای ارسال رایگان (تومان)"],
          ["flat_shipping_cost", "هزینه ارسال عادی (تومان)"],
        ].map(([k, l]) => `<div class="field"><label>${esc(l)}</label><input class="input" name="${k}" value="${esc(s[k] || "")}" /></div>`).join("")}
        <button type="submit" class="btn btn-primary">ذخیره تنظیمات</button>
      </form>`;
    }

    root.innerHTML = `<div class="admin-shell">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:20px">
        <div>
          <h1 style="margin:0;font-size:22px">پنل مدیریت فروشگاه</h1>
          <div style="font-size:12px;color:#6b7280;margin-top:2px">این صفحه در سایت عمومی لینک ندارد و فقط از طریق آدرس /admin در دسترس است.</div>
        </div>
        <button class="btn btn-outline" id="logout-btn" style="height:36px">خروج</button>
      </div>
      ${state.notice ? `<div class="alert alert-ok">${esc(state.notice)}</div>` : ""}
      <div class="admin-tabs">
        ${[
          ["overview", "خلاصه"],
          ["products", "محصولات"],
          ["categories", "دسته‌بندی درختی"],
          ["orders", "سفارش‌ها"],
          ["torob", "اتصال ترب و سئو"],
          ["settings", "تنظیمات"],
        ].map(([id, label]) => `<button class="admin-tab ${state.tab === id ? "active" : ""}" data-tab="${id}">${label}</button>`).join("")}
      </div>
      ${content}
    </div>`;

    document.querySelectorAll("[data-tab]").forEach((b) => {
      b.addEventListener("click", () => { state.tab = b.getAttribute("data-tab"); render(); });
    });
    document.getElementById("logout-btn").addEventListener("click", async () => {
      await api("/api/admin/auth/logout", { method: "POST" }).catch(() => {});
      state.token = "";
      render();
    });

    const addProd = document.getElementById("add-prod-form");
    if (addProd) addProd.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(addProd);
      await api("/api/admin/products", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      await loadAll();
      showNotice("محصول جدید ذخیره و به فید ترب اضافه شد.");
    });

    document.querySelectorAll("[data-toggle-stock]").forEach((b) => {
      b.addEventListener("click", async () => {
        const cur = Number(b.getAttribute("data-cur-stock"));
        await api(`/api/admin/products/${b.getAttribute("data-toggle-stock")}`, {
          method: "PUT",
          body: JSON.stringify({ stock: cur > 0 ? 0 : 10 }),
        });
        await loadAll();
        showNotice("موجودی کالا به‌روز شد.");
      });
    });
    document.querySelectorAll("[data-del-prod]").forEach((b) => {
      b.addEventListener("click", async () => {
        await api(`/api/admin/products/${b.getAttribute("data-del-prod")}`, { method: "DELETE" });
        await loadAll();
        showNotice("محصول حذف شد.");
      });
    });

    const addCat = document.getElementById("add-cat-form");
    if (addCat) addCat.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(addCat);
      await api("/api/admin/categories", { method: "POST", body: JSON.stringify(Object.fromEntries(fd.entries())) });
      await loadAll();
      showNotice("دسته جدید در ساختار درختی ثبت شد.");
    });
    document.querySelectorAll("[data-del-cat]").forEach((b) => {
      b.addEventListener("click", async () => {
        await api(`/api/admin/categories/${b.getAttribute("data-del-cat")}`, { method: "DELETE" });
        await loadAll();
        showNotice("دسته حذف شد.");
      });
    });

    document.querySelectorAll("[data-order-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await api(`/api/admin/orders/${sel.getAttribute("data-order-status")}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: sel.value }),
        });
        showNotice("وضعیت سفارش به‌روز شد.");
      });
    });

    const setForm = document.getElementById("settings-form");
    if (setForm) setForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(setForm);
      await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(Object.fromEntries(fd.entries())) });
      await loadAll();
      showNotice("تنظیمات ذخیره شد.");
    });
  }

  fetch("/api/admin/auth/status")
    .then((r) => r.json())
    .then((d) => { state.authStatus = d; render(); })
    .catch(() => { state.authStatus = { configured: true }; render(); });
})();
