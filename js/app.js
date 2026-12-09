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

  function openModal(title, bodyHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.classList.remove('hidden');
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
    const active = state.settings.activeWorkspace;
    const locked = state.settings.lockedWorkspace;

    document.querySelectorAll('.ws-btn').forEach((btn) => {
      const ws = btn.dataset.workspace;
      btn.classList.toggle('active', ws === active);
      btn.disabled = Boolean(locked && locked !== ws);
    });

    const lockBadge = document.getElementById('sidebar-lock-badge');
    const lockBanner = document.getElementById('workspace-lock-banner');
    const lockBannerText = document.getElementById('lock-banner-text');

    if (locked) {
      if (lockBadge) lockBadge.classList.remove('hidden');
      if (lockBanner) lockBanner.classList.remove('hidden');
      if (lockBannerText) {
        lockBannerText.textContent = `Workspace locked to ${locked === 'contractor' ? 'Contractor' : 'Distributor'}`;
      }
    } else {
      if (lockBadge) lockBadge.classList.add('hidden');
      if (lockBanner) lockBanner.classList.add('hidden');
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

    bottomNav.innerHTML = items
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
            <h2 class="card-title"><i data-lucide="shield-check"></i> Workspace Isolation Lock</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Lock this device to one brother's business so entries are never logged into the wrong workspace by mistake.</p>
            <div class="form-group">
              <label class="form-label" for="s-ws-lock">Default / Locked Workspace</label>
              <select id="s-ws-lock" class="form-control">
                <option value="" ${locked === '' ? 'selected' : ''}>Unlocked (Allow switching both)</option>
                <option value="contractor" ${locked === 'contractor' ? 'selected' : ''}>Lock to Contractor Only</option>
                <option value="distributor" ${locked === 'distributor' ? 'selected' : ''}>Lock to Distributor Only</option>
              </select>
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
            <h2 class="card-title"><i data-lucide="database"></i> Onboarding &amp; Real Books Mode</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Current dataset: <span class="badge ${isDemo ? 'badge-warning' : 'badge-accent'}">${isDemo ? 'Sample Demo Data' : 'Real Business Books'}</span></p>
            <div class="action-strip">
              <button type="button" class="btn btn-danger" id="btn-clear-real-books">
                <i data-lucide="eraser"></i>
                <span>Clear All Data (Start Real Books)</span>
              </button>
              <button type="button" class="btn btn-secondary" id="btn-load-demo">
                <i data-lucide="sparkles"></i>
                <span>Load Sample Demo Data</span>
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
              <button type="button" class="btn btn-secondary btn-sm" data-csv="project_expenses">
                <i data-lucide="download"></i>
                <span>Project Expenses (.csv)</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-csv="client_installments">
                <i data-lucide="download"></i>
                <span>Client Installments (.csv)</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-csv="inventory_stock">
                <i data-lucide="download"></i>
                <span>Inventory Stock (.csv)</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-csv="customer_credits">
                <i data-lucide="download"></i>
                <span>Customer Credit Balances (.csv)</span>
              </button>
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

    container.querySelector('#s-ws-lock').addEventListener('change', (e) => {
      store.setLockedWorkspace(e.target.value || null);
      syncWorkspaceUI();
      renderNav();
      toast(e.target.value ? `Workspace locked to ${e.target.value}.` : 'Workspace unlocked.');
    });

    container.querySelector('#s-date-style').addEventListener('change', (e) => {
      store.setDateStyle(e.target.value);
      syncEthiopianHeaderBadge();
      toast(e.target.value === 'am' ? 'Date display switched to Amharic (ዓ.ም.).' : 'Date display switched to English (E.C.).');
      render();
    });

    container.querySelector('#btn-clear-real-books').addEventListener('click', () => {
      openModal('Clear All Data (Start Real Books)', `
        <div class="form-stack">
          <div class="callout callout-warning">
            <i data-lucide="alert-triangle"></i>
            <span>This wipes all projects, transactions, products, POs, and orders so you can start clean real-world books. Consider exporting a JSON backup first.</span>
          </div>
          <button type="button" class="btn btn-danger btn-block" id="confirm-clear-all">Yes, Wipe to Zero &amp; Start Real Books</button>
        </div>
      `);
      document.getElementById('confirm-clear-all').addEventListener('click', () => {
        store.clearAllData();
        closeModal();
        toast('All data cleared. Ready for real business records.');
        render();
      });
    });

    container.querySelector('#btn-load-demo').addEventListener('click', () => {
      openModal('Load Sample Demo Data', `
        <div class="form-stack">
          <div class="callout callout-warning">
            <i data-lucide="alert-triangle"></i>
            <span>This replaces current local records with Ethiopian sample demo data for both Contractor and Distributor workspaces.</span>
          </div>
          <button type="button" class="btn btn-primary btn-block" id="confirm-load-demo">Load Sample Demo Data</button>
        </div>
      `);
      document.getElementById('confirm-load-demo').addEventListener('click', () => {
        store.loadDemoData();
        closeModal();
        toast('Sample demo data loaded.');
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

    // Workspace switchers
    document.querySelectorAll('.ws-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = store.setActiveWorkspace(btn.dataset.workspace);
        if (!res.ok) return toast(res.error, true);
        currentView = 'dashboard';
        render();
      });
    });

    // Dynamic nav delegation (sidebar + bottom nav)
    document.addEventListener('click', (e) => {
      const navTarget = e.target.closest('#sidebar-nav [data-nav-view], #bottom-nav [data-nav-view]');
      if (navTarget) {
        currentView = navTarget.dataset.navView;
        render();
      }
    });

    // Settings buttons
    ['sidebar-settings-btn', 'mobile-settings-btn', 'unlock-workspace-shortcut'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          currentView = 'settings';
          render();
        });
      }
    });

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

  function initStartupSequence() {
    const splashEl = document.getElementById('startup-splash');
    const welcomeEl = document.getElementById('startup-welcome');
    const getStartedBtn = document.getElementById('welcome-get-started');

    if (!splashEl || !welcomeEl) return;

    // Hold Stage 1 Splash for 3 seconds (3000ms), then cross-fade (300ms) into Stage 2 Welcome
    setTimeout(() => {
      welcomeEl.classList.remove('hidden');
      splashEl.classList.add('fade-out');
      setTimeout(() => {
        splashEl.classList.add('hidden');
      }, 300);
    }, 3000);

    if (getStartedBtn) {
      getStartedBtn.addEventListener('click', () => {
        welcomeEl.classList.add('fade-out');
        setTimeout(() => {
          welcomeEl.classList.add('hidden');
        }, 300);
      });
    }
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
