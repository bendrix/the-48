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

    /* 1. Responsive Hamburger Menu (Works on Click/Press in Firefox, Chrome, Safari & Mobile) */
    const toggleBtn = document.querySelector('[data-nav-toggle]');
    const drawer = document.querySelector('[data-nav-drawer]');
    if (toggleBtn && drawer) {
      const setOpen = (open, restoreFocus = false) => {
        toggleBtn.setAttribute('aria-expanded', String(open));
        toggleBtn.classList.toggle('is-open', open);
        drawer.hidden = !open;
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
      const desktopMq = window.matchMedia('(min-width: 86.0625rem)');
      const closeOnDesktop = (ev) => {
        if (ev.matches && !drawer.hidden) setOpen(false, false);
      };
      if (desktopMq.addEventListener) desktopMq.addEventListener('change', closeOnDesktop);
      else if (desktopMq.addListener) desktopMq.addListener(closeOnDesktop);
      window.addEventListener('resize', () => {
        if (window.innerWidth > 1376 && !drawer.hidden) setOpen(false, false);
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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThe48Site, { once: true });
  } else {
    initThe48Site();
  }
})();
