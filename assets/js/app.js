/* =========================================================
   SPARK — interactions
   ========================================================= */

(function () {
  "use strict";

  const DATA = window.SPARK;
  const PRODUCTS = DATA.products;
  const PRODUCT_MAP = DATA.productMap;
  const CURRENCIES = DATA.currencies;
  const UI = DATA.ui;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    lang: document.documentElement.lang === "ar" ? "ar" : "en",
    currency: localStorage.getItem("spark-currency") || "EUR",
    cart: readCart()
  };

  if (!CURRENCIES[state.currency]) state.currency = "EUR";

  function t(key) {
    return (UI[state.lang] && UI[state.lang][key]) || UI.en[key] || key;
  }

  function readCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem("spark-cart") || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item) => item && PRODUCT_MAP[item.id] && item.qty > 0);
    } catch (e) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem("spark-cart", JSON.stringify(state.cart));
    } catch (e) {
      /* storage may be unavailable */
    }
  }

  function formatMoney(eur, currency = state.currency) {
    const cur = CURRENCIES[currency] || CURRENCIES.EUR;
    const value = Number(eur) * cur.rate;
    const number = value.toLocaleString(cur.code === "EUR" ? "de-DE" : "en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${cur.symbol}${number}`;
  }

  function productName(product) {
    return state.lang === "ar" ? product.nameAr : product.name;
  }

  function productHref(product) {
    return `product.html?id=${encodeURIComponent(product.id)}`;
  }

  function colorName(product, index) {
    const color = product.colors[index] || product.colors[0];
    return state.lang === "ar" ? color.nameAr : color.name;
  }

  /* ---------- Language ---------- */
  function applyLanguage(lang, options = {}) {
    state.lang = lang === "ar" ? "ar" : "en";
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("spark-lang", state.lang);

    $$("[data-en]").forEach((el) => {
      const value = el.dataset[state.lang];
      if (typeof value === "string" && value.length) {
        if (el.dataset.i18nHtml === "true") {
          el.innerHTML = value;
        } else {
          el.textContent = value;
        }
      }
    });

    $$("[data-en-placeholder]").forEach((el) => {
      const value = el.dataset[`${state.lang}Placeholder`];
      if (value) el.setAttribute("placeholder", value);
    });

    $$("[data-en-aria]").forEach((el) => {
      const value = el.dataset[`${state.lang}Aria`];
      if (value) el.setAttribute("aria-label", value);
    });

    $$(".lang-btn").forEach((btn) => {
      btn.textContent = state.lang === "ar" ? "English" : "العربية";
      btn.setAttribute(
        "aria-label",
        state.lang === "ar" ? "English — switch language" : "العربية — switch language"
      );
    });

    $$("[data-lang-label]").forEach((el) => {
      el.textContent = state.lang === "ar" ? "English" : "العربية";
    });

    renderProductGrids();
    renderCart();
    renderSearchResults();
    updateCollectionCount();
    updateBuyWidgetLanguage();
    if (qvState.open) renderQuickView();
    if (document.body.classList.contains("page-product")) renderProductPage();
    updateMeta();

    requestAnimationFrame(() => {
      document.documentElement.classList.remove("i18n-pending");
    });

    if (options.closeOverlays) {
      closeAllOverlays();
    }
  }

  function updateMeta() {
    const page = document.body.dataset.page || "home";
    if (page === "product") {
      const product = currentProduct();
      document.title = `${productName(product)} — SPARK`;
      setMeta(
        state.lang === "ar"
          ? `${productName(product)} من سبارك — قطعة هادئة مصنوعة لتبقى.`
          : `${productName(product)} by SPARK — a quiet piece made to be kept.`
      );
    } else if (page === "collection") {
      document.title = state.lang === "ar" ? "وصل حديثًا — SPARK" : "New Arrivals — SPARK";
      setMeta(
        state.lang === "ar"
          ? "تسوّقي تشكيلة سبارك الجديدة: قطع هادئة بقصات دقيقة وأقمشة طبيعية."
          : "Shop the new SPARK collection — quiet silhouettes, natural fabrics, made to be kept."
      );
    } else {
      document.title =
        state.lang === "ar" ? "SPARK — فخامة هادئة، صُنعت لتبقى" : "SPARK — Quiet luxury, made to be kept";
      setMeta(
        state.lang === "ar"
          ? "سبارك: ملابس نسائية بقصات هادئة وأقمشة طبيعية. قطع صُنعت لتبقى، بتفاصيل من الأتيليه."
          : "SPARK: considered womenswear in natural fabrics. Quiet silhouettes, made in small batches to be kept."
      );
    }
  }

  function setMeta(content) {
    const meta = $('meta[name="description"]');
    if (meta) meta.setAttribute("content", content);
  }

  /* ---------- Products ---------- */
  function productCard(product, index = 0) {
    const alt = product.image2 || product.image;
    const badge = product.badge
      ? `<span class="product-card__badge">${state.lang === "ar" ? product.badgeAr : product.badge}</span>`
      : "";
    return `
      <article class="product-card reveal" style="--reveal-delay:${Math.min(index, 5) * 55}ms">
        <div class="product-card__media">
          <a href="${productHref(product)}" aria-label="${productName(product)}">
            <img class="product-card__img-main" src="${product.image}" alt="${productName(product)}" loading="lazy" width="900" height="1350">
            <img class="product-card__img-alt" src="${alt}" alt="" loading="lazy" width="900" height="1350" aria-hidden="true">
          </a>
          ${badge}
          <button class="product-card__quick" type="button" data-quickview="${product.id}">${t("quickAdd")}</button>
        </div>
        <div class="product-card__info">
          <h3 class="product-card__title"><a href="${productHref(product)}">${productName(product)}</a></h3>
          <p class="product-card__price"><span class="money" data-eur="${product.price}">${formatMoney(product.price)}</span></p>
        </div>
      </article>`;
  }

  function renderProductGrids() {
    $$("[data-products]").forEach((track) => {
      const mode = track.dataset.products;
      let items = [];
      if (mode === "new") items = PRODUCTS.slice(0, 6);
      else if (mode === "recommended") {
        const current = document.body.dataset.page === "product" ? currentProduct().id : null;
        items = PRODUCTS.filter((p) => p.id !== current).slice(0, 6);
      } else if (mode === "collection") {
        items = collectionItems();
      }
      track.innerHTML = items.map((p, i) => productCard(p, i)).join("");
    });
    observeReveals();
    refreshCarousels();
  }

  /* ---------- Quick view ---------- */
  const qvState = { open: false, id: null, size: null, color: 0, qty: 1 };

  function openQuickView(id) {
    const product = PRODUCT_MAP[id];
    if (!product) return;
    qvState.open = true;
    qvState.id = id;
    qvState.size = qvState.size || "S";
    qvState.color = 0;
    qvState.qty = 1;
    renderQuickView();
    openOverlay($("#quickview-overlay"));
  }

  function renderQuickView() {
    const overlay = $("#quickview-overlay");
    if (!overlay || !qvState.id) return;
    const product = PRODUCT_MAP[qvState.id];
    if (!product) return;

    const image = $("[data-qv-image]", overlay);
    if (image) {
      image.src = product.image;
      image.alt = productName(product);
    }
    setText("[data-qv-name]", productName(product), overlay);
    setText("[data-qv-desc]", state.lang === "ar" ? product.descAr : product.desc, overlay);
    const price = $("[data-qv-price]", overlay);
    if (price) {
      price.dataset.eur = product.price;
      price.textContent = formatMoney(product.price);
    }
    const sizes = $("[data-qv-sizes]", overlay);
    if (sizes) {
      sizes.innerHTML = product.sizes
        .map(
          (size) =>
            `<button type="button" class="size-btn${size === qvState.size ? " is-selected" : ""}" data-qv-size="${size}">${size}</button>`
        )
        .join("");
    }
    const swatches = $("[data-qv-colors]", overlay);
    if (swatches) {
      swatches.innerHTML = product.colors
        .map(
          (color, i) =>
            `<button type="button" class="swatch${i === qvState.color ? " is-selected" : ""}" style="background:${color.hex}" data-qv-color="${i}" aria-label="${state.lang === "ar" ? color.nameAr : color.name}"></button>`
        )
        .join("");
    }
    setText("[data-qv-color-name]", colorName(product, qvState.color), overlay);
    const link = $("[data-qv-link]", overlay);
    if (link) link.href = productHref(product);
  }

  /* ---------- Collection filters ---------- */
  const collectionState = { filter: "all", sort: "featured" };

  function collectionItems() {
    let items = PRODUCTS.slice();
    if (collectionState.filter !== "all") {
      items = items.filter((p) => p.category === collectionState.filter);
    }
    if (collectionState.sort === "price-asc") items.sort((a, b) => a.price - b.price);
    else if (collectionState.sort === "price-desc") items.sort((a, b) => b.price - a.price);
    else if (collectionState.sort === "newest") {
      items = items.slice().reverse();
    }
    return items;
  }

  function initCollection() {
    const grid = $("[data-products='collection']");
    if (!grid) return;

    const params = new URLSearchParams(location.search);
    const initialFilter = params.get("filter");
    if (["tops", "dresses", "trousers", "outerwear"].includes(initialFilter)) {
      collectionState.filter = initialFilter;
      $$("[data-filter]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.filter === initialFilter)
      );
    }

    $$("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        collectionState.filter = btn.dataset.filter;
        $$("[data-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
        renderProductGrids();
        updateCollectionCount();
      });
    });

    const sort = $("[data-sort]");
    if (sort) {
      sort.addEventListener("change", () => {
        collectionState.sort = sort.value;
        renderProductGrids();
      });
    }
    updateCollectionCount();
  }

  function updateCollectionCount() {
    const el = $("[data-collection-count]");
    if (!el) return;
    const count = collectionItems().length;
    el.textContent = state.lang === "ar" ? `${count} قطعة` : `${count} pieces`;
  }

  /* ---------- Product page ---------- */
  const productState = { id: null, size: "S", color: 0, image: 0 };

  function currentProduct() {
    const id = new URLSearchParams(location.search).get("id") || "akari-top";
    return PRODUCT_MAP[id] || PRODUCTS[0];
  }

  function initProductPage() {
    if (!document.body.classList.contains("page-product")) return;
    const product = currentProduct();
    productState.id = product.id;
    productState.size = product.sizes.includes("S") ? "S" : product.sizes[0];
    productState.color = product.defaultColor || 0;
    productState.image = 0;

    renderProductPage();
    initLightbox();
    initBuyBar();

    const addBtn = $("[data-product-add]");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        addToCart(product.id, productState.size, productState.color, 1);
      });
    }
    const buyBtn = $("[data-product-buy]");
    if (buyBtn) {
      buyBtn.addEventListener("click", () => {
        addToCart(product.id, productState.size, productState.color, 1);
        showToast(t("checkoutDemo"));
      });
    }
    const barAdd = $("[data-bar-add]");
    if (barAdd) {
      barAdd.addEventListener("click", () => {
        addToCart(product.id, productState.size, productState.color, 1);
      });
    }
    const bar = $(".buy-bar");
    const collapse = $("[data-bar-collapse]");
    if (bar && collapse) {
      collapse.addEventListener("click", () => bar.classList.toggle("is-collapsed"));
    }

    const main = $("[data-gallery-main]");
    if (main) {
      main.addEventListener("click", () => openLightbox(productState.image));
      main.parentElement?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLightbox(productState.image);
        }
      });
    }

    const thumbs = $("[data-gallery-thumbs]");
    if (thumbs) {
      thumbs.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-gallery-index]");
        if (!btn) return;
        selectGalleryImage(Number(btn.dataset.galleryIndex));
      });
    }

    const sizes = $("[data-product-sizes]");
    if (sizes) {
      sizes.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-size]");
        if (!btn) return;
        productState.size = btn.dataset.size;
        renderProductSizes();
        updateBuyBarText();
      });
    }

    const colors = $("[data-product-colors]");
    if (colors) {
      colors.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-color-index]");
        if (!btn) return;
        productState.color = Number(btn.dataset.colorIndex);
        renderProductColors();
        updateBuyBarText();
      });
    }
  }

  function renderProductPage() {
    if (!document.body.classList.contains("page-product")) return;
    const product = currentProduct();

    setText("[data-pp-name]", productName(product));
    setText("[data-pp-desc]", state.lang === "ar" ? product.descAr : product.desc);
    setText("[data-pp-materials]", state.lang === "ar" ? product.materialsAr : product.materials);
    setText("[data-pp-fit]", state.lang === "ar" ? product.fitAr : product.fit);
    setText("[data-pp-care]", state.lang === "ar" ? product.careAr : product.care);
    setText("[data-pp-badge]", state.lang === "ar" ? product.badgeAr || "" : product.badge || "");

    const price = $("[data-pp-price]");
    if (price) {
      price.dataset.eur = product.price;
      price.textContent = formatMoney(product.price);
    }

    const main = $("[data-gallery-main]");
    if (main) {
      main.src = product.gallery[productState.image] || product.image;
      main.alt = productName(product);
    }
    const thumbs = $("[data-gallery-thumbs]");
    if (thumbs) {
      thumbs.innerHTML = product.gallery
        .map(
          (src, i) => `
          <button type="button" class="product-thumb${i === productState.image ? " is-active" : ""}" data-gallery-index="${i}" aria-label="${state.lang === "ar" ? `صورة ${i + 1}` : `Image ${i + 1}`}">
            <img src="${src}" alt="" width="200" height="200" loading="lazy">
          </button>`
        )
        .join("");
    }

    renderProductSizes();
    renderProductColors();
    updateBuyBarText();

    const barImg = $("[data-bar-img]");
    if (barImg) {
      barImg.src = product.image;
      barImg.alt = productName(product);
    }

    updateMeta();
    refreshCarousels();
  }

  function renderProductSizes() {
    const product = currentProduct();
    const wrap = $("[data-product-sizes]");
    if (!wrap) return;
    wrap.innerHTML = product.sizes
      .map(
        (size) =>
          `<button type="button" class="size-btn${size === productState.size ? " is-selected" : ""}" data-size="${size}">${size}</button>`
      )
      .join("");
  }

  function renderProductColors() {
    const product = currentProduct();
    const wrap = $("[data-product-colors]");
    if (!wrap) return;
    wrap.innerHTML = product.colors
      .map(
        (color, i) =>
          `<button type="button" class="swatch${i === productState.color ? " is-selected" : ""}" style="background:${color.hex}" data-color-index="${i}" aria-label="${state.lang === "ar" ? color.nameAr : color.name}"></button>`
      )
      .join("");
    const label = $("[data-product-color-name]");
    if (label) label.textContent = colorName(product, productState.color);
  }

  function selectGalleryImage(index) {
    productState.image = index;
    const main = $("[data-gallery-main]");
    const product = currentProduct();
    if (!main) return;
    main.classList.add("is-changing");
    window.setTimeout(() => {
      main.src = product.gallery[index] || product.image;
      main.classList.remove("is-changing");
    }, 160);
    $$("[data-gallery-index]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.galleryIndex) === index);
    });
  }

  function updateBuyBarText() {
    if (!document.body.classList.contains("page-product")) return;
    const product = currentProduct();
    setText("[data-bar-name]", productName(product));
    setText(
      "[data-bar-variant]",
      `${productState.size} / ${colorName(product, productState.color)}`
    );
    const price = $("[data-bar-price]");
    if (price) {
      price.textContent = formatMoney(product.price);
      price.dataset.eur = product.price;
    }
  }

  function initBuyBar() {
    const bar = $(".buy-bar");
    if (!bar) return;
    const actions = $("[data-buy-actions]");
    if (!actions) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting && entry.boundingClientRect.top < 0) {
            bar.classList.add("is-visible");
          } else {
            bar.classList.remove("is-visible");
          }
        });
      },
      { threshold: 0, rootMargin: "-10px 0px 0px 0px" }
    );
    observer.observe(actions);
  }

  /* ---------- Lightbox ---------- */
  const lightboxState = { index: 0 };

  function initLightbox() {
    const overlay = $("#lightbox-overlay");
    if (!overlay) return;
    $("[data-lightbox-prev]")?.addEventListener("click", () => stepLightbox(-1));
    $("[data-lightbox-next]")?.addEventListener("click", () => stepLightbox(1));
    $("[data-lightbox-close]")?.addEventListener("click", () => closeOverlay(overlay));
    document.addEventListener("keydown", (event) => {
      if (!overlay.classList.contains("is-open")) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
      }
    });
  }

  function openLightbox(index) {
    const overlay = $("#lightbox-overlay");
    if (!overlay) return;
    lightboxState.index = index;
    updateLightbox();
    openOverlay(overlay);
  }

  function stepLightbox(dir) {
    const product = currentProduct();
    lightboxState.index =
      (lightboxState.index + dir + product.gallery.length) % product.gallery.length;
    updateLightbox();
    selectGalleryImage(lightboxState.index);
  }

  function updateLightbox() {
    const product = currentProduct();
    const img = $("[data-lightbox-img]");
    const count = $("[data-lightbox-count]");
    if (img) {
      img.src = product.gallery[lightboxState.index];
      img.alt = productName(product);
    }
    if (count) count.textContent = `${lightboxState.index + 1} / ${product.gallery.length}`;
  }

  /* ---------- Buy widget (homepage featured product) ---------- */
  function initBuyWidgets() {
    $$("[data-buy-widget]").forEach((widget) => {
      if (widget.dataset.buyInit === "true") return;
      widget.dataset.buyInit = "true";
      const product = PRODUCT_MAP[widget.dataset.buyWidget];
      if (!product) return;
      let size = "S";
      let color = 0;
      let qty = 1;

      const sizes = $("[data-buy-sizes]", widget);
      if (sizes) {
        sizes.innerHTML = product.sizes
          .map(
            (s) =>
              `<button type="button" class="size-btn${s === size ? " is-selected" : ""}" data-buy-size="${s}">${s}</button>`
          )
          .join("");
        sizes.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-buy-size]");
          if (!btn) return;
          size = btn.dataset.buySize;
          $$("[data-buy-size]", sizes).forEach((b) =>
            b.classList.toggle("is-selected", b.dataset.buySize === size)
          );
        });
      }

      const colors = $("[data-buy-colors]", widget);
      const colorLabel = $("[data-buy-color-name]", widget);
      if (colors) {
        colors.innerHTML = product.colors
          .map(
            (c, i) =>
              `<button type="button" class="swatch${i === color ? " is-selected" : ""}" style="background:${c.hex}" data-buy-color="${i}" aria-label="${state.lang === "ar" ? c.nameAr : c.name}"></button>`
          )
          .join("");
        if (colorLabel) colorLabel.textContent = colorName(product, color);
        colors.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-buy-color]");
          if (!btn) return;
          color = Number(btn.dataset.buyColor);
          $$("[data-buy-color]", colors).forEach((b, i) =>
            b.classList.toggle("is-selected", i === color)
          );
          if (colorLabel) colorLabel.textContent = colorName(product, color);
        });
      }

      const qtyEl = $("[data-buy-qty]", widget);
      $("[data-buy-minus]", widget)?.addEventListener("click", () => {
        qty = Math.max(1, qty - 1);
        if (qtyEl) qtyEl.textContent = qty;
      });
      $("[data-buy-plus]", widget)?.addEventListener("click", () => {
        qty = Math.min(9, qty + 1);
        if (qtyEl) qtyEl.textContent = qty;
      });
      const add = $("[data-buy-add]", widget);
      if (add) {
        add.addEventListener("click", () => {
          addToCart(product.id, size, color, qty);
        });
      }
    });
  }

  /* ---------- Cart ---------- */
  function cartKey(id, size, color) {
    return `${id}::${size}::${color}`;
  }

  function addToCart(id, size, color, qty = 1) {
    const product = PRODUCT_MAP[id];
    if (!product) return;
    if (!size) {
      showToast(t("selectSize"));
      return;
    }
    const key = cartKey(id, size, color);
    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + qty);
    } else {
      state.cart.push({ key, id, size, color, qty });
    }
    saveCart();
    updateCartCount(true);
    renderCart();

    const qv = $("#quickview-overlay");
    if (qv && qv.classList.contains("is-open")) closeOverlay(qv);
    openCart();
  }

  function updateCartCount(bump = false) {
    const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
    $$("[data-cart-count]").forEach((el) => {
      el.textContent = count;
      if (bump) {
        el.classList.add("is-bump");
        window.setTimeout(() => el.classList.remove("is-bump"), 320);
      }
    });
  }

  function renderCart() {
    const body = $("[data-cart-body]");
    const foot = $("[data-cart-foot]");
    const titleCount = $("[data-cart-title-count]");
    const count = state.cart.reduce((sum, item) => sum + item.qty, 0);

    updateCartCount();
    if (titleCount) titleCount.textContent = `(${count})`;

    if (!body) return;
    if (!state.cart.length) {
      body.innerHTML = `
        <div class="cart-empty">
          <h3>${t("emptyCart")}</h3>
          <p>${t("emptyCartBody")}</p>
          <a class="btn btn--light btn--small" href="collection.html">${t("continue")}</a>
        </div>`;
      if (foot) foot.hidden = true;
      return;
    }

    if (foot) foot.hidden = false;

    const subtotalEur = state.cart.reduce(
      (sum, item) => sum + PRODUCT_MAP[item.id].price * item.qty,
      0
    );
    const threshold = 250;
    const remaining = Math.max(0, threshold - subtotalEur);
    const progress = Math.min(100, (subtotalEur / threshold) * 100);

    body.innerHTML = `
      <div class="ship-progress">
        <p>${
          remaining > 0
            ? t("freeShip").replace("{amount}", formatMoney(remaining))
            : t("freeShipDone")
        }</p>
        <div class="ship-progress__bar"><div class="ship-progress__fill" style="width:${progress}%"></div></div>
      </div>
      ${state.cart
        .map((item) => {
          const product = PRODUCT_MAP[item.id];
          return `
          <article class="cart-item" data-cart-item="${item.key}">
            <div class="cart-item__img"><img src="${product.image}" alt="${productName(product)}" loading="lazy"></div>
            <div>
              <h3 class="cart-item__title">${productName(product)}</h3>
              <p class="cart-item__variant">${item.size} / ${colorName(product, item.color)}</p>
              <div class="cart-item__bottom">
                <div class="cart-qty">
                  <button type="button" data-cart-dec="${item.key}" aria-label="${state.lang === "ar" ? "تقليل الكمية" : "Decrease quantity"}">−</button>
                  <span>${item.qty}</span>
                  <button type="button" data-cart-inc="${item.key}" aria-label="${state.lang === "ar" ? "زيادة الكمية" : "Increase quantity"}">+</button>
                </div>
                <span class="cart-item__price">${formatMoney(product.price * item.qty)}</span>
              </div>
              <button type="button" class="cart-remove" data-cart-remove="${item.key}">${t("remove")}</button>
            </div>
          </article>`;
        })
        .join("")}`;

    const subtotalEl = $("[data-cart-subtotal]");
    if (subtotalEl) subtotalEl.textContent = formatMoney(subtotalEur);
  }

  function changeCartQty(key, delta) {
    const item = state.cart.find((i) => i.key === key);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      state.cart = state.cart.filter((i) => i.key !== key);
    }
    saveCart();
    renderCart();
  }

  function removeCartItem(key) {
    state.cart = state.cart.filter((i) => i.key !== key);
    saveCart();
    renderCart();
  }

  /* ---------- Overlays ---------- */
  let activeOverlay = null;
  let lastFocused = null;

  const focusSelector =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function openOverlay(el) {
    if (!el) return;
    lastFocused = document.activeElement;
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    activeOverlay = el;
    const target =
      $("[data-autofocus]", el) || $(focusSelector, el) || el;
    window.setTimeout(() => {
      try {
        target.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }, 50);
  }

  function closeOverlay(el) {
    const overlay = el || activeOverlay;
    if (!overlay) return;
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".overlay.is-open")) {
      document.body.classList.remove("is-locked");
    }
    activeOverlay = document.querySelector(".overlay.is-open");
    if (!activeOverlay && lastFocused) {
      try {
        lastFocused.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }
  }

  function closeAllOverlays() {
    $$(".overlay.is-open").forEach((el) => closeOverlay(el));
  }

  function initOverlays() {
    $$(".overlay").forEach((overlay) => {
      overlay.setAttribute("aria-hidden", "true");
      $("[data-overlay-scrim]", overlay)?.addEventListener("click", () => closeOverlay(overlay));
      $$("[data-close-overlay]", overlay).forEach((btn) =>
        btn.addEventListener("click", () => closeOverlay(overlay))
      );
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && activeOverlay) {
        closeOverlay(activeOverlay);
        return;
      }
      if (event.key === "Tab" && activeOverlay) {
        const focusables = $$(focusSelector, activeOverlay).filter(
          (el) => el.offsetParent !== null || el === document.activeElement
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    $("[data-open-menu]")?.addEventListener("click", () => openOverlay($("#menu-overlay")));
    $("[data-open-search]")?.addEventListener("click", openSearch);
    $("[data-open-cart]")?.addEventListener("click", openCart);

    $$("[data-close-menu]").forEach((el) =>
      el.addEventListener("click", () => closeOverlay($("#menu-overlay")))
    );
  }

  function openCart() {
    renderCart();
    openOverlay($("#cart-overlay"));
  }

  /* ---------- Search ---------- */
  function openSearch() {
    const overlay = $("#search-overlay");
    if (!overlay) return;
    renderSearchResults();
    openOverlay(overlay);
    const input = $("[data-search-input]", overlay);
    if (input) {
      window.setTimeout(() => input.focus({ preventScroll: true }), 120);
    }
  }

  function renderSearchResults() {
    const overlay = $("#search-overlay");
    if (!overlay) return;
    const input = $("[data-search-input]", overlay);
    const results = $("[data-search-results]", overlay);
    if (!results) return;
    const query = (input?.value || "").trim().toLowerCase();
    let items = PRODUCTS;
    if (query) {
      items = PRODUCTS.filter((p) => {
        const haystack = `${p.name} ${p.nameAr} ${p.categoryLabel} ${p.categoryLabelAr}`.toLowerCase();
        return haystack.includes(query);
      });
    }
    const list = items.slice(0, 8);
    if (!list.length) {
      results.innerHTML = `<p class="search-empty">${t("searchEmpty")}</p>`;
      return;
    }
    results.innerHTML = list
      .map(
        (p) => `
        <a class="search-result" href="${productHref(p)}">
          <div class="search-result__img"><img src="${p.image}" alt="${productName(p)}" loading="lazy"></div>
          <h4>${productName(p)}</h4>
          <p>${formatMoney(p.price)}</p>
        </a>`
      )
      .join("");
  }

  function initSearch() {
    const overlay = $("#search-overlay");
    if (!overlay) return;
    const input = $("[data-search-input]", overlay);
    input?.addEventListener("input", renderSearchResults);
    $$("[data-search-term]", overlay).forEach((btn) => {
      btn.addEventListener("click", () => {
        if (input) {
          input.value = btn.dataset.searchTerm;
          renderSearchResults();
          input.focus();
        }
      });
    });
    $("[data-search-form]", overlay)?.addEventListener("submit", (event) => {
      event.preventDefault();
      const first = $(".search-result", overlay);
      if (first) location.href = first.href;
    });
  }

  /* ---------- Accordions ---------- */
  function initAccordions() {
    $$(".js-accordion").forEach((group) => {
      const items = $$(".js-accordion-item", group);
      items.forEach((item) => {
        const trigger = $(".js-accordion-trigger", item);
        const panel = $(".js-accordion-panel", item);
        if (!trigger || !panel) return;
        trigger.setAttribute("aria-expanded", "false");
        trigger.addEventListener("click", () => {
          const isOpen = item.classList.contains("is-open");
          if (group.dataset.single !== "false") {
            items.forEach((other) => {
              other.classList.remove("is-open");
              const otherTrigger = $(".js-accordion-trigger", other);
              const otherPanel = $(".js-accordion-panel", other);
              if (otherTrigger) otherTrigger.setAttribute("aria-expanded", "false");
              if (otherPanel) otherPanel.style.maxHeight = "0px";
            });
          }
          if (!isOpen) {
            item.classList.add("is-open");
            trigger.setAttribute("aria-expanded", "true");
            panel.style.maxHeight = `${panel.scrollHeight}px`;
          }
        });
      });
    });
  }

  /* ---------- Announcement ---------- */
  function initAnnouncement() {
    const items = $$(".announcement__item");
    if (items.length < 2) {
      items[0]?.classList.add("is-active");
      return;
    }
    let index = 0;
    let timer = null;
    let paused = false;
    items[0].classList.add("is-active");

    const tick = () => {
      if (paused) return;
      items[index].classList.remove("is-active");
      index = (index + 1) % items.length;
      items[index].classList.add("is-active");
    };
    const start = () => {
      window.clearInterval(timer);
      if (prefersReduced) return;
      timer = window.setInterval(tick, 4800);
    };
    const bar = $(".announcement");
    bar?.addEventListener("mouseenter", () => {
      paused = true;
    });
    bar?.addEventListener("mouseleave", () => {
      paused = false;
    });
    start();
  }

  /* ---------- Header scroll ---------- */
  function initHeader() {
    const header = $(".site-header");
    if (!header) return;
    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Countdown ---------- */
  function initCountdown() {
    const root = $("[data-countdown]");
    if (!root) return;
    const key = "spark-countdown-target";
    let target = Number(localStorage.getItem(key));
    if (!target || target < Date.now()) {
      target = Date.now() + (((2 * 24 + 18) * 60 + 33) * 60 + 40) * 1000;
      localStorage.setItem(key, String(target));
    }
    const fields = {
      days: $("[data-days]", root),
      hours: $("[data-hours]", root),
      minutes: $("[data-minutes]", root),
      seconds: $("[data-seconds]", root)
    };
    const update = () => {
      let diff = Math.max(0, target - Date.now());
      if (diff <= 0) {
        target = Date.now() + 3 * 24 * 60 * 60 * 1000;
        localStorage.setItem(key, String(target));
        diff = target - Date.now();
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      if (fields.days) fields.days.textContent = days;
      if (fields.hours) fields.hours.textContent = hours;
      if (fields.minutes) fields.minutes.textContent = minutes;
      if (fields.seconds) fields.seconds.textContent = seconds;
    };
    update();
    window.setInterval(update, 1000);
  }

  /* ---------- Carousels ---------- */
  function refreshCarousels() {
    $$("[data-carousel]").forEach((carousel) => {
      if (carousel.dataset.carouselInit === "true") {
        updateCarouselButtons(carousel);
        return;
      }
      carousel.dataset.carouselInit = "true";
      const track = $(".carousel__track", carousel);
      const prev = $("[data-carousel-prev]", carousel);
      const next = $("[data-carousel-next]", carousel);
      if (!track) return;

      const amount = () => {
        const card = track.querySelector(".product-card");
        return card ? card.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
      };
      const dir = () => (document.documentElement.dir === "rtl" ? -1 : 1);

      prev?.addEventListener("click", () =>
        track.scrollBy({ left: -amount() * dir(), behavior: "smooth" })
      );
      next?.addEventListener("click", () =>
        track.scrollBy({ left: amount() * dir(), behavior: "smooth" })
      );
      track.addEventListener("scroll", () => updateCarouselButtons(carousel), {
        passive: true
      });
      updateCarouselButtons(carousel);
    });
  }

  function updateCarouselButtons(carousel) {
    const track = $(".carousel__track", carousel);
    const prev = $("[data-carousel-prev]", carousel);
    const next = $("[data-carousel-next]", carousel);
    if (!track) return;
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    if (max < 4) {
      if (prev) prev.disabled = true;
      if (next) next.disabled = true;
      return;
    }
    const offset = Math.abs(track.scrollLeft);
    const atStart = offset <= 2;
    const atEnd = offset >= max - 2;
    if (prev) prev.disabled = atStart;
    if (next) next.disabled = atEnd;
  }

  /* ---------- Reveal on scroll ---------- */
  let revealObserver = null;
  function observeReveals() {
    if (!("IntersectionObserver" in window) || prefersReduced) {
      $$(".reveal").forEach((el) => el.classList.add("is-visible"));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
      );
    }
    $$(".reveal:not(.is-visible)").forEach((el) => revealObserver.observe(el));
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    $$(".js-newsletter").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const input = $("input[type='email']", form);
        if (!input || !input.value.trim() || !input.checkValidity()) {
          input?.focus();
          return;
        }
        showToast(t("newsletterThanks"));
        form.reset();
        $$(".newsletter--secondary").forEach((el) => el.remove());
      });
    });
  }

  /* ---------- Currency / language ---------- */
  function initCurrency() {
    const selects = $$("[data-currency-select]");
    selects.forEach((select) => {
      select.innerHTML = Object.values(CURRENCIES)
        .map(
          (cur) =>
            `<option value="${cur.code}"${cur.code === state.currency ? " selected" : ""}>${cur.label}</option>`
        )
        .join("");
      select.addEventListener("change", () => {
        state.currency = select.value;
        localStorage.setItem("spark-currency", state.currency);
        $$("[data-currency-select]").forEach((s) => {
          if (s !== select) s.value = state.currency;
        });
        applyMoney();
        renderCart();
        if (qvState.open) renderQuickView();
        renderSearchResults();
        if (document.body.classList.contains("page-product")) updateBuyBarText();
      });
    });

    $$(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = state.lang === "ar" ? "en" : "ar";
        applyLanguage(next, { closeOverlays: false });
        if (!$("#menu-overlay")?.classList.contains("is-open")) {
          closeAllOverlays();
        }
      });
    });

    const order = $("#menu-overlay [data-currency-select]");
    if (order) order.value = state.currency;
  }

  function applyMoney() {
    $$(".money[data-eur]").forEach((el) => {
      el.textContent = formatMoney(Number(el.dataset.eur));
    });
    const subtotal = state.cart.reduce(
      (sum, item) => sum + PRODUCT_MAP[item.id].price * item.qty,
      0
    );
    const subtotalEl = $("[data-cart-subtotal]");
    if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
    updateBuyBarText();
  }

  /* ---------- Utilities ---------- */
  function setText(selector, value, root = document) {
    if (value === undefined || value === null) return;
    $$(selector, root).forEach((el) => {
      el.textContent = value;
    });
  }

  function updateBuyWidgetLanguage() {
    $$("[data-buy-widget]").forEach((widget) => {
      const product = PRODUCT_MAP[widget.dataset.buyWidget];
      if (!product) return;
      const selected = $("[data-buy-color].is-selected", widget);
      const index = selected ? Number(selected.dataset.buyColor) : 0;
      const label = $("[data-buy-color-name]", widget);
      if (label) label.textContent = colorName(product, index);
      $$("[data-buy-color]", widget).forEach((btn, i) => {
        if (product.colors[i]) {
          btn.setAttribute(
            "aria-label",
            state.lang === "ar" ? product.colors[i].nameAr : product.colors[i].name
          );
        }
      });
    });
  }

  /* ---------- Event delegation for dynamic buttons ---------- */
  function initDelegates() {
    document.addEventListener("click", (event) => {
      const quick = event.target.closest("[data-quickview]");
      if (quick) {
        event.preventDefault();
        openQuickView(quick.dataset.quickview);
        return;
      }

      const hotspot = event.target.closest("[data-hotspot]");
      if (hotspot) {
        const id = hotspot.dataset.hotspot;
        const card = document.querySelector(`[data-hotspot-card="${id}"]`);
        const wasOpen = card?.classList.contains("is-open");
        $$(".hotspot-card.is-open").forEach((c) => c.classList.remove("is-open"));
        $$("[data-hotspot]").forEach((b) => b.setAttribute("aria-expanded", "false"));
        if (!wasOpen && card) {
          card.classList.add("is-open");
          hotspot.setAttribute("aria-expanded", "true");
        }
        return;
      }
      if (!event.target.closest(".hotspot-wrap")) {
        $$(".hotspot-card.is-open").forEach((c) => c.classList.remove("is-open"));
        $$("[data-hotspot]").forEach((b) => b.setAttribute("aria-expanded", "false"));
      }

      const qvSize = event.target.closest("[data-qv-size]");
      if (qvSize) {
        qvState.size = qvSize.dataset.qvSize;
        renderQuickView();
        return;
      }

      const qvColor = event.target.closest("[data-qv-color]");
      if (qvColor) {
        qvState.color = Number(qvColor.dataset.qvColor);
        renderQuickView();
        return;
      }

      const qvAdd = event.target.closest("[data-qv-add]");
      if (qvAdd) {
        addToCart(qvState.id, qvState.size, qvState.color, 1);
        return;
      }

      const inc = event.target.closest("[data-cart-inc]");
      if (inc) {
        changeCartQty(inc.dataset.cartInc, 1);
        return;
      }
      const dec = event.target.closest("[data-cart-dec]");
      if (dec) {
        changeCartQty(dec.dataset.cartDec, -1);
        return;
      }
      const remove = event.target.closest("[data-cart-remove]");
      if (remove) {
        removeCartItem(remove.dataset.cartRemove);
        return;
      }

      const openSizeGuide = event.target.closest("[data-open-size-guide]");
      if (openSizeGuide) {
        event.preventDefault();
        openOverlay($("#size-overlay"));
        return;
      }

      const checkout = event.target.closest("[data-checkout]");
      if (checkout) {
        event.preventDefault();
        showToast(t("checkoutDemo"));
        return;
      }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    // Remove safety lock from the head script.
    window.setTimeout(() => document.documentElement.classList.remove("i18n-pending"), 1800);

    updateMeta();
    initOverlays();
    initDelegates();
    initHeader();
    initAnnouncement();
    initCountdown();
    initAccordions();
    initSearch();
    initCurrency();
    initNewsletter();
    initCollection();
    initProductPage();
    initBuyWidgets();

    applyLanguage(state.lang);
    applyMoney();
    renderCart();
    renderProductGrids();
    observeReveals();
    refreshCarousels();

    const year = $("[data-year]");
    if (year) year.textContent = new Date().getFullYear();

    window.addEventListener("resize", () => {
      $$(".overlay.is-open").forEach((el) => {
        $$(".js-accordion-panel", el).forEach((panel) => {
          if (panel.parentElement?.classList.contains("is-open")) {
            panel.style.maxHeight = `${panel.scrollHeight}px`;
          }
        });
      });
      refreshCarousels();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
