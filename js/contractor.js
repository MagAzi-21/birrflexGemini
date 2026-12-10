(function (global) {
  'use strict';

  const EXPENSE_CATEGORIES = ['Workers', 'Materials', 'Transport', 'Equipment', 'Other'];
  const PROJECT_COLORS = [
    { key: 'lime', label: 'Lime' },
    { key: 'cobalt', label: 'Blueprint Cobalt' },
    { key: 'amber', label: 'Ochre Amber' },
    { key: 'emerald', label: 'Structural Emerald' },
    { key: 'indigo', label: 'Technical Indigo' },
    { key: 'coral', label: 'Terracotta Coral' }
  ];

  function getProjectColorKey(project, index) {
    if (project && project.colorTheme && PROJECT_COLORS.some((c) => c.key === project.colorTheme)) {
      return project.colorTheme;
    }
    return PROJECT_COLORS[index % PROJECT_COLORS.length].key;
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtDate(iso) {
    return global.EthioCal ? global.EthioCal.formatEC(iso, { withGregorian: true }) : esc(iso);
  }

  function getNavItems() {
    return [
      { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
      { id: 'projects', label: 'Projects', icon: 'building-2' },
      { id: 'ledger', label: 'Payments & Expenses', icon: 'receipt' },
      { id: 'accounts', label: 'Accounts & Reports', icon: 'landmark' }
    ];
  }

  let selectedProjectId = null;
  let detailFilterType = 'all';

  function render(view, container, app) {
    const store = global.BirrFlexStore;
    if (view === 'projects') {
      if (selectedProjectId) {
        const exists = store.getState().contractor.projects.some((p) => p.id === selectedProjectId);
        if (exists) {
          renderProjectDetail(container, store, app, selectedProjectId);
          return;
        }
        selectedProjectId = null;
      }
      renderProjects(container, store, app);
    } else if (view === 'ledger') {
      selectedProjectId = null;
      renderLedger(container, store, app);
    } else if (view === 'accounts') {
      selectedProjectId = null;
      renderAccounts(container, store, app);
    } else {
      selectedProjectId = null;
      renderDashboard(container, store, app);
    }
  }

  function renderDashboard(container, store, app) {
    const summary = store.getContractorSummary();
    const state = store.getState();
    const userName = state.settings && state.settings.profileName ? state.settings.profileName : '';
    const todayEC = global.EthioCal ? global.EthioCal.formatEC(store.todayISO()) : store.todayISO();
    const activeProjects = state.contractor.projects.filter((p) => p.status === 'Active');
    const overallPct = summary.totalContractValue > 0
      ? Math.min(100, Math.round((summary.totalPaymentsReceived / summary.totalContractValue) * 100))
      : 0;

    const projectsHtml = activeProjects.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="hard-hat"></i></div>
          <h3>No Active Projects Yet</h3>
          <p>Open the Projects tab below to create your first project.</p>
        </div>
      `
      : activeProjects
          .map((p, idx) => {
            const m = store.getProjectMetrics(p.id);
            const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
            const profitClass = m.estimatedProfit >= 0 ? 'positive' : 'negative';
            const colorKey = getProjectColorKey(p, idx);
            return `
              <button type="button" class="record-item project-overview-card project-card project-accent-${colorKey}" data-nav-view="projects">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">${pct}% collected</div>
                  </div>
                  <span class="etb record-amount ${profitClass}">${store.formatETB(m.estimatedProfit)}</span>
                </div>
                <div class="progress-track" aria-label="Payment collection progress">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </button>
            `;
          })
          .join('');

    const isCashNegative = summary.totalCashPosition < 0;

    container.innerHTML = `
      <div class="page-header">
        <div class="dash-greeting-card">
          <h1 class="page-title">${userName ? `Welcome back, ${esc(userName)}` : 'Welcome back'}</h1>
          <div class="dash-greeting-meta">
            <button type="button" class="badge badge-accent ec-date-pill-btn" data-open-ec-cal="true" title="Open Ethiopian Calendar">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <span>${esc(todayEC)}</span>
            </button>
            <span class="page-subtitle">${activeProjects.length} active project${activeProjects.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card highlight hero-cash ${isCashNegative ? 'is-negative' : ''}">
          <div class="kpi-top">
            <span class="kpi-label">Available Cash</span>
            <span class="kpi-icon"><i data-lucide="landmark"></i></span>
          </div>
          <div class="kpi-value hero-cash-value etb">${store.formatETB(summary.totalCashPosition)}</div>
          <div class="kpi-meta">Across CBE, Abyssinia, Dashen &amp; Cash on Hand</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Contract vs. Received</span>
            <span class="kpi-icon"><i data-lucide="arrow-down-left"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalPaymentsReceived)}</div>
          <div class="progress-track" aria-label="Overall contract collection">
            <div class="progress-fill" style="width:${overallPct}%"></div>
          </div>
          <div class="kpi-meta etb">Of ${store.formatETB(summary.totalContractValue)} (${overallPct}%)</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pending Client Balance</span>
            <span class="kpi-icon"><i data-lucide="clock"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.outstandingClientBalances)}</div>
          <div class="kpi-meta">Remaining contract receivable</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Expenses &amp; Net Profit</span>
            <span class="kpi-icon"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="kpi-value etb" style="color:${summary.estimatedProjectProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">${store.formatETB(summary.estimatedProjectProfit)}</div>
          <div class="kpi-meta etb">Project Expenses: ${store.formatETB(summary.totalProjectExpenses)}</div>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="building-2"></i> Active Projects</h2>
        </div>
        <div class="record-list">${projectsHtml}</div>
      </section>
    `;

    bindActions(container, store, app);
  }

  function renderAccounts(container, store, app) {
    const summary = store.getContractorSummary();
    const accountsHtml = summary.accounts
      .map(
        (acc) => `
        <div class="record-item">
          <div class="record-main">
            <div class="record-info">
              <div class="record-title">${esc(acc.name)}</div>
              <div class="record-sub">${esc(acc.type)} Account &bull; Opening: <span class="etb">${store.formatETB(acc.openingBalance)}</span></div>
            </div>
            <div class="record-amount etb ${acc.balance >= 0 ? 'positive' : 'negative'}">${store.formatETB(acc.balance)}</div>
          </div>
          <div class="record-footer">
            <span>Live Cash Balance</span>
            <button type="button" class="btn btn-sm btn-ghost" data-c-action="edit-opening" data-id="${acc.id}">
              <i data-lucide="sliders-horizontal"></i>
              <span>Set Opening</span>
            </button>
          </div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Accounts &amp; Reports</h1>
            <p class="page-subtitle">Cash Accounts (Total: <strong class="etb">${store.formatETB(summary.totalCashPosition)}</strong>) &amp; Project CSV Reports</p>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="landmark"></i> Cash Accounts</h2>
          </div>
          <div class="record-list">${accountsHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="file-spreadsheet"></i> Project Reports</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">Download clean CSV spreadsheets for your projects or print a summary.</p>
            <div class="action-strip">
              <button type="button" class="btn btn-primary btn-sm" data-c-csv="project_expenses">
                <i data-lucide="download"></i>
                <span>Project Expenses (.csv)</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-c-csv="client_installments">
                <i data-lucide="download"></i>
                <span>Client Installments (.csv)</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="c-print-btn">
                <i data-lucide="printer"></i>
                <span>Print Summary</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-c-csv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const file = store.exportCSV(btn.dataset.cCsv);
        if (file) app.toast(`Exported ${file}`);
      });
    });
    const printBtn = container.querySelector('#c-print-btn');
    if (printBtn) printBtn.addEventListener('click', () => global.print());

    bindActions(container, store, app);
  }

  function renderProjects(container, store, app) {
    const projects = store.getState().contractor.projects;

    const listHtml = projects.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="building-2"></i></div>
          <h3>No Projects Created</h3>
          <p>Add a construction project with its Contract Value to track installments, site expenses, and true profit.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-c-action="new-project">
              <i data-lucide="folder-plus"></i>
              <span>New Project</span>
            </button>
          </div>
        </div>
      `
      : projects
          .map((p, idx) => {
            const m = store.getProjectMetrics(p.id);
            const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
            const colorKey = getProjectColorKey(p, idx);
            return `
              <div class="record-item project-card project-card-clickable project-accent-${colorKey}" data-open-project="${p.id}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">Client: ${esc(p.client)} &bull; ${esc(p.location)} &bull; Started ${fmtDate(p.startDate)}</div>
                  </div>
                  <div class="project-card-header-right">
                    <span class="badge project-status-pill">${esc(p.status)}</span>
                    <button type="button" class="kebab-btn" data-kebab-toggle="${p.id}" aria-label="Project options" title="Project options">
                      <i data-lucide="more-vertical"></i>
                    </button>
                    <div class="kebab-menu hidden" id="kebab-menu-${p.id}">
                      <button type="button" class="kebab-item" data-c-action="edit-project" data-id="${p.id}">
                        <i data-lucide="pencil"></i>
                        <span>Edit Project</span>
                      </button>
                      <button type="button" class="kebab-item" data-c-action="toggle-project-status" data-id="${p.id}">
                        <i data-lucide="check-circle-2"></i>
                        <span>${p.status === 'Completed' ? 'Reopen Project' : 'Mark Completed'}</span>
                      </button>
                      <button type="button" class="kebab-item danger" data-c-action="delete-project" data-id="${p.id}">
                        <i data-lucide="trash-2"></i>
                        <span>Delete Project</span>
                      </button>
                    </div>
                  </div>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div class="record-footer">
                  <span class="etb">Contract: <strong>${store.formatETB(m.contractValue)}</strong></span>
                  <span class="etb">Receivable: <strong>${store.formatETB(m.remainingContractReceivable)}</strong></span>
                </div>
                <div class="record-footer">
                  <span class="etb">Received: <strong>${store.formatETB(m.paymentsReceived)}</strong></span>
                  <span class="etb">Expenses: <strong>${store.formatETB(m.projectExpenses)}</strong></span>
                  <span class="etb record-amount ${m.estimatedProfit >= 0 ? 'positive' : 'negative'}">Profit: ${store.formatETB(m.estimatedProfit)}</span>
                </div>
                <div class="record-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-c-action="view-project" data-id="${p.id}">
                    <i data-lucide="bar-chart-3"></i>
                    <span>Breakdown</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-c-action="new-expense" data-project="${p.id}">
                    <i data-lucide="minus-circle"></i>
                    <span>+ Expense</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-c-action="new-installment" data-project="${p.id}">
                    <i data-lucide="plus-circle"></i>
                    <span>+ Installment</span>
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Projects</h1>
            <p class="page-subtitle">Tap any project to view its ledger &amp; log expenses</p>
          </div>
          <button type="button" class="btn btn-primary" data-c-action="new-project">
            <i data-lucide="folder-plus"></i>
            <span>New Project</span>
          </button>
        </div>
      </div>
      <div class="record-list">${listHtml}</div>
    `;

    container.querySelectorAll('[data-open-project]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.project-card-header-right') || e.target.closest('.record-actions')) {
          return;
        }
        selectedProjectId = card.dataset.openProject;
        detailFilterType = 'all';
        renderProjectDetail(container, store, app, selectedProjectId);
        app.refreshIcons();
      });
    });

    bindActions(container, store, app);
  }

  function renderProjectDetail(container, store, app, projectId) {
    const state = store.getState();
    const projects = state.contractor.projects;
    const idx = projects.findIndex((p) => p.id === projectId);
    if (idx === -1) {
      selectedProjectId = null;
      renderProjects(container, store, app);
      return;
    }

    const p = projects[idx];
    const m = store.getProjectMetrics(projectId);
    const colorKey = getProjectColorKey(p, idx);
    const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
    const accounts = state.contractor.accounts;
    const accountName = (id) => {
      const a = accounts.find((x) => x.id === id);
      return a ? a.name : 'Account';
    };

    const entries = [];
    state.contractor.installments
      .filter((i) => i.projectId === projectId)
      .forEach((i) => {
        entries.push({
          collection: 'installments',
          kind: 'installment',
          id: i.id,
          date: i.date,
          createdAt: i.createdAt || i.date,
          personName: p.client || 'Client Payment',
          sub: `${accountName(i.accountId)}${i.reference ? ' • Ref: ' + i.reference : ''}${i.note ? ' • ' + i.note : ''}`,
          amount: i.amount,
          sign: '+',
          status: i.status,
          voidReason: i.voidReason
        });
      });

    state.contractor.expenses
      .filter((e) => e.projectId === projectId)
      .forEach((e) => {
        entries.push({
          collection: 'expenses',
          kind: 'expense',
          id: e.id,
          date: e.date,
          createdAt: e.createdAt || e.date,
          personName: e.payee || e.description || e.category,
          sub: `${e.category} • ${accountName(e.accountId)}`,
          amount: e.amount,
          sign: '-',
          status: e.status,
          voidReason: e.voidReason
        });
      });

    entries.sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    const filtered = entries.filter((e) => {
      if (detailFilterType === 'expense') return e.kind === 'expense';
      if (detailFilterType === 'installment') return e.kind === 'installment';
      return true;
    });

    const ledgerHtml = filtered.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="receipt"></i></div>
          <h3>No Entries for This Project Yet</h3>
          <p>Tap + Expense or + Installment above to record activity for ${esc(p.name)}.</p>
        </div>
      `
      : filtered
          .map((e) => {
            const isVoid = e.voided === true || e.status === 'void';
            return `
              <div class="record-item ${isVoid ? 'is-void' : ''}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(e.personName)}</div>
                    <div class="record-sub">${fmtDate(e.date)} &bull; ${esc(e.sub)}</div>
                  </div>
                  <div class="record-amount etb ${e.sign === '+' ? 'positive' : 'negative'}">
                    ${e.sign}${store.formatETB(e.amount)}
                  </div>
                </div>
                <div class="record-footer">
                  <div class="record-actions">
                    <span class="badge ${e.kind === 'installment' ? 'badge-success' : 'badge-neutral'}">${e.kind === 'installment' ? 'Installment' : 'Expense'}</span>
                    ${isVoid ? '<span class="badge badge-danger">VOIDED</span>' : ''}
                  </div>
                  ${
                    isVoid
                      ? `<button type="button" class="btn btn-sm btn-secondary" data-c-action="restore-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
                          <span>Restore</span>
                        </button>`
                      : `<button type="button" class="btn btn-sm btn-danger" data-c-action="void-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <i data-lucide="ban"></i>
                          <span>Void</span>
                        </button>`
                  }
                </div>
              </div>
            `;
          })
          .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="project-detail-top">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-back-projects">
            <i data-lucide="arrow-left"></i>
            <span>Projects</span>
          </button>
          <div class="project-card-header-right">
            <span class="badge project-status-pill project-accent-${colorKey}">${esc(p.status)}</span>
            <button type="button" class="kebab-btn" data-kebab-toggle="${p.id}" aria-label="Project options" title="Project options">
              <i data-lucide="more-vertical"></i>
            </button>
            <div class="kebab-menu hidden" id="kebab-menu-${p.id}">
              <button type="button" class="kebab-item" data-c-action="edit-project" data-id="${p.id}">
                <i data-lucide="pencil"></i>
                <span>Edit Project</span>
              </button>
              <button type="button" class="kebab-item" data-c-action="toggle-project-status" data-id="${p.id}">
                <i data-lucide="check-circle-2"></i>
                <span>${p.status === 'Completed' ? 'Reopen Project' : 'Mark Completed'}</span>
              </button>
              <button type="button" class="kebab-item danger" data-c-action="delete-project" data-id="${p.id}">
                <i data-lucide="trash-2"></i>
                <span>Delete Project</span>
              </button>
            </div>
          </div>
        </div>

        <div class="record-item project-card project-accent-${colorKey}">
          <div class="record-info">
            <h1 class="page-title" style="color:var(--proj-accent);">${esc(p.name)}</h1>
            <p class="page-subtitle">Client: ${esc(p.client)}${p.location ? ' &bull; ' + esc(p.location) : ''}</p>
          </div>
          <div class="action-strip" style="margin-top:6px;">
            <button type="button" class="btn btn-primary" data-c-action="new-expense" data-project="${p.id}">
              <i data-lucide="minus-circle"></i>
              <span>+ Expense</span>
            </button>
            <button type="button" class="btn btn-secondary" data-c-action="new-installment" data-project="${p.id}">
              <i data-lucide="plus-circle"></i>
              <span>+ Installment</span>
            </button>
          </div>
        </div>
      </div>

      <div class="filter-pills" role="tablist" aria-label="Filter project transactions">
        <button type="button" class="filter-pill ${detailFilterType === 'all' ? 'active' : ''}" data-detail-pill="all">All</button>
        <button type="button" class="filter-pill ${detailFilterType === 'expense' ? 'active' : ''}" data-detail-pill="expense">Expenses</button>
        <button type="button" class="filter-pill ${detailFilterType === 'installment' ? 'active' : ''}" data-detail-pill="installment">Installments</button>
      </div>

      <div class="record-list">${ledgerHtml}</div>
    `;

    container.querySelector('#btn-back-projects').addEventListener('click', () => {
      selectedProjectId = null;
      renderProjects(container, store, app);
      app.refreshIcons();
    });

    container.querySelectorAll('[data-detail-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        detailFilterType = btn.dataset.detailPill;
        renderProjectDetail(container, store, app, projectId);
        app.refreshIcons();
      });
    });

    bindActions(container, store, app);
  }

  let ledgerFilterType = 'all';

  function renderLedger(container, store, app) {
    const state = store.getState();
    const projects = state.contractor.projects;
    const accounts = state.contractor.accounts;

    const getProject = (id) => projects.find((x) => x.id === id);
    const accountName = (id) => {
      const a = accounts.find((x) => x.id === id);
      return a ? a.name : 'Account';
    };

    const entries = [];
    state.contractor.installments.forEach((i) => {
      const prj = getProject(i.projectId);
      entries.push({
        collection: 'installments',
        kind: 'installment',
        id: i.id,
        date: i.date,
        createdAt: i.createdAt || i.date,
        personName: prj && prj.client ? prj.client : 'Client Payment',
        projectName: prj ? prj.name : 'Project',
        sub: `${accountName(i.accountId)}${i.reference ? ' • Ref: ' + i.reference : ''}${i.note ? ' • ' + i.note : ''}`,
        amount: i.amount,
        sign: '+',
        status: i.status,
        voidReason: i.voidReason
      });
    });

    state.contractor.expenses.forEach((e) => {
      const prj = getProject(e.projectId);
      entries.push({
        collection: 'expenses',
        kind: 'expense',
        id: e.id,
        date: e.date,
        createdAt: e.createdAt || e.date,
        personName: e.payee || e.description || e.category,
        projectName: prj ? prj.name : 'Project',
        sub: `${e.category} • ${accountName(e.accountId)}`,
        amount: e.amount,
        sign: '-',
        status: e.status,
        voidReason: e.voidReason
      });
    });

    state.contractor.personalFlows.forEach((pf) => {
      const isIn = pf.type === 'contribution';
      const prj = pf.projectId ? getProject(pf.projectId) : null;
      entries.push({
        collection: 'personalFlows',
        kind: 'personal',
        id: pf.id,
        date: pf.date,
        createdAt: pf.createdAt || pf.date,
        personName: isIn ? 'Personal Contribution' : 'Personal Withdrawal',
        projectName: prj ? prj.name : 'General Cash',
        sub: `${accountName(pf.accountId)}${pf.note ? ' • ' + pf.note : ''}`,
        amount: pf.amount,
        sign: isIn ? '+' : '-',
        status: pf.status,
        voidReason: pf.voidReason
      });
    });

    // Chronological feed: most recent to earliest
    entries.sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    const filtered = entries.filter((e) => {
      if (ledgerFilterType === 'expense') return e.kind === 'expense';
      if (ledgerFilterType === 'installment') return e.kind === 'installment';
      return true;
    });

    const listHtml = filtered.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="receipt"></i></div>
          <h3>No Transactions Yet</h3>
          <p>Open the Projects tab to log your first expense or client installment.</p>
        </div>
      `
      : filtered
          .map((e) => {
            const isVoid = e.voided === true || e.status === 'void';
            return `
              <div class="record-item ${isVoid ? 'is-void' : ''}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(e.personName)}</div>
                    <div class="record-sub">${fmtDate(e.date)} &bull; ${esc(e.sub)}</div>
                  </div>
                  <div class="record-amount etb ${e.sign === '+' ? 'positive' : 'negative'}">
                    ${e.sign}${store.formatETB(e.amount)}
                  </div>
                </div>
                <div class="record-footer">
                  <div class="record-actions">
                    <span class="badge badge-neutral">${esc(e.projectName)}</span>
                    ${isVoid ? '<span class="badge badge-danger">VOIDED</span>' : ''}
                  </div>
                  ${
                    isVoid
                      ? `<button type="button" class="btn btn-sm btn-secondary" data-c-action="restore-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
                          <span>Restore</span>
                        </button>`
                      : `<button type="button" class="btn btn-sm btn-danger" data-c-action="void-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <i data-lucide="ban"></i>
                          <span>Void</span>
                        </button>`
                  }
                </div>
              </div>
            `;
          })
          .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Payments &amp; Expenses</h1>
            <p class="page-subtitle">Most recent transactions across all projects</p>
          </div>
        </div>
      </div>

      <div class="filter-pills" role="tablist" aria-label="Filter transactions">
        <button type="button" class="filter-pill ${ledgerFilterType === 'all' ? 'active' : ''}" data-ledger-pill="all">All</button>
        <button type="button" class="filter-pill ${ledgerFilterType === 'expense' ? 'active' : ''}" data-ledger-pill="expense">Expenses</button>
        <button type="button" class="filter-pill ${ledgerFilterType === 'installment' ? 'active' : ''}" data-ledger-pill="installment">Installments</button>
      </div>

      <div class="record-list">${listHtml}</div>
    `;

    container.querySelectorAll('[data-ledger-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ledgerFilterType = btn.dataset.ledgerPill;
        renderLedger(container, store, app);
        app.refreshIcons();
      });
    });

    bindActions(container, store, app);
  }

  function bindActions(container, store, app) {
    container.querySelectorAll('[data-c-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.cAction;
        const id = btn.dataset.id;
        const preProject = btn.dataset.project;
        if (action === 'new-project') openNewProjectModal(store, app);
        else if (action === 'edit-project') openEditProjectModal(store, app, id);
        else if (action === 'toggle-project-status') {
          const res = store.toggleProjectStatus(id);
          if (res.ok) {
            app.toast(`Project marked ${res.project.status}.`);
            app.render();
          }
        } else if (action === 'delete-project') openDeleteProjectModal(store, app, id);
        else if (action === 'new-installment') openInstallmentModal(store, app, preProject);
        else if (action === 'new-expense') openExpenseModal(store, app, preProject);
        else if (action === 'new-personal') openPersonalFlowModal(store, app, preProject);
        else if (action === 'view-project') openProjectBreakdownModal(store, app, id);
        else if (action === 'edit-opening') openOpeningBalanceModal(store, app, id);
        else if (action === 'void-entry') {
          const col = btn.dataset.collection;
          const res = store.voidContractorEntry(col, id, 'Voided by user');
          if (!res.ok) return app.toast(res.error, true);
          app.render();
          app.toast('Entry voided', false, {
            duration: 5000,
            actionLabel: 'Undo',
            onAction: () => {
              const undoRes = store.restoreContractorEntry(col, id);
              if (undoRes.ok) {
                app.toast('Entry restored.');
                app.render();
              }
            }
          });
        } else if (action === 'restore-entry') {
          const res = store.restoreContractorEntry(btn.dataset.collection, id);
          if (!res.ok) return app.toast(res.error, true);
          app.toast('Entry restored.');
          app.render();
        }
      });
    });

    // 3-Dot Kebab Menu toggles
    container.querySelectorAll('[data-kebab-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = 'kebab-menu-' + btn.dataset.kebabToggle;
        const targetMenu = document.getElementById(targetId);
        container.querySelectorAll('.kebab-menu').forEach((m) => {
          if (m.id !== targetId) m.classList.add('hidden');
        });
        if (targetMenu) targetMenu.classList.toggle('hidden');
      });
    });
  }

  if (!global.__birrflexKebabOutsideBound) {
    global.__birrflexKebabOutsideBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.project-card-header-right')) {
        document.querySelectorAll('.kebab-menu').forEach((m) => m.classList.add('hidden'));
      }
    });
  }

  // =========================================================================
  // Modals
  // =========================================================================
  function openNewProjectModal(store, app) {
    const defaultColor = PROJECT_COLORS[store.getState().contractor.projects.length % PROJECT_COLORS.length].key;
    let selectedColor = defaultColor;

    app.openModal('New Construction Project', `
      <form id="c-project-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="p-name">Project Name</label>
          <input id="p-name" class="form-control" type="text" required placeholder="Enter project name" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="p-client">Client Name</label>
            <input id="p-client" class="form-control" type="text" required placeholder="Enter client name" />
          </div>
          <div class="form-group">
            <label class="form-label" for="p-location">Site Location</label>
            <input id="p-location" class="form-control" type="text" placeholder="Enter site location" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="p-contract">Contract Value (ETB)</label>
          <input id="p-contract" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">Card Accent Color</label>
          <div class="color-dot-picker" role="radiogroup" aria-label="Project Card Accent Color">
            ${PROJECT_COLORS.map(
              (c) => `<button type="button" class="color-dot-btn project-accent-${c.key} ${c.key === defaultColor ? 'selected' : ''}" data-color-key="${c.key}" title="${c.label}" aria-label="${c.label}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Start Date (Ethiopian Calendar)</label>
          <div id="p-date-picker"></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Create Project</button>
      </form>
    `);

    document.querySelectorAll('.color-dot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.color-dot-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedColor = btn.dataset.colorKey;
      });
    });

    global.EthioCal.mountDatePicker(document.getElementById('p-date-picker'), 'p-date', store.todayISO());

    document.getElementById('c-project-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.addProject({
        name: document.getElementById('p-name').value,
        client: document.getElementById('p-client').value,
        location: document.getElementById('p-location').value,
        contractValue: document.getElementById('p-contract').value,
        colorTheme: selectedColor,
        startDate: document.getElementById('p-date').value
      });
      app.closeModal();
      app.toast('Project created.');
      app.render();
    });
  }

  function openEditProjectModal(store, app, projectId) {
    const projects = store.getState().contractor.projects;
    const idx = projects.findIndex((p) => p.id === projectId);
    if (idx === -1) return;
    const p = projects[idx];
    let selectedColor = getProjectColorKey(p, idx);

    app.openModal('Edit Project', `
      <form id="c-edit-project-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="ep-name">Project Name / Site Title</label>
          <input id="ep-name" class="form-control" type="text" value="${esc(p.name)}" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ep-client">Client Name</label>
            <input id="ep-client" class="form-control" type="text" value="${esc(p.client)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ep-location">Site Location</label>
            <input id="ep-location" class="form-control" type="text" value="${esc(p.location)}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ep-contract">Agreed Contract Amount (ETB)</label>
            <input id="ep-contract" class="form-control etb" type="text" inputmode="decimal" value="${store.formatNumber(p.contractValue)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ep-status">Status</label>
            <select id="ep-status" class="form-control">
              <option value="Active" ${p.status === 'Active' ? 'selected' : ''}>Active</option>
              <option value="Completed" ${p.status === 'Completed' ? 'selected' : ''}>Completed</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Card Accent Color</label>
          <div class="color-dot-picker" role="radiogroup" aria-label="Project Card Accent Color">
            ${PROJECT_COLORS.map(
              (c) => `<button type="button" class="color-dot-btn project-accent-${c.key} ${c.key === selectedColor ? 'selected' : ''}" data-color-key="${c.key}" title="${c.label}" aria-label="${c.label}"></button>`
            ).join('')}
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Changes</button>
      </form>
    `);

    document.querySelectorAll('#c-edit-project-form .color-dot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#c-edit-project-form .color-dot-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedColor = btn.dataset.colorKey;
      });
    });

    document.getElementById('c-edit-project-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.updateProject(projectId, {
        name: document.getElementById('ep-name').value,
        client: document.getElementById('ep-client').value,
        location: document.getElementById('ep-location').value,
        contractValue: document.getElementById('ep-contract').value,
        status: document.getElementById('ep-status').value,
        colorTheme: selectedColor
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Project updated.');
      app.render();
    });
  }

  function openDeleteProjectModal(store, app, projectId) {
    const p = store.getState().contractor.projects.find((x) => x.id === projectId);
    if (!p) return;

    app.openModal('Delete Project', `
      <div class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>Delete <strong>${esc(p.name)}</strong>? This will remove the project and its linked entries.</span>
        </div>
        <button type="button" class="btn btn-danger btn-block" id="confirm-delete-project">Yes, Delete Project</button>
      </div>
    `);

    document.getElementById('confirm-delete-project').addEventListener('click', () => {
      const res = store.deleteProject(projectId);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Project deleted.');
      app.render();
    });
  }

  function openInstallmentModal(store, app, preProjectId) {
    const state = store.getState();
    if (state.contractor.projects.length === 0) {
      app.toast('Create a project first.', true);
      return;
    }

    const project = state.contractor.projects.find((p) => p.id === preProjectId) || state.contractor.projects[0];
    const todayEC = global.EthioCal ? global.EthioCal.formatEC(store.todayISO()) : store.todayISO();
    const defaultAccount = state.contractor.accounts.find((a) => a.id === 'acc_cbe') || state.contractor.accounts[0];

    app.openModal(`+ Installment — ${project.name}`, `
      <form id="c-inst-form" class="form-stack">
        <input type="hidden" id="i-project" value="${project.id}" />
        <div class="callout callout-accent">
          <i data-lucide="user"></i>
          <div>Client: <strong>${esc(project.client)}</strong> &bull; ${esc(todayEC)}</div>
        </div>
        <div class="form-group">
          <label class="form-label" for="i-amount">Amount Received (ETB)</label>
          <input id="i-amount" class="form-control etb etb-hero-input" type="text" inputmode="decimal" required placeholder="0.00" autofocus />
        </div>
        <details class="optional-details">
          <summary>Optional: Account, Date &amp; Reference</summary>
          <div class="form-stack" style="margin-top:10px;">
            <div class="form-group">
              <label class="form-label" for="i-account">Deposit Account</label>
              <select id="i-account" class="form-control">
                ${state.contractor.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAccount.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Receipt Date (Ethiopian Calendar)</label>
              <div id="i-date-picker"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="i-ref">Bank / Receipt Ref</label>
              <input id="i-ref" class="form-control" type="text" placeholder="Bank or receipt reference" />
            </div>
            <div class="form-group">
              <label class="form-label" for="i-note">Milestone / Note</label>
              <input id="i-note" class="form-control" type="text" placeholder="Payment milestone or note" />
            </div>
          </div>
        </details>
        <button type="submit" class="btn btn-primary btn-block">Save Client Installment</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('i-date-picker'), 'i-date', store.todayISO());

    document.getElementById('c-inst-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.addInstallment({
        projectId: document.getElementById('i-project').value,
        accountId: document.getElementById('i-account').value,
        amount: document.getElementById('i-amount').value,
        date: document.getElementById('i-date').value,
        reference: document.getElementById('i-ref').value,
        note: document.getElementById('i-note').value
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Client installment recorded.');
      app.render();
    });
  }

  function openExpenseModal(store, app, preProjectId) {
    const state = store.getState();
    if (state.contractor.projects.length === 0) {
      app.toast('Create a project first.', true);
      return;
    }

    const project = state.contractor.projects.find((p) => p.id === preProjectId) || state.contractor.projects[0];
    const todayEC = global.EthioCal ? global.EthioCal.formatEC(store.todayISO()) : store.todayISO();
    const defaultAccount = state.contractor.accounts.find((a) => a.id === 'acc_cash') || state.contractor.accounts[0];
    const payees = store.getProjectPayees(project.id);

    app.openModal(`+ Expense — ${project.name}`, `
      <form id="c-exp-form" class="form-stack">
        <input type="hidden" id="e-project" value="${project.id}" />
        <div class="record-sub">${esc(todayEC)} &bull; Default Account: ${esc(defaultAccount.name)}</div>
        <div class="form-group">
          <label class="form-label" for="e-payee">Paid To (Person / Payee Name)</label>
          <input id="e-payee" class="form-control" type="text" list="e-payee-list" required placeholder="Enter person or supplier name" autocomplete="off" autofocus />
          <datalist id="e-payee-list">
            ${payees.map((name) => `<option value="${esc(name)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="form-group">
          <label class="form-label" for="e-amount">Amount (ETB)</label>
          <input id="e-amount" class="form-control etb etb-hero-input" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <details class="optional-details">
          <summary>Optional: Category, Account &amp; Date</summary>
          <div class="form-stack" style="margin-top:10px;">
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="e-cat">Expense Category</label>
                <select id="e-cat" class="form-control">
                  ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="e-account">Paid From Account</label>
                <select id="e-account" class="form-control">
                  ${state.contractor.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAccount.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Date (Ethiopian Calendar)</label>
              <div id="e-date-picker"></div>
            </div>
          </div>
        </details>
        <button type="submit" class="btn btn-primary btn-block">Save Expense</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('e-date-picker'), 'e-date', store.todayISO());

    document.getElementById('c-exp-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.addExpense({
        projectId: document.getElementById('e-project').value,
        category: document.getElementById('e-cat').value,
        accountId: document.getElementById('e-account').value,
        amount: document.getElementById('e-amount').value,
        date: document.getElementById('e-date').value,
        payee: document.getElementById('e-payee').value
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Expense logged.');
      app.render();
    });
  }

  function openPersonalFlowModal(store, app, preProjectId) {
    const state = store.getState();

    app.openModal('Record Personal Contribution / Withdrawal', `
      <form id="c-pf-form" class="form-stack">
        <div class="callout callout-accent">
          <i data-lucide="info"></i>
          <span>Personal contributions increase cash available without inflating project revenue or profit. Withdrawals reduce cash without inflating project expenses.</span>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="pf-type">Flow Type</label>
            <select id="pf-type" class="form-control" required>
              <option value="contribution">Personal Contribution (Money Put In)</option>
              <option value="withdrawal">Personal Withdrawal (Owner Draw)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pf-account">Account</label>
            <select id="pf-account" class="form-control" required>
              ${state.contractor.accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="pf-amount">Amount (ETB)</label>
          <input id="pf-amount" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">Date (Ethiopian Calendar)</label>
          <div id="pf-date-picker"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="pf-project">Associated Project (Optional)</label>
          <select id="pf-project" class="form-control">
            <option value="">General Business Cash</option>
            ${state.contractor.projects.map((p) => `<option value="${p.id}" ${p.id === preProjectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="pf-note">Note / Reason</label>
          <input id="pf-note" class="form-control" type="text" required placeholder="Enter reason or note" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Personal Flow</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('pf-date-picker'), 'pf-date', store.todayISO());

    document.getElementById('c-pf-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.addPersonalFlow({
        type: document.getElementById('pf-type').value,
        accountId: document.getElementById('pf-account').value,
        amount: document.getElementById('pf-amount').value,
        date: document.getElementById('pf-date').value,
        projectId: document.getElementById('pf-project').value,
        note: document.getElementById('pf-note').value
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Personal flow recorded.');
      app.render();
    });
  }

  function openProjectBreakdownModal(store, app, projectId) {
    const m = store.getProjectMetrics(projectId);
    if (!m) return;

    const expenses = store.getState().contractor.expenses.filter((e) => e.projectId === projectId && e.status !== 'void');
    const byCat = {};
    EXPENSE_CATEGORIES.forEach((c) => (byCat[c] = 0));
    expenses.forEach((e) => {
      byCat[e.category] = (byCat[e.category] || 0) + (Number(e.amount) || 0);
    });

    app.openModal(m.project.name, `
      <div class="section-stack">
        <div class="record-item">
          <div class="record-sub">Client: <strong>${esc(m.project.client)}</strong> &bull; ${esc(m.project.location)}</div>
        </div>
        <div class="table-wrap">
          <table>
            <tbody>
              <tr><td>Contract Value</td><td class="num etb"><strong>${store.formatETB(m.contractValue)}</strong></td></tr>
              <tr><td>Client Payments Received</td><td class="num etb"><strong>${store.formatETB(m.paymentsReceived)}</strong></td></tr>
              <tr><td>Remaining Contract Receivable</td><td class="num etb">${store.formatETB(m.remainingContractReceivable)}</td></tr>
              <tr><td>Total Project Expenses</td><td class="num etb" style="color:var(--danger);">${store.formatETB(m.projectExpenses)}</td></tr>
              <tr><td><strong>Estimated Project Profit</strong> (Payments - Expenses)</td><td class="num etb" style="color:${m.estimatedProfit >= 0 ? 'var(--success)' : 'var(--danger)'};"><strong>${store.formatETB(m.estimatedProfit)}</strong></td></tr>
              <tr><td>Personal Contributions (Funding Only)</td><td class="num etb">${store.formatETB(m.personalContributions)}</td></tr>
              <tr><td>Personal Withdrawals</td><td class="num etb">${store.formatETB(m.personalWithdrawals)}</td></tr>
              <tr><td>Net Project Cash Position</td><td class="num etb"><strong>${store.formatETB(m.netProjectFunding)}</strong></td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h3 style="font-size:0.9rem; margin-bottom:8px;">Expenses by Category</h3>
          <div class="table-wrap">
            <table>
              <tbody>
                ${EXPENSE_CATEGORIES.map((c) => `<tr><td>${c}</td><td class="num etb">${store.formatETB(byCat[c])}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="record-actions">
          <button type="button" class="btn btn-sm btn-primary" data-c-action="new-expense" data-project="${projectId}">
            <i data-lucide="minus-circle"></i>
            <span>+ Expense</span>
          </button>
          <button type="button" class="btn btn-sm btn-secondary" data-c-action="new-installment" data-project="${projectId}">
            <i data-lucide="plus-circle"></i>
            <span>+ Installment</span>
          </button>
        </div>
      </div>
    `);

    bindActions(document.getElementById('modal-body'), store, app);
  }

  function openOpeningBalanceModal(store, app, accountId) {
    const acc = store.getState().contractor.accounts.find((a) => a.id === accountId);
    if (!acc) return;

    app.openModal(`Opening Balance — ${acc.name}`, `
      <form id="c-open-bal-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="ob-val">Opening Balance (ETB)</label>
          <input id="ob-val" class="form-control etb" type="text" inputmode="decimal" value="${store.formatNumber(acc.openingBalance)}" required />
          <span class="form-hint">Set your starting real-world bank or cash balance before recording new transactions.</span>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Update Opening Balance</button>
      </form>
    `);

    document.getElementById('c-open-bal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.updateAccountOpeningBalance(accountId, document.getElementById('ob-val').value);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Opening balance updated.');
      app.render();
    });
  }

  function openVoidModal(store, app, collection, id) {
    app.openModal('Void Transaction', `
      <form id="c-void-form" class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>Posted financial records cannot be silently deleted. Voiding reverses its effect on balances and logs a permanent Audit Trail entry.</span>
        </div>
        <div class="form-group">
          <label class="form-label" for="void-reason">Reason for Voiding</label>
          <input id="void-reason" class="form-control" type="text" required placeholder="Enter reason for voiding" />
        </div>
        <button type="submit" class="btn btn-danger btn-block">Confirm Void Entry</button>
      </form>
    `);

    document.getElementById('c-void-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.voidContractorEntry(collection, id, document.getElementById('void-reason').value);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Transaction voided and logged.');
      app.render();
    });
  }

  global.BirrFlexContractor = {
    getNavItems,
    render
  };
})(window);
