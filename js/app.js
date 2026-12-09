(function (global) {
  'use strict';

  let currentView = 'dashboard';

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function toast(message, isError) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' toast-error' : '');
    el.innerHTML = `
      <i data-lucide="${isError ? 'alert-circle' : 'check-circle-2'}"></i>
      <span>${esc(message)}</span>
    `;
    container.appendChild(el);
    refreshIcons();
    setTimeout(() => {
      el.remove();
    }, 3400);
  }

  function formatETBInputString(raw) {
    const str = String(raw || '');
    const isNeg = str.startsWith('-');
    // Keep only digits and first dot
    let cleaned = str.replace(/[^\d.]/g, '');
    const dotIdx = cleaned.indexOf('.');
    let intPart = dotIdx === -1 ? cleaned : cleaned.slice(0, dotIdx);
    let decPart = dotIdx === -1 ? null : cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);

    // Strip leading zeros unless value is "0" or "0.xx"
    if (intPart.length > 1) {
      intPart = intPart.replace(/^0+(?=\d)/, '');
    }
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    let out = (isNeg ? '-' : '') + formattedInt;
    if (decPart !== null) {
      out += '.' + decPart;
    }
    return out;
  }

  function attachETBFormatters(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('input.etb').forEach((inp) => {
      if (inp.value) {
        inp.value = formatETBInputString(inp.value);
      }
      inp.addEventListener('input', () => {
        const oldVal = inp.value;
        const caret = inp.selectionStart || 0;
        const nonCommasBefore = oldVal.slice(0, caret).replace(/,/g, '').length;
        const nextVal = formatETBInputString(oldVal);
        if (nextVal !== oldVal) {
          inp.value = nextVal;
          // Restore caret after the same number of non-comma characters
          let seen = 0;
          let nextPos = nextVal.length;
          for (let i = 0; i < nextVal.length; i++) {
            if (nextVal[i] !== ',') seen++;
            if (seen >= nonCommasBefore) {
              nextPos = i + (nonCommasBefore === 0 ? 0 : 1);
              break;
            }
          }
          if (nonCommasBefore === 0) nextPos = 0;
          inp.setSelectionRange(nextPos, nextPos);
        }
      });
    });
  }

  function openModal(title, bodyHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.classList.remove('hidden');
    attachETBFormatters(bodyEl);
    refreshIcons();
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    const label = document.querySelector('.theme-label-text');
    if (label) {
      label.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
    }
  }

  function syncEthiopianHeaderBadge() {
    if (!global.EthioCal) return;
    const todayISO = global.BirrFlexStore.todayISO();
    const formatted = global.EthioCal.formatEC(todayISO);
    document.querySelectorAll('.ec-today-text').forEach((el) => {
      el.textContent = formatted;
    });
  }

  function syncWorkspaceUI() {
    const state = global.BirrFlexStore.getState();
    const active = state.settings.activeWorkspace === 'distributor' ? 'distributor' : 'contractor';
    const profileName = state.settings.profileName || '';
    const shortLabel = active === 'distributor' ? 'Business Finance' : 'Project Finance';
    const iconName = active === 'distributor' ? 'package' : 'hard-hat';

    ['desktop-workspace-badge', 'mobile-workspace-badge'].forEach((id) => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.innerHTML = `<i data-lucide="${iconName}"></i><span class="ws-mode-label">${shortLabel}</span>`;
    });

    const deskProf = document.getElementById('desktop-profile-badge');
    if (deskProf) {
      deskProf.classList.toggle('hidden', !profileName);
      const nameSpan = deskProf.querySelector('.profile-pill-name');
      if (nameSpan) nameSpan.textContent = profileName;
    }

    const mobProf = document.getElementById('mobile-profile-badge');
    if (mobProf) {
      mobProf.classList.toggle('hidden', !profileName);
      mobProf.textContent = profileName;
    }
  }

  function renderNav() {
    const state = global.BirrFlexStore.getState();
    const ws = state.settings.activeWorkspace;
    const mod = ws === 'distributor' ? global.BirrFlexDistributor : global.BirrFlexContractor;
    const items = mod.getNavItems();

    const sidebarNav = document.getElementById('sidebar-nav');
    const bottomNav = document.getElementById('bottom-nav');

    sidebarNav.innerHTML = items
      .map(
        (it) => `
        <button type="button" class="nav-item ${currentView === it.id ? 'active' : ''}" data-nav-view="${it.id}">
          <i data-lucide="${it.icon}"></i>
          <span>${esc(it.label)}</span>
        </button>
      `
      )
      .join('');

    const mobileItems = items.concat([{ id: 'settings', label: 'Settings', icon: 'settings' }]);
    bottomNav.innerHTML = mobileItems
      .map(
        (it) => `
        <button type="button" class="bottom-nav-item ${currentView === it.id ? 'active' : ''}" data-nav-view="${it.id}">
          <i data-lucide="${it.icon}"></i>
          <span>${esc(it.label)}</span>
        </button>
      `
      )
      .join('');

    const settingsBtn = document.getElementById('sidebar-settings-btn');
    if (settingsBtn) {
      settingsBtn.classList.toggle('active', currentView === 'settings');
    }
  }

  function renderSettings(container) {
    const store = global.BirrFlexStore;
    const state = store.getState();
    const locked = state.settings.lockedWorkspace || '';
    const isDemo = state.settings.mode === 'demo';
    const dateStyle = state.settings.dateStyle || 'en';
    const profileName = state.settings.profileName || '';
    const security = store.getSecurity();
    const patternEnabled = security.enabled;
    const ecSampleEn = global.EthioCal ? global.EthioCal.formatEC(store.todayISO(), { style: 'en' }) : 'Hidar 30, 2019 E.C.';
    const ecSampleAm = global.EthioCal ? global.EthioCal.formatEC(store.todayISO(), { style: 'am' }) : 'ሕዳር 30, 2019 ዓ.ም.';

    const auditHtml =
      state.auditTrail.length === 0
        ? '<p class="record-sub">No audit entries recorded yet.</p>'
        : state.auditTrail
            .slice(0, 30)
            .map(
              (a) => {
                const ecDate = global.EthioCal ? global.EthioCal.formatEC(a.timestamp.slice(0, 10)) : a.timestamp.slice(0, 10);
                return `
              <div class="record-item">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(a.summary)}</div>
                    <div class="record-sub">${esc(ecDate)} (${esc(new Date(a.timestamp).toLocaleTimeString())}) &bull; ${esc(a.workspace.toUpperCase())} &bull; ${esc(a.action)}</div>
                    ${a.reason ? `<div class="record-sub">Reason: ${esc(a.reason)}</div>` : ''}
                  </div>
                </div>
              </div>
            `;
              }
            )
            .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Settings, Backup &amp; Data Safety</h1>
            <p class="page-subtitle">Workspace lock, JSON backup/restore, CSV spreadsheets, and immutable Audit Trail</p>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="user-check"></i> Profile &amp; Security Lock</h2>
          </div>
          <div class="form-stack">
            <div class="form-group">
              <label class="form-label" for="s-profile-name">Profile Name</label>
              <div style="display:flex; gap:8px;">
                <input id="s-profile-name" class="form-control" type="text" value="${esc(profileName)}" placeholder="Your name" />
                <button type="button" class="btn btn-secondary" id="s-save-name-btn">Save</button>
              </div>
            </div>
            <div class="record-item">
              <div class="record-main">
                <div class="record-info">
                  <div class="record-title">3&times;3 Pattern Lock</div>
                  <div class="record-sub">${patternEnabled ? 'Enabled on app launch' : 'Disabled'}</div>
                </div>
                <div class="record-actions">
                  <button type="button" class="btn btn-sm btn-primary" id="s-pattern-set-btn">
                    ${patternEnabled ? 'Change Pattern' : 'Enable Pattern Lock'}
                  </button>
                  ${
                    patternEnabled
                      ? `<button type="button" class="btn btn-sm btn-danger" id="s-pattern-disable-btn">Disable</button>`
                      : ''
                  }
                </div>
              </div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="s-replay-onboarding-btn" style="align-self:flex-start;">
              <i data-lucide="rotate-ccw"></i>
              <span>Replay Onboarding</span>
            </button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="shield-check"></i> Workspace Mode</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Active Mode: <span class="badge badge-accent">${state.settings.activeWorkspace === 'distributor' ? 'Business Finance Management' : 'Project Finance Management'}</span></p>
            <p class="record-sub">Your app is isolated to this workspace. If you accidentally chose the wrong mode during setup, you can switch safely below.</p>
            <div>
              <button type="button" class="btn btn-secondary btn-sm" id="s-switch-mode-btn">
                <i data-lucide="repeat"></i>
                <span>Switch Workspace Mode</span>
              </button>
            </div>
            <div class="form-group">
              <label class="form-label" for="s-date-style">Ethiopian Calendar Display Style</label>
              <select id="s-date-style" class="form-control">
                <option value="en" ${dateStyle === 'en' ? 'selected' : ''}>English E.C. (${esc(ecSampleEn)})</option>
                <option value="am" ${dateStyle === 'am' ? 'selected' : ''}>Amharic E.C. (${esc(ecSampleAm)})</option>
              </select>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="database"></i> Data Reset</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Reset all financial and inventory records back to zero if you want a fresh start.</p>
            <div class="action-strip">
              <button type="button" class="btn btn-danger" id="btn-clear-real-books">
                <i data-lucide="eraser"></i>
                <span>Reset All Data</span>
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="hard-drive-download"></i> Full Backup &amp; Restore (.json)</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Download a timestamped JSON snapshot for safe keeping or future PostgreSQL/Prisma migration.</p>
            <div class="action-strip">
              <button type="button" class="btn btn-primary" id="btn-export-json">
                <i data-lucide="download"></i>
                <span>Export Full Backup (.json)</span>
              </button>
              <button type="button" class="btn btn-secondary" id="btn-restore-json">
                <i data-lucide="upload"></i>
                <span>Restore Backup (.json)</span>
              </button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="file-spreadsheet"></i> Export CSV Reports</h2>
          </div>
          <div class="form-stack">
            <div class="action-strip">
              ${
                state.settings.activeWorkspace === 'distributor'
                  ? `
                    <button type="button" class="btn btn-secondary btn-sm" data-csv="inventory_stock">
                      <i data-lucide="download"></i>
                      <span>Inventory Stock (.csv)</span>
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" data-csv="customer_credits">
                      <i data-lucide="download"></i>
                      <span>Customer Credit Balances (.csv)</span>
                    </button>
                  `
                  : `
                    <button type="button" class="btn btn-secondary btn-sm" data-csv="project_expenses">
                      <i data-lucide="download"></i>
                      <span>Project Expenses (.csv)</span>
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" data-csv="client_installments">
                      <i data-lucide="download"></i>
                      <span>Client Installments (.csv)</span>
                    </button>
                  `
              }
              <button type="button" class="btn btn-ghost btn-sm" id="btn-print-summary">
                <i data-lucide="printer"></i>
                <span>Print Summary</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <section class="card" style="margin-top:14px;">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="scroll-text"></i> Immutable Audit Trail (Latest 30)</h2>
        </div>
        <div class="record-list">${auditHtml}</div>
      </section>
    `;

    container.querySelector('#s-save-name-btn').addEventListener('click', () => {
      const val = container.querySelector('#s-profile-name').value.trim();
      store.updateProfileSettings({ profileName: val });
      toast('Profile name updated.');
      render();
    });

    container.querySelector('#s-pattern-set-btn').addEventListener('click', () => {
      openPatternSetupModal();
    });

    const disableBtn = container.querySelector('#s-pattern-disable-btn');
    if (disableBtn) {
      disableBtn.addEventListener('click', () => {
        store.disablePatternLock();
        toast('Pattern Lock disabled.');
        render();
      });
    }

    container.querySelector('#s-replay-onboarding-btn').addEventListener('click', () => {
      localStorage.removeItem('birrflex_onboarded');
      startWelcomeAndWizard();
    });

    container.querySelector('#s-switch-mode-btn').addEventListener('click', () => {
      const current = state.settings.activeWorkspace;
      const target = current === 'distributor' ? 'contractor' : 'distributor';
      const targetLabel = target === 'distributor' ? 'Business Finance Management (Distributor)' : 'Project Finance Management (Contractor)';
      openModal('Switch Workspace Mode', `
        <div class="form-stack">
          <div class="callout callout-warning">
            <i data-lucide="alert-triangle"></i>
            <span>You are about to switch this device to <strong>${targetLabel}</strong>. Your existing saved data will remain safe.</span>
          </div>
          <button type="button" class="btn btn-primary btn-block" id="confirm-switch-mode">Confirm Switch to ${target === 'distributor' ? 'Business Finance' : 'Project Finance'}</button>
        </div>
      `);
      document.getElementById('confirm-switch-mode').addEventListener('click', () => {
        store.setWorkspaceMode(target);
        closeModal();
        currentView = 'dashboard';
        toast(`Switched to ${target === 'distributor' ? 'Business Finance' : 'Project Finance'}.`);
        render();
      });
    });

    container.querySelector('#s-date-style').addEventListener('change', (e) => {
      store.setDateStyle(e.target.value);
      syncEthiopianHeaderBadge();
      toast(e.target.value === 'am' ? 'Date display switched to Amharic (ዓ.ም.).' : 'Date display switched to English (E.C.).');
      render();
    });

    container.querySelector('#btn-clear-real-books').addEventListener('click', () => {
      const sec = store.getSecurity();
      if (sec.enabled) {
        openModal('Authenticate to Reset All Data', `
          <div class="form-stack" style="align-items:center; text-align:center;">
            <div class="callout callout-warning" style="text-align:left;">
              <i data-lucide="alert-triangle"></i>
              <span>This wipes all projects, transactions, products, POs, and orders back to 0 ETB. Draw your unlock pattern to confirm.</span>
            </div>
            <p id="reset-pat-msg" class="ob-scan-hint">Draw your unlock pattern to reset data</p>
            <div id="reset-pat-mount" class="pattern-pad-mount"></div>
          </div>
        `);
        const msgEl = document.getElementById('reset-pat-msg');
        mountPatternGrid(document.getElementById('reset-pat-mount'), {
          onTooShort: () => setHintMessage(msgEl, 'Connect at least 4 dots', 'error'),
          onComplete: (seq, padCtrl) => {
            if (store.verifyPatternLock(seq)) {
              padCtrl.clear();
              store.clearAllData();
              closeModal();
              toast('All data reset to 0 ETB.');
              render();
            } else {
              padCtrl.flashError();
              setHintMessage(msgEl, 'Incorrect pattern — try again', 'error');
            }
          }
        });
        return;
      }

      openModal('Reset All Data', `
        <div class="form-stack">
          <div class="callout callout-warning">
            <i data-lucide="alert-triangle"></i>
            <span>This wipes all projects, transactions, products, POs, and orders back to 0 ETB. Consider exporting a JSON backup first.</span>
          </div>
          <button type="button" class="btn btn-danger btn-block" id="confirm-clear-all">Yes, Reset All Data to Zero</button>
        </div>
      `);
      document.getElementById('confirm-clear-all').addEventListener('click', () => {
        store.clearAllData();
        closeModal();
        toast('All data reset to 0 ETB.');
        render();
      });
    });

    container.querySelector('#btn-export-json').addEventListener('click', () => {
      const file = store.exportBackupJSON();
      toast(`Backup downloaded: ${file}`);
      render();
    });

    container.querySelector('#btn-restore-json').addEventListener('click', () => {
      document.getElementById('restore-json-input').click();
    });

    container.querySelectorAll('[data-csv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const file = store.exportCSV(btn.dataset.csv);
        if (file) toast(`Exported ${file}`);
      });
    });

    container.querySelector('#btn-print-summary').addEventListener('click', () => {
      global.print();
    });
  }

  function render() {
    const state = global.BirrFlexStore.getState();
    applyTheme(state.settings.theme);
    syncEthiopianHeaderBadge();
    syncWorkspaceUI();
    renderNav();

    const container = document.getElementById('app-content');
    if (currentView === 'settings') {
      renderSettings(container);
    } else if (state.settings.activeWorkspace === 'distributor') {
      global.BirrFlexDistributor.render(currentView, container, global.BirrFlexApp);
    } else {
      global.BirrFlexContractor.render(currentView, container, global.BirrFlexApp);
    }

    // Delegate inline view navigation buttons inside rendered pages
    container.querySelectorAll('[data-nav-view]').forEach((el) => {
      el.addEventListener('click', () => {
        currentView = el.dataset.navView;
        render();
      });
    });
    container.querySelectorAll('[data-app-action="go-settings"]').forEach((el) => {
      el.addEventListener('click', () => {
        currentView = 'settings';
        render();
      });
    });

    refreshIcons();
  }

  function init() {
    const store = global.BirrFlexStore;

    // Theme toggles
    ['theme-toggle-desktop', 'theme-toggle-mobile'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          const next = store.getState().settings.theme === 'dark' ? 'light' : 'dark';
          store.setTheme(next);
          applyTheme(next);
          refreshIcons();
        });
      }
    });

    // Dynamic nav delegation (sidebar + bottom nav)
    document.addEventListener('click', (e) => {
      const navTarget = e.target.closest('#sidebar-nav [data-nav-view], #bottom-nav [data-nav-view]');
      if (navTarget) {
        currentView = navTarget.dataset.navView;
        render();
      }
    });

    // Settings button (desktop sidebar)
    const sidebarSettingsBtn = document.getElementById('sidebar-settings-btn');
    if (sidebarSettingsBtn) {
      sidebarSettingsBtn.addEventListener('click', () => {
        currentView = 'settings';
        render();
      });
    }

    // Modal close handlers
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // JSON Restore input
    document.getElementById('restore-json-input').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = store.restoreBackupJSON(reader.result);
        e.target.value = '';
        if (!res.ok) return toast(res.error, true);
        currentView = 'dashboard';
        toast('Backup restored successfully.');
        render();
      };
      reader.readAsText(file);
    });

    // Register Service Worker for offline PWA
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      navigator.serviceWorker.register('./sw.js').catch(() => null);
    }

    initStartupSequence();
    render();
  }

  // =========================================================================
  // 3x3 Pattern Grid Component, Onboarding Wizard & Unlock Screen
  // =========================================================================
  let obState = {
    name: '',
    workspace: '',
    patternSeq: '',
    patternEnabled: false
  };

  function mountPatternGrid(containerEl, options) {
    if (!containerEl) return null;
    const opts = options || {};
    const SIZE = 260;
    const CELL = SIZE / 3;
    const HIT_RADIUS = 29;

    const centers = [];
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      centers.push({
        id: i + 1,
        x: (col + 0.5) * CELL,
        y: (row + 0.5) * CELL
      });
    }

    containerEl.innerHTML = `
      <div class="pattern-pad">
        <svg class="pattern-svg" viewBox="0 0 260 260" aria-hidden="true">
          <polyline class="pattern-line pattern-poly" points=""></polyline>
          <line class="pattern-line pattern-live" x1="0" y1="0" x2="0" y2="0" style="display:none;"></line>
        </svg>
        <div class="pattern-nodes">
          ${centers
            .map(
              (c) => `
              <div class="pattern-node" data-node="${c.id}">
                <span class="pattern-dot"></span>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    const pad = containerEl.querySelector('.pattern-pad');
    const poly = containerEl.querySelector('.pattern-poly');
    const liveLine = containerEl.querySelector('.pattern-live');
    const nodeEls = Array.from(containerEl.querySelectorAll('.pattern-node'));

    let isDragging = false;
    let visited = [];
    let lockTimer = null;

    function clearPad() {
      if (lockTimer) {
        clearTimeout(lockTimer);
        lockTimer = null;
      }
      isDragging = false;
      visited = [];
      pad.classList.remove('is-error');
      nodeEls.forEach((n) => n.classList.remove('active'));
      poly.setAttribute('points', '');
      liveLine.style.display = 'none';
    }

    function flashError() {
      pad.classList.add('is-error');
      liveLine.style.display = 'none';
      if (lockTimer) clearTimeout(lockTimer);
      lockTimer = setTimeout(() => {
        clearPad();
      }, 600);
    }

    function updatePoly() {
      const pts = visited
        .map((id) => {
          const c = centers[id - 1];
          return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
        })
        .join(' ');
      poly.setAttribute('points', pts);
    }

    function getLocalXY(clientX, clientY) {
      const rect = pad.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * SIZE,
        y: ((clientY - rect.top) / rect.height) * SIZE
      };
    }

    function checkHit(x, y) {
      for (let i = 0; i < centers.length; i++) {
        const c = centers[i];
        if (visited.indexOf(c.id) !== -1) continue;
        const dx = x - c.x;
        const dy = y - c.y;
        if (dx * dx + dy * dy <= HIT_RADIUS * HIT_RADIUS) {
          visited.push(c.id);
          nodeEls[c.id - 1].classList.add('active');
          updatePoly();
          if (navigator.vibrate) {
            try { navigator.vibrate(25); } catch (e) {}
          }
          break;
        }
      }
    }

    function startDrag(clientX, clientY) {
      clearPad();
      isDragging = true;
      const pos = getLocalXY(clientX, clientY);
      checkHit(pos.x, pos.y);
    }

    function moveDrag(clientX, clientY) {
      if (!isDragging) return;
      const pos = getLocalXY(clientX, clientY);
      checkHit(pos.x, pos.y);
      if (visited.length > 0) {
        const last = centers[visited[visited.length - 1] - 1];
        liveLine.setAttribute('x1', last.x.toFixed(1));
        liveLine.setAttribute('y1', last.y.toFixed(1));
        liveLine.setAttribute('x2', pos.x.toFixed(1));
        liveLine.setAttribute('y2', pos.y.toFixed(1));
        liveLine.style.display = 'block';
      }
    }

    function endDrag() {
      if (!isDragging) return;
      isDragging = false;
      liveLine.style.display = 'none';
      if (visited.length === 0) return;

      if (visited.length < 4) {
        flashError();
        if (opts.onTooShort) opts.onTooShort();
        return;
      }

      const seq = visited.join('-');
      if (opts.onComplete) {
        opts.onComplete(seq, { flashError, clear: clearPad });
      }
    }

    // Touch events (passive: false prevents screen scrolling while dragging)
    pad.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    pad.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });

    pad.addEventListener('touchend', (e) => {
      e.preventDefault();
      endDrag();
    }, { passive: false });

    pad.addEventListener('touchcancel', endDrag);

    // Mouse events
    pad.addEventListener('mousedown', (e) => {
      e.preventDefault();
      startDrag(e.clientX, e.clientY);
    });
    const onWinMouseMove = (e) => {
      if (isDragging) moveDrag(e.clientX, e.clientY);
    };
    const onWinMouseUp = () => {
      if (isDragging) endDrag();
    };
    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);

    return { clear: clearPad, flashError };
  }

  function fadeOutEl(el, cb) {
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => {
      el.classList.add('hidden');
      el.classList.remove('fade-out');
      if (cb) cb();
    }, 300);
  }

  function setHintMessage(el, text, mode) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove('is-error', 'is-success');
    if (mode === 'error') el.classList.add('is-error');
    else if (mode === 'success') el.classList.add('is-success');
  }

  function showOnboardingStep(stepNum) {
    [1, 2, 3].forEach((n) => {
      const sec = document.getElementById(`ob-step-${n}`);
      const dot = document.querySelector(`[data-step-dot="${n}"]`);
      if (sec) sec.classList.toggle('hidden', n !== stepNum);
      if (dot) dot.classList.toggle('active', n === stepNum);
    });
    const skipBtn = document.getElementById('ob-skip-btn');
    if (skipBtn) skipBtn.classList.toggle('hidden', stepNum !== 3);
    if (stepNum === 3) showSecuritySubstate('3a');
    refreshIcons();
  }

  function showSecuritySubstate(sub) {
    ['3a', '3b', '3c'].forEach((s) => {
      const el = document.getElementById(`ob-sec-${s}`);
      if (el) el.classList.toggle('hidden', s !== sub);
    });
    if (sub === '3a') {
      obState.patternSeq = '';
      setHintMessage(document.getElementById('ob-pattern-msg'), 'Connect at least 4 dots');
      mountPatternGrid(document.getElementById('ob-pattern-draw'), {
        onTooShort: () => {
          setHintMessage(document.getElementById('ob-pattern-msg'), 'Connect at least 4 dots', 'error');
        },
        onComplete: (seq, padCtrl) => {
          obState.patternSeq = seq;
          padCtrl.clear();
          showSecuritySubstate('3b');
        }
      });
    } else if (sub === '3b') {
      setHintMessage(document.getElementById('ob-pattern-confirm-msg'), 'Draw the same pattern again to confirm');
      mountPatternGrid(document.getElementById('ob-pattern-confirm'), {
        onTooShort: () => {
          setHintMessage(document.getElementById('ob-pattern-confirm-msg'), 'Connect at least 4 dots', 'error');
        },
        onComplete: (seq, padCtrl) => {
          if (seq === obState.patternSeq) {
            global.BirrFlexStore.setPatternLock(seq);
            obState.patternEnabled = true;
            setHintMessage(document.getElementById('ob-pattern-confirm-msg'), 'Pattern matched!', 'success');
            setTimeout(() => {
              padCtrl.clear();
              showSecuritySubstate('3c');
            }, 250);
          } else {
            padCtrl.flashError();
            setHintMessage(document.getElementById('ob-pattern-confirm-msg'), "Patterns didn't match — try again", 'error');
          }
        }
      });
    }
    refreshIcons();
  }

  function completeOnboarding() {
    const store = global.BirrFlexStore;
    const chosenWs = obState.workspace || store.getState().settings.activeWorkspace || 'contractor';
    store.setWorkspaceMode(chosenWs);
    store.updateProfileSettings({
      profileName: obState.name,
      activeWorkspace: chosenWs,
      biometricEnabled: obState.patternEnabled
    });
    if (!obState.patternEnabled) {
      store.disablePatternLock();
    }
    localStorage.setItem('birrflex_onboarded', 'true');
    currentView = 'dashboard';
    render();
    fadeOutEl(document.getElementById('onboarding-wizard'));
  }

  function startWelcomeAndWizard() {
    const welcomeEl = document.getElementById('startup-welcome');
    if (welcomeEl) {
      welcomeEl.classList.remove('hidden');
      refreshIcons();
    }
  }

  function openPatternSetupModal() {
    let firstSeq = '';
    openModal('Set 3\u00d73 Unlock Pattern', `
      <div class="form-stack" style="align-items:center; text-align:center;">
        <p id="modal-pat-msg" class="ob-scan-hint">Draw an unlock pattern (connect at least 4 dots)</p>
        <div id="modal-pat-mount" class="pattern-pad-mount"></div>
        <button type="button" id="modal-pat-reset" class="btn btn-ghost btn-sm hidden">Reset &amp; Redraw</button>
      </div>
    `);

    const msgEl = document.getElementById('modal-pat-msg');
    const mountEl = document.getElementById('modal-pat-mount');
    const resetBtn = document.getElementById('modal-pat-reset');

    function mountDraw() {
      firstSeq = '';
      resetBtn.classList.add('hidden');
      setHintMessage(msgEl, 'Draw an unlock pattern (connect at least 4 dots)');
      mountPatternGrid(mountEl, {
        onTooShort: () => setHintMessage(msgEl, 'Connect at least 4 dots', 'error'),
        onComplete: (seq) => {
          firstSeq = seq;
          mountConfirm();
        }
      });
    }

    function mountConfirm() {
      resetBtn.classList.remove('hidden');
      setHintMessage(msgEl, 'Draw the same pattern again to confirm');
      mountPatternGrid(mountEl, {
        onTooShort: () => setHintMessage(msgEl, 'Connect at least 4 dots', 'error'),
        onComplete: (seq, padCtrl) => {
          if (seq === firstSeq) {
            global.BirrFlexStore.setPatternLock(seq);
            closeModal();
            toast('Pattern Lock updated.');
            render();
          } else {
            padCtrl.flashError();
            setHintMessage(msgEl, "Patterns didn't match — try again", 'error');
          }
        }
      });
    }

    resetBtn.addEventListener('click', mountDraw);
    mountDraw();
  }

  function bindOnboardingEvents() {
    const welcomeEl = document.getElementById('startup-welcome');
    const wizardEl = document.getElementById('onboarding-wizard');
    const getStartedBtn = document.getElementById('welcome-get-started');

    if (getStartedBtn) {
      getStartedBtn.addEventListener('click', () => {
        const savedSettings = global.BirrFlexStore.getState().settings;
        obState = {
          name: savedSettings.profileName || '',
          workspace: '',
          patternSeq: '',
          patternEnabled: false
        };
        const nameInp = document.getElementById('ob-name-input');
        if (nameInp) nameInp.value = obState.name;
        document.querySelectorAll('.ob-ws-card').forEach((c) => c.classList.remove('selected'));
        const contBtn = document.getElementById('ob-step2-continue');
        if (contBtn) contBtn.disabled = true;

        showOnboardingStep(1);
        if (wizardEl) wizardEl.classList.remove('hidden');
        fadeOutEl(welcomeEl);
        refreshIcons();
      });
    }

    // Step 1: Name -> Next
    const step1Next = document.getElementById('ob-step1-next');
    if (step1Next) {
      step1Next.addEventListener('click', () => {
        const inp = document.getElementById('ob-name-input');
        const err = document.getElementById('ob-name-error');
        const val = inp ? inp.value.trim() : '';
        if (!val) {
          if (err) err.classList.remove('hidden');
          if (inp) inp.focus();
          return;
        }
        if (err) err.classList.add('hidden');
        obState.name = val;
        showOnboardingStep(2);
      });
    }

    // Step 2: Workspace cards -> Continue
    document.querySelectorAll('.ob-ws-card').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.ob-ws-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        obState.workspace = card.dataset.obWorkspace;
        const contBtn = document.getElementById('ob-step2-continue');
        if (contBtn) contBtn.disabled = false;
      });
    });

    const step2Cont = document.getElementById('ob-step2-continue');
    if (step2Cont) {
      step2Cont.addEventListener('click', () => {
        if (!obState.workspace) return;
        showOnboardingStep(3);
      });
    }

    // Step 3: Skip
    const skipBtn = document.getElementById('ob-skip-btn');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        obState.patternEnabled = false;
        completeOnboarding();
      });
    }

    // Sub-State 3A: Back -> Step 2
    const secBack = document.getElementById('ob-sec-back');
    if (secBack) secBack.addEventListener('click', () => showOnboardingStep(2));

    // Sub-State 3B: Reset -> Sub-State 3A
    const patReset = document.getElementById('ob-pattern-reset');
    if (patReset) patReset.addEventListener('click', () => showSecuritySubstate('3a'));

    // Sub-State 3C: Finish
    const secFinish = document.getElementById('ob-sec-finish');
    if (secFinish) {
      secFinish.addEventListener('click', () => {
        obState.patternEnabled = true;
        completeOnboarding();
      });
    }
  }

  function initStartupSequence() {
    bindOnboardingEvents();
    const splashEl = document.getElementById('startup-splash');
    const welcomeEl = document.getElementById('startup-welcome');
    const unlockEl = document.getElementById('biometric-unlock');

    if (!splashEl) return;

    // Hold Stage 1 Splash for 3 seconds (3000ms), then route based on onboarding & pattern lock
    setTimeout(() => {
      const isOnboarded = localStorage.getItem('birrflex_onboarded') === 'true';
      const store = global.BirrFlexStore;
      const settings = store.getState().settings;
      const security = store.getSecurity();

      if (!isOnboarded) {
        if (welcomeEl) welcomeEl.classList.remove('hidden');
      } else if (security.enabled) {
        if (unlockEl) {
          const greet = document.getElementById('unlock-greeting');
          if (greet && settings.profileName) {
            greet.textContent = `Welcome back, ${settings.profileName}`;
          }
          const msgEl = document.getElementById('unlock-pattern-msg');
          setHintMessage(msgEl, 'Draw your unlock pattern to continue');
          mountPatternGrid(document.getElementById('unlock-pattern-pad'), {
            onTooShort: () => {
              setHintMessage(msgEl, 'Connect at least 4 dots', 'error');
            },
            onComplete: (seq, padCtrl) => {
              if (store.verifyPatternLock(seq)) {
                padCtrl.clear();
                fadeOutEl(unlockEl);
              } else {
                padCtrl.flashError();
                setHintMessage(msgEl, 'Incorrect pattern — try again', 'error');
              }
            }
          });
          unlockEl.classList.remove('hidden');
          refreshIcons();
        }
      }

      fadeOutEl(splashEl);
    }, 3000);
  }

  global.BirrFlexApp = {
    openModal,
    closeModal,
    toast,
    render,
    refreshIcons
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);
