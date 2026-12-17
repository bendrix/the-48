(() => {
  if (window.__the48CommerceInit) return;
  window.__the48CommerceInit = true;

  const CART_KEY = 'the48_cart_v1';
  let cart = [];
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    cart = Array.isArray(raw)
      ? raw.filter((it) => Number.isInteger(Number(it?.syncVariantId)) && Number(it.syncVariantId) > 0)
      : [];
    if (Array.isArray(raw) && raw.length !== cart.length) {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    }
  } catch { cart = []; }

  let activeMode = 'merch'; // 'merch' | 'donation'
  let activeTierLabel = 'Community Support Donation';
  let squareCard = null;
  let squarePayments = null;
  let squareConfigCache = null;
  let squareSdkPromise = null;
  let squareReady = false;
  let squareInitPromise = null;
  let checkoutIdempotencyKey = null;

  function resetIdempotencyKey() {
    checkoutIdempotencyKey = null;
  }

  const backdrop = document.getElementById('the48-cart-backdrop');
  const drawer = document.getElementById('the48-cart-drawer');
  const closeBtn = document.getElementById('cart-drawer-close');
  const titleEl = document.getElementById('cart-drawer-title');
  const kickerEl = document.getElementById('cart-drawer-kicker');
  const merchView = document.getElementById('cart-merch-view');
  const donationView = document.getElementById('cart-donation-view');
  const itemsList = document.getElementById('cart-items-list');
  const emptyState = document.getElementById('cart-empty-state');
  const emptyNoticeEl = document.getElementById('cart-empty-notice');
  const summaryBox = document.getElementById('cart-summary-box');
  const totalDisplay = document.getElementById('cart-total-display');
  const checkoutForm = document.getElementById('the48-checkout-form');
  const shippingFields = document.getElementById('chk-shipping-fields');
  const donationInput = document.getElementById('donation-amount-input');
  const donationDesc = document.getElementById('donation-tier-desc');
  const payBtn = document.getElementById('chk-pay-btn');
  const payBtnLabel = document.getElementById('chk-pay-btn-label') || payBtn;
  function setPayBtnText(txt) { payBtnLabel.textContent = txt; }
  function getPayBtnText() { return payBtnLabel.textContent; }
  function formatDonationBtnText(val) {
    return Number.isFinite(val) && val >= 1
      ? `Support $${val.toFixed(2)} CAD via Square →`
      : 'Choose Amount to Support via Square';
  }
  const statusEl = document.getElementById('chk-status');
  const receiptView = document.getElementById('chk-receipt-view');
  const receiptMsg = document.getElementById('chk-receipt-msg');
  const receiptMeta = document.getElementById('chk-receipt-meta');
  const receiptLink = document.getElementById('chk-receipt-link');
  const doneBtn = document.getElementById('chk-done-btn');

  function saveCart() {
    resetIdempotencyKey();
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadges();
  }

  function updateCartBadges() {
    const count = cart.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
    document.querySelectorAll('.js-cart-count').forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  }

  function getCartTotal() {
    return cart.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1), 0);
  }

  function renderCart() {
    updateCartBadges();
    if (activeMode !== 'merch') return;

    itemsList.innerHTML = '';
    if (!cart.length) {
      emptyState.hidden = false;
      summaryBox.hidden = true;
      checkoutForm.hidden = true;
      return;
    }

    emptyState.hidden = true;
    summaryBox.hidden = false;
    checkoutForm.hidden = false;
    shippingFields.hidden = false;

    cart.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'cart-item';
      row.innerHTML = `
        <button type="button" class="cart-item__remove" data-remove-idx="${idx}" aria-label="Remove ${item.name} from cart" title="Remove item">✕</button>
        <img class="cart-item__img" src="${item.image || '/images/the-48-logo.svg'}" alt="" width="64" height="64" decoding="async">
        <div class="cart-item__info">
          <strong>${item.name}</strong>
          <span class="mono-kicker">${item.variantLabel || 'Standard'}</span>
          <span class="text-gold">$${Number(item.price).toFixed(2)} CAD</span>
        </div>
        <div class="cart-item__qty">
          <button type="button" data-qty-idx="${idx}" data-delta="-1" aria-label="Decrease quantity">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-qty-idx="${idx}" data-delta="1" aria-label="Increase quantity">+</button>
        </div>
      `;
      itemsList.appendChild(row);
    });

    const total = getCartTotal();
    totalDisplay.textContent = `$${total.toFixed(2)} CAD`;
    setPayBtnText(`Pay $${total.toFixed(2)} CAD via Square →`);
  }

  const SQUARE_DARK_STYLE = {
    '.input-container': {
      borderColor: '#3a3a4a',
      borderRadius: '2px',
    },
    '.input-container.is-focus': {
      borderColor: '#f5b800',
    },
    '.input-container.is-error': {
      borderColor: '#ff5252',
    },
    '.message-text': {
      color: '#d4d4e0',
    },
    '.message-icon': {
      color: '#d4d4e0',
    },
    '.message-text.is-error': {
      color: '#ff6b6b',
    },
    '.message-icon.is-error': {
      color: '#ff6b6b',
    },
    input: {
      backgroundColor: '#12121a',
      color: '#ffffff',
      fontSize: '16px',
    },
    'input::placeholder': {
      color: '#b4b4c4',
    },
    'input.is-error': {
      color: '#ff8a8a',
    },
  };

  async function loadSquareConfigAndSdk() {
    if (!squareConfigCache) {
      const res = await fetch('/api/square-config');
      const cfg = await res.json();
      if (!cfg.configured) return cfg;
      squareConfigCache = cfg;
    }
    const cfg = squareConfigCache;
    if (!window.Square) {
      if (!squareSdkPromise) {
        squareSdkPromise = new Promise((resolve, reject) => {
          const existing = document.querySelector('script[data-the48-square-sdk]');
          if (existing && window.Square) { resolve(); return; }
          const s = document.createElement('script');
          s.src = cfg.sdkUrl;
          s.async = true;
          s.dataset.the48SquareSdk = '1';
          s.onload = () => resolve();
          s.onerror = () => {
            squareSdkPromise = null;
            reject(new Error('Could not load Square payment script (check VPN or tracker blocker).'));
          };
          document.head.appendChild(s);
        });
      }
      await squareSdkPromise;
    }
    return cfg;
  }

  async function mountSquareCardOnce(cfg, container) {
    if (squareCard && typeof squareCard.destroy === 'function') {
      try { await squareCard.destroy(); } catch {}
      squareCard = null;
    }
    container.innerHTML = '';
    if (!squarePayments) {
      squarePayments = window.Square.payments(
        String(cfg.applicationId || '').trim(),
        String(cfg.locationId || '').trim()
      );
    }
    try {
      squareCard = await squarePayments.card({ style: SQUARE_DARK_STYLE });
    } catch (cardErr) {
      const errText = String(cardErr?.name || '') + ' ' + String(cardErr?.message || '');
      if (/style/i.test(errText)) {
        console.warn('Square styled card fallback:', cardErr);
        squareCard = await squarePayments.card();
      } else {
        throw cardErr;
      }
    }
    await squareCard.attach('#square-card-container');
  }

  async function ensureSquareLoaded(forceRetry = false) {
    if (squareReady && !forceRetry) return true;
    if (squareInitPromise && !forceRetry) return squareInitPromise;
    if (forceRetry) {
      squareReady = false;
      squareInitPromise = null;
    }

    squareInitPromise = (async () => {
      const container = document.getElementById('square-card-container');
      if (!container) {
        squareInitPromise = null;
        return false;
      }
      container.innerHTML = '<p class="text-muted" style="font-size:0.82rem;margin:0;">Loading encrypted Square card box...</p>';

      try {
        const cfg = await loadSquareConfigAndSdk();
        if (!cfg || !cfg.configured) {
          squareInitPromise = null;
          container.innerHTML =
            '<p class="mono-kicker text-gold" style="margin:0;">CHECKOUT TEMPORARILY UNAVAILABLE</p>' +
            '<p class="text-muted" style="font-size:0.82rem;margin-top:0.35rem;">Online card checkout is temporarily offline. Please try again shortly or email ben@the48filmfest.ca.</p>';
          return false;
        }

        // Wait two painted frames so #square-card-container is guaranteed visible before Square attaches its PCI iframe
        await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));

        try {
          await mountSquareCardOnce(cfg, container);
        } catch (firstErr) {
          const msg = String(firstErr?.message || '');
          if (/in time|timeout|network/i.test(msg)) {
            console.warn('Square init timed out, retrying once cleanly...', firstErr);
            await new Promise((r) => setTimeout(r, 450));
            await mountSquareCardOnce(cfg, container);
          } else {
            throw firstErr;
          }
        }

        squareReady = true;
        return true;
      } catch (err) {
        squareReady = false;
        squareInitPromise = null;
        console.error('Square card init error:', err);
        const detail = err && err.message ? ' (' + String(err.message).slice(0, 120) + ')' : '';
        if (activeMode === 'donation') {
          container.innerHTML =
            '<div class="stack" style="--stack-gap:0.65rem;">' +
            '<p class="text-muted" style="font-size:0.82rem;margin:0;">Your browser’s privacy shield paused the embedded card box' + detail + '. Retry here, or complete your payment directly on Square’s secure page (supports Card, Apple Pay &amp; Google Pay):</p>' +
            '<button type="button" class="btn btn--square js-square-hosted-fallback" style="inline-size:100%;min-block-size:44px;font-size:0.8rem;">' +
            '<svg class="sq-btn-icon" width="22" height="22" aria-hidden="true" focusable="false"><use href="#icon-square"/></svg>' +
            '<span>Pay on Square Checkout ↗</span>' +
            '</button>' +
            '<button type="button" class="btn btn--ghost js-retry-square" style="min-block-size:40px;font-size:0.76rem;">Retry Embedded Card Form</button>' +
            '</div>';
        } else {
          container.innerHTML =
            '<div class="stack" style="--stack-gap:0.65rem;">' +
            '<p class="text-muted" style="font-size:0.82rem;margin:0;">Your browser’s privacy shield paused the embedded card box' + detail + '. Click the shield icon in your address bar to allow Square for this site, then tap Retry:</p>' +
            '<button type="button" class="btn btn--ghost js-retry-square" style="min-block-size:40px;font-size:0.78rem;">Retry Card Form</button>' +
            '</div>';
        }
        return false;
      }
    })();

    return squareInitPromise;
  }

  // Quietly warm up Square config + SDK in the background on pages with payment triggers
  const warmSquareSdk = () => {
    if (document.querySelector('.js-open-donation, .js-open-cart, .js-featured-card')) {
      loadSquareConfigAndSdk().catch(() => {});
    }
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warmSquareSdk, { timeout: 1500 });
  } else {
    setTimeout(warmSquareSdk, 500);
  }

  const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let lastOverlayTrigger = null;
  function trapOverlayTab(container, e) {
    if (e.key !== 'Tab' || !container || container.hidden) return;
    const nodes = Array.from(container.querySelectorAll(FOCUSABLE_SEL)).filter((el) => el.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const zoomEl = document.getElementById('the48-zoom-lightbox');
    const vmEl = document.getElementById('the48-variant-modal');
    if (zoomEl && !zoomEl.hidden) { trapOverlayTab(zoomEl, e); return; }
    if (vmEl && !vmEl.hidden) { trapOverlayTab(vmEl, e); return; }
    if (drawer && !drawer.hidden) { trapOverlayTab(drawer, e); }
  });

  function openDrawer(mode = 'merch', opts = {}) {
    lastOverlayTrigger = document.activeElement;
    resetIdempotencyKey();
    activeMode = mode;
    receiptView.hidden = true;
    statusEl.hidden = true;
    if (emptyNoticeEl) {
      emptyNoticeEl.hidden = true;
      emptyNoticeEl.textContent = '';
    }
    backdrop.hidden = false;
    drawer.hidden = false;
    document.body.style.overflow = 'hidden';

    if (mode === 'donation') {
      kickerEl.textContent = 'SUPPORT THE 48 // IN-SITE SQUARE CHECKOUT';
      activeTierLabel = opts.tierLabel || 'Open Community Support';
      titleEl.textContent = activeTierLabel;
      donationDesc.textContent = opts.description || 'Every dollar funds artist honorariums, local screening access, and fearless independent cinema.';
      const initialAmt = Number(opts.amount);
      if (Number.isFinite(initialAmt) && initialAmt >= 1) {
        donationInput.value = String(initialAmt);
        setPayBtnText(formatDonationBtnText(initialAmt));
      } else {
        donationInput.value = '';
        setPayBtnText(formatDonationBtnText(0));
      }
      merchView.hidden = true;
      donationView.hidden = false;
      checkoutForm.hidden = false;
      shippingFields.hidden = true;
    } else {
      kickerEl.textContent = '48 FILMIC MERCH // ALL-IN CAD (CA & US)';
      titleEl.textContent = 'Your Cart';
      merchView.hidden = false;
      donationView.hidden = true;
      renderCart();
    }

    if (closeBtn && typeof closeBtn.focus === 'function') {
      closeBtn.focus();
    }
    ensureSquareLoaded();
  }

  function closeDrawer() {
    backdrop.hidden = true;
    drawer.hidden = true;
    document.body.style.overflow = '';
    if (lastOverlayTrigger && typeof lastOverlayTrigger.focus === 'function') {
      lastOverlayTrigger.focus();
    }
    lastOverlayTrigger = null;
  }

  const zoomLightbox = document.getElementById('the48-zoom-lightbox');
  const zoomStage = document.getElementById('zoom-lightbox-stage');
  const zoomImg = document.getElementById('zoom-lightbox-img');
  const zoomCaption = document.getElementById('zoom-lightbox-caption');
  const zoomClose = document.getElementById('zoom-lightbox-close');
  const zoomToggle = document.getElementById('zoom-lightbox-toggle');
  let isZoomedIn = false;

  function setZoomState(zoomed, originX = 50, originY = 50) {
    isZoomedIn = Boolean(zoomed);
    if (zoomStage) zoomStage.classList.toggle('is-zoomed', isZoomedIn);
    if (zoomImg) {
      zoomImg.style.transformOrigin = `${originX}% ${originY}%`;
    }
    if (zoomToggle) {
      zoomToggle.textContent = isZoomedIn ? 'Reset 1×' : 'Zoom In 2.25×';
      zoomToggle.setAttribute('aria-pressed', isZoomedIn ? 'true' : 'false');
    }
  }

  function openZoom(src, caption) {
    if (!zoomLightbox || !zoomImg || !src) return;
    setZoomState(false, 50, 50);
    zoomImg.src = src;
    zoomImg.alt = caption || 'Product preview';
    if (zoomCaption) {
      zoomCaption.textContent = caption
        ? `${caption} · Click image to toggle 2.25× zoom`
        : 'Click image to toggle 2.25× zoom';
    }
    zoomLightbox.hidden = false;
  }

  function closeZoom() {
    setZoomState(false, 50, 50);
    if (zoomLightbox) zoomLightbox.hidden = true;
  }

  if (zoomClose) zoomClose.addEventListener('click', closeZoom);
  if (zoomToggle) {
    zoomToggle.addEventListener('click', () => setZoomState(!isZoomedIn, 50, 50));
  }
  if (zoomStage) {
    zoomStage.addEventListener('click', (e) => {
      const rect = zoomStage.getBoundingClientRect();
      const ox = rect.width ? Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)) : 50;
      const oy = rect.height ? Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)) : 50;
      setZoomState(!isZoomedIn, ox.toFixed(1), oy.toFixed(1));
    });
    zoomStage.addEventListener('mousemove', (e) => {
      if (!isZoomedIn || !zoomImg) return;
      const rect = zoomStage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ox = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const oy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      zoomImg.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
    });
  }
  if (zoomLightbox) {
    zoomLightbox.addEventListener('click', (e) => {
      if (e.target === zoomLightbox) closeZoom();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (zoomLightbox && !zoomLightbox.hidden) {
        closeZoom();
      } else if (!document.getElementById('the48-variant-modal').hidden) {
        document.getElementById('the48-variant-modal').hidden = true;
      } else if (!drawer.hidden) {
        closeDrawer();
      }
    }
  });

  // Global helper for Shop & Sponsors pages
  window.The48Commerce = {
    openZoom,
    openCart: () => openDrawer('merch'),
    openDonation: (opts) => openDrawer('donation', opts),
    addToCart: (item) => {
      const svId = Number(item.syncVariantId);
      if (!Number.isInteger(svId) || svId <= 0) return;
      const qtyToAdd = Math.max(1, Math.min(20, Number(item.quantity || 1)));
      const existing = cart.find((it) => Number(it.syncVariantId) === svId);
      if (existing) {
        existing.quantity = Math.min(20, Number(existing.quantity || 1) + qtyToAdd);
      } else {
        cart.push({ ...item, syncVariantId: svId, quantity: qtyToAdd });
      }
      saveCart();
      openDrawer('merch');
    },
    openVariantModal: (product, initialColor) => {
      const modal = document.getElementById('the48-variant-modal');
      const vmTitle = document.getElementById('vm-title');
      const vmImg = document.getElementById('vm-img');
      const vmDesc = document.getElementById('vm-desc');
      const vmPrice = document.getElementById('vm-price');
      const vmSelect = document.getElementById('vm-variant-select');
      const vmAdd = document.getElementById('vm-add-btn');
      const vmColorBlock = document.getElementById('vm-color-block');
      const vmColorName = document.getElementById('vm-color-name');
      const vmSwatches = document.getElementById('vm-swatches');
      const vmPrev = document.getElementById('vm-prev');
      const vmNext = document.getElementById('vm-next');

      const vmCraftBadge = document.getElementById('vm-craft-badge');
      const vmSpecs = document.getElementById('vm-specs');
      const vmSpecsWrap = document.getElementById('vm-specs-wrap');
      const vmBody = modal.querySelector('.variant-modal__body');

      vmTitle.textContent = product.name;
      vmImg.src = product.image || product.thumbnail || '/images/the-48-logo.svg';
      vmImg.alt = product.name;
      vmDesc.textContent = product.description || 'Custom-crafted on demand via Printful. All-in CAD price includes shipping & taxes across Canada & the US.';

      if (vmCraftBadge) {
        if (product.craftBadge) {
          vmCraftBadge.textContent = product.craftBadge;
          vmCraftBadge.hidden = false;
        } else {
          vmCraftBadge.textContent = '';
          vmCraftBadge.hidden = true;
        }
      }
      if (vmSpecs) {
        vmSpecs.innerHTML = '';
        if (Array.isArray(product.specs) && product.specs.length) {
          product.specs.forEach((line) => {
            const li = document.createElement('li');
            li.textContent = String(line);
            vmSpecs.appendChild(li);
          });
          if (vmSpecsWrap) vmSpecsWrap.hidden = false;
        } else {
          if (vmSpecsWrap) vmSpecsWrap.hidden = true;
        }
      }
      if (vmBody) vmBody.scrollTop = 0;

      const variants = product.variants && product.variants.length
        ? product.variants
        : [
            { syncVariantId: 0, color: 'Standard', colorHex: '#141418', size: 'Small (S)', label: 'Small (S)', price: product.price || 45, image: product.image },
            { syncVariantId: 0, color: 'Standard', colorHex: '#141418', size: 'Medium (M)', label: 'Medium (M)', price: product.price || 45, image: product.image },
            { syncVariantId: 0, color: 'Standard', colorHex: '#141418', size: 'Large (L)', label: 'Large (L)', price: product.price || 45, image: product.image },
            { syncVariantId: 0, color: 'Standard', colorHex: '#141418', size: 'XL', label: 'XL', price: product.price || 45, image: product.image },
          ];

      // Build distinct color list
      const colors = Array.isArray(product.colors) && product.colors.length
        ? product.colors
        : Array.from(
            new Map(
              variants.map((v) => [
                String(v.color || 'Standard').toLowerCase(),
                { color: v.color || 'Standard', hex: v.colorHex || '#141418', image: v.image || product.image || product.thumbnail },
              ])
            ).values()
          );

      const hasMultipleColors = colors.length > 1;
      let activeColorIdx = 0;
      if (initialColor) {
        const found = colors.findIndex((c) => c.color.toLowerCase() === String(initialColor).toLowerCase());
        if (found >= 0) activeColorIdx = found;
      }

      let activeVariants = variants;

      const renderActiveColor = () => {
        const colorObj = colors[activeColorIdx] || colors[0];
        if (hasMultipleColors) {
          vmColorBlock.hidden = false;
          vmPrev.hidden = false;
          vmNext.hidden = false;
          vmColorName.textContent = colorObj.color;
          vmSwatches.querySelectorAll('.swatch-dot').forEach((btn, idx) => {
            btn.classList.toggle('is-active', idx === activeColorIdx);
            btn.setAttribute('aria-checked', idx === activeColorIdx ? 'true' : 'false');
          });
          activeVariants = variants.filter(
            (v) => String(v.color || 'Standard').toLowerCase() === colorObj.color.toLowerCase()
          );
          if (!activeVariants.length) activeVariants = variants;
        } else {
          vmColorBlock.hidden = true;
          vmPrev.hidden = true;
          vmNext.hidden = true;
          activeVariants = variants;
        }

        const prevSize = vmSelect.selectedOptions?.[0]?.dataset?.size || '';
        vmSelect.innerHTML = '';
        let restoreIdx = -1;
        let defaultMIdx = -1;
        let defaultLIdx = -1;
        activeVariants.forEach((v, i) => {
          const opt = document.createElement('option');
          opt.value = String(i);
          const sizeText = hasMultipleColors
            ? (v.size || v.label || 'One Size')
            : (v.label || v.size || 'Standard');
          opt.dataset.size = sizeText;
          opt.textContent = `${sizeText} — $${Number(v.price).toFixed(2)} CAD`;
          if (prevSize && sizeText === prevSize) restoreIdx = i;
          const normSz = String(v.size || sizeText || '').trim().toUpperCase();
          if (defaultMIdx < 0 && (normSz === 'M' || normSz === 'MEDIUM' || normSz === 'MEDIUM (M)')) defaultMIdx = i;
          if (defaultLIdx < 0 && (normSz === 'L' || normSz === 'LARGE' || normSz === 'LARGE (L)')) defaultLIdx = i;
          vmSelect.appendChild(opt);
        });
        const finalIdx = restoreIdx >= 0 ? restoreIdx : (defaultMIdx >= 0 ? defaultMIdx : (defaultLIdx >= 0 ? defaultLIdx : 0));
        vmSelect.value = String(finalIdx);
        syncSelected();
      };

      const syncSelected = () => {
        const v = activeVariants[Number(vmSelect.value)] || activeVariants[0];
        if (!v) return;
        const activeSizeLabel = String(v.size || v.label || '').trim();
        vmPrice.textContent = activeSizeLabel && activeSizeLabel.toLowerCase() !== 'standard'
          ? `$${Number(v.price).toFixed(2)} CAD — ${activeSizeLabel}`
          : `$${Number(v.price).toFixed(2)} CAD`;
        if (v.image) vmImg.src = v.image;
        vmImg.alt = v.label ? `${product.name} — ${v.label}` : product.name;
        const isLive = Number.isInteger(Number(v.syncVariantId)) && Number(v.syncVariantId) > 0;
        vmAdd.disabled = !isLive;
        vmAdd.textContent = isLive ? 'Add to Cart' : 'Loading live inventory...';
      };

      // Render swatch buttons
      vmSwatches.innerHTML = '';
      if (hasMultipleColors) {
        colors.forEach((c, idx) => {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'swatch-dot';
          dot.title = c.color;
          dot.setAttribute('aria-label', c.color);
          dot.setAttribute('role', 'radio');
          dot.style.setProperty('--swatch-hex', c.hex || '#666');
          dot.addEventListener('click', () => {
            activeColorIdx = idx;
            renderActiveColor();
          });
          vmSwatches.appendChild(dot);
        });
      }

      const triggerVmZoom = () => {
        const activeColor = colors[activeColorIdx]?.color;
        const cap = activeColor && activeColor !== 'Standard'
          ? `${product.name} — ${activeColor}`
          : product.name;
        openZoom(vmImg.src, cap);
      };
      const vmZoomBtn = document.getElementById('vm-zoom-btn');
      if (vmZoomBtn) vmZoomBtn.onclick = triggerVmZoom;
      vmImg.onclick = triggerVmZoom;

      vmPrev.onclick = () => {
        activeColorIdx = (activeColorIdx - 1 + colors.length) % colors.length;
        renderActiveColor();
      };
      vmNext.onclick = () => {
        activeColorIdx = (activeColorIdx + 1) % colors.length;
        renderActiveColor();
      };

      vmSelect.onchange = syncSelected;
      renderActiveColor();

      vmAdd.onclick = () => {
        const v = activeVariants[Number(vmSelect.value)] || activeVariants[0];
        const label = v.label || [v.color, v.size].filter(Boolean).join(' / ') || 'Standard';
        modal.hidden = true;
        window.The48Commerce.addToCart({
          id: product.id || product.name,
          syncVariantId: v.syncVariantId || 0,
          name: product.name,
          variantLabel: label,
          price: Number(v.price),
          image: v.image || product.image || product.thumbnail,
          quantity: 1,
        });
      };

      modal.hidden = false;
    },
  };

  // Click bindings
  closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  doneBtn.addEventListener('click', closeDrawer);

  const vmOverlay = document.getElementById('the48-variant-modal');
  document.getElementById('vm-close').addEventListener('click', () => {
    if (vmOverlay) vmOverlay.hidden = true;
  });
  if (vmOverlay) {
    vmOverlay.addEventListener('click', (e) => {
      if (e.target === vmOverlay) vmOverlay.hidden = true;
    });
  }

  document.addEventListener('click', (e) => {
    const hostedFallbackBtn = e.target.closest('.js-square-hosted-fallback');
    if (hostedFallbackBtn) {
      e.preventDefault();
      const donVal = Number(donationInput.value || 0);
      if (!Number.isFinite(donVal) || donVal < 1) {
        statusEl.hidden = false;
        statusEl.className = 'loop-status loop-status--err';
        statusEl.textContent = 'Please enter a support amount of at least $1 CAD first.';
        donationInput.focus();
        return;
      }
      statusEl.hidden = true;
      const origHtml = hostedFallbackBtn.innerHTML;
      hostedFallbackBtn.disabled = true;
      hostedFallbackBtn.textContent = 'Opening Square Checkout...';
      fetch('/api/square-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: donVal,
          tierLabel: activeTierLabel,
          name: document.getElementById('chk-name')?.value.trim() || '',
          email: document.getElementById('chk-email')?.value.trim() || '',
          returnPath: window.location.pathname || '/sponsors/',
        }),
      })
        .then((r) => r.json().catch(() => ({})).then((d) => ({ ok: r.ok, d })))
        .then(({ ok, d }) => {
          if (!ok || !d.ok || !d.url) {
            throw new Error(d.error || 'Could not open Square Checkout. Please try again.');
          }
          window.location.assign(d.url);
        })
        .catch((err) => {
          hostedFallbackBtn.disabled = false;
          hostedFallbackBtn.innerHTML = origHtml;
          statusEl.hidden = false;
          statusEl.className = 'loop-status loop-status--err';
          statusEl.textContent = err.message || 'Could not open Square Checkout.';
        });
      return;
    }

    const retrySquareBtn = e.target.closest('.js-retry-square');
    if (retrySquareBtn) {
      e.preventDefault();
      ensureSquareLoaded(true);
      return;
    }

    const cartTrigger = e.target.closest('.js-open-cart');
    if (cartTrigger) {
      e.preventDefault();
      openDrawer('merch');
      return;
    }

    const donateTrigger = e.target.closest('.js-open-donation');
    if (donateTrigger) {
      e.preventDefault();
      const rawAmt = String(donateTrigger.dataset.amount ?? '').trim();
      const parsedAmt = rawAmt !== '' ? Number(rawAmt) : 0;
      openDrawer('donation', {
        amount: Number.isFinite(parsedAmt) && parsedAmt >= 1 ? parsedAmt : 0,
        tierLabel: donateTrigger.dataset.tier || 'Open Community Support',
        description: donateTrigger.dataset.desc || '',
      });
      return;
    }

    const presetBtn = e.target.closest('.js-donate-preset');
    if (presetBtn) {
      resetIdempotencyKey();
      const amt = Number(presetBtn.dataset.amount || 0);
      donationInput.value = amt >= 1 ? String(amt) : '';
      setPayBtnText(formatDonationBtnText(amt));
      return;
    }

    const removeBtn = e.target.closest('[data-remove-idx]');
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.removeIdx);
      if (idx >= 0 && idx < cart.length) {
        cart.splice(idx, 1);
        saveCart();
        renderCart();
      }
      return;
    }

    const qtyBtn = e.target.closest('[data-qty-idx]');
    if (qtyBtn) {
      const idx = Number(qtyBtn.dataset.qtyIdx);
      const delta = Number(qtyBtn.dataset.delta);
      if (cart[idx]) {
        const nextQty = Number(cart[idx].quantity || 1) + delta;
        if (nextQty <= 0) {
          cart.splice(idx, 1);
        } else {
          cart[idx].quantity = Math.min(20, nextQty);
        }
        saveCart();
        renderCart();
      }
    }
  });

  donationInput.addEventListener('input', () => {
    resetIdempotencyKey();
    const val = Number(donationInput.value || 0);
    setPayBtnText(formatDonationBtnText(val));
  });

  // Handle Square Checkout Submit
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusEl.hidden = true;
    statusEl.className = 'loop-status';

    if (!squareReady || !squareCard) {
      statusEl.hidden = false;
      statusEl.classList.add('loop-status--err');
      statusEl.textContent = 'Secure card form is still loading. Please wait a moment or refresh and try again.';
      return;
    }

    if (activeMode === 'donation') {
      const donVal = Number(donationInput.value || 0);
      if (!Number.isFinite(donVal) || donVal < 1) {
        statusEl.hidden = false;
        statusEl.classList.add('loop-status--err');
        statusEl.textContent = 'Please enter a support amount of at least $1 CAD.';
        donationInput.focus();
        return;
      }
    }

    if (activeMode === 'merch') {
      const addr1 = document.getElementById('chk-addr1').value.trim();
      const city = document.getElementById('chk-city').value.trim();
      const zip = document.getElementById('chk-zip').value.trim();
      if (!addr1 || !city || !zip) {
        statusEl.hidden = false;
        statusEl.classList.add('loop-status--err');
        statusEl.textContent = 'Please complete your shipping street address, city, and postal/ZIP code.';
        return;
      }
    }

    const prevText = getPayBtnText();
    payBtn.disabled = true;
    setPayBtnText('Processing with Square...');

    const fullName = document.getElementById('chk-name').value.trim();
    const buyerEmail = document.getElementById('chk-email').value.trim();
    const addr1 = document.getElementById('chk-addr1').value.trim();
    const addr2 = document.getElementById('chk-addr2')?.value.trim() || '';
    const city = document.getElementById('chk-city').value.trim();
    const stateCode = document.getElementById('chk-state').value.trim();
    const zip = document.getElementById('chk-zip').value.trim();
    const countryCode = document.getElementById('chk-country').value;
    const expectedTotalCad = activeMode === 'donation' ? Number(donationInput.value || 0) : getCartTotal();
    const nameParts = fullName.split(/\s+/).filter(Boolean);

    const verificationDetails = {
      amount: expectedTotalCad.toFixed(2),
      currencyCode: 'CAD',
      intent: 'CHARGE',
      customerInitiated: true,
      sellerKeyedIn: false,
      billingContact: {
        givenName: nameParts[0] || '',
        familyName: nameParts.slice(1).join(' ') || '',
        email: buyerEmail,
        ...(activeMode === 'merch'
          ? {
              addressLines: [addr1, addr2].filter(Boolean),
              city,
              state: stateCode,
              postalCode: zip,
              countryCode,
            }
          : {}),
      },
    };

    let refreshedButtonText = prevText;

    try {
      const tokenResult = await squareCard.tokenize(verificationDetails);
      if (tokenResult.status !== 'OK') {
        const msg =
          tokenResult.status === 'Abort' || tokenResult.status === 'Cancel'
            ? 'Card verification was canceled. Please try again.'
            : tokenResult.errors?.[0]?.message || 'Please check your card details.';
        throw new Error(msg);
      }

      if (!checkoutIdempotencyKey) {
        checkoutIdempotencyKey = crypto.randomUUID();
      }

      const payload = {
        mode: activeMode,
        idempotencyKey: checkoutIdempotencyKey,
        sourceId: tokenResult.token,
        name: fullName,
        email: buyerEmail,
        tierLabel: activeTierLabel,
        amount: activeMode === 'donation' ? expectedTotalCad : undefined,
        clientExpectedTotalCents: activeMode === 'merch' ? Math.round(expectedTotalCad * 100) : undefined,
        items:
          activeMode === 'merch'
            ? cart.map((it) => ({ syncVariantId: Number(it.syncVariantId), quantity: Number(it.quantity) }))
            : [],
        shipping:
          activeMode === 'merch'
            ? { name: fullName, address1: addr1, address2: addr2 || undefined, city, stateCode, zip, countryCode }
            : undefined,
      };

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        if (data.resetIdempotency === true) {
          resetIdempotencyKey();
        }

        // Auto-patch stale localStorage prices on 409 PRICE_CHANGED
        if (res.status === 409 && data.code === 'PRICE_CHANGED' && Array.isArray(data.updatedItems)) {
          const priceByVariant = new Map(
            data.updatedItems.map((u) => [Number(u.syncVariantId), Number(u.unitCents) / 100])
          );
          cart.forEach((it) => {
            const nextPrice = priceByVariant.get(Number(it.syncVariantId));
            if (Number.isFinite(nextPrice) && nextPrice > 0) {
              it.price = nextPrice;
            }
          });
          saveCart();
          renderCart();
          refreshedButtonText = getPayBtnText();
        }

        // Prune dead/discontinued SKUs on 422 ITEMS_UNAVAILABLE
        if (res.status === 422 && Array.isArray(data.unavailableVariantIds) && data.unavailableVariantIds.length) {
          const deadSet = new Set(data.unavailableVariantIds.map((id) => Number(id)));
          cart = cart.filter((it) => !deadSet.has(Number(it.syncVariantId)));
          saveCart();
          renderCart();
          refreshedButtonText = getPayBtnText();
          if (!cart.length && emptyNoticeEl) {
            emptyNoticeEl.textContent = data.error || 'An unavailable item was removed from your cart.';
            emptyNoticeEl.hidden = false;
            emptyNoticeEl.focus();
            return;
          }
        }

        throw new Error(data.error || 'Payment could not be completed.');
      }

      resetIdempotencyKey();
      if (activeMode === 'merch') {
        cart = [];
        saveCart();
      }

      merchView.hidden = true;
      donationView.hidden = true;
      checkoutForm.hidden = true;
      receiptView.hidden = false;
      receiptMsg.textContent = data.message;
      receiptMeta.textContent = `Square Payment ID: ${data.paymentId}${data.printfulOrderId ? ` • Printful Order #${data.printfulOrderId}` : ''}`;
      if (data.receiptUrl) {
        receiptLink.href = data.receiptUrl;
        receiptLink.hidden = false;
      } else {
        receiptLink.hidden = true;
      }
    } catch (err) {
      statusEl.hidden = false;
      statusEl.classList.add('loop-status--err');
      statusEl.textContent = err.message || 'Payment failed. Please try again.';
    } finally {
      payBtn.disabled = false;
      setPayBtnText(refreshedButtonText);
    }
  });

  updateCartBadges();
})();
