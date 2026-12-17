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
          priceEl.textContent = `${prefix}$${Number(product.minPrice).toFixed(2)} ${product.currency || 'CAD'} · Shipping & Taxes Included (CA & US)`;
        }
        return;
      }
      colorIdx = (idx + colors.length) % colors.length;
      const c = colors[colorIdx];
      if (imgEl && c.image) {
        imgEl.src = c.image;
        imgEl.alt = `${product.name} - ${c.color}`;
      }
      if (priceEl) {
        const displayPrice = c.minPrice > 0 ? c.minPrice : product.minPrice;
        const maxRef = c.maxPrice > 0 ? c.maxPrice : product.maxPrice;
        const prefix = Number(maxRef) > Number(displayPrice) ? 'From ' : '';
        priceEl.textContent = `${prefix}$${Number(displayPrice || 0).toFixed(2)} ${product.currency || 'CAD'} · Shipping & Taxes Included (CA & US)`;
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
          ? `${product.name} - ${activeColor}`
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

      // Self-Adapting 4-Group Classifier + Truthful Smart Labels
      const resolveShopCategory = (p) => {
        const cat = String(p.category || '').toLowerCase();
        if (cat === 'tees' || cat === 'hoodies-windbreakers' || cat === 'headwear' || cat === 'mugs-stickers') {
          return cat;
        }
        const n = String(p.name || '').toLowerCase();
        if (/(mug|cup|tumbler|bottle|sticker|decal|sheet)/.test(n)) return 'mugs-stickers';
        if (/(beanie|hat|cap|snapback|trucker|toque|bucket)/.test(n)) return 'headwear';
        if (/(hoodie|windbreaker|jacket|anorak|sweatshirt|crewneck|fleece|pullover)/.test(n)) return 'hoodies-windbreakers';
        return 'tees';
      };

      // Dynamic Don (014_DON_Ω) Garment & Craft Copy Engine - elevated storytelling + exact fabric for every category
      const getSmartCopy = (p) => {
        const cat = resolveShopCategory(p);
        const name = String(p.name || '').toLowerCase();
        const isEmb = Boolean(p.isEmbroidered || p.decoration === 'embroidery' || /(embroid|stitch)/.test(name));
        const is3413 = p.blankModel === '3413' || /\b3413\b|tri-?blend/.test(name);

        if (cat === 'tees') {
          if (is3413) {
            return {
              cardBadge: isEmb ? 'EMBROIDERED · TRI-BLEND 3413' : 'RESERVE TRI-BLEND 3413',
              craftBadge: 'THE RESERVE TRI-BLEND // BELLA+CANVAS 3413',
              description:
                'Featherlight drape, broken-in from day one. Spun from a silky three-fiber blend (50% polyester, 25% Airlume combed & ring-spun cotton, 25% rayon) with side-seamed tailoring that moves naturally. Never heavy, never boxy, never stiff.',
              specs: [
                'Fabric & Weave: 50% poly / 25% Airlume combed & ring-spun cotton / 25% rayon tri-blend',
                'Weight: Extra-lightweight 3.4–3.8 oz/yd² for a cool, second-skin hand feel',
                'Fit: Side-seamed unisex retail cut with fluid, non-boxy drape',
                'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
              ],
            };
          }
          if (isEmb) {
            return {
              cardBadge: 'EMBROIDERED · HEATHER 3001',
              craftBadge: 'PRECISION EMBROIDERED // BELLA+CANVAS 3001 HEATHER',
              description:
                'Most festival tees are cut like a cardboard box. Ours aren’t. Built on the soft-touch Bella+Canvas 3001 Heather blend (4.2 oz Airlume combed & ring-spun cotton/poly), it drapes cleanly across the shoulders with side-seamed tailoring and the backbone to carry stitched artwork without sagging. Every embroidered edition is custom-digitized, backed for stability, and stitched straight into the heather weave with high-density thread. Real tactile weight that will never crack, fade, or peel.',
              specs: [
                'Fabric & Weave: Bella+Canvas 3001 Heather (4.2 oz Airlume combed & ring-spun cotton/poly)',
                'Fit: Tailored side-seamed unisex retail cut (never boxy, pre-shrunk)',
                'Craft: Custom-digitized, stabilized high-density embroidery (elevated craft over ink)',
                'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
              ],
            };
          }
          return {
            cardBadge: 'HEATHER 3001 · INK EDITION',
            craftBadge: 'THE SIGNATURE HEATHER STAPLE // BELLA+CANVAS 3001',
            description:
              'Most unisex tees are cut like a box and feel like cardboard. This one isn’t. Built on the soft-touch Bella+Canvas 3001 Heather blend (4.2 oz Airlume combed & ring-spun cotton/poly), it hits the sweet spot between crisp structure and broken-in comfort. Tailored with side seams, it drapes cleanly across the shoulders and lets vivid printed ink sit sharp wash after wash.',
            specs: [
              'Fabric & Weave: Bella+Canvas 3001 Heather (4.2 oz Airlume combed & ring-spun cotton/poly)',
              'Fit: Tailored side-seamed unisex retail cut (never boxy, pre-shrunk)',
              'Finish: Smooth, tightly spun heather weave engineered for crisp, vivid ink',
              'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
            ],
          };
        }

        if (cat === 'hoodies-windbreakers') {
          if (/(windbreaker|jacket|anorak)/.test(name)) {
            return {
              cardBadge: isEmb ? 'EMBROIDERED · PACKABLE SHELL' : 'PACKABLE ON-SET SHELL',
              craftBadge: 'ON-SET WIND SHELL // SOL’S 32000 EMBROIDERED',
              description:
                'Built for unpredictable prairie call times and golden-hour exterior shoots. This featherlight, water-resistant windbreaker shell packs down into a camera bag without bulk and carries precision front chest embroidery stitched directly into the fabric.',
              specs: [
                'Fabric: Lightweight, water-resistant 100% nylon shell (SOL’S 32000)',
                'Fit: Modern packable layer built for on-set mobility and windy shoots',
                'Craft: Custom-digitized front chest embroidery that never cracks or peels',
                'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
              ],
            };
          }
          return {
            cardBadge: isEmb ? 'EMBROIDERED · SPONGE FLEECE' : 'SPONGE FLEECE HOODIE',
            craftBadge: 'EDIT SUITE SPONGE FLEECE // BELLA+CANVAS 3719',
            description:
              'Forget stiff, bulky promo sweatshirts. Spun from Bella+Canvas 3719 Airlume combed & ring-spun cotton/poly sponge fleece, this retail-fit hoodie delivers cloud-soft interior warmth and a clean silhouette made for 2 AM edit suites, cinema premieres, and everyday layering.',
            specs: [
              'Fabric & Weave: Bella+Canvas 3719 Airlume combed & ring-spun cotton/poly sponge fleece',
              'Feel: Plush, lightweight retail-fit warmth built for edit suites & screenings',
              'Details: Kangaroo pocket, ribbed cuffs, and side-seamed tailoring',
              'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
            ],
          };
        }

        if (cat === 'headwear') {
          if (/(toque|beanie)/.test(name)) {
            return {
              cardBadge: 'EMBROIDERED TOQUE',
              craftBadge: 'PRECISION EMBROIDERED // WINNIPEG WINTER KNIT',
              description:
                'Warmth built for frostbitten Manitoba night shoots and walk-ups to the theatre. Soft rib-knit acrylic stretches comfortably without losing its cuff, crowned with dense, custom-digitized front embroidery that holds its crisp lines through snow and wind.',
              specs: [
                'Fabric: Soft, shape-retaining rib-knit warmth built for Manitoba winters',
                'Craft: Custom-digitized high-density front cuff embroidery',
                'Fit: Comfortable one-size stretch for all-day outdoor shoots',
                'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
              ],
            };
          }
          return {
            cardBadge: 'EMBROIDERED HEADWEAR',
            craftBadge: 'PRECISION EMBROIDERED // ON-SET CAP',
            description:
              'Cut the glare on exterior sets without sacrificing silhouette. Crafted from durable cotton twill (or breathable trucker mesh) with an adjustable back strap and custom-digitized, high-density embroidery stitched straight into the front crown so it never peels or fades.',
            specs: [
              'Material: Structured cotton twill / breathable mesh crown with adjustable closure',
              'Craft: High-density front embroidery stitched directly into the crown',
              'Fit: Low-to-mid profile one-size comfort built for long shoot days',
              'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
            ],
          };
        }

        if (cat === 'mugs-stickers') {
          if (/(sticker|decal|sheet)/.test(name)) {
            return {
              cardBadge: 'KISS-CUT VINYL PACK',
              craftBadge: 'MULTI-DECAL SHEET // PELICAN CASES & SLATES',
              description:
                'Mark your kit like a working crew. Thick, high-opacity kiss-cut vinyl decals peel cleanly and stick fast to Pelican cases, editing laptops, water bottles, and camera slates. Weather-resistant and built to survive transit.',
              specs: [
                'Material: High-opacity, durable kiss-cut vinyl (bubble-free application)',
                'Format: Multi-decal sheet built for Pelican cases, laptops & camera slates',
                'Finish: Sharp, vibrant print engineered to resist scuffs and wear',
                'Pricing: All-in CAD (Canada & US shipping & taxes included)',
              ],
            };
          }
          return {
            cardBadge: '11OZ GLOSSY CERAMIC',
            craftBadge: 'EDIT SUITE FUEL // 11OZ SUBLIMATED MUG',
            description:
              'For 3 AM renders, script rewrites, and 6 AM call times. Heavy-feel 11oz glossy white ceramic finished with permanent high-heat sublimation so the artwork stays razor-sharp through hundreds of studio washes.',
            specs: [
              'Material: 11oz sturdy glossy white ceramic with comfortable C-handle',
              'Finish: Permanent high-heat sublimation print (vivid, wrap-around clarity)',
              'Care: Dishwasher and microwave safe for daily studio & home use',
              'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
            ],
          };
        }

        return {
          cardBadge: isEmb ? 'EMBROIDERED' : '',
          craftBadge: '48 FILMIC MERCH // ALL-IN CAD (CA & US)',
          description:
            'Custom-crafted on demand via Printful with all-in CAD pricing. Tracked shipping & taxes are included across Canada and the US.',
          specs: [
            'Craft: Custom-crafted on demand via Printful (zero warehouse waste)',
            'Pricing: All-in CAD (tracked Canada & US shipping & taxes included)',
          ],
        };
      };

      // Lock all 5 Featured Cards strictly 1:1 to real live Printful SKUs + Smart Don Copy
      const usedIds = new Set();
      document.querySelectorAll('.js-featured-card').forEach((card) => {
        let matched = findBestMatch(products, card.dataset.match, usedIds);
        if (!matched) {
          matched = products.find((p) => !usedIds.has(p.id)) || null;
        }
        if (matched) {
          usedIds.add(matched.id);
          const smart = getSmartCopy(matched);
          attachInteractiveCard(
            card,
            {
              ...matched,
              craftBadge: smart.craftBadge,
              description: smart.description,
              specs: smart.specs,
            },
            card.dataset.preferColor || ''
          );
        } else {
          card.hidden = true;
        }
      });

      const computeSmartLabel = (key, items) => {
        const names = items.map((p) => String(p.name || '').toLowerCase());
        if (key === 'hoodies-windbreakers') {
          const hasHoodie = names.some((n) => /(hoodie|sweatshirt|crewneck|fleece|pullover)/.test(n));
          const hasWind = names.some((n) => /(windbreaker|jacket|anorak)/.test(n));
          if (hasHoodie && hasWind) return 'Hoodies & Windbreakers';
          if (hasWind) return 'Windbreakers';
          return 'Hoodies';
        }
        if (key === 'headwear') {
          const hasToque = names.some((n) => /(toque|beanie)/.test(n));
          const hasHat = names.some((n) => /(hat|cap|trucker|snapback|bucket)/.test(n));
          if (hasHat && hasToque) return 'Hats & Toques';
          if (hasToque) return 'Toques';
          return 'Hats';
        }
        if (key === 'mugs-stickers') {
          const hasMug = names.some((n) => /(mug|cup|tumbler|bottle)/.test(n));
          const hasSticker = names.some((n) => /(sticker|decal|sheet)/.test(n));
          if (hasMug && hasSticker) return 'Mugs & Stickers';
          if (hasSticker) return 'Stickers';
          return 'Mugs';
        }
        return 'Tees';
      };

      const sortRank = (p) => {
        const n = String(p.name || '').toLowerCase();
        if (/(sticker|decal|sheet)/.test(n)) return 65;
        if (/(mug|cup|tumbler|bottle)/.test(n)) return 60;
        if (/(toque|beanie)/.test(n)) return 55;
        if (/(hat|cap|snapback|trucker|bucket)/.test(n)) return 50;
        if (/(windbreaker|jacket|anorak)/.test(n)) return 40;
        if (/(hoodie|sweatshirt|crewneck|pullover|fleece)/.test(n)) return 30;
        if (/(couple|duo|pair|double|&|j-cut.*l-cut|l-cut.*j-cut)/.test(n)) return 20;
        return 10;
      };

      const buildProductCard = (product) => {
        const smart = getSmartCopy(product);
        const enrichedProduct = {
          ...product,
          craftBadge: smart.craftBadge,
          description: smart.description,
          specs: smart.specs,
        };
        const isEmb = Boolean(product.isEmbroidered || product.decoration === 'embroidery' || /(embroid|stitch)/i.test(String(product.name || '')));
        const badgeHtml = smart.cardBadge
          ? `<span class="merch-card__craft-badge${isEmb ? ' merch-card__craft-badge--emb' : ''}">${smart.cardBadge}</span>`
          : '';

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
            ${badgeHtml}
            <h3 class="js-card-title">${product.name}</h3>
            <p class="text-gold js-card-price">${Number(product.maxPrice) > Number(product.minPrice) ? 'From ' : ''}$${Number(product.minPrice || 0).toFixed(2)} ${product.currency || 'CAD'} · Shipping &amp; Taxes Included (CA &amp; US)</p>
            <p class="merch-card__fundraiser">All-In Price · Nonprofit Fundraiser</p>
            <button type="button" class="card-link card-link--btn js-card-open">Select Color &amp; Size →</button>
          </div>
        `;
        attachInteractiveCard(card, enrichedProduct);
        return card;
      };

      const SHOP_GROUPS = [
        { key: 'tees', id: 'shop-tees' },
        { key: 'hoodies-windbreakers', id: 'shop-hoodies-windbreakers' },
        { key: 'headwear', id: 'shop-headwear' },
        { key: 'mugs-stickers', id: 'shop-mugs-stickers' },
      ];

      const sortedProducts = [...products].sort((a, b) => sortRank(a) - sortRank(b));
      liveGrid.innerHTML = '';
      const activeGroupLabels = new Map();
      let groupCounter = 0;

      SHOP_GROUPS.forEach((grp) => {
        const items = sortedProducts.filter((p) => resolveShopCategory(p) === grp.key);
        if (!items.length) return;
        groupCounter += 1;
        const smartTitle = computeSmartLabel(grp.key, items);
        activeGroupLabels.set(grp.key, smartTitle);

        const groupEl = document.createElement('div');
        groupEl.id = grp.id;
        groupEl.className = 'shop-category-group stack';
        groupEl.dataset.shopSection = grp.key;

        const headEl = document.createElement('div');
        headEl.className = 'shop-category-group__head';
        const num = String(groupCounter).padStart(2, '0');
        headEl.innerHTML = `<span class="mono-kicker text-gold">LIVE CATALOG // ${num}</span><h3>${smartTitle}</h3>`;

        const gridEl = document.createElement('div');
        gridEl.className = 'three-col-grid';
        items.forEach((product) => gridEl.appendChild(buildProductCard(product)));

        groupEl.appendChild(headEl);

        const CRAFT_BANNERS = {
          tees: {
            aria: 'Bella+Canvas 3001 Heather Craft and Embroidery Details',
            kicker: 'THE SIGNATURE HEATHER STAPLE // BELLA+CANVAS 3001',
            headline: 'Not a boxy promo tee. Tailored to live in.',
            body: 'Most festival tees are cut like a cardboard box and end up as paint shirts. Ours aren’t. We chose the soft-touch <strong>Bella+Canvas 3001 Heather</strong> blend (4.2 oz Airlume combed &amp; ring-spun cotton/poly), hitting the sweet spot between crisp structure and broken-in drape. Every price is all-in CAD with tracked <strong>Canada &amp; US shipping and taxes included</strong>, directly funding independent cinema across Canada, screenings, artist honorariums, and programming.',
            specs: ['4.2 oz Airlume Heather Blend', 'Side-Seamed Retail Fit', 'CA & US Shipping + Taxes Included', '100% Nonprofit Fundraiser'],
            sideKicker: 'PRECISION EMBROIDERY // +$5 ELEVATED CRAFT',
            sideTitle: 'Why Embroidered Editions Cost +$5 More',
            sideBody: 'Every embroidered 3001 Heather tee is custom-digitized, backed for stability, and stitched straight into the weave with high-density thread. That gives the mark real tactile weight that will never crack, fade, or peel.',
          },
          headwear: {
            aria: 'Embroidered Headwear and Toque Craft Details',
            kicker: 'ON-SET HEADWEAR // STRUCTURED TWILL & WINTER KNITS',
            headline: 'Built for glare on set and frostbite at the theatre.',
            body: 'Skip flimsy giveaway caps. Our classic dad caps, distressed Otto caps, and cold-weather toques are chosen for clean crown silhouette and all-day shoot comfort. Every price is all-in CAD with tracked <strong>Canada &amp; US shipping and taxes included</strong>. 100% nonprofit fundraiser for independent cinema across Canada and local programming.',
            specs: ['Structured Cotton Twill & Winter Knits', 'One-Size Adjustable Comfort', 'CA & US Shipping + Taxes Included', '100% Nonprofit Fundraiser'],
            sideKicker: 'PRECISION EMBROIDERY // +$5 CRAFT VALUE INCLUDED',
            sideTitle: 'Stitched Directly Into the Crown',
            sideBody: 'Embroidered editions carry an elevated craft cost over ink because every 48 mark is custom-digitized, stabilized, and stitched with high-density thread. Built to hold crisp lines through Canadian winters and never peel.',
          },
          'hoodies-windbreakers': {
            aria: 'Hoodies and Packable Windbreakers Craft Details',
            kicker: 'OUTERWEAR // EDIT SUITE FLEECE & ON-SET SHELLS',
            headline: 'Built for 2 AM edit suites and windy exterior calls.',
            body: 'From cloud-soft <strong>Bella+Canvas 3719</strong> retail-fit sponge fleece hoodies to featherlight packable windbreaker shells that tuck into a camera bag, every layer skips stiff promo bulk. All-in CAD includes tracked <strong>Canada &amp; US shipping and taxes</strong>, backing independent cinema across Canada and festival programming.',
            specs: ['Airlume Sponge Fleece & Nylon Shells', 'Retail-Fit Layering Silhouette', 'CA & US Shipping + Taxes Included', '100% Nonprofit Fundraiser'],
            sideKicker: 'PRECISION EMBROIDERY // +$5 ELEVATED CRAFT',
            sideTitle: 'Why Embroidered Editions Cost +$5 More',
            sideBody: 'Embroidered hoodies and windbreakers are custom-digitized, backed for stability, and stitched directly into the fabric with high-density thread, delivering durable tactile weight that outlasts ink.',
          },
          'mugs-stickers': {
            aria: 'Studio Mugs and Kiss-Cut Vinyl Stickers Details',
            kicker: 'STUDIO & KIT // CERAMIC MUGS & PELICAN-CASE DECALS',
            headline: 'Fuel for 3 AM renders. Built for working camera kits.',
            body: 'Heavy-feel 11oz glossy white ceramic mugs finished with permanent high-heat sublimation alongside thick, weather-resistant kiss-cut vinyl decals for Pelican cases, laptops, and slates. All-in CAD includes <strong>Canada &amp; US shipping and taxes</strong>.',
            specs: ['11oz Permanent Sublimation Ceramic', 'High-Opacity Kiss-Cut Vinyl', 'CA & US Shipping + Taxes Included', '100% Nonprofit Fundraiser'],
            sideKicker: '100% NONPROFIT FUNDRAISER // ZERO SURPRISE FEES',
            sideTitle: 'Every Dollar Backs Independent Cinema',
            sideBody: 'No hidden shipping or tax jumps at checkout. Every studio mug and decal pack directly funds local and Canada-wide screenings, waived filmmaker fees, artist honorariums, and programming through 10 Million Squares Inc.',
          },
        };

        const bannerSpec = CRAFT_BANNERS[grp.key];
        if (bannerSpec) {
          const craftBanner = document.createElement('aside');
          craftBanner.className = 'shop-craft-banner';
          craftBanner.setAttribute('aria-label', bannerSpec.aria);
          const specLis = bannerSpec.specs.map((s) => `<li>${s}</li>`).join('');
          craftBanner.innerHTML = `
            <div class="shop-craft-banner__main stack">
              <p class="mono-kicker text-gold">${bannerSpec.kicker}</p>
              <h4>${bannerSpec.headline}</h4>
              <p class="text-muted">${bannerSpec.body}</p>
              <ul class="shop-craft-banner__specs" aria-label="Craft highlights">${specLis}</ul>
            </div>
            <div class="shop-craft-banner__embroidery stack">
              <p class="mono-kicker text-gold">${bannerSpec.sideKicker}</p>
              <h5>${bannerSpec.sideTitle}</h5>
              <p class="text-muted">${bannerSpec.sideBody}</p>
            </div>
          `;
          groupEl.appendChild(craftBanner);
        }

        groupEl.appendChild(gridEl);
        liveGrid.appendChild(groupEl);
      });

      liveSection.hidden = groupCounter === 0;
      applyDynamicMerchCategories(activeGroupLabels);
    })
    .catch(() => {});

  // =========================================================================
  // TWO-ROOM CINEMA STAGE SWITCH CONTROLLER + LIVE SCROLL-SPY
  // =========================================================================
  const shopDock = document.querySelector('[data-shop-dock]');
  const viewport = document.querySelector('.shop-cinema-viewport');
  const roomBtns = Array.from(document.querySelectorAll('[data-room-btn]'));
  const roomPanels = Array.from(document.querySelectorAll('[data-shop-room]'));
  const subnavs = Array.from(document.querySelectorAll('[data-room-subnav]'));
  const allFilterBtns = Array.from(document.querySelectorAll('.shop-filter-btn'));
  const featuredSec = document.getElementById('featured');
  const liveSectionEl = document.getElementById('printful-live-section');

  let currentRoom = 'merch';
  let activeRoomBtns = [];
  let activePillIdx = 0;
  let spyLockUntil = 0;
  let shopSpyObserver = null;

  const getVisiblePillsForRoom = (room) =>
    allFilterBtns.filter((b) => b.dataset.room === room && !b.hidden);

  const syncDockCount = () => {
    if (shopDock) {
      shopDock.setAttribute('data-dock-count', String(Math.max(1, activeRoomBtns.length)));
    }
  };

  const setActivePill = (filterKey) => {
    const idx = activeRoomBtns.findIndex((b) => b.dataset.filter === filterKey);
    if (idx < 0) return;
    activePillIdx = idx;
    activeRoomBtns.forEach((b, i) => {
      const isCur = i === idx;
      b.classList.toggle('is-active', isCur);
      if (isCur) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  };

  const bindRoomScrollSpy = (room) => {
    if (shopSpyObserver) {
      shopSpyObserver.disconnect();
      shopSpyObserver = null;
    }

    const spyTargets = [];
    if (room === 'merch') {
      if (featuredSec) spyTargets.push({ key: 'featured', el: featuredSec });
      ['tees', 'hoodies-windbreakers', 'headwear', 'mugs-stickers'].forEach((k) => {
        const el = document.getElementById(`shop-${k}`);
        if (el) spyTargets.push({ key: k, el });
      });
    } else {
      ['box-screenings', 'box-registration', 'box-fundraisers'].forEach((k) => {
        const el = document.getElementById(k);
        if (el) spyTargets.push({ key: k, el });
      });
    }

    if (spyTargets.length && 'IntersectionObserver' in window) {
      const visibleRatio = new Map();
      shopSpyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const key =
              entry.target.dataset.shopSection ||
              entry.target.dataset.ticketSection ||
              (entry.target.id === 'featured' ? 'featured' : '');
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
  };

  const setActiveRoom = (room, opts = {}) => {
    const nextRoom = room === 'tickets' ? 'tickets' : 'merch';
    currentRoom = nextRoom;

    if (viewport) viewport.setAttribute('data-active-room', nextRoom);

    roomBtns.forEach((btn) => {
      const isCur = btn.dataset.roomBtn === nextRoom;
      btn.classList.toggle('is-active', isCur);
      btn.setAttribute('aria-selected', isCur ? 'true' : 'false');
    });

    roomPanels.forEach((panel) => {
      const isCur = panel.dataset.shopRoom === nextRoom;
      panel.classList.toggle('is-inactive-room', !isCur);
      if (isCur) panel.removeAttribute('inert');
      else panel.setAttribute('inert', '');
    });

    subnavs.forEach((nav) => {
      nav.hidden = nav.dataset.roomSubnav !== nextRoom;
    });

    activeRoomBtns = getVisiblePillsForRoom(nextRoom);
    syncDockCount();

    if (activeRoomBtns.length) {
      setActivePill(activeRoomBtns[0].dataset.filter || '');
    }

    bindRoomScrollSpy(nextRoom);

    if (opts.updateHash !== false && window.history && window.history.replaceState) {
      const targetHash = nextRoom === 'tickets' ? '#tickets-events' : '';
      const cleanUrl = window.location.pathname + window.location.search + targetHash;
      window.history.replaceState(null, '', cleanUrl);
    }

    if (opts.scrollToDock && (viewport || shopDock)) {
      spyLockUntil = Date.now() + 850;
      const headerEl = document.querySelector('[data-header]');
      const headerH = headerEl ? headerEl.getBoundingClientRect().height : 72;
      const dockH = shopDock ? shopDock.getBoundingClientRect().height : 0;
      const anchorEl = viewport || shopDock;
      const anchorTop = anchorEl.getBoundingClientRect().top;
      const targetY = window.scrollY + anchorTop - headerH - dockH - 12;
      window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
    }
  };

  const activatePillInRoom = (idx, shouldScroll = true) => {
    if (!activeRoomBtns.length) return;
    const safeIdx = (idx + activeRoomBtns.length) % activeRoomBtns.length;
    const btn = activeRoomBtns[safeIdx];
    const filterVal = btn.dataset.filter || '';
    setActivePill(filterVal);

    if (!shouldScroll) return;
    spyLockUntil = Date.now() + 750;

    let targetEl = null;
    if (currentRoom === 'merch') {
      targetEl = filterVal === 'featured' ? featuredSec : document.getElementById(`shop-${filterVal}`) || liveSectionEl;
    } else {
      targetEl = document.getElementById(filterVal);
    }
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  function applyDynamicMerchCategories(activeGroupLabels) {
    allFilterBtns.forEach((btn) => {
      if (btn.dataset.room !== 'merch') return;
      const key = btn.dataset.filter || '';
      if (key === 'featured') {
        btn.hidden = false;
        return;
      }
      if (activeGroupLabels.has(key)) {
        btn.textContent = activeGroupLabels.get(key);
        btn.hidden = false;
      } else {
        btn.hidden = true;
      }
    });

    if (currentRoom === 'merch') {
      activeRoomBtns = getVisiblePillsForRoom('merch');
      syncDockCount();
      bindRoomScrollSpy('merch');
    }
  }

  roomBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveRoom(btn.dataset.roomBtn || 'merch', { scrollToDock: true, updateHash: true });
    });
  });

  allFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetRoom = btn.dataset.room || 'merch';
      if (targetRoom !== currentRoom) {
        setActiveRoom(targetRoom, { scrollToDock: false, updateHash: true });
      }
      const idx = activeRoomBtns.indexOf(btn);
      if (idx >= 0) activatePillInRoom(idx, true);
    });
  });

  const shopPrev = document.querySelector('[data-shop-prev]');
  const shopNext = document.querySelector('[data-shop-next]');
  if (shopPrev) shopPrev.addEventListener('click', () => activatePillInRoom(activePillIdx - 1, true));
  if (shopNext) shopNext.addEventListener('click', () => activatePillInRoom(activePillIdx + 1, true));

  // Support QR / direct deep-linking to #tickets-events, #box-screenings, #box-registration, #box-fundraisers
  const syncFromHash = (shouldScroll = false) => {
    const h = String(window.location.hash || '').replace(/^#/, '');
    if (h === 'tickets-events' || h === 'box-screenings' || h === 'box-registration' || h === 'box-fundraisers') {
      setActiveRoom('tickets', { scrollToDock: false, updateHash: false });
      if (h !== 'tickets-events') {
        const el = document.getElementById(h);
        if (el) {
          setActivePill(h);
          if (shouldScroll) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
        }
      } else if (shouldScroll && shopDock) {
        setTimeout(() => shopDock.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      }
      return true;
    }
    return false;
  };

  if (!syncFromHash(true)) {
    setActiveRoom('merch', { scrollToDock: false, updateHash: false });
  }
  window.addEventListener('hashchange', () => syncFromHash(true));
})();
