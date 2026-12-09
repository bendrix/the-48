/* Responsive Hamburger Menu */
    const toggleBtn = document.querySelector('[data-nav-toggle]');
    const drawer = document.querySelector('[data-nav-drawer]');
    if (toggleBtn && drawer) {
      const setOpen = (open) => {
        toggleBtn.setAttribute('aria-expanded', String(open));
        toggleBtn.classList.toggle('is-open', open);
        drawer.hidden = !open;
      };
      toggleBtn.addEventListener('click', () => setOpen(drawer.hidden));
      drawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setOpen(false));
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !drawer.hidden) setOpen(false);
      });
      const desktopMq = window.matchMedia('(min-width: 74.0625rem)');
      const closeOnDesktop = (ev) => { if (ev.matches && !drawer.hidden) setOpen(false); };
      if (desktopMq.addEventListener) desktopMq.addEventListener('change', closeOnDesktop);
      else if (desktopMq.addListener) desktopMq.addListener(closeOnDesktop);
      window.addEventListener('resize', () => {
        if (window.innerWidth > 1184 && !drawer.hidden) setOpen(false);
      });
    }

    /* Interactive 13-Region Canada Map */
    document.querySelectorAll('[data-canada-map]').forEach((wrap) => {
      const titleEl = wrap.querySelector('[data-map-title]');
      const descEl = wrap.querySelector('[data-map-desc]');
      const provinces = wrap.querySelectorAll('.province');
      const activate = (el) => {
        provinces.forEach((p) => p.classList.remove('is-active'));
        el.classList.add('is-active');
        if (titleEl) titleEl.textContent = (el.dataset.name + ': ' + el.dataset.city).toUpperCase();
        if (descEl) descEl.textContent = el.dataset.info;
      };
      provinces.forEach((p) => {
        p.addEventListener('mouseenter', () => activate(p));
        p.addEventListener('focus', () => activate(p));
        p.addEventListener('click', () => activate(p));
      });
    });

    /* Zero-Jerk 6-Seat Leadership & Board Showcase */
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
        b.addEventListener('focus', () => selectMember(b));
        b.addEventListener('click', () => selectMember(b));
      });
    });

    /* Zero-Speed-Penalty Click-to-Play YouTube Facades */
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
