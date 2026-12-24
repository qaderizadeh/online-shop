import { db, setSetting } from "./db.js";

const IMG_ESPRESSO = "/images/espresso.jpg";
const IMG_AIRFRYER = "/images/airfryer.jpg";
const IMG_MIXER = "/images/mixer.jpg";
const IMG_BLENDER = "/images/blender.jpg";
const IMG_VACUUM = "/images/vacuum.jpg";

export function seedIfEmpty() {
  const existing = db.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get();
  if (existing.cnt > 0) return;

  setSetting("store_name", "دومینو کالا");
  setSetting("store_tagline", "مرجع تخصصی لوازم خانگی و آشپزخانه اصل");
  setSetting("store_phone", "۰۲۱-۹۱۰۱۰۹۳۳");
  setSetting("store_mobile", "۰۹۱۲۱۷۶۹۵۲۱");
  setSetting("store_email", "info@dominokala.local");
  setSetting(
    "store_address",
    "تهران، سه‌راه امین حضور، ابتدای خیابان امیرکبیر شرقی، نبش کوچه توکلی، پلاک ۴۳، فروشگاه دومینو کالا"
  );
  setSetting("working_hours", "شنبه تا پنج‌شنبه ۹ الی ۲۱ · جمعه‌ها ۱۰ الی ۱۴");
  setSetting("free_shipping_threshold", "15000000");
  setSetting("flat_shipping_cost", "180000");
  setSetting("torob_enabled", "1");

  const brandStmt = db.prepare(
    `INSERT INTO brands (name, name_en, slug, country) VALUES (?, ?, ?, ?)`
  );
  const brandsData = [
    ["بوش", "Bosch", "bosch", "آلمان"],
    ["فیلیپس", "Philips", "philips", "هلند"],
    ["دلونگی", "De'Longhi", "delonghi", "ایتالیا"],
    ["نینجا", "Ninja", "ninja", "آمریکا"],
    ["تفال", "Tefal", "tefal", "فرانسه"],
    ["اسمگ", "Smeg", "smeg", "ایتالیا"],
    ["براون", "Braun", "braun", "آلمان"],
    ["ال‌جی", "LG", "lg", "کره جنوبی"],
    ["سامسونگ", "Samsung", "samsung", "کره جنوبی"],
    ["شیائومی", "Xiaomi", "xiaomi", "چین"],
    ["پاناسونیک", "Panasonic", "panasonic", "ژاپن"],
    ["مولینکس", "Moulinex", "moulinex", "فرانسه"],
  ];
  const brandIds = new Map();
  for (const [name, nameEn, slug, country] of brandsData) {
    const res = brandStmt.run(name, nameEn, slug, country);
    brandIds.set(slug, Number(res.lastInsertRowid));
  }

  const catStmt = db.prepare(
    `INSERT INTO categories (name, slug, parent_id, description, icon_key, image_url, sort_order, is_featured)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const catIds = new Map();
  const addCat = (name, slug, parentSlug, description, iconKey, imageUrl, sortOrder, isFeatured = 0) => {
    const parentId = parentSlug ? catIds.get(parentSlug) ?? null : null;
    const res = catStmt.run(name, slug, parentId, description, iconKey, imageUrl, sortOrder, isFeatured);
    catIds.set(slug, Number(res.lastInsertRowid));
  };

  // Level 1 Roots
  addCat("لوازم آشپزخانه", "kitchen-appliances", null, "مجموعه کامل لوازم برقی و غیربرقی آشپزخانه مدرن", "utensils", IMG_MIXER, 1, 1);
  addCat("نوشیدنی‌ساز", "beverage-makers", null, "اسپرسوساز، قهوه‌ساز، چای‌ساز، کتری برقی و آبمیوه‌گیری", "coffee", IMG_ESPRESSO, 2, 1);
  addCat("پخت‌وپز و آماده‌سازی غذا", "cooking-prep", null, "سرخ‌کن بدون روغن، پلوپز، غذاساز، مخلوط‌کن و چرخ گوشت", "flame", IMG_AIRFRYER, 3, 1);
  addCat("لوازم برقی بزرگ", "large-appliances", null, "یخچال و فریزر، ماشین لباسشویی، ماشین ظرفشویی و فر توکار", "fridge", "/assets/appliances/fridge.svg", 4, 1);
  addCat("شستشو و نظافت", "cleaning", null, "جاروبرقی، جارو شارژی، جارو رباتیک و اتو بخار", "sparkles", IMG_VACUUM, 5, 1);
  addCat("ظروف و ابزار آشپزخانه", "cookware-tools", null, "سرویس قابلمه، ست چاقو و ابزار دقیق آشپزی", "chef", "/assets/appliances/cookware.svg", 6, 1);
  addCat("زیبایی و شخصی برقی", "personal-care", null, "سشوار حرفه‌ای، اتو مو و لوازم مراقبت شخصی", "wind", "/assets/appliances/hair_dryer.svg", 7, 1);

  // Level 2 & 3 nested tree
  addCat("ماشین آشپزخانه و همزن", "mixers-kitchen-machines", "kitchen-appliances", "همزن ایستاده، دستی و ماشین آشپزخانه چندکاره", "utensils", IMG_MIXER, 1, 0);
  addCat("توستر و ساندویچ‌ساز", "toasters-grills", "kitchen-appliances", "توستر نان، آون توستر و ساندویچ‌ساز گریل", "flame", "/assets/appliances/toaster.svg", 2, 0);
  addCat("مایکروویو و سولاردام", "microwaves-solardom", "kitchen-appliances", "انواع مایکروویو رومیزی و توکار با گریل", "flame", "/assets/appliances/microwave.svg", 3, 0);
  addCat("همزن کاسه‌دار", "stand-mixers", "mixers-kitchen-machines", "همزن‌های قدرتمند با کاسه استیل و سری خمیرزن", "utensils", IMG_MIXER, 1, 0);
  addCat("همزن دستی", "hand-mixers", "mixers-kitchen-machines", "همزن‌های سبک و خوش‌دست برای مصرف روزمره", "utensils", IMG_MIXER, 2, 0);

  addCat("اسپرسوساز و قهوه‌ساز", "espresso-coffee", "beverage-makers", "اسپرسوساز نیمه‌صنعتی، خانگی و قهوه‌ساز فیلتری", "coffee", IMG_ESPRESSO, 1, 1);
  addCat("چای‌ساز و کتری برقی", "tea-kettles", "beverage-makers", "کتری برقی استیل، پیرکس و چای‌ساز روهمی و کنارهمی", "coffee", "/assets/appliances/kettle.svg", 2, 0);
  addCat("آبمیوه‌گیری و اسموتی‌ساز", "juicers-smoothie", "beverage-makers", "آبمیوه‌گیری تک‌کاره، چندکاره و مخلوط‌کن شیشه‌ای", "coffee", "/assets/appliances/juicer.svg", 3, 0);
  addCat("اسپرسوساز نیمه‌صنعتی", "semi-pro-espresso", "espresso-coffee", "اسپرسوسازهای ۱۵ تا ۲۰ بار با نازل بخار حرفه‌ای", "coffee", IMG_ESPRESSO, 1, 0);
  addCat("اسپرسوساز تمام‌اتوماتیک", "auto-espresso", "espresso-coffee", "دستگاه‌های با آسیاب سرخود و سیستم کاپوچینوساز", "coffee", IMG_ESPRESSO, 2, 0);

  addCat("سرخ‌کن بدون روغن", "air-fryers", "cooking-prep", "ایرفرایرهای دیجیتال و دو سبد کم‌مصرف", "flame", IMG_AIRFRYER, 1, 1);
  addCat("پلوپز و آرام‌پز", "rice-multi-cookers", "cooking-prep", "پلوپز دیجیتال، مولتی‌کوکر و زودپز برقی", "flame", "/assets/appliances/rice_cooker.svg", 2, 0);
  addCat("مخلوط‌کن و خردکن", "blenders-choppers", "cooking-prep", "مخلوط‌کن پرقدرت با پارچ شیشه‌ای و خردکن", "utensils", IMG_BLENDER, 3, 0);
  addCat("چرخ گوشت و غذاساز", "meat-grinders-processors", "cooking-prep", "چرخ گوشت‌های پرقدرت گیربکسی و غذاساز کامل", "utensils", "/assets/appliances/meat_grinder.svg", 4, 0);
  addCat("سرخ‌کن تک سبد", "single-basket-airfryer", "air-fryers", "مناسب خانواده‌های ۲ تا ۵ نفره با ظرفیت ۴ تا ۷ لیتر", "flame", IMG_AIRFRYER, 1, 0);
  addCat("سرخ‌کن دو سبد", "dual-basket-airfryer", "air-fryers", "قابلیت پخت همزمان دو غذای متفاوت", "flame", IMG_AIRFRYER, 2, 0);

  addCat("یخچال و فریزر", "refrigerators", "large-appliances", "ساید بای ساید، دوقلو و کمبی با موتور اینورتر", "fridge", "/assets/appliances/fridge.svg", 1, 0);
  addCat("ماشین لباسشویی", "washing-machines", "large-appliances", "لباسشویی‌های ۸ تا ۱۲ کیلویی کم‌مصرف اینورتر", "fridge", "/assets/appliances/washing_machine.svg", 2, 0);
  addCat("ماشین ظرفشویی", "dishwashers", "large-appliances", "ظرفشویی‌های ۱۲ تا ۱۵ نفره ایستاده و توکار", "fridge", "/assets/appliances/dishwasher.svg", 3, 0);
  addCat("اجاق گاز و فر توکار", "ovens-stoves", "large-appliances", "فر برقی توکار و اجاق صفحه‌ای شیشه‌ای و استیل", "flame", "/assets/appliances/oven.svg", 4, 0);
  addCat("ساید بای ساید", "side-by-side", "refrigerators", "یخچال فریزرهای ساید بای ساید با آبسردکن و یخ‌ساز", "fridge", "/assets/appliances/fridge.svg", 1, 0);
  addCat("یخچال دوقلو", "twin-fridge", "refrigerators", "یخچال و فریزر مجزا با بیشترین فضای نگهداری", "fridge", "/assets/appliances/fridge.svg", 2, 0);

  addCat("جارو شارژی", "cordless-vacuums", "cleaning", "جاروهای بی‌سیم سبک و قدرتمند با پایه ایستاده", "sparkles", IMG_VACUUM, 1, 1);
  addCat("جارو رباتیک", "robot-vacuums", "cleaning", "ربات‌های هوشمند جارو و تی‌کش با نقشه‌برداری لیزری", "sparkles", "/assets/appliances/robot_vacuum.svg", 2, 0);
  addCat("اتو بخار", "steam-irons", "cleaning", "اتو بخار سرامیکی و بخارگر ایستاده ضد رسوب", "sparkles", "/assets/appliances/iron.svg", 3, 0);

  addCat("سرویس قابلمه و پخت‌وپز", "cookware-sets", "cookware-tools", "قابلمه‌های چدن، گرانیتی و استیل ضدزنگ", "chef", "/assets/appliances/cookware.svg", 1, 0);
  addCat("سرویس چاقو آشپزخانه", "knife-sets", "cookware-tools", "ست‌های چاقو استیل آلمانی با پایه چوبی", "chef", "/assets/appliances/knife_set.svg", 2, 0);

  addCat("سشوار حرفه‌ای", "hair-dryers", "personal-care", "سشوارهای آیونیک با موتور AC سالنی و خانگی", "wind", "/assets/appliances/hair_dryer.svg", 1, 0);

  const prodStmt = db.prepare(`
    INSERT INTO products (
      page_unique, slug, title, subtitle, brand_id, category_id,
      current_price, old_price, stock, availability, image_url, gallery_json,
      colors_json, specs_json, guarantee, short_desc, description,
      rating, review_count, is_featured, is_special_offer, date_added, date_updated
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400_000).toISOString();

  const products = [
    {
      sku: "DK-1001",
      slug: "delonghi-ec685-espresso-machine",
      title: "اسپرسوساز نیمه‌صنعتی دلونگی مدل Dedica EC685.M",
      subtitle: "De'Longhi Dedica Style EC685.M Stainless Steel",
      brand: "delonghi",
      cat: "semi-pro-espresso",
      price: 18900000,
      oldPrice: 21500000,
      stock: 14,
      image: IMG_ESPRESSO,
      gallery: [IMG_ESPRESSO, "/assets/appliances/kettle.svg"],
      colors: [{ name: "نقره‌ای استیل", hex: "#B8BEC6" }, { name: "مشکی مات", hex: "#1F242C" }, { name: "قرمز کارمین", hex: "#C81E2D" }],
      specs: { "توان مصرفی": "۱۳۵۰ وات", "فشار بخار": "۱۵ بار", "ظرفیت مخزن آب": "۱.۱ لیتر", "سیستم گرمایش": "ترمو‌بلاک سریع (۴۰ ثانیه)", "نازل بخار": "دارد", "ابعاد": "۱۴.۹ × ۳۳ × ۳۰.۳ سانتی‌متر", "جنس بدنه": "استیل ضدزنگ برس‌خورده" },
      guarantee: "۱۸ ماه گارانتی شرکتی دلونگی سرویس",
      shortDesc: "طراحی باریک ۱۵ سانتی‌متری با بدنه تمام استیل، فشار واقعی ۱۵ بار و آماده به کار در ۴۰ ثانیه.",
      description: "اسپرسوساز دلونگی مدل Dedica EC685 یکی از محبوب‌ترین دستگاه‌های خانگی برای تهیه اسپرسو، کاپوچینو و لاته با کیفیت کافی‌شاپی است. عرض باریک ۱۵ سانتی‌متری باعث می‌شود در کوچک‌ترین آشپزخانه‌ها به‌راحتی جا بگیرد.",
      rating: 4.8, reviewCount: 42, featured: 1, special: 1, days: 1,
    },
    {
      sku: "DK-1002",
      slug: "philips-hd9285-xxl-air-fryer",
      title: "سرخ‌کن بدون روغن فیلیپس مدل HD9285 ظرفیت ۷.۲ لیتر",
      subtitle: "Philips Essential Connected Airfryer XXL HD9285/90",
      brand: "philips",
      cat: "single-basket-airfryer",
      price: 16400000,
      oldPrice: 18900000,
      stock: 9,
      image: IMG_AIRFRYER,
      colors: [{ name: "مشکی کربنی", hex: "#1C1F24" }, { name: "نقره‌ای تیره", hex: "#4B5563" }],
      specs: { "توان مصرفی": "۲۰۰۰ وات", "ظرفیت سبد": "۷.۲ لیتر (۱.۴ کیلوگرم)", "فناوری پخت": "Rapid Air گردش هوای ۳۶۰ درجه", "برنامه‌های پخت": "۱۶ برنامه هوشمند پیش‌فرض", "پنل کنترل": "لمسی دیجیتال", "محدوده دما": "۴۰ تا ۲۰۰ درجه سانتی‌گراد" },
      guarantee: "۲۴ ماه گارانتی شکوفا سرویس",
      shortDesc: "پخت سریع و ترد با ۹۰ درصد چربی کمتر، مناسب خانواده‌های تا ۶ نفر با ۱۶ برنامه پخت خودکار.",
      description: "سرخ‌کن بدون روغن فیلیپس مدل HD9285 با ظرفیت بزرگ ۷.۲ لیتری و فناوری Rapid Air غذای شما را از بیرون برشته و از درون آبدار آماده می‌کند.",
      rating: 4.9, reviewCount: 68, featured: 1, special: 1, days: 2,
    },
    {
      sku: "DK-1003",
      slug: "bosch-mum5-stand-mixer",
      title: "همزن کاسه‌دار حرفه‌ای بوش سری ۶ مدل MUM58K20",
      subtitle: "Bosch CreationLine Stand Mixer 1000W",
      brand: "bosch",
      cat: "stand-mixers",
      price: 22800000,
      oldPrice: 25400000,
      stock: 7,
      image: IMG_MIXER,
      colors: [{ name: "زغالی مات", hex: "#2A2E35" }, { name: "استیل نقره‌ای", hex: "#9CA3AF" }],
      specs: { "توان موتور": "۱۰۰۰ وات", "ظرفیت کاسه": "۳.۹ لیتر استیل ضدزنگ", "تعداد سرعت": "۷ سرعته + عملکرد لحظه‌ای", "حرکت همزن": "۳D Planetary Mixing سه‌بعدی", "اقلام همراه": "همزن سیمی، قلاب خمیرزن، سری مخلوط‌کن" },
      guarantee: "۲۴ ماه گارانتی رسمی بوش سرویس",
      shortDesc: "موتور ۱۰۰۰ واتی کم‌صدا با سیستم همزن سه‌بعدی برای ورز دادن خمیرهای سنگین و شیرینی‌پزی دقیق.",
      description: "همزن کاسه‌دار و ماشین آشپزخانه بوش با بدنه مقاوم و گیربکس فلزی، ترکیب ایده‌آلی از قدرت و ظرافت برای علاقه‌مندان به کیک و نان خانگی است.",
      rating: 4.8, reviewCount: 31, featured: 1, special: 1, days: 3,
    },
    {
      sku: "DK-1004",
      slug: "ninja-bn750-glass-blender",
      title: "مخلوط‌کن حرفه‌ای پارچ شیشه‌ای نینجا مدل BN750",
      subtitle: "Ninja Foodi Power Blender 1200W",
      brand: "ninja",
      cat: "blenders-choppers",
      price: 11200000,
      oldPrice: 12900000,
      stock: 18,
      image: IMG_BLENDER,
      colors: [{ name: "دودی برس‌خورده", hex: "#374151" }, { name: "مشکی", hex: "#111827" }],
      specs: { "توان موتور": "۱۲۰۰ وات واقعی", "ظرفیت پارچ": "۱.۸ لیتر شیشه مقاوم حرارتی", "تعداد تیغه": "۶ تیغه استیل ژاپنی ضدزنگ", "عملکردها": "یخ‌خردکن، اسموتی، پالس" },
      guarantee: "۱۸ ماه گارانتی شرکتی",
      shortDesc: "پارچ شیشه‌ای ضخیم ۱.۸ لیتری، موتور ۱۲۰۰ واتی با قابلیت خرد کردن کامل یخ و تهیه اسموتی‌های مخملی.",
      description: "مخلوط‌کن نینجا با طراحی صنعتی و پیچ تنظیم دقیق چرخشی، از پس سخت‌ترین مواد غذایی از جمله یخ، مغزیجات و میوه‌های منجمد برمی‌آید.",
      rating: 4.7, reviewCount: 26, featured: 1, special: 1, days: 4,
    },
    {
      sku: "DK-1005",
      slug: "xiaomi-g11-cordless-vacuum",
      title: "جارو شارژی عصایی شیائومی مدل Vacuum Cleaner G11",
      subtitle: "Xiaomi Cordless Stick Vacuum Cleaner 185AW",
      brand: "xiaomi",
      cat: "cordless-vacuums",
      price: 14750000,
      oldPrice: 16900000,
      stock: 11,
      image: IMG_VACUUM,
      colors: [{ name: "خاکستری سربی", hex: "#4B5563" }],
      specs: { "قدرت مکش": "۱۸۵ ایر وات", "مدت کارکرد باتری": "تا ۶۰ دقیقه", "زمان شارژ": "۳.۵ ساعت", "نوع فیلتر": "HEPA چندلایه", "وزن بدنه": "۱.۶ کیلوگرم" },
      guarantee: "۱۸ ماه گارانتی تامین سرویس",
      shortDesc: "مکش فوق‌العاده ۱۸۵ ایر وات، باتری قابل تعویض ۶۰ دقیقه‌ای و برس ضد گره‌خوردگی مو.",
      description: "جارو شارژی شیائومی G11 با موتور براشلس پرقدرت و سنسور هوشمند تشخیص گردوغبار، توان مکش را به‌طور خودکار تنظیم می‌کند.",
      rating: 4.9, reviewCount: 54, featured: 1, special: 1, days: 5,
    },
    {
      sku: "DK-1006",
      slug: "ninja-af400-dual-basket-airfryer",
      title: "سرخ‌کن بدون روغن دو سبد نینجا مدل AF400 ظرفیت ۹.۵ لیتر",
      subtitle: "Ninja Foodi MAX Dual Zone Air Fryer",
      brand: "ninja",
      cat: "dual-basket-airfryer",
      price: 21600000,
      oldPrice: 24200000,
      stock: 6,
      image: IMG_AIRFRYER,
      colors: [{ name: "مشکی مات", hex: "#1F242C" }],
      specs: { "توان مصرفی": "۲۴۷۰ وات", "ظرفیت کل": "۹.۵ لیتر (دو کشو)", "تعداد برنامه پخت": "۶ برنامه تخصصی", "قابلیت Sync": "همگام‌سازی اتمام پخت" },
      guarantee: "۱۸ ماه گارانتی معتبر",
      shortDesc: "پخت همزمان دو غذای مستقل با زمان‌بندی هماهنگ، ایده‌آل برای مهمانی‌ها و خانواده‌های پرجمعیت.",
      description: "با سرخ‌کن دو سبد نینجا AF400 می‌توانید همزمان دو غذای مختلف را با دما و زمان‌بندی مجزا آماده کنید.",
      rating: 4.9, reviewCount: 37, featured: 1, special: 1, days: 6,
    },
    {
      sku: "DK-1007",
      slug: "delonghi-dinamica-auto-espresso",
      title: "اسپرسوساز تمام‌اتوماتیک دلونگی مدل Dinamica ECAM 350.55",
      subtitle: "De'Longhi Dinamica Automatic Bean-to-Cup",
      brand: "delonghi",
      cat: "auto-espresso",
      price: 54900000,
      oldPrice: 59500000,
      stock: 4,
      image: IMG_ESPRESSO,
      colors: [{ name: "مشکی پیانویی", hex: "#14181F" }, { name: "نقره‌ای", hex: "#9CA3AF" }],
      specs: { "توان مصرفی": "۱۴۵۰ وات", "فشار پمپ": "۱۵ بار", "آسیاب قهوه": "دارد (۱۳ درجه)", "مخزن شیر": "LatteCrema اتوماتیک", "مخزن دانه قهوه": "۳۰۰ گرم" },
      guarantee: "۲۴ ماه گارانتی دلونگی سرویس",
      shortDesc: "از دانه قهوه تا فنجان تنها با یک لمس؛ دارای مخزن شیر اتوماتیک و ۱۳ درجه تنظیم آسیاب.",
      description: "اسپرسوساز تمام‌اتوماتیک دلونگی Dinamica با آسیاب سرامیکی کم‌صدا و سیستم فوم‌ساز شیر LatteCrema بهترین انتخاب برای خانه و دفتر کار است.",
      rating: 4.9, reviewCount: 19, featured: 0, special: 0, days: 7,
    },
    {
      sku: "DK-1008",
      slug: "lg-gr-x257-side-by-side-fridge",
      title: "یخچال فریزر ساید بای ساید ال‌جی مدل X257 ظرفیت ۳۰ فوت",
      subtitle: "LG InstaView Door-in-Door Side-by-Side",
      brand: "lg",
      cat: "side-by-side",
      price: 118500000,
      oldPrice: 126000000,
      stock: 3,
      image: "/assets/appliances/fridge.svg",
      colors: [{ name: "استیل ضدلک", hex: "#B8BEC6" }, { name: "مشکی گرافیتی", hex: "#2A2E35" }],
      specs: { "ظرفیت": "۳۰ فوت (۶۷۴ لیتر)", "نوع موتور": "اینورتر خطی", "رتبه انرژی": "++A", "سیستم سرمایش": "بدون برفک Linear Cooling", "آبسردکن و یخ‌ساز": "متصل به آب شهری" },
      guarantee: "۱۰ سال ضمانت کمپرسور و ۱۸ ماه قطعات",
      shortDesc: "طراحی ساید بای ساید با موتور اینورتر خطی، مصرف انرژی پایین و گردش هوای چندگانه.",
      description: "یخچال فریزر ساید بای ساید ال‌جی مدل X257 با سیستم سرمایش یکنواخت طراوت مواد غذایی را دو برابر بیشتر حفظ می‌کند.",
      rating: 4.8, reviewCount: 28, featured: 1, special: 0, days: 8,
    },
    {
      sku: "DK-1009",
      slug: "bosch-wav28m-washing-machine",
      title: "ماشین لباسشویی بوش سری ۸ مدل WAV28M ظرفیت ۹ کیلوگرم",
      subtitle: "Bosch Serie 8 HomeProfessional 9kg 1400rpm",
      brand: "bosch",
      cat: "washing-machines",
      price: 58900000,
      oldPrice: 63200000,
      stock: 5,
      image: "/assets/appliances/washing_machine.svg",
      colors: [{ name: "سفید صدفی", hex: "#F3F4F6" }, { name: "نقره‌ای", hex: "#9CA3AF" }],
      specs: { "ظرفیت دیگ": "۹ کیلوگرم", "سرعت چرخش": "۱۴۰۰ دور در دقیقه", "نوع موتور": "EcoSilence Drive اینورتر", "مصرف انرژی": "+++A", "میزان صدا": "۴۷ دسی‌بل" },
      guarantee: "۲۴ ماه گارانتی بوش سرویس",
      shortDesc: "شستشوی بی‌صدا و کم‌مصرف ساخت آلمان با دیگ VarioDrum محافظ الیاف لباس.",
      description: "ماشین لباسشویی بوش سری ۸ با فناوری هوشمند تنظیم مصرف آب و لکه‌بری دقیق، هم در مصرف انرژی صرفه‌جویی می‌کند و هم عمر لباس‌ها را بالا می‌برد.",
      rating: 4.9, reviewCount: 33, featured: 1, special: 1, days: 9,
    },
    {
      sku: "DK-1010",
      slug: "bosch-sms6zci-dishwasher",
      title: "ماشین ظرفشویی ۱۴ نفره بوش سری ۶ مدل SMS6ZCI49E",
      subtitle: "Bosch Serie 6 Zeolith PerfectDry Dishwasher",
      brand: "bosch",
      cat: "dishwashers",
      price: 62500000,
      oldPrice: null,
      stock: 6,
      image: "/assets/appliances/dishwasher.svg",
      colors: [{ name: "استیل ضدخش", hex: "#AEB4BD" }, { name: "سفید", hex: "#F9FAFB" }],
      specs: { "ظرفیت": "۱۴ نفره", "تعداد سبد": "۳ سبد مجزا", "خشک‌کن": "زئولیت (Zeolith PerfectDry)", "مصرف آب": "۹.۵ لیتر", "میزان صدا": "۴۲ دسی‌بل" },
      guarantee: "۲۴ ماه گارانتی شرکتی",
      shortDesc: "خشک‌کن بی‌نقص زئولیت حتی برای ظروف پلاستیکی، با عملکرد کم‌صدای ۴۲ دسی‌بل.",
      description: "ماشین ظرفشویی سری ۶ بوش با فناوری معدنی زئولیت ظروف شیشه‌ای و پلاستیکی را کاملاً خشک و بدون لکه تحویل می‌دهد.",
      rating: 4.9, reviewCount: 24, featured: 0, special: 0, days: 10,
    },
    {
      sku: "DK-1011",
      slug: "samsung-ms23-microwave",
      title: "مایکروویو ۲۳ لیتر سامسونگ مدل MS23K3513",
      subtitle: "Samsung Ceramic Inside Solo Microwave 23L",
      brand: "samsung",
      cat: "microwaves-solardom",
      price: 9850000,
      oldPrice: 10900000,
      stock: 15,
      image: "/assets/appliances/microwave.svg",
      colors: [{ name: "مشکی مات", hex: "#1C2026" }, { name: "نقره‌ای", hex: "#9CA3AF" }],
      specs: { "ظرفیت": "۲۳ لیتر", "توان": "۸۰۰ وات", "پوشش داخلی": "سرامیک ضدخش", "یخ‌زدایی سریع": "دارد" },
      guarantee: "۱۸ ماه گارانتی سام سرویس",
      shortDesc: "محفظه داخلی سرامیکی با تمیزکاری آسان، یخ‌زدایی سریع و کنترل دیجیتال دقیق.",
      description: "مایکروویو ۲۳ لیتری سامسونگ همراه روزمره برای گرم‌کردن، یخ‌زدایی و پخت سریع غذاهای خانگی است.",
      rating: 4.6, reviewCount: 45, featured: 0, special: 0, days: 11,
    },
    {
      sku: "DK-1012",
      slug: "bosch-hbf534-builtin-oven",
      title: "فر برقی توکار بوش سری ۴ مدل HBF534ES0",
      subtitle: "Bosch Serie 4 Built-in Oven 66L Stainless",
      brand: "bosch",
      cat: "ovens-stoves",
      price: 38400000,
      oldPrice: 41900000,
      stock: 5,
      image: "/assets/appliances/oven.svg",
      colors: [{ name: "استیل و شیشه مشکی", hex: "#2A2E35" }],
      specs: { "ظرفیت محفظه": "۶۶ لیتر", "برنامه پخت": "۸ برنامه ۳D Hotair", "تمیزکننده": "EcoClean Direct", "شیشه درب": "سه‌جداره" },
      guarantee: "۲۴ ماه گارانتی رسمی",
      shortDesc: "پخت همزمان تا ۳ طبقه به‌صورت کاملاً یکنواخت با فناوری گردش هوای سه‌بعدی.",
      description: "فر توکار بوش سری ۴ علاوه بر زیبایی کابینت، گرما را در تمام سطوح سینی‌ها به‌صورت همسان توزیع می‌کند.",
      rating: 4.8, reviewCount: 16, featured: 0, special: 0, days: 12,
    },
    {
      sku: "DK-1013",
      slug: "smeg-klf03-electric-kettle",
      title: "کتری برقی استیل اسمگ مدل KLF03 ظرفیت ۱.۷ لیتر",
      subtitle: "Smeg 50's Retro Style Electric Kettle",
      brand: "smeg",
      cat: "tea-kettles",
      price: 12900000,
      oldPrice: 14200000,
      stock: 10,
      image: "/assets/appliances/kettle.svg",
      colors: [{ name: "استیل براق", hex: "#CBD0D6" }, { name: "مشکی مات", hex: "#1F242C" }, { name: "قرمز رترو", hex: "#B91C2C" }],
      specs: { "ظرفیت": "۱.۷ لیتر", "توان مصرفی": "۲۴۰۰ وات", "جنس بدنه": "استیل ضدزنگ", "قطع‌کن خودکار": "دارد" },
      guarantee: "۱۸ ماه گارانتی اسمگ ایران",
      shortDesc: "طراحی کلاسیک ایتالیایی با پایه چرخان ۳۶۰ درجه و سرعت جوش‌آوری بالا.",
      description: "کتری برقی اسمگ نماد طراحی ماندگار ایتالیایی روی کانتر آشپزخانه شماست.",
      rating: 4.8, reviewCount: 22, featured: 0, special: 0, days: 13,
    },
    {
      sku: "DK-1014",
      slug: "philips-hr1855-juicer",
      title: "آبمیوه‌گیری فیلیپس مدل HR1855/70 با فناوری QuickClean",
      subtitle: "Philips Viva Collection Juicer 700W",
      brand: "philips",
      cat: "juicers-smoothie",
      price: 8950000,
      oldPrice: 9900000,
      stock: 16,
      image: "/assets/appliances/juicer.svg",
      colors: [{ name: "مشکی", hex: "#1F242C" }],
      specs: { "توان مصرفی": "۷۰۰ وات", "ظرفیت پارچ": "۸۰۰ میلی‌لیتر", "دهانه ورودی": "۷۵ میلی‌متر", "فناوری شستشو": "QuickClean" },
      guarantee: "۲۴ ماه گارانتی شکوفا",
      shortDesc: "عصاره‌گیری تا ۲ لیتر آبمیوه در یک مرحله و شستشوی کامل در کمتر از یک دقیقه.",
      description: "آبمیوه‌گیری فیلیپس با صافی صیقلی الکترولیز شده به‌راحتی زیر آب شسته می‌شود.",
      rating: 4.7, reviewCount: 38, featured: 0, special: 1, days: 14,
    },
    {
      sku: "DK-1015",
      slug: "tefal-rk705-rice-cooker",
      title: "پلوپز چندکاره دیجیتال تفال مدل RK7051 ظرفیت ۱۰ نفره",
      subtitle: "Tefal Spherical Bowl Rice & Multi Cooker",
      brand: "tefal",
      cat: "rice-multi-cookers",
      price: 7850000,
      oldPrice: null,
      stock: 13,
      image: "/assets/appliances/rice_cooker.svg",
      colors: [{ name: "سفید خاکستری", hex: "#E5E7EB" }],
      specs: { "ظرفیت": "۵ لیتر (۱۰ نفره)", "توان": "۷۵۰ وات", "برنامه پخت": "۱۲ برنامه", "دیگ داخلی": "کروی نچسب ۵ لایه" },
      guarantee: "۲۴ ماه گارانتی تفال سرویس",
      shortDesc: "پخت یکنواخت برنج ایرانی، سوپ و خورش با قابلیت گرم‌نگه‌دارنده ۲۴ ساعته.",
      description: "پلوپز چندکاره تفال دانه‌های برنج را بدون ته‌گرفتن و به‌صورت کاملاً مجلسی دم می‌کند.",
      rating: 4.5, reviewCount: 19, featured: 0, special: 0, days: 15,
    },
    {
      sku: "DK-1016",
      slug: "panasonic-mk-zj3500-meat-grinder",
      title: "چرخ گوشت پرقدرت پاناسونیک مدل MK-ZJ3500 اصل ژاپن",
      subtitle: "Panasonic Heavy Duty Meat Grinder 3500W",
      brand: "panasonic",
      cat: "meat-grinders-processors",
      price: 19600000,
      oldPrice: 21800000,
      stock: 8,
      image: "/assets/appliances/meat_grinder.svg",
      colors: [{ name: "نقره‌ای متالیک", hex: "#B8BEC6" }],
      specs: { "توان قفل موتور": "۳۵۰۰ وات", "بازدهی": "۳.۲ کیلوگرم در دقیقه", "تیغه": "استیل ژاپنی", "دور معکوس": "دارد" },
      guarantee: "۲۴ ماه گارانتی شرکتی",
      shortDesc: "گیربکس تمام فلزی و توان بالا با بازدهی ۳.۲ کیلوگرم در دقیقه.",
      description: "چرخ گوشت پاناسونیک با موتور پرقدرت و سیستم محافظ حرارتی انواع گوشت را سریع چرخ می‌کند.",
      rating: 4.9, reviewCount: 47, featured: 0, special: 0, days: 16,
    },
    {
      sku: "DK-1017",
      slug: "xiaomi-s10-plus-robot-vacuum",
      title: "جارو رباتیک هوشمند شیائومی مدل S10+ با تی دوار",
      subtitle: "Xiaomi Robot Vacuum S10+ LDS Navigation",
      brand: "xiaomi",
      cat: "robot-vacuums",
      price: 23400000,
      oldPrice: 26800000,
      stock: 7,
      image: "/assets/appliances/robot_vacuum.svg",
      colors: [{ name: "سفید", hex: "#F3F4F6" }, { name: "مشکی", hex: "#1F242C" }],
      specs: { "قدرت مکش": "۴۰۰۰ پاسکال", "ناوبری": "لیزری LDS سه‌بعدی", "باتری": "۵۲۰۰ میلی‌آمپر", "سیستم تی": "دو پد چرخان" },
      guarantee: "۱۸ ماه گارانتی معتبر",
      shortDesc: "جاروکشی و تی‌کشی همزمان با مکش ۴۰۰۰ پاسکال و نقشه‌برداری هوشمند.",
      description: "جارو رباتیک شیائومی S10+ پس از اتمام نظافت به‌طور خودکار به داک شارژ باز می‌گردد.",
      rating: 4.8, reviewCount: 29, featured: 0, special: 1, days: 17,
    },
    {
      sku: "DK-1018",
      slug: "tefal-fv9845-steam-iron",
      title: "اتو بخار تفال مدل Ultimate Pure FV9845 توان ۳۲۰۰ وات",
      subtitle: "Tefal Ultimate Pure Micro-Calc Filter Iron",
      brand: "tefal",
      cat: "steam-irons",
      price: 7450000,
      oldPrice: 8400000,
      stock: 20,
      image: "/assets/appliances/iron.svg",
      colors: [{ name: "مشکی طلایی", hex: "#1F242C" }],
      specs: { "توان": "۳۲۰۰ وات", "بخار لحظه‌ای": "۲۶۰ گرم بر دقیقه", "کفی": "Durilium Airglide", "فیلتر رسوب": "Micro-Calc" },
      guarantee: "۲۴ ماه گارانتی رسمی تفال",
      shortDesc: "فیلتر میکروکلس مانع ایجاد لکه رسوب با بخاردهی عمیق.",
      description: "اتو بخار تفال مدل FV9845 چروک‌های سخت لباس‌های کتان و جین را در یک حرکت باز می‌کند.",
      rating: 4.7, reviewCount: 34, featured: 0, special: 0, days: 18,
    },
    {
      sku: "DK-1019",
      slug: "tefal-duetto-cookware-set-10",
      title: "سرویس قابلمه استیل ۱۰ پارچه تفال مدل Duetto Plus",
      subtitle: "Tefal Duetto+ Stainless Steel 10-Piece Set",
      brand: "tefal",
      cat: "cookware-sets",
      price: 13800000,
      oldPrice: 15500000,
      stock: 12,
      image: "/assets/appliances/cookware.svg",
      colors: [{ name: "استیل ضدزنگ", hex: "#B8BEC6" }],
      specs: { "تعداد پارچه": "۱۰ پارچه", "جنس": "استیل ضدزنگ ۱۸/۱۰", "درب": "شیشه پیرکس آبکش‌دار" },
      guarantee: "۱۰ سال ضمانت ضدزنگ استیل",
      shortDesc: "درب‌های آبکش‌دار هوشمند و بدنه استیل ضخیم ۱۸/۱۰.",
      description: "سرویس ۱۰ پارچه تفال با پخش حرارت یکنواخت برای آشپزی روزانه و مهمانی ایده‌آل است.",
      rating: 4.8, reviewCount: 15, featured: 0, special: 0, days: 19,
    },
    {
      sku: "DK-1020",
      slug: "bosch-steel-knife-set-7",
      title: "ست چاقو آشپزخانه ۷ پارچه استیل با پایه چوبی راش",
      subtitle: "7-Piece German Steel Kitchen Knife Block",
      brand: "bosch",
      cat: "knife-sets",
      price: 4950000,
      oldPrice: 5600000,
      stock: 25,
      image: "/assets/appliances/knife_set.svg",
      colors: [{ name: "چوب گردویی", hex: "#3B2F2F" }],
      specs: { "تعداد پارچه": "۷ پارچه", "جنس تیغه": "استیل ضدزنگ ۵۶ HRC", "پایه": "چوب طبیعی راش" },
      guarantee: "۱۸ ماه گارانتی تعویض",
      shortDesc: "تیزی ماندگار و تعادل عالی شامل چاقوی سرآشپز، نان و استیک.",
      description: "تیغه‌های لیزرشده دقیق برش سبزیجات، گوشت و نان را با کمترین فشار انجام می‌دهند.",
      rating: 4.6, reviewCount: 21, featured: 0, special: 0, days: 20,
    },
    {
      sku: "DK-1021",
      slug: "smeg-tsf01-two-slice-toaster",
      title: "توستر نان دو اسلایس اسمگ مدل TSF01",
      subtitle: "Smeg 2-Slice Toaster 950W Retro Series",
      brand: "smeg",
      cat: "toasters-grills",
      price: 11800000,
      oldPrice: null,
      stock: 8,
      image: "/assets/appliances/toaster.svg",
      colors: [{ name: "استیل کروم", hex: "#CBD0D6" }, { name: "مشکی", hex: "#1F242C" }],
      specs: { "توان": "۹۵۰ وات", "تعداد شیار": "۲ شیار عریض", "درجه برشته‌کاری": "۶ سطح" },
      guarantee: "۱۸ ماه گارانتی اسمگ",
      shortDesc: "توست کردن یکنواخت انواع نان با سینی خرده‌نان استیل جداشونده.",
      description: "توستر دو اسلایس اسمگ هر برش نان را در هر دو طرف به‌صورت یکدست برشته می‌کند.",
      rating: 4.7, reviewCount: 14, featured: 0, special: 0, days: 21,
    },
    {
      sku: "DK-1022",
      slug: "braun-hd785-hair-dryer",
      title: "سشوار حرفه‌ای آیونیک براون مدل Satin Hair 7 HD785",
      subtitle: "Braun SensoDryer 2500W Professional AC",
      brand: "braun",
      cat: "hair-dryers",
      price: 6850000,
      oldPrice: 7600000,
      stock: 17,
      image: "/assets/appliances/hair_dryer.svg",
      colors: [{ name: "مشکی قرمز", hex: "#1F242C" }],
      specs: { "توان": "۲۵۰۰ وات", "موتور": "AC حرفه‌ای", "فناوری یونی": "IONTEC ضد وز" },
      guarantee: "۲۴ ماه گارانتی رسمی",
      shortDesc: "سنسور حرارتی فعال برای جلوگیری از آسیب به تار مو.",
      description: "سشوار حرفه‌ای براون خشک کردن و حالت‌دهی موها را سریع و ایمن انجام می‌دهد.",
      rating: 4.8, reviewCount: 27, featured: 0, special: 0, days: 22,
    },
    {
      sku: "DK-1023",
      slug: "moulinex-hm46-hand-mixer",
      title: "همزن دستی کاسه‌دار مولینکس مدل Prep'Mix+ HM4621",
      subtitle: "Moulinex Prep'Mix+ 500W Hand Mixer",
      brand: "moulinex",
      cat: "hand-mixers",
      price: 3950000,
      oldPrice: 4450000,
      stock: 22,
      image: IMG_MIXER,
      colors: [{ name: "سفید استیل", hex: "#E5E7EB" }],
      specs: { "توان": "۵۰۰ وات", "سرعت": "۵ سرعته + توربو", "سری‌ها": "۲ همزن + ۲ خمیرزن" },
      guarantee: "۲۴ ماه گارانتی بدرسان",
      shortDesc: "سبک و پرقدرت مناسب تهیه سریع خامه و خمیر کیک.",
      description: "همزن دستی مولینکس انتخابی مقرون‌به‌صرفه برای شیرینی‌پزی روزمره است.",
      rating: 4.5, reviewCount: 18, featured: 0, special: 0, days: 23,
    },
    {
      sku: "DK-1024",
      slug: "samsung-twin-fridge-rz32",
      title: "یخچال و فریزر دوقلو سامسونگ سری RR39/RZ32",
      subtitle: "Samsung Bespoke Twin Fridge & Freezer Set",
      brand: "samsung",
      cat: "twin-fridge",
      price: 109000000,
      oldPrice: 114500000,
      stock: 2,
      image: "/assets/appliances/fridge.svg",
      colors: [{ name: "نقره‌ای استیل", hex: "#B8BEC6" }],
      specs: { "ظرفیت کل": "۴۰ فوت ترکیبی", "موتور": "دیجیتال اینورتر", "سرمایش": "All-Around Cooling" },
      guarantee: "۱۰ سال ضمانت موتور",
      shortDesc: "بالاترین فضای مفید نگهداری مواد غذایی برای خانواده‌های پرجمعیت.",
      description: "یخچال و فریزر دوقلو سامسونگ بیشترین حجم ذخیره را با طراحی تخت و مینیمال ارائه می‌دهد.",
      rating: 4.9, reviewCount: 11, featured: 0, special: 0, days: 24,
    },
  ];

  for (const p of products) {
    const dt = daysAgo(p.days);
    const res = prodStmt.run(
      p.sku, p.slug, p.title, p.subtitle,
      brandIds.get(p.brand) ?? null, catIds.get(p.cat) ?? null,
      p.price, p.oldPrice, p.stock, p.stock > 0 ? "instock" : "outofstock",
      p.image, JSON.stringify(p.gallery ?? [p.image]),
      JSON.stringify(p.colors), JSON.stringify(p.specs),
      p.guarantee, p.shortDesc, p.description,
      p.rating, p.reviewCount, p.featured, p.special, dt, dt
    );

    if (p.featured === 1 && p.days <= 3) {
      db.prepare(
        `INSERT INTO reviews (product_id, author_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)`
      ).run(
        Number(res.lastInsertRowid),
        p.sku === "DK-1001" ? "مهدی رضایی" : p.sku === "DK-1002" ? "سارا کاظمی" : "نیلوفر احمدی",
        5,
        p.sku === "DK-1001"
          ? "کیفیت ساخت بدنه استیل و عصاره‌گیری بسیار عالی است. بسته‌بندی امن و ارسال سریع انجام شد."
          : p.sku === "DK-1002"
            ? "ظرفیت سبد برای خانواده پنج‌نفره کاملاً کافی است و صدای دستگاه خیلی کم است."
            : "مطابق توضیحات و کاملاً اصل با گارانتی معتبر تحویل گرفتم.",
        daysAgo(1)
      );
    }
  }
}
