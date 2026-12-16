(() => {
  function initThe48Site() {
    if (window.__the48SiteInit) return;
    window.__the48SiteInit = true;

    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const trapTab = (container, e) => {
      if (e.key !== 'Tab') return;
      const nodes = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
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
    };

    /* 0. Live Sticky Header Height Sync (ResizeObserver + Instant Drawer Toggle Lock) */
    const headerEl = document.querySelector('[data-header]');
    const syncHeaderOffset = () => {
      if (!headerEl) return;
      const h = Math.round(headerEl.getBoundingClientRect().height);
      if (h > 30) {
        document.documentElement.style.setProperty('--sticky-header-offset', h + 'px');
      }
    };
    syncHeaderOffset();
    if (headerEl && 'ResizeObserver' in window) {
      const ro = new ResizeObserver(() => syncHeaderOffset());
      ro.observe(headerEl);
    }
    window.addEventListener('resize', syncHeaderOffset);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncHeaderOffset).catch(() => {});
    }

    /* 1. Responsive Hamburger Menu (Works on Click/Press in Firefox, Chrome, Safari & Mobile) */
    const toggleBtn = document.querySelector('[data-nav-toggle]');
    const drawer = document.querySelector('[data-nav-drawer]');
    if (toggleBtn && drawer) {
      const setOpen = (open, restoreFocus = false) => {
        toggleBtn.setAttribute('aria-expanded', String(open));
        toggleBtn.classList.toggle('is-open', open);
        drawer.hidden = !open;
        syncHeaderOffset();
        window.requestAnimationFrame(syncHeaderOffset);
        if (open) {
          const firstLink = drawer.querySelector(FOCUSABLE);
          if (firstLink) firstLink.focus();
        } else if (restoreFocus) {
          toggleBtn.focus();
        }
      };
      toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        setOpen(drawer.hidden, !drawer.hidden);
      });
      drawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setOpen(false, false));
      });
      document.addEventListener('keydown', (e) => {
        if (drawer.hidden) return;
        if (e.key === 'Escape') {
          setOpen(false, true);
        } else {
          trapTab(drawer, e);
        }
      });
      const desktopMq = window.matchMedia('(min-width: 76.0625rem)');
      const closeOnDesktop = (ev) => {
        if (ev.matches && !drawer.hidden) setOpen(false, false);
      };
      if (desktopMq.addEventListener) desktopMq.addEventListener('change', closeOnDesktop);
      else if (desktopMq.addListener) desktopMq.addListener(closeOnDesktop);
      window.addEventListener('resize', () => {
        if (window.innerWidth > 1216 && !drawer.hidden) setOpen(false, false);
      });
    }

    /* 2. Interactive 13-Region Canada Map (Hover + Click + Mobile Select) */
    document.querySelectorAll('[data-canada-map]').forEach((wrap) => {
      const titleEl = wrap.querySelector('[data-map-title]');
      const descEl = wrap.querySelector('[data-map-desc]');
      const selectEl = wrap.querySelector('[data-map-select]');
      const provinces = Array.from(wrap.querySelectorAll('.province'));
      const activate = (el) => {
        if (!el) return;
        provinces.forEach((p) => p.classList.remove('is-active'));
        el.classList.add('is-active');
        if (titleEl) titleEl.textContent = (el.dataset.name + ': ' + el.dataset.city).toUpperCase();
        if (descEl) descEl.textContent = el.dataset.info;
        if (selectEl && selectEl.value !== el.dataset.name) {
          selectEl.value = el.dataset.name;
        }
      };
      provinces.forEach((p) => {
        p.addEventListener('mouseenter', () => activate(p));
        p.addEventListener('pointerenter', () => activate(p));
        p.addEventListener('click', () => activate(p));
      });
      if (selectEl) {
        const syncFromSelect = () => {
          const match = provinces.find((p) => p.dataset.name === selectEl.value);
          if (match) activate(match);
        };
        selectEl.addEventListener('change', syncFromSelect);
        selectEl.addEventListener('input', syncFromSelect);
      }
    });

    /* 3. Zero-Jerk 6-Seat Leadership & Board Showcase (Hover + Focus + Click) */
    document.querySelectorAll('[data-board-showcase]').forEach((wrap) => {
      const nameEl = wrap.querySelector('[data-board-name]');
      const roleEl = wrap.querySelector('[data-board-role]');
      const bioEl = wrap.querySelector('[data-board-bio]');
      const buttons = wrap.querySelectorAll('[data-member-btn]');
      const selectMember = (btn) => {
        buttons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
        if (nameEl) nameEl.textContent = btn.dataset.name;
        if (roleEl) roleEl.textContent = btn.dataset.role;
        if (bioEl) bioEl.textContent = btn.dataset.bio;
      };
      buttons.forEach((b) => {
        b.addEventListener('mouseenter', () => selectMember(b));
        b.addEventListener('pointerenter', () => selectMember(b));
        b.addEventListener('focus', () => selectMember(b));
        b.addEventListener('click', () => selectMember(b));
      });
    });

    /* 4. Zero-Speed-Penalty Click-to-Play YouTube Facades */
    document.querySelectorAll('[data-yt-card]').forEach((card) => {
      const videoId = card.dataset.ytId;
      const videoTitle = card.dataset.ytTitle || 'The 48 Film Festival Video';
      const stage = card.querySelector('[data-yt-stage]');
      const triggers = card.querySelectorAll('[data-yt-trigger]');
      if (!videoId || !stage) return;

      const mountPlayer = (e) => {
        if (e) e.preventDefault();
        if (stage.dataset.playing === 'true') return;
        stage.dataset.playing = 'true';
        const iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?autoplay=1&rel=0';
        iframe.title = videoTitle;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        iframe.className = 'yt-embed-frame';
        stage.innerHTML = '';
        stage.appendChild(iframe);
      };

      triggers.forEach((btn) => btn.addEventListener('click', mountPlayer));
    });



    /* 6. /blog/ Docked Sticky Rail — Instant In-Place Category Switching + ‹ › Steppers */
    const blogDock = document.querySelector('[data-blog-dock]');
    const blogStage = document.querySelector('[data-blog-stage]');
    if (blogDock && blogStage) {
      const tabs = Array.from(blogDock.querySelectorAll('[data-cat-tab]'));
      const prevBtn = blogDock.querySelector('[data-dock-prev]');
      const nextBtn = blogDock.querySelector('[data-dock-next]');
      const cards = Array.from(blogStage.querySelectorAll('[data-post-card]'));
      const gridEl = blogStage.querySelector('[data-blog-grid]');
      const headingEl = blogStage.querySelector('[data-blog-stage-heading]');
      const countEl = blogStage.querySelector('[data-blog-stage-count]');
      const emptyEl = blogStage.querySelector('[data-blog-empty]');
      const emptyTitleEl = blogStage.querySelector('[data-blog-empty-title]');
      const emptyDescEl = blogStage.querySelector('[data-blog-empty-desc]');
      const spotlightCta = blogStage.querySelector('[data-blog-spotlight-cta]');
      const resetBtn = blogStage.querySelector('[data-blog-reset]');
      const hasMultiplePosts = cards.length > 1;
      let activeIdx = 0;

      const setCategory = (slug, opts = {}) => {
        const idx = tabs.findIndex((t) => t.dataset.catTab === slug);
        const safeIdx = idx >= 0 ? idx : 0;
        activeIdx = safeIdx;
        const activeTab = tabs[safeIdx];
        const catSlug = activeTab.dataset.catTab || 'all';
        const catLabel = activeTab.dataset.catLabel || 'More News';

        tabs.forEach((t, i) => {
          const isCur = i === safeIdx;
          t.classList.toggle('is-active', isCur);
          if (isCur) t.setAttribute('aria-current', 'page');
          else t.removeAttribute('aria-current');
        });
        if (opts.scrollTab !== false && activeTab.scrollIntoView) {
          activeTab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
        }

        let visibleCount = 0;
        cards.forEach((card) => {
          const isLead = card.dataset.isLead === 'true';
          const matches = catSlug === 'all'
            ? (!isLead || !hasMultiplePosts)
            : card.dataset.postCat === catSlug;
          card.hidden = !matches;
          if (matches) visibleCount++;
        });

        if (headingEl) {
          headingEl.innerHTML = catSlug === 'all'
            ? 'More <span class="text-gold">News</span>'
            : '<span class="text-gold">' + catLabel + '</span>';
        }
        if (countEl) {
          countEl.textContent = visibleCount === 1
            ? '1 STORY'
            : visibleCount + ' STORIES';
        }
        if (emptyEl) {
          emptyEl.hidden = visibleCount > 0;
          if (visibleCount === 0) {
            const isSpot = catSlug === 'spotlight';
            if (emptyTitleEl) {
              emptyTitleEl.textContent = isSpot
                ? 'Watch Our Filmmaker Spotlights on Showcase'
                : 'No ' + catLabel + ' Stories Published Yet';
            }
            if (emptyDescEl) {
              emptyDescEl.textContent = isSpot
                ? 'Explore our Alumni Spotlight reel and Real Voices right now on Showcase—and as soon as written Filmmaker Spotlight interviews are published in Pages CMS, they will appear right here.'
                : 'As soon as a story in this category is published in Pages CMS, it will automatically appear right here.';
            }
            if (spotlightCta) spotlightCta.hidden = !isSpot;
            if (resetBtn) {
              resetBtn.classList.toggle('btn--primary', !isSpot);
              resetBtn.classList.toggle('btn--ghost', isSpot);
            }
          }
        }
        if (gridEl) {
          gridEl.hidden = visibleCount === 0;
          gridEl.classList.remove('is-switching');
          void gridEl.offsetWidth;
          gridEl.classList.add('is-switching');
        }

        if (opts.updateUrl !== false && window.history && window.history.replaceState) {
          const nextUrl = catSlug === 'all' ? '/blog/' : '/blog/?cat=' + encodeURIComponent(catSlug);
          window.history.replaceState(null, '', nextUrl);
        }

        if (opts.scrollToStage) {
          const dockTop = blogDock.getBoundingClientRect().top;
          if (dockTop < 0) {
            blogStage.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      };

      tabs.forEach((tab) => {
        tab.addEventListener('click', (e) => {
          e.preventDefault();
          setCategory(tab.dataset.catTab || 'all', { scrollToStage: true });
        });
      });

      blogStage.querySelectorAll('[data-cat-jump]').forEach((link) => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          setCategory(link.dataset.catJump || 'all', { scrollToStage: true });
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener('click', () => setCategory('all', { scrollToStage: true }));
      }
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          const nextIdx = (activeIdx - 1 + tabs.length) % tabs.length;
          setCategory(tabs[nextIdx].dataset.catTab || 'all', { scrollToStage: true });
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          const nextIdx = (activeIdx + 1) % tabs.length;
          setCategory(tabs[nextIdx].dataset.catTab || 'all', { scrollToStage: true });
        });
      }

      const initialCat = new URLSearchParams(window.location.search).get('cat');
      if (initialCat) {
        setCategory(initialCat, { updateUrl: false, scrollTab: false });
      }
    }

    /* 7. /about/ Docked Sticky Chapter Rail — Natural Scroll-Spy + ‹ › Steppers */
    const sectionDock = document.querySelector('[data-section-dock]');
    if (sectionDock) {
      const tabs = Array.from(sectionDock.querySelectorAll('[data-section-tab]'));
      const prevBtn = sectionDock.querySelector('[data-dock-prev]');
      const nextBtn = sectionDock.querySelector('[data-dock-next]');
      const sections = tabs
        .map((t) => document.getElementById(t.dataset.sectionTab || ''))
        .filter(Boolean);
      let activeIdx = 0;

      const highlightTab = (idx, scrollPill = false) => {
        if (idx < 0 || idx >= tabs.length) return;
        activeIdx = idx;
        tabs.forEach((t, i) => {
          const isCur = i === idx;
          t.classList.toggle('is-active', isCur);
          if (isCur) t.setAttribute('aria-current', 'true');
          else t.removeAttribute('aria-current');
        });
        if (scrollPill && tabs[idx].scrollIntoView) {
          tabs[idx].scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
        }
      };

      const jumpToChapter = (idx) => {
        const safeIdx = (idx + tabs.length) % tabs.length;
        const target = document.getElementById(tabs[safeIdx].dataset.sectionTab || '');
        highlightTab(safeIdx, true);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };

      tabs.forEach((tab, idx) => {
        tab.addEventListener('click', (e) => {
          e.preventDefault();
          jumpToChapter(idx);
        });
      });

      if (prevBtn) prevBtn.addEventListener('click', () => jumpToChapter(activeIdx - 1));
      if (nextBtn) nextBtn.addEventListener('click', () => jumpToChapter(activeIdx + 1));

      if ('IntersectionObserver' in window && sections.length) {
        const io = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                const idx = tabs.findIndex((t) => t.dataset.sectionTab === entry.target.id);
                if (idx >= 0) highlightTab(idx, false);
              }
            });
          },
          { rootMargin: '-28% 0px -58% 0px', threshold: 0 }
        );
        sections.forEach((sec) => io.observe(sec));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThe48Site, { once: true });
  } else {
    initThe48Site();
  }
})();
