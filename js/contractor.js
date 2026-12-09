(function (global) {
  'use strict';

  const EXPENSE_CATEGORIES = ['Workers', 'Materials', 'Transport', 'Equipment', 'Other'];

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

  function render(view, container, app) {
    const store = global.BirrFlexStore;
    if (view === 'projects') {
      renderProjects(container, store, app);
    } else if (view === 'ledger') {
      renderLedger(container, store, app);
    } else if (view === 'accounts') {
      renderAccounts(container, store, app);
    } else {
      renderDashboard(container, store, app);
    }
  }

  function renderActionStrip(store, app) {
    const hasProjects = store.getState().contractor.projects.length > 0;
    return `
      <div class="action-strip">
        <button type="button" class="btn btn-primary" data-c-action="new-expense" ${!hasProjects ? 'disabled title="Create a project first"' : ''}>
          <i data-lucide="minus-circle"></i>
          <span>Log Expense</span>
        </button>
        <button type="button" class="btn btn-secondary" data-c-action="new-installment" ${!hasProjects ? 'disabled title="Create a project first"' : ''}>
          <i data-lucide="plus-circle"></i>
          <span>Installment</span>
        </button>
        <button type="button" class="btn btn-secondary" data-c-action="new-personal">
          <i data-lucide="wallet"></i>
          <span>Personal Flow</span>
        </button>
        <button type="button" class="btn btn-ghost" data-c-action="new-project">
          <i data-lucide="folder-plus"></i>
          <span>New Project</span>
        </button>
      </div>
    `;
  }

  function renderDashboard(container, store, app) {
    const summary = store.getContractorSummary();
    const state = store.getState();
    const userName = state.settings && state.settings.profileName ? state.settings.profileName : '';
    const greetingPrefix = userName ? `Welcome, ${esc(userName)} &bull; ` : '';

    const projectsHtml = state.contractor.projects.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="hard-hat"></i></div>
          <h3>No Civil Engineering Projects Yet</h3>
          <p>Start real books by creating your first construction project, or load sample demo data in Settings to explore.</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-c-action="new-project">
              <i data-lucide="folder-plus"></i>
              <span>Create First Project</span>
            </button>
            <button type="button" class="btn btn-secondary" data-app-action="go-settings">
              <i data-lucide="database"></i>
              <span>Data &amp; Demo Options</span>
            </button>
          </div>
        </div>
      `
      : state.contractor.projects
          .map((p) => {
            const m = store.getProjectMetrics(p.id);
            const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
            const profitClass = m.estimatedProfit >= 0 ? 'positive' : 'negative';
            return `
              <div class="record-item">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">${esc(p.client)} &bull; ${esc(p.location)}</div>
                  </div>
                  <span class="badge ${p.status === 'Active' ? 'badge-accent' : 'badge-neutral'}">${esc(p.status)}</span>
                </div>
                <div class="progress-track" aria-label="Payment collection progress">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div class="record-footer">
                  <span class="etb">Contract: <strong>${store.formatETB(m.contractValue)}</strong></span>
                  <span class="etb">Received: <strong>${store.formatETB(m.paymentsReceived)}</strong> (${pct}%)</span>
                </div>
                <div class="record-footer">
                  <span class="etb">Expenses: <strong>${store.formatETB(m.projectExpenses)}</strong></span>
                  <span class="etb record-amount ${profitClass}">Est. Profit: ${store.formatETB(m.estimatedProfit)}</span>
                </div>
                <div class="record-actions">
                  <button type="button" class="btn btn-sm btn-secondary" data-c-action="view-project" data-id="${p.id}">
                    <i data-lucide="bar-chart-3"></i>
                    <span>Financial Breakdown</span>
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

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
            <h1 class="page-title">Contractor Dashboard</h1>
            <p class="page-subtitle">${greetingPrefix}Civil Engineering Cash Position vs. Project Profitability</p>
          </div>
        </div>
        ${renderActionStrip(store, app)}
      </div>

      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <div class="kpi-top">
            <span class="kpi-label">Total Cash Position</span>
            <span class="kpi-icon"><i data-lucide="landmark"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalCashPosition)}</div>
          <div class="kpi-meta">Combined CBE, Awash &amp; Cash on Hand</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Estimated Project Profit</span>
            <span class="kpi-icon"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.estimatedProjectProfit)}</div>
          <div class="kpi-meta">Client Payments minus Project Expenses</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Client Payments Received</span>
            <span class="kpi-icon"><i data-lucide="arrow-down-left"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalPaymentsReceived)}</div>
          <div class="kpi-meta etb">Contract: ${store.formatETB(summary.totalContractValue)} &bull; Outstanding: ${store.formatETB(summary.outstandingClientBalances)}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Project Expenses</span>
            <span class="kpi-icon"><i data-lucide="hammer"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalProjectExpenses)}</div>
          <div class="kpi-meta etb">This EC Month: ${store.formatETB(summary.monthlyProjectExpenses)}</div>
        </div>
      </div>

      <div class="callout callout-accent" style="margin-bottom:16px;">
        <i data-lucide="shield-check"></i>
        <div>
          <strong>Strict Financial Separation Active:</strong> Owner personal contributions (${store.formatETB(summary.totalPersonalContributions)}) boost cash position only and are never counted as project profit. Personal withdrawals (${store.formatETB(summary.totalPersonalWithdrawals)}) are excluded from project expenses.
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="building-2"></i> Active Projects</h2>
            <button type="button" class="btn btn-sm btn-ghost" data-nav-view="projects">View All</button>
          </div>
          <div class="record-list">${projectsHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="wallet"></i> Cash Accounts</h2>
          </div>
          <div class="record-list">${accountsHtml}</div>
        </section>
      </div>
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
          .map((p) => {
            const m = store.getProjectMetrics(p.id);
            const pct = m.contractValue > 0 ? Math.min(100, Math.round((m.paymentsReceived / m.contractValue) * 100)) : 0;
            return `
              <div class="record-item">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">Client: ${esc(p.client)} &bull; ${esc(p.location)} &bull; Started ${fmtDate(p.startDate)}</div>
                  </div>
                  <span class="badge ${p.status === 'Active' ? 'badge-accent' : 'badge-neutral'}">${esc(p.status)}</span>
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
            <p class="page-subtitle">Contract value vs. collected installments &amp; site costs</p>
          </div>
          <button type="button" class="btn btn-primary" data-c-action="new-project">
            <i data-lucide="folder-plus"></i>
            <span>New Project</span>
          </button>
        </div>
      </div>
      <div class="record-list">${listHtml}</div>
    `;

    bindActions(container, store, app);
  }

  let ledgerFilterType = 'all';
  let ledgerFilterProject = 'all';

  function renderLedger(container, store, app) {
    const state = store.getState();
    const projects = state.contractor.projects;
    const accounts = state.contractor.accounts;

    const projectName = (id) => {
      const p = projects.find((x) => x.id === id);
      return p ? p.name : 'General / Unassigned';
    };
    const accountName = (id) => {
      const a = accounts.find((x) => x.id === id);
      return a ? a.name : 'Account';
    };

    const entries = [];
    state.contractor.installments.forEach((i) => {
      entries.push({
        collection: 'installments',
        kind: 'installment',
        id: i.id,
        date: i.date,
        projectId: i.projectId,
        title: `Client Installment — ${projectName(i.projectId)}`,
        sub: `${accountName(i.accountId)}${i.reference ? ' • Ref: ' + i.reference : ''}${i.note ? ' • ' + i.note : ''}`,
        amount: i.amount,
        sign: '+',
        badge: 'Client Receipt',
        badgeClass: 'badge-success',
        status: i.status,
        voidReason: i.voidReason
      });
    });

    state.contractor.expenses.forEach((e) => {
      entries.push({
        collection: 'expenses',
        kind: 'expense',
        id: e.id,
        date: e.date,
        projectId: e.projectId,
        title: `${e.category} — ${projectName(e.projectId)}`,
        sub: `${accountName(e.accountId)}${e.description ? ' • ' + e.description : ''}`,
        amount: e.amount,
        sign: '-',
        badge: e.category,
        badgeClass: 'badge-neutral',
        status: e.status,
        voidReason: e.voidReason
      });
    });

    state.contractor.personalFlows.forEach((pf) => {
      const isIn = pf.type === 'contribution';
      entries.push({
        collection: 'personalFlows',
        kind: 'personal',
        id: pf.id,
        date: pf.date,
        projectId: pf.projectId,
        title: `${isIn ? 'Personal Contribution' : 'Personal Withdrawal'}${pf.projectId ? ' — ' + projectName(pf.projectId) : ''}`,
        sub: `${accountName(pf.accountId)}${pf.note ? ' • ' + pf.note : ''}`,
        amount: pf.amount,
        sign: isIn ? '+' : '-',
        badge: isIn ? 'Personal In' : 'Personal Draw',
        badgeClass: 'badge-info',
        status: pf.status,
        voidReason: pf.voidReason
      });
    });

    entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const filtered = entries.filter((e) => {
      if (ledgerFilterType !== 'all' && e.kind !== ledgerFilterType) return false;
      if (ledgerFilterProject !== 'all' && e.projectId !== ledgerFilterProject) return false;
      return true;
    });

    const listHtml = filtered.length === 0
      ? `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="receipt"></i></div>
          <h3>No Transactions Found</h3>
          <p>Record an expense, client installment, or personal flow to see your ledger history.</p>
        </div>
      `
      : filtered
          .map((e) => {
            const isVoid = e.status === 'void';
            return `
              <div class="record-item ${isVoid ? 'is-void' : ''}">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(e.title)}</div>
                    <div class="record-sub">${fmtDate(e.date)} &bull; ${esc(e.sub)}</div>
                    ${isVoid ? `<div class="record-sub" style="color:var(--danger);">VOIDED: ${esc(e.voidReason)}</div>` : ''}
                  </div>
                  <div class="record-amount etb ${e.sign === '+' ? 'positive' : 'negative'}">
                    ${e.sign}${store.formatETB(e.amount)}
                  </div>
                </div>
                <div class="record-footer">
                  <div class="record-actions">
                    <span class="badge ${e.badgeClass}">${esc(e.badge)}</span>
                    ${isVoid ? '<span class="badge badge-danger">VOID</span>' : ''}
                  </div>
                  ${
                    !isVoid
                      ? `<button type="button" class="btn btn-sm btn-danger" data-c-action="void-entry" data-collection="${e.collection}" data-id="${e.id}">
                          <i data-lucide="ban"></i>
                          <span>Void</span>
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
            <h1 class="page-title">Contractor Ledger</h1>
            <p class="page-subtitle">All installments, project expenses, and personal flows (void-protected)</p>
          </div>
        </div>
        ${renderActionStrip(store, app)}
      </div>

      <div class="filter-bar">
        <select id="c-filter-type" class="form-control" aria-label="Filter by entry type">
          <option value="all" ${ledgerFilterType === 'all' ? 'selected' : ''}>All Entry Types</option>
          <option value="installment" ${ledgerFilterType === 'installment' ? 'selected' : ''}>Client Installments</option>
          <option value="expense" ${ledgerFilterType === 'expense' ? 'selected' : ''}>Project Expenses</option>
          <option value="personal" ${ledgerFilterType === 'personal' ? 'selected' : ''}>Personal Flows</option>
        </select>
        <select id="c-filter-project" class="form-control" aria-label="Filter by project">
          <option value="all">All Projects</option>
          ${projects.map((p) => `<option value="${p.id}" ${ledgerFilterProject === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
      </div>

      <div class="record-list">${listHtml}</div>
    `;

    container.querySelector('#c-filter-type').addEventListener('change', (ev) => {
      ledgerFilterType = ev.target.value;
      renderLedger(container, store, app);
      app.refreshIcons();
    });
    container.querySelector('#c-filter-project').addEventListener('change', (ev) => {
      ledgerFilterProject = ev.target.value;
      renderLedger(container, store, app);
      app.refreshIcons();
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
        else if (action === 'new-installment') openInstallmentModal(store, app, preProject);
        else if (action === 'new-expense') openExpenseModal(store, app, preProject);
        else if (action === 'new-personal') openPersonalFlowModal(store, app, preProject);
        else if (action === 'view-project') openProjectBreakdownModal(store, app, id);
        else if (action === 'edit-opening') openOpeningBalanceModal(store, app, id);
        else if (action === 'void-entry') openVoidModal(store, app, btn.dataset.collection, id);
      });
    });
  }

  // =========================================================================
  // Modals
  // =========================================================================
  function openNewProjectModal(store, app) {
    app.openModal('New Construction Project', `
      <form id="c-project-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="p-name">Project Name</label>
          <input id="p-name" class="form-control" type="text" required placeholder="e.g., Bole Commercial Annex G+2" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="p-client">Client Name</label>
            <input id="p-client" class="form-control" type="text" required placeholder="e.g., Selamawit Trading PLC" />
          </div>
          <div class="form-group">
            <label class="form-label" for="p-location">Site Location</label>
            <input id="p-location" class="form-control" type="text" placeholder="e.g., Addis Ababa" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="p-contract">Contract Value (ETB)</label>
          <input id="p-contract" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">Start Date (Ethiopian Calendar)</label>
          <div id="p-date-picker"></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Create Project</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('p-date-picker'), 'p-date', store.todayISO());

    document.getElementById('c-project-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.addProject({
        name: document.getElementById('p-name').value,
        client: document.getElementById('p-client').value,
        location: document.getElementById('p-location').value,
        contractValue: document.getElementById('p-contract').value,
        startDate: document.getElementById('p-date').value
      });
      app.closeModal();
      app.toast('Project created.');
      app.render();
    });
  }

  function openInstallmentModal(store, app, preProjectId) {
    const state = store.getState();
    if (state.contractor.projects.length === 0) {
      app.toast('Create a project first.', true);
      return;
    }

    app.openModal('Record Client Installment', `
      <form id="c-inst-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="i-project">Project</label>
          <select id="i-project" class="form-control" required>
            ${state.contractor.projects.map((p) => `<option value="${p.id}" ${p.id === preProjectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="i-amount">Amount Received (ETB)</label>
            <input id="i-amount" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
          </div>
          <div class="form-group">
            <label class="form-label" for="i-account">Deposit Account</label>
            <select id="i-account" class="form-control" required>
              ${state.contractor.accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Receipt Date (Ethiopian Calendar)</label>
          <div id="i-date-picker"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="i-ref">Bank / Receipt Ref</label>
          <input id="i-ref" class="form-control" type="text" placeholder="e.g., CBE-FT-91455" />
        </div>
        <div class="form-group">
          <label class="form-label" for="i-note">Milestone / Note</label>
          <input id="i-note" class="form-control" type="text" placeholder="e.g., 2nd stage slab milestone" />
        </div>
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

    app.openModal('Log Project Expense', `
      <form id="c-exp-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="e-project">Project</label>
          <select id="e-project" class="form-control" required>
            ${state.contractor.projects.map((p) => `<option value="${p.id}" ${p.id === preProjectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="e-cat">Expense Category</label>
            <select id="e-cat" class="form-control" required>
              ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="e-account">Paid From Account</label>
            <select id="e-account" class="form-control" required>
              ${state.contractor.accounts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="e-amount">Amount (ETB)</label>
          <input id="e-amount" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">Date (Ethiopian Calendar)</label>
          <div id="e-date-picker"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="e-desc">Description</label>
          <input id="e-desc" class="form-control" type="text" required placeholder="e.g., 200 bags Dangote cement + rebar" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Project Expense</button>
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
        description: document.getElementById('e-desc').value
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Project expense logged.');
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
          <input id="pf-note" class="form-control" type="text" required placeholder="e.g., Personal savings bridge for payroll" />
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
      </div>
    `);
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
          <input id="void-reason" class="form-control" type="text" required placeholder="e.g., Duplicate entry or wrong bank account" />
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
