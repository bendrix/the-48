if (!window.__the48LoopBound) {
    window.__the48LoopBound = true;

    function ensureLoopModal() {
      let modal = document.getElementById('the48-loop-modal');
      if (modal) return modal;

      modal = document.createElement('div');
      modal.id = 'the48-loop-modal';
      modal.className = 'loop-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'loop-modal-title');
      modal.hidden = true;
      modal.innerHTML = `
        <div class="loop-modal__card">
          <button type="button" class="loop-modal__close" id="loop-modal-close" aria-label="Close confirmation">✕</button>
          <p class="mono-kicker text-gold">THE 48 FILM FESTIVAL // CONFIRMED</p>
          <h2 id="loop-modal-title">You're <span class="text-red">in the Loop!</span></h2>
          <p class="loop-modal__lead" id="loop-modal-msg">Your details have been received by The 48 Film Festival.</p>
          <div class="loop-modal__meta" id="loop-modal-meta"></div>
          <div class="loop-modal__actions">
            <button type="button" class="btn btn--primary" id="loop-modal-done">Back to The 48 →</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      const closeModal = () => {
        modal.hidden = true;
        if (window.__the48LoopTrigger && typeof window.__the48LoopTrigger.focus === 'function') {
          window.__the48LoopTrigger.focus();
        }
      };
      modal.querySelector('#loop-modal-close').addEventListener('click', closeModal);
      modal.querySelector('#loop-modal-done').addEventListener('click', closeModal);
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) closeModal();
      });
      document.addEventListener('keydown', (ev) => {
        if (modal.hidden) return;
        if (ev.key === 'Escape') {
          closeModal();
        } else if (ev.key === 'Tab') {
          const btns = Array.from(modal.querySelectorAll('button:not([disabled]), a[href]'));
          if (!btns.length) return;
          const first = btns[0], last = btns[btns.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
          else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
      });

      return modal;
    }

    function openLoopModal(info) {
      window.__the48LoopTrigger = document.activeElement;
      const modal = ensureLoopModal();
      const msgEl = modal.querySelector('#loop-modal-msg');
      const metaEl = modal.querySelector('#loop-modal-meta');
      const firstName = String(info.name || '').trim().split(/\s+/)[0] || '';

      if (msgEl) {
        msgEl.textContent = firstName
          ? `Thanks, ${firstName}! Your details have been received by The 48 Film Festival. Watch your inbox for updates.`
          : "Your details have been received by The 48 Film Festival. Watch your inbox for updates.";
      }
      if (metaEl) {
        const parts = [];
        if (info.role) parts.push(`<span><strong>Role:</strong> ${info.role}</span>`);
        if (info.province) parts.push(`<span><strong>Location:</strong> ${info.province}</span>`);
        metaEl.innerHTML = parts.join('');
        metaEl.hidden = parts.length === 0;
      }
      modal.hidden = false;
      const doneBtn = modal.querySelector('#loop-modal-done');
      if (doneBtn) doneBtn.focus();
    }

    document.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!form || !form.classList || !form.classList.contains('js-loop-form')) return;
      e.preventDefault();

      const statusEl = form.querySelector('.loop-status');
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : 'Get In The Loop →';

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }
      if (statusEl) {
        statusEl.hidden = true;
        statusEl.className = 'loop-status';
      }

      try {
        const fd = new FormData(form);
        const payload = {
          name: fd.get('name') || '',
          email: fd.get('email') || '',
          role: fd.get('role') || '',
          province: fd.get('province') || '',
          note: fd.get('note') || '',
          caslConsent: fd.get('caslConsent') === 'on',
          website: fd.get('website') || '',
          sourcePage: form.dataset.sourcePage || 'website',
        };

        const res = await fetch('/api/loop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (res.ok && data.ok) {
          form.reset();
          openLoopModal({
            name: data.name || payload.name,
            role: data.role || payload.role,
            province: data.province || payload.province,
          });
        } else if (statusEl) {
          statusEl.hidden = false;
          statusEl.textContent = data.error || 'Please check all required fields and try again.';
          statusEl.classList.add('loop-status--err');
        }
      } catch (err) {
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.textContent = 'Connection hiccup — please try again or email ben@the48filmfest.ca.';
          statusEl.classList.add('loop-status--err');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    });
  }
