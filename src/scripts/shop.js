(() => {
  const ZOOM_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';

  // Helper: wire interactive Prev/Next arrows + Color Swatches + Magnifying Glass Zoom
  function attachInteractiveCard(cardEl, product, preferColor = '') {
    const imgEl = cardEl.querySelector('.merch-card__img img');
    const titleEl = cardEl.querySelector('.js-card-title') || cardEl.querySelector('h3');
    const prevBtn = cardEl.querySelector('.js-card-prev');
    const nextBtn = cardEl.querySelector('.js-card-next');
    const zoomBtn = cardEl.querySelector('.js-card-zoom');
    const swatchRow = cardEl.querySelector('.js-card-swatches');
    const priceEl = cardEl.querySelector('.js-card-price');
    const colors = Array.isArray(product.colors) ? product.colors : [];

    const DARK_PREFS = ['midnight navy', 'navy', 'black', 'charcoal', 'dark grey', 'dark heather', 'maroon', 'forest', 'olive', 'purple', 'royal', 'red'];
    let colorIdx = 0;
    if (colors.length) {
      const prefs = preferColor
        ? preferColor.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
        : (String(product.name || '').toLowerCase().includes('48')
            ? ['pink', ...DARK_PREFS]
            : DARK_PREFS);
      for (const pref of prefs) {
        const idx = colors.findIndex((c) => c.color.toLowerCase().includes(pref));
        if (idx >= 0) {
          colorIdx = idx;
          break;
        }
      }
      // Avoid defaulting to plain white/ash/grey if a darker color exists
      if (colorIdx === 0 && /^(white|natural|cream|ivory|ash|sport grey|grey|gray)$/i.test(colors[0].color)) {
        const nonWhite = colors.findIndex((c) => !/^(white|natural|cream|ivory|ash|sport grey|grey|gray)$/i.test(c.color));
        if (nonWhite >= 0) colorIdx = nonWhite;
      }
    }

    if (titleEl && product.name) {
      titleEl.textContent = product.name;
    }

    const applyColor = (idx) => {
      if (!colors.length) {
        if (imgEl && product.thumbnail) imgEl.src = product.thumbnail;
        if (priceEl && product.minPrice > 0) {
          const prefix = Number(product.maxPrice) > Number(product.minPrice) ? 'From ' : '';
          priceEl.textContent = `${prefix}$${Number(product.minPrice).toFixed(2)} ${product.currency || 'CAD'} · Shipping Included`;
        }
        return;
      }
      colorIdx = (idx + colors.length) % colors.length;
      const c = colors[colorIdx];
      if (imgEl && c.image) {
        imgEl.src = c.image;
        imgEl.alt = `${product.name} — ${c.color}`;
      }
      if (priceEl) {
        const displayPrice = c.minPrice > 0 ? c.minPrice : product.minPrice;
        const maxRef = c.maxPrice > 0 ? c.maxPrice : product.maxPrice;
        const prefix = Number(maxRef) > Number(displayPrice) ? 'From ' : '';
        priceEl.textContent = `${prefix}$${Number(displayPrice || 0).toFixed(2)} ${product.currency || 'CAD'} · Shipping Included`;
      }
      if (swatchRow) {
        swatchRow.querySelectorAll('.swatch-dot').forEach((d, i) => {
          d.classList.toggle('is-active', i === colorIdx);
          d.setAttribute('aria-pressed', i === colorIdx ? 'true' : 'false');
        });
      }
    };

    if (colors.length > 1 && swatchRow && prevBtn && nextBtn) {
      swatchRow.innerHTML = '';
      colors.forEach((c, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'swatch-dot' + (idx === colorIdx ? ' is-active' : '');
        dot.title = c.color;
        dot.setAttribute('aria-label', `Preview ${c.color}`);
        dot.setAttribute('aria-pressed', idx === colorIdx ? 'true' : 'false');
        dot.style.setProperty('--swatch-hex', c.hex || '#666');
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          applyColor(idx);
        });
        swatchRow.appendChild(dot);
      });
      swatchRow.hidden = false;
      prevBtn.hidden = false;
      nextBtn.hidden = false;

      prevBtn.onclick = (e) => {
        e.stopPropagation();
        applyColor(colorIdx - 1);
      };
      nextBtn.onclick = (e) => {
        e.stopPropagation();
        applyColor(colorIdx + 1);
      };
    }

    applyColor(colorIdx);

    if (zoomBtn) {
      zoomBtn.onclick = (e) => {
        e.stopPropagation();
        const activeColor = colors[colorIdx]?.color;
        const cap = activeColor && activeColor !== 'Standard'
          ? `${product.name} — ${activeColor}`
          : product.name;
        window.The48Commerce?.openZoom(imgEl?.src || product.thumbnail, cap);
      };
    }

    cardEl.onclick = (e) => {
      if (e.target.closest('.swatch-dot, .img-nav-arrow, .img-zoom-btn')) return;
      const selectedColor = colors[colorIdx]?.color || '';
      window.The48Commerce?.openVariantModal(product, selectedColor);
    };
  }

  // Fallback binding for Featured Cards before Printful loads
  document.querySelectorAll('.js-featured-card').forEach((card) => {
    const imgEl = card.querySelector('.merch-card__img img');
    const zoomBtn = card.querySelector('.js-card-zoom');
    const fallbackProduct = {
      id: card.dataset.id,
      name: card.dataset.name,
      price: Number(card.dataset.price || 45),
      image: card.dataset.image || '',
      description: card.dataset.desc || '',
    };
    if (zoomBtn) {
      zoomBtn.onclick = (e) => {
        e.stopPropagation();
        window.The48Commerce?.openZoom(imgEl?.src || fallbackProduct.image, fallbackProduct.name);
      };
    }
    card.onclick = (e) => {
      if (e.target.closest('.swatch-dot, .img-nav-arrow, .img-zoom-btn')) return;
      window.The48Commerce?.openVariantModal(fallbackProduct);
    };
  });

  // Match helper supporting compound "permit+hat" rules in priority order
  function findBestMatch(products, matchSpec, usedIds) {
    const rules = String(matchSpec || '')
      .split(',')
      .map((r) => r.trim().toLowerCase())
      .filter(Boolean);

    for (const rule of rules) {
      const parts = rule.split('+').map((s) => s.trim()).filter(Boolean);
      const found = products.find((p) => {
        if (usedIds.has(p.id)) return false;
        const pname = String(p.name || '').toLowerCase();
        return parts.every((kw) => pname.includes(kw));
      });
      if (found) return found;
    }
    return null;
  }

  // Load live Printful catalog, lock Featured Cards 1:1 to live SKUs, and render Live Store
  fetch('/api/products')
    .then((r) => r.json())
    .then((data) => {
      if (!data.configured || !Array.isArray(data.products) || !data.products.length) return;
      const products = data.products;
      const liveSection = document.getElementById('printful-live-section');
      const liveGrid = document.getElementById('printful-live-grid');
      if (!liveSection || !liveGrid) return;

      // Lock all 5 Featured Cards strictly 1:1 to real live Printful SKUs
      const usedIds = new Set();
      document.querySelectorAll('.js-featured-card').forEach((card) => {
        let matched = findBestMatch(products, card.dataset.match, usedIds);
        if (!matched) {
          matched = products.find((p) => !usedIds.has(p.id)) || null;
        }
        if (matched) {
          usedIds.add(matched.id);
          attachInteractiveCard(
            card,
            {
              ...matched,
              description: card.dataset.desc || 'Custom-crafted on demand via Printful. Worldwide shipping included.',
            },
            card.dataset.preferColor || ''
          );
        } else {
          card.hidden = true;
        }
      });

      // Normalize legacy or fresh category strings (supports split Headwear & Mugs cleanly)
      const resolveShopCategory = (p) => {
        const cat = String(p.category || '').toLowerCase();
        if (cat === 'tees' || cat === 'hoodies-jackets' || cat === 'headwear' || cat === 'mugs') return cat;
        const n = String(p.name || '').toLowerCase();
        if (/(mug|cup|tumbler|bottle)/.test(n)) return 'mugs';
        if (/(beanie|hat|cap|snapback|trucker|toque|bucket)/.test(n)) return 'headwear';
        if (/(hoodie|jacket|anorak|sweatshirt|crewneck|fleece|windbreaker|pullover)/.test(n)) return 'hoodies-jackets';
        return 'tees';
      };

      const sortRank = (p) => {
        const n = String(p.name || '').toLowerCase();
        if (/(mug|cup|tumbler|bottle)/.test(n)) return 60;
        if (/(hat|cap|beanie|snapback|trucker|toque|bucket)/.test(n)) return 50;
        if (/(jacket|anorak|windbreaker)/.test(n)) return 40;
        if (/(hoodie|sweatshirt|crewneck|pullover|fleece)/.test(n)) return 30;
        if (/(couple|duo|pair|double|&|j-cut.*l-cut|l-cut.*j-cut)/.test(n)) return 20;
        return 10;
      };

      const buildProductCard = (product) => {
        const card = document.createElement('article');
        card.className = 'merch-card merch-card--live';
        card.innerHTML = `
          <div class="merch-card__media-wrap">
            <div class="merch-card__img">
              <img src="${product.thumbnail || '/images/the-48-logo.svg'}" alt="${product.name}" width="600" height="600" loading="lazy" decoding="async">
            </div>
            <button type="button" class="img-zoom-btn js-card-zoom" aria-label="Zoom full image" title="Zoom full image">${ZOOM_SVG}</button>
            <button type="button" class="img-nav-arrow img-nav-arrow--prev js-card-prev" aria-label="Previous color" hidden>‹</button>
            <button type="button" class="img-nav-arrow img-nav-arrow--next js-card-next" aria-label="Next color" hidden>›</button>
          </div>
          <div class="merch-card__meta">
            <div class="swatch-row js-card-swatches" hidden></div>
            <h3 class="js-card-title">${product.name}</h3>
            <p class="text-gold js-card-price">${Number(product.maxPrice) > Number(product.minPrice) ? 'From ' : ''}$${Number(product.minPrice || 0).toFixed(2)} ${product.currency || 'CAD'} · Shipping Included</p>
            <button type="button" class="card-link card-link--btn js-card-open">Select Color &amp; Size →</button>
          </div>
        `;
        attachInteractiveCard(card, product);
        return card;
      };

      const SHOP_GROUPS = [
        { key: 'tees', id: 'shop-tees', kicker: 'LIVE CATALOG // 01', title: 'Tees' },
        { key: 'hoodies-jackets', id: 'shop-hoodies-jackets', kicker: 'LIVE CATALOG // 02', title: 'Hoodies & Jackets' },
        { key: 'headwear', id: 'shop-headwear', kicker: 'LIVE CATALOG // 03', title: 'Headwear' },
        { key: 'mugs', id: 'shop-mugs', kicker: 'LIVE CATALOG // 04', title: 'Mugs' },
      ];

      const sortedProducts = [...products].sort((a, b) => sortRank(a) - sortRank(b));
      liveGrid.innerHTML = '';
      const activeGroupKeys = new Set();

      SHOP_GROUPS.forEach((grp) => {
        const items = sortedProducts.filter((p) => resolveShopCategory(p) === grp.key);
        if (!items.length) return;
        activeGroupKeys.add(grp.key);

        const groupEl = document.createElement('div');
        groupEl.id = grp.id;
        groupEl.className = 'shop-category-group stack';
        groupEl.dataset.shopSection = grp.key;

        const headEl = document.createElement('div');
        headEl.className = 'shop-category-group__head';
        headEl.innerHTML = `<span class="mono-kicker text-gold">${grp.kicker}</span><h3>${grp.title}</h3>`;

        const gridEl = document.createElement('div');
        gridEl.className = 'three-col-grid';
        items.forEach((product) => gridEl.appendChild(buildProductCard(product)));

        groupEl.appendChild(headEl);
        groupEl.appendChild(gridEl);
        liveGrid.appendChild(groupEl);
      });

      liveSection.hidden = false;

      refreshShopRail(activeGroupKeys);
    })
    .catch(() => {});

  // Immediate Shop Sticky Rail + Live Scroll-Spy (works instantaneously for Featured + Tickets & Events, then adds Printful categories)
  const allDockBtns = Array.from(document.querySelectorAll('.shop-filter-btn'));
  const featuredSec = document.getElementById('featured');
  const ticketsSec = document.getElementById('tickets-events');
  const liveSectionEl = document.getElementById('printful-live-section');
  let activeBtns = allDockBtns.slice();
  let activeShopIdx = 0;
  let spyLockUntil = 0;
  let shopSpyObserver = null;

  const setActivePill = (filterKey) => {
    const idx = activeBtns.findIndex((b) => b.dataset.filter === filterKey);
    if (idx < 0) return;
    activeShopIdx = idx;
    activeBtns.forEach((b, i) => {
      const isCur = i === idx;
      b.classList.toggle('is-active', isCur);
      b.setAttribute('aria-selected', isCur ? 'true' : 'false');
    });
  };

  const activateShopTab = (idx, shouldScroll = true) => {
    if (!activeBtns.length) return;
    const safeIdx = (idx + activeBtns.length) % activeBtns.length;
    const btn = activeBtns[safeIdx];
    const filterVal = btn.dataset.filter || 'featured';
    setActivePill(filterVal);

    if (!shouldScroll) return;
    spyLockUntil = Date.now() + 750;

    let targetEl = null;
    if (filterVal === 'featured') {
      targetEl = featuredSec;
    } else if (filterVal === 'tickets-events') {
      targetEl = ticketsSec;
    } else {
      targetEl = document.getElementById(`shop-${filterVal}`) || liveSectionEl;
    }
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  allDockBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = activeBtns.indexOf(btn);
      if (idx >= 0) activateShopTab(idx, true);
    });
  });

  const shopPrev = document.querySelector('[data-shop-prev]');
  const shopNext = document.querySelector('[data-shop-next]');
  if (shopPrev) shopPrev.addEventListener('click', () => activateShopTab(activeShopIdx - 1, true));
  if (shopNext) shopNext.addEventListener('click', () => activateShopTab(activeShopIdx + 1, true));

  function refreshShopRail(activeGroupKeys) {
    if (activeGroupKeys) {
      allDockBtns.forEach((btn) => {
        const key = btn.dataset.filter || '';
        if (key !== 'featured' && key !== 'tickets-events' && !activeGroupKeys.has(key)) {
          btn.hidden = true;
        }
      });
    }
    activeBtns = allDockBtns.filter((b) => !b.hidden);

    if (shopSpyObserver) {
      shopSpyObserver.disconnect();
      shopSpyObserver = null;
    }

    const spyTargets = [];
    if (featuredSec) spyTargets.push({ key: 'featured', el: featuredSec });
    if (ticketsSec) spyTargets.push({ key: 'tickets-events', el: ticketsSec });
    ['tees', 'hoodies-jackets', 'headwear', 'mugs'].forEach((k) => {
      const el = document.getElementById(`shop-${k}`);
      if (el) spyTargets.push({ key: k, el });
    });

    if (spyTargets.length && 'IntersectionObserver' in window) {
      const visibleRatio = new Map();
      shopSpyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const key = entry.target.dataset.shopSection || (entry.target.id === 'featured' ? 'featured' : '');
            if (key) visibleRatio.set(key, entry.isIntersecting ? entry.intersectionRatio : 0);
          });
          if (Date.now() < spyLockUntil) return;
          let bestKey = '';
          let bestScore = 0;
          for (const { key } of spyTargets) {
            const score = visibleRatio.get(key) || 0;
            if (score > bestScore) {
              bestScore = score;
              bestKey = key;
            }
          }
          if (bestKey) setActivePill(bestKey);
        },
        { rootMargin: '-22% 0px -55% 0px', threshold: [0, 0.15, 0.35, 0.6] }
      );
      spyTargets.forEach(({ el }) => shopSpyObserver.observe(el));
    }
  }

  refreshShopRail(null);
})();
