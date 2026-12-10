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

  function t(key, vars) {
    return global.BirrFlexI18n ? global.BirrFlexI18n.t(key, vars) : key;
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
      { id: 'dashboard', label: t('nav_dashboard'), icon: 'layout-dashboard' },
      { id: 'projects', label: t('nav_projects'), icon: 'building-2' },
      { id: 'ledger', label: t('nav_payments_expenses'), icon: 'receipt' },
      { id: 'accounts', label: t('nav_accounts_reports'), icon: 'landmark' }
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
          <h3>${t('no_active_projects_title')}</h3>
          <p>${t('no_active_projects_desc')}</p>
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
                    <div class="record-sub">${t('pct_collected', { pct })}</div>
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

    const countText = activeProjects.length === 1
      ? t('active_projects_count_one', { n: activeProjects.length })
      : t('active_projects_count_many', { n: activeProjects.length });

    container.innerHTML = `
      <div class="page-header">
        <div class="dash-greeting-card">
          <h1 class="page-title">${userName ? t('welcome_back_name', { name: esc(userName) }) : t('welcome_back')}</h1>
          <div class="dash-greeting-meta">
            <span class="badge badge-accent">${esc(todayEC)}</span>
            <span class="page-subtitle">${countText}</span>
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <div class="kpi-top">
            <span class="kpi-label">${t('kpi_available_cash')}</span>
            <span class="kpi-icon"><i data-lucide="landmark"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalCashPosition)}</div>
          <div class="kpi-meta">${t('kpi_available_cash_sub')}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${t('kpi_contract_vs_received')}</span>
            <span class="kpi-icon"><i data-lucide="arrow-down-left"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalPaymentsReceived)}</div>
          <div class="progress-track" aria-label="Overall contract collection">
            <div class="progress-fill" style="width:${overallPct}%"></div>
          </div>
          <div class="kpi-meta etb">${t('kpi_of_total', { total: store.formatETB(summary.totalContractValue), pct: overallPct })}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${t('kpi_pending_client_balance')}</span>
            <span class="kpi-icon"><i data-lucide="clock"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.outstandingClientBalances)}</div>
          <div class="kpi-meta">${t('kpi_remaining_receivable')}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${t('kpi_expenses_net_profit')}</span>
            <span class="kpi-icon"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="kpi-value etb" style="color:${summary.estimatedProjectProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">${store.formatETB(summary.estimatedProjectProfit)}</div>
          <div class="kpi-meta etb">${t('kpi_project_expenses_prefix')} ${store.formatETB(summary.totalProjectExpenses)}</div>
        </div>
      </div>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="building-2"></i> ${t('active_projects')}</h2>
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
        (acc) => {
          const displayName = acc.id === 'acc_cash' ? t('acc_cash_on_hand') : acc.name;
          const displayType = acc.type === 'Cash' ? t('acc_cash_type') : t('acc_bank_type');
          return `
        <div class="record-item">
          <div class="record-main">
            <div class="record-info">
              <div class="record-title">${esc(displayName)}</div>
              <div class="record-sub">${esc(displayType)} &bull; ${t('opening_lbl')} <span class="etb">${store.formatETB(acc.openingBalance)}</span></div>
            </div>
            <div class="record-amount etb ${acc.balance >= 0 ? 'positive' : 'negative'}">${store.formatETB(acc.balance)}</div>
          </div>
          <div class="record-footer">
            <span>${t('live_cash_balance')}</span>
            <button type="button" class="btn btn-sm btn-ghost" data-c-action="edit-opening" data-id="${acc.id}">
              <i data-lucide="sliders-horizontal"></i>
              <span>${t('set_opening_btn')}</span>
            </button>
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
            <h1 class="page-title">${t('accounts_reports_title')}</h1>
            <p class="page-subtitle">${t('accounts_reports_sub', { total: `<strong class="etb">${store.formatETB(summary.totalCashPosition)}</strong>` })}</p>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="landmark"></i> ${t('cash_accounts_title')}</h2>
          </div>
          <div class="record-list">${accountsHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="file-spreadsheet"></i> ${t('project_reports_title')}</h2>
          </div>
          <div class="form-stack">
            <p class="record-sub">${t('project_reports_desc')}</p>
            <div class="action-strip">
              <button type="button" class="btn btn-primary btn-sm" data-c-csv="project_expenses">
                <i data-lucide="download"></i>
                <span>${t('csv_project_expenses')}</span>
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-c-csv="client_installments">
                <i data-lucide="download"></i>
                <span>${t('csv_client_installments')}</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="c-print-btn">
                <i data-lucide="printer"></i>
                <span>${t('print_summary')}</span>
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
          <h3>${t('no_active_projects_title')}</h3>
          <p>${t('projects_sub')}</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-c-action="new-project">
              <i data-lucide="folder-plus"></i>
              <span>${t('new_project_btn')}</span>
            </button>
          </div>
        </div>
      `
      : projects
          .map((p, idx) => {
            const m = store.getProjectMetrics(p.id);
            const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
            const colorKey = getProjectColorKey(p, idx);
            const statusText = p.status === 'Completed' ? t('status_completed') : t('status_active');
            return `
              <div class="record-item project-card project-card-clickable project-accent-${colorKey}" data-open-project="${p.id}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">${t('client_lbl')} ${esc(p.client)} &bull; ${esc(p.location)} &bull; ${t('started_lbl')} ${fmtDate(p.startDate)}</div>
                  </div>
                  <div class="project-card-header-right">
                    <span class="badge project-status-pill">${esc(statusText)}</span>
                    <button type="button" class="kebab-btn" data-kebab-toggle="${p.id}" aria-label="Project options" title="Project options">
                      <i data-lucide="more-vertical"></i>
                    </button>
                    <div class="kebab-menu hidden" id="kebab-menu-${p.id}">
                      <button type="button" class="kebab-item" data-c-action="edit-project" data-id="${p.id}">
                        <i data-lucide="pencil"></i>
                        <span>${t('edit_project')}</span>
                      </button>
                      <button type="button" class="kebab-item" data-c-action="toggle-project-status" data-id="${p.id}">
                        <i data-lucide="check-circle-2"></i>
                        <span>${p.status === 'Completed' ? t('reopen_project') : t('mark_completed')}</span>
                      </button>
                      <button type="button" class="kebab-item danger" data-c-action="delete-project" data-id="${p.id}">
                        <i data-lucide="trash-2"></i>
                        <span>${t('delete_project')}</span>
                      </button>
                    </div>
                  </div>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div class="record-footer">
                  <span class="etb">${t('contract_lbl')} <strong>${store.formatETB(m.contractValue)}</strong></span>
                  <span class="etb">${t('receivable_lbl')} <strong>${store.formatETB(m.remainingContractReceivable)}</strong></span>
                </div>
                <div class="record-footer">
                  <span class="etb">${t('received_lbl')} <strong>${store.formatETB(m.paymentsReceived)}</strong></span>
                  <span class="etb">${t('expenses_lbl')} <strong>${store.formatETB(m.projectExpenses)}</strong></span>
                  <span class="etb record-amount ${m.estimatedProfit >= 0 ? 'positive' : 'negative'}">${t('profit_lbl')} ${store.formatETB(m.estimatedProfit)}</span>
                </div>
                <div class="record-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-c-action="view-project" data-id="${p.id}">
                    <i data-lucide="bar-chart-3"></i>
                    <span>${t('btn_breakdown')}</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-c-action="new-expense" data-project="${p.id}">
                    <i data-lucide="minus-circle"></i>
                    <span>${t('btn_plus_expense')}</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-c-action="new-installment" data-project="${p.id}">
                    <i data-lucide="plus-circle"></i>
                    <span>${t('btn_plus_installment')}</span>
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
            <h1 class="page-title">${t('projects_title')}</h1>
            <p class="page-subtitle">${t('projects_sub')}</p>
          </div>
          <button type="button" class="btn btn-primary" data-c-action="new-project">
            <i data-lucide="folder-plus"></i>
            <span>${t('new_project_btn')}</span>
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
          <h3>${t('no_project_tx_title')}</h3>
          <p>${t('no_project_tx_desc', { name: esc(p.name) })}</p>
        </div>
      `
      : filtered
          .map((e) => {
            const isVoid = e.status === 'void';
            return `
              <div class="record-item ${isVoid ? 'is-void' : ''}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(e.personName)}</div>
                    <div class="record-sub">${fmtDate(e.date)} &bull; ${esc(e.sub)}</div>
                    ${isVoid ? `<div class="record-sub" style="color:var(--danger);">VOIDED: ${esc(e.voidReason)}</div>` : ''}
                  </div>
                  <div class="record-amount etb ${e.sign === '+' ? 'positive' : 'negative'}">
                    ${e.sign}${store.formatETB(e.amount)}
                  </div>
                </div>
                <div class="record-footer">
                  <div class="record-actions">
                    <span class="badge ${e.kind === 'installment' ? 'badge-success' : 'badge-neutral'}">${e.kind === 'installment' ? t('badge_installment') : t('badge_expense')}</span>
                    ${isVoid ? '<span class="badge badge-danger">VOID</span>' : ''}
                  </div>
                  ${
                    !isVoid
                      ? `<button type="button" class="btn btn-sm btn-danger" data-c-action="void-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <i data-lucide="ban"></i>
                          <span>${t('void_btn')}</span>
                        </button>`
                      : ''
                  }
                </div>
              </div>
            `;
          })
          .join('');

    const statusText = p.status === 'Completed' ? t('status_completed') : t('status_active');
    container.innerHTML = `
      <div class="page-header">
        <div class="project-detail-top">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-back-projects">
            <i data-lucide="arrow-left"></i>
            <span>${t('back_to_projects')}</span>
          </button>
          <div class="project-card-header-right">
            <span class="badge project-status-pill project-accent-${colorKey}">${esc(statusText)}</span>
            <button type="button" class="kebab-btn" data-kebab-toggle="${p.id}" aria-label="Project options" title="Project options">
              <i data-lucide="more-vertical"></i>
            </button>
            <div class="kebab-menu hidden" id="kebab-menu-${p.id}">
              <button type="button" class="kebab-item" data-c-action="edit-project" data-id="${p.id}">
                <i data-lucide="pencil"></i>
                <span>${t('edit_project')}</span>
              </button>
              <button type="button" class="kebab-item" data-c-action="toggle-project-status" data-id="${p.id}">
                <i data-lucide="check-circle-2"></i>
                <span>${p.status === 'Completed' ? t('reopen_project') : t('mark_completed')}</span>
              </button>
              <button type="button" class="kebab-item danger" data-c-action="delete-project" data-id="${p.id}">
                <i data-lucide="trash-2"></i>
                <span>${t('delete_project')}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="record-item project-card project-accent-${colorKey}">
          <div class="record-info">
            <h1 class="page-title" style="color:var(--proj-accent);">${esc(p.name)}</h1>
            <p class="page-subtitle">${t('client_lbl')} ${esc(p.client)}${p.location ? ' &bull; ' + esc(p.location) : ''}</p>
          </div>
          <div class="action-strip" style="margin-top:6px;">
            <button type="button" class="btn btn-primary" data-c-action="new-expense" data-project="${p.id}">
              <i data-lucide="minus-circle"></i>
              <span>${t('btn_plus_expense')}</span>
            </button>
            <button type="button" class="btn btn-secondary" data-c-action="new-installment" data-project="${p.id}">
              <i data-lucide="plus-circle"></i>
              <span>${t('btn_plus_installment')}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="filter-pills" role="tablist" aria-label="Filter project transactions">
        <button type="button" class="filter-pill ${detailFilterType === 'all' ? 'active' : ''}" data-detail-pill="all">${t('filter_all')}</button>
        <button type="button" class="filter-pill ${detailFilterType === 'expense' ? 'active' : ''}" data-detail-pill="expense">${t('filter_expenses')}</button>
        <button type="button" class="filter-pill ${detailFilterType === 'installment' ? 'active' : ''}" data-detail-pill="installment">${t('filter_installments')}</button>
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
          <h3>${t('no_tx_title')}</h3>
          <p>${t('no_tx_desc')}</p>
        </div>
      `
      : filtered
          .map((e) => {
            const isVoid = e.status === 'void';
            return `
              <div class="record-item ${isVoid ? 'is-void' : ''}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(e.personName)}</div>
                    <div class="record-sub">${fmtDate(e.date)} &bull; ${esc(e.sub)}</div>
                    ${isVoid ? `<div class="record-sub" style="color:var(--danger);">VOIDED: ${esc(e.voidReason)}</div>` : ''}
                  </div>
                  <div class="record-amount etb ${e.sign === '+' ? 'positive' : 'negative'}">
                    ${e.sign}${store.formatETB(e.amount)}
                  </div>
                </div>
                <div class="record-footer">
                  <div class="record-actions">
                    <span class="badge badge-neutral">${esc(e.projectName)}</span>
                    ${isVoid ? '<span class="badge badge-danger">VOID</span>' : ''}
                  </div>
                  ${
                    !isVoid
                      ? `<button type="button" class="btn btn-sm btn-danger" data-c-action="void-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <i data-lucide="ban"></i>
                          <span>${t('void_btn')}</span>
                        </button>`
                      : ''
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
            <h1 class="page-title">${t('payments_expenses_title')}</h1>
            <p class="page-subtitle">${t('payments_expenses_sub')}</p>
          </div>
        </div>
      </div>

      <div class="filter-pills" role="tablist" aria-label="Filter transactions">
        <button type="button" class="filter-pill ${ledgerFilterType === 'all' ? 'active' : ''}" data-ledger-pill="all">${t('filter_all')}</button>
        <button type="button" class="filter-pill ${ledgerFilterType === 'expense' ? 'active' : ''}" data-ledger-pill="expense">${t('filter_expenses')}</button>
        <button type="button" class="filter-pill ${ledgerFilterType === 'installment' ? 'active' : ''}" data-ledger-pill="installment">${t('filter_installments')}</button>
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
        else if (action === 'void-entry') openVoidModal(store, app, btn.dataset.collection, id);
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

    app.openModal(t('new_project_modal'), `
      <form id="c-project-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="p-name">${t('project_name_label')}</label>
          <input id="p-name" class="form-control" type="text" required placeholder="${t('project_name_ph')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="p-client">${t('client_name_label')}</label>
            <input id="p-client" class="form-control" type="text" required placeholder="${t('client_name_ph')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="p-location">${t('site_location_label')}</label>
            <input id="p-location" class="form-control" type="text" placeholder="${t('site_location_ph')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="p-contract">${t('contract_value_label')}</label>
          <input id="p-contract" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">${t('card_accent_color')}</label>
          <div class="color-dot-picker" role="radiogroup" aria-label="Project Card Accent Color">
            ${PROJECT_COLORS.map(
              (c) => `<button type="button" class="color-dot-btn project-accent-${c.key} ${c.key === defaultColor ? 'selected' : ''}" data-color-key="${c.key}" title="${c.label}" aria-label="${c.label}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">${t('start_date_ec')}</label>
          <div id="p-date-picker"></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${t('create_project_btn')}</button>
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

    app.openModal(t('edit_project_modal'), `
      <form id="c-edit-project-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="ep-name">${t('project_name_label')}</label>
          <input id="ep-name" class="form-control" type="text" value="${esc(p.name)}" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ep-client">${t('client_name_label')}</label>
            <input id="ep-client" class="form-control" type="text" value="${esc(p.client)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ep-location">${t('site_location_label')}</label>
            <input id="ep-location" class="form-control" type="text" value="${esc(p.location)}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ep-contract">${t('contract_value_label')}</label>
            <input id="ep-contract" class="form-control etb" type="text" inputmode="decimal" value="${store.formatNumber(p.contractValue)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ep-status">${t('status_label')}</label>
            <select id="ep-status" class="form-control">
              <option value="Active" ${p.status === 'Active' ? 'selected' : ''}>${t('status_active')}</option>
              <option value="Completed" ${p.status === 'Completed' ? 'selected' : ''}>${t('status_completed')}</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">${t('card_accent_color')}</label>
          <div class="color-dot-picker" role="radiogroup" aria-label="Project Card Accent Color">
            ${PROJECT_COLORS.map(
              (c) => `<button type="button" class="color-dot-btn project-accent-${c.key} ${c.key === selectedColor ? 'selected' : ''}" data-color-key="${c.key}" title="${c.label}" aria-label="${c.label}"></button>`
            ).join('')}
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${t('save_changes_btn')}</button>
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

    app.openModal(t('delete_project_modal'), `
      <div class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>${t('delete_project_confirm', { name: `<strong>${esc(p.name)}</strong>` })}</span>
        </div>
        <button type="button" class="btn btn-danger btn-block" id="confirm-delete-project">${t('yes_delete_project')}</button>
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

    app.openModal(`${t('btn_plus_installment')} — ${project.name}`, `
      <form id="c-inst-form" class="form-stack">
        <input type="hidden" id="i-project" value="${project.id}" />
        <div class="callout callout-accent">
          <i data-lucide="user"></i>
          <div>${t('client_lbl')} <strong>${esc(project.client)}</strong> &bull; ${esc(todayEC)}</div>
        </div>
        <div class="form-group">
          <label class="form-label" for="i-amount">${t('amount_received_etb_label')}</label>
          <input id="i-amount" class="form-control etb etb-hero-input" type="text" inputmode="decimal" required placeholder="0.00" autofocus />
        </div>
        <details class="optional-details">
          <summary>${t('optional_acc_date_ref')}</summary>
          <div class="form-stack" style="margin-top:10px;">
            <div class="form-group">
              <label class="form-label" for="i-account">${t('deposit_account')}</label>
              <select id="i-account" class="form-control">
                ${state.contractor.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAccount.id ? 'selected' : ''}>${esc(a.id === 'acc_cash' ? t('acc_cash_on_hand') : a.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">${t('receipt_date_ec_label')}</label>
              <div id="i-date-picker"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="i-ref">${t('bank_ref_label')}</label>
              <input id="i-ref" class="form-control" type="text" placeholder="${t('bank_ref_ph')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="i-note">${t('milestone_note_label')}</label>
              <input id="i-note" class="form-control" type="text" placeholder="${t('milestone_note_ph')}" />
            </div>
          </div>
        </details>
        <button type="submit" class="btn btn-primary btn-block">${t('save_installment_btn')}</button>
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

    app.openModal(`${t('btn_plus_expense')} — ${project.name}`, `
      <form id="c-exp-form" class="form-stack">
        <input type="hidden" id="e-project" value="${project.id}" />
        <div class="record-sub">${esc(todayEC)} &bull; ${t('default_account_lbl')} ${esc(defaultAccount.id === 'acc_cash' ? t('acc_cash_on_hand') : defaultAccount.name)}</div>
        <div class="form-group">
          <label class="form-label" for="e-payee">${t('paid_to_label')}</label>
          <input id="e-payee" class="form-control" type="text" list="e-payee-list" required placeholder="${t('paid_to_ph')}" autocomplete="off" autofocus />
          <datalist id="e-payee-list">
            ${payees.map((name) => `<option value="${esc(name)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="form-group">
          <label class="form-label" for="e-amount">${t('amount_etb_label')}</label>
          <input id="e-amount" class="form-control etb etb-hero-input" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <details class="optional-details">
          <summary>${t('optional_cat_acc_date')}</summary>
          <div class="form-stack" style="margin-top:10px;">
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="e-cat">${t('expense_category_label')}</label>
                <select id="e-cat" class="form-control">
                  ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="e-account">${t('paid_from_account')}</label>
                <select id="e-account" class="form-control">
                  ${state.contractor.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAccount.id ? 'selected' : ''}>${esc(a.id === 'acc_cash' ? t('acc_cash_on_hand') : a.name)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">${t('date_ec_label')}</label>
              <div id="e-date-picker"></div>
            </div>
          </div>
        </details>
        <button type="submit" class="btn btn-primary btn-block">${t('save_expense_btn')}</button>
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

    const accLabel = acc.id === 'acc_cash' ? t('acc_cash_on_hand') : acc.name;
    app.openModal(t('opening_balance_title', { name: accLabel }), `
      <form id="c-open-bal-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="ob-val">${t('opening_balance_etb')}</label>
          <input id="ob-val" class="form-control etb" type="text" inputmode="decimal" value="${store.formatNumber(acc.openingBalance)}" required />
          <span class="form-hint">${t('opening_balance_hint')}</span>
        </div>
        <button type="submit" class="btn btn-primary btn-block">${t('update_opening_btn')}</button>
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
    app.openModal(t('void_tx_title'), `
      <form id="c-void-form" class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>${t('void_tx_warn')}</span>
        </div>
        <div class="form-group">
          <label class="form-label" for="void-reason">${t('void_reason_label')}</label>
          <input id="void-reason" class="form-control" type="text" required placeholder="${t('void_reason_ph')}" />
        </div>
        <button type="submit" class="btn btn-danger btn-block">${t('confirm_void_btn')}</button>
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
