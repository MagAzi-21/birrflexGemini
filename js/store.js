(function (global) {
  'use strict';

  const STORAGE_KEY = 'birrflex_state_v1';
  const SECURITY_KEY = 'birrflex_security';
  const WORKSPACE_KEY = 'birrflex_workspace';

  function hashPattern(seq) {
    const str = 'bf_pat_' + String(seq || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'p_' + (h >>> 0).toString(36) + '_' + str.length;
  }

  function getSecurity() {
    try {
      const raw = localStorage.getItem(SECURITY_KEY);
      if (!raw) return { enabled: false, hash: '' };
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed && parsed.enabled && parsed.hash),
        hash: (parsed && parsed.hash) || ''
      };
    } catch (e) {
      return { enabled: false, hash: '' };
    }
  }

  function setPatternLock(seq) {
    const sec = { enabled: true, hash: hashPattern(seq) };
    localStorage.setItem(SECURITY_KEY, JSON.stringify(sec));
    if (state && state.settings) {
      state.settings.biometricEnabled = true;
      save();
    }
    return sec;
  }

  function verifyPatternLock(seq) {
    const sec = getSecurity();
    if (!sec.enabled || !sec.hash) return true;
    return hashPattern(seq) === sec.hash;
  }

  function disablePatternLock() {
    localStorage.setItem(SECURITY_KEY, JSON.stringify({ enabled: false, hash: '' }));
    if (state && state.settings) {
      state.settings.biometricEnabled = false;
      save();
    }
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseAmount(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const cleaned = String(val === null || val === undefined ? '' : val).replace(/,/g, '').trim();
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }

  function formatETB(amount) {
    const num = Number(amount) || 0;
    return (
      num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + ' ETB'
    );
  }

  function formatNumber(amount) {
    const num = Number(amount) || 0;
    return num.toLocaleString('en-US');
  }

  function createEmptyState(preserveSettings) {
    const prevSettings = preserveSettings || {};
    return {
      schemaVersion: 1,
      currency: 'ETB',
      settings: {
        theme: prevSettings.theme || 'light',
        activeWorkspace: prevSettings.activeWorkspace || 'contractor',
        lockedWorkspace: prevSettings.lockedWorkspace || null,
        dateStyle: prevSettings.dateStyle || 'en',
        profileName: prevSettings.profileName || '',
        biometricEnabled: Boolean(prevSettings.biometricEnabled),
        biometricCredId: prevSettings.biometricCredId || '',
        pinFallback: prevSettings.pinFallback || '',
        mode: 'empty'
      },
      contractor: {
        accounts: [
          { id: 'acc_cbe', name: 'CBE', type: 'Bank', openingBalance: 0 },
          { id: 'acc_abyssinia', name: 'Abyssinia Bank', type: 'Bank', openingBalance: 0 },
          { id: 'acc_dashen', name: 'Dashen Bank', type: 'Bank', openingBalance: 0 },
          { id: 'acc_cash', name: 'Cash on Hand', type: 'Cash', openingBalance: 0 }
        ],
        projects: [],
        installments: [],
        expenses: [],
        personalFlows: []
      },
      distributor: {
        products: [],
        purchaseOrders: [],
        goodsReceipts: [],
        customerOrders: [],
        customerPayments: []
      },
      auditTrail: []
    };
  }

  let state = loadFromStorage();

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createEmptyState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.contractor || !parsed.distributor) {
        return createEmptyState();
      }
      const savedWs = localStorage.getItem(WORKSPACE_KEY);
      if (savedWs === 'contractor' || savedWs === 'distributor') {
        parsed.settings = parsed.settings || {};
        parsed.settings.activeWorkspace = savedWs;
      }
      // Cleanly migrate default financial accounts without wiping existing balances
      if (Array.isArray(parsed.contractor.accounts)) {
        const accs = parsed.contractor.accounts;
        const cbe = accs.find((a) => a.id === 'acc_cbe');
        if (cbe && cbe.name === 'CBE Business') cbe.name = 'CBE';

        const awashIdx = accs.findIndex((a) => a.id === 'acc_awash');
        if (awashIdx !== -1) {
          const awash = accs[awashIdx];
          const awashUsed =
            Number(awash.openingBalance) !== 0 ||
            (parsed.contractor.installments || []).some((i) => i.accountId === 'acc_awash') ||
            (parsed.contractor.expenses || []).some((e) => e.accountId === 'acc_awash') ||
            (parsed.contractor.personalFlows || []).some((pf) => pf.accountId === 'acc_awash');
          if (!awashUsed) {
            accs.splice(awashIdx, 1);
          }
        }
        if (!accs.some((a) => a.id === 'acc_abyssinia')) {
          accs.splice(1, 0, { id: 'acc_abyssinia', name: 'Abyssinia Bank', type: 'Bank', openingBalance: 0 });
        }
        if (!accs.some((a) => a.id === 'acc_dashen')) {
          accs.splice(2, 0, { id: 'acc_dashen', name: 'Dashen Bank', type: 'Bank', openingBalance: 0 });
        }
        if (!accs.some((a) => a.id === 'acc_cash')) {
          accs.push({ id: 'acc_cash', name: 'Cash on Hand', type: 'Cash', openingBalance: 0 });
        }
      }
      return parsed;
    } catch (e) {
      return createEmptyState();
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function logAudit(workspace, action, entityType, entityId, summary, reason) {
    state.auditTrail.unshift({
      id: uid('aud'),
      timestamp: new Date().toISOString(),
      workspace,
      action,
      entityType,
      entityId,
      summary,
      reason: reason || ''
    });
    if (state.auditTrail.length > 500) {
      state.auditTrail.length = 500;
    }
  }

  // =========================================================================
  // Settings & Lifecycle
  // =========================================================================
  function getState() {
    return state;
  }

  function setTheme(theme) {
    state.settings.theme = theme === 'dark' ? 'dark' : 'light';
    save();
  }

  function setDateStyle(style) {
    state.settings.dateStyle = style === 'am' ? 'am' : 'en';
    save();
  }

  function updateProfileSettings(updates) {
    if (!state.settings) state.settings = {};
    if (updates.profileName !== undefined) {
      state.settings.profileName = String(updates.profileName || '').trim();
    }
    if (updates.biometricEnabled !== undefined) {
      state.settings.biometricEnabled = Boolean(updates.biometricEnabled);
    }
    if (updates.biometricCredId !== undefined) {
      state.settings.biometricCredId = String(updates.biometricCredId || '');
    }
    if (updates.pinFallback !== undefined) {
      state.settings.pinFallback = String(updates.pinFallback || '');
    }
    if (updates.activeWorkspace) {
      state.settings.activeWorkspace = updates.activeWorkspace;
    }
    save();
  }

  function setActiveWorkspace(ws) {
    if (state.settings.lockedWorkspace && state.settings.lockedWorkspace !== ws) {
      return { ok: false, error: `Workspace is locked to ${state.settings.lockedWorkspace}. Unlock in Settings first.` };
    }
    state.settings.activeWorkspace = ws;
    save();
    return { ok: true };
  }

  function setWorkspaceMode(ws) {
    const mode = ws === 'distributor' ? 'distributor' : 'contractor';
    localStorage.setItem(WORKSPACE_KEY, mode);
    state.settings.activeWorkspace = mode;
    logAudit('system', 'SET_WORKSPACE_MODE', 'settings', 'workspace_mode', `Switched active workspace mode to ${mode === 'contractor' ? 'Project Finance Management' : 'Business Finance Management'}`);
    save();
    return { ok: true, workspace: mode };
  }
  function setLockedWorkspace(wsOrNull) {
    state.settings.lockedWorkspace = wsOrNull || null;
    if (wsOrNull) {
      state.settings.activeWorkspace = wsOrNull;
      localStorage.setItem(WORKSPACE_KEY, wsOrNull);
    }
    logAudit(
      'system',
      wsOrNull ? 'LOCK_WORKSPACE' : 'UNLOCK_WORKSPACE',
      'settings',
      'workspace_lock',
      wsOrNull ? `Locked default workspace to ${wsOrNull}` : 'Unlocked workspace switcher',
      'User settings update'
    );
    save();
  }

  function clearAllData() {
    state = createEmptyState(state.settings);
    logAudit('system', 'CLEAR_ALL_DATA', 'system', 'reset', 'Cleared all data to start real books from zero.', 'Reset All Data');
    save();
  }

  // =========================================================================
  // Contractor Business Logic (Strict Financial Separation)
  // =========================================================================
  function getAccountBalances() {
    const balances = {};
    state.contractor.accounts.forEach((acc) => {
      balances[acc.id] = Number(acc.openingBalance) || 0;
    });

    state.contractor.installments.forEach((inst) => {
      if (inst.status !== 'void' && balances[inst.accountId] !== undefined) {
        balances[inst.accountId] += Number(inst.amount) || 0;
      }
    });

    state.contractor.expenses.forEach((exp) => {
      if (exp.status !== 'void' && balances[exp.accountId] !== undefined) {
        balances[exp.accountId] -= Number(exp.amount) || 0;
      }
    });

    state.contractor.personalFlows.forEach((pf) => {
      if (pf.status !== 'void' && balances[pf.accountId] !== undefined) {
        if (pf.type === 'contribution') {
          balances[pf.accountId] += Number(pf.amount) || 0;
        } else if (pf.type === 'withdrawal') {
          balances[pf.accountId] -= Number(pf.amount) || 0;
        }
      }
    });

    return state.contractor.accounts.map((acc) => ({
      ...acc,
      balance: balances[acc.id] || 0
    }));
  }

  function getProjectMetrics(projectId) {
    const project = state.contractor.projects.find((p) => p.id === projectId);
    if (!project) return null;

    const paymentsReceived = state.contractor.installments
      .filter((i) => i.projectId === projectId && i.status !== 'void')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const projectExpenses = state.contractor.expenses
      .filter((e) => e.projectId === projectId && e.status !== 'void')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const personalContributions = state.contractor.personalFlows
      .filter((p) => p.projectId === projectId && p.type === 'contribution' && p.status !== 'void')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const personalWithdrawals = state.contractor.personalFlows
      .filter((p) => p.projectId === projectId && p.type === 'withdrawal' && p.status !== 'void')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const contractValue = Number(project.contractValue) || 0;
    const remainingContractReceivable = Math.max(0, contractValue - paymentsReceived);
    // Strict Rule: Personal contributions are NEVER counted as project revenue or profit
    const estimatedProfit = paymentsReceived - projectExpenses;
    // Project cash funding includes personal contributions minus personal withdrawals
    const netProjectFunding = paymentsReceived + personalContributions - projectExpenses - personalWithdrawals;

    return {
      project,
      contractValue,
      paymentsReceived,
      remainingContractReceivable,
      projectExpenses,
      personalContributions,
      personalWithdrawals,
      estimatedProfit,
      netProjectFunding
    };
  }

  function getContractorSummary() {
    const accounts = getAccountBalances();
    const totalCashPosition = accounts.reduce((sum, a) => sum + a.balance, 0);

    const totalContractValue = state.contractor.projects.reduce(
      (sum, p) => sum + (Number(p.contractValue) || 0),
      0
    );

    const totalPaymentsReceived = state.contractor.installments
      .filter((i) => i.status !== 'void')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const totalProjectExpenses = state.contractor.expenses
      .filter((e) => e.status !== 'void')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const totalPersonalContributions = state.contractor.personalFlows
      .filter((p) => p.type === 'contribution' && p.status !== 'void')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const totalPersonalWithdrawals = state.contractor.personalFlows
      .filter((p) => p.type === 'withdrawal' && p.status !== 'void')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    // Strict Rule: Estimated Project Profit = Client Payments Received - Project Expenses
    const estimatedProjectProfit = totalPaymentsReceived - totalProjectExpenses;

    const today = todayISO();
    const isSameMonth = global.EthioCal ? global.EthioCal.isSameECMonth : () => false;

    const monthlyProjectExpenses = state.contractor.expenses
      .filter((e) => e.status !== 'void' && isSameMonth(e.date, today))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const monthlyPaymentsReceived = state.contractor.installments
      .filter((i) => i.status !== 'void' && isSameMonth(i.date, today))
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    const outstandingClientBalances = Math.max(0, totalContractValue - totalPaymentsReceived);

    return {
      accounts,
      totalCashPosition,
      totalContractValue,
      totalPaymentsReceived,
      outstandingClientBalances,
      totalProjectExpenses,
      totalPersonalContributions,
      totalPersonalWithdrawals,
      estimatedProjectProfit,
      monthlyProjectExpenses,
      monthlyPaymentsReceived
    };
  }

  const PROJECT_COLOR_KEYS = ['lime', 'cobalt', 'amber', 'emerald', 'indigo', 'coral'];

  function addProject(data) {
    const nextColor = PROJECT_COLOR_KEYS[state.contractor.projects.length % PROJECT_COLOR_KEYS.length];
    const colorTheme = PROJECT_COLOR_KEYS.indexOf(data.colorTheme) !== -1 ? data.colorTheme : nextColor;
    const project = {
      id: uid('prj'),
      name: String(data.name || '').trim(),
      client: String(data.client || '').trim(),
      location: String(data.location || '').trim(),
      contractValue: Math.max(0, parseAmount(data.contractValue)),
      colorTheme,
      status: data.status || 'Active',
      startDate: data.startDate || todayISO(),
      createdAt: todayISO()
    };
    state.contractor.projects.unshift(project);
    logAudit('contractor', 'CREATE_PROJECT', 'project', project.id, `Created project "${project.name}" (${formatETB(project.contractValue)})`);
    save();
    return project;
  }

  function updateProject(projectId, data) {
    const project = state.contractor.projects.find((p) => p.id === projectId);
    if (!project) return { ok: false, error: 'Project not found.' };
    project.name = String(data.name || '').trim() || project.name;
    project.client = String(data.client || '').trim();
    if (data.location !== undefined) project.location = String(data.location || '').trim();
    project.contractValue = Math.max(0, parseAmount(data.contractValue));
    if (data.colorTheme && PROJECT_COLOR_KEYS.indexOf(data.colorTheme) !== -1) {
      project.colorTheme = data.colorTheme;
    }
    if (data.status === 'Active' || data.status === 'Completed') {
      project.status = data.status;
    }
    logAudit('contractor', 'UPDATE_PROJECT', 'project', project.id, `Updated project "${project.name}" (${formatETB(project.contractValue)}, ${project.status})`);
    save();
    return { ok: true, project };
  }

  function toggleProjectStatus(projectId) {
    const project = state.contractor.projects.find((p) => p.id === projectId);
    if (!project) return { ok: false, error: 'Project not found.' };
    project.status = project.status === 'Completed' ? 'Active' : 'Completed';
    logAudit('contractor', 'TOGGLE_PROJECT_STATUS', 'project', project.id, `Marked project "${project.name}" as ${project.status}`);
    save();
    return { ok: true, project };
  }

  function deleteProject(projectId) {
    const idx = state.contractor.projects.findIndex((p) => p.id === projectId);
    if (idx === -1) return { ok: false, error: 'Project not found.' };
    const [removed] = state.contractor.projects.splice(idx, 1);
    state.contractor.installments = state.contractor.installments.filter((i) => i.projectId !== projectId);
    state.contractor.expenses = state.contractor.expenses.filter((e) => e.projectId !== projectId);
    state.contractor.personalFlows = state.contractor.personalFlows.filter((pf) => pf.projectId !== projectId);
    logAudit('contractor', 'DELETE_PROJECT', 'project', projectId, `Deleted project "${removed.name}" and its linked entries`);
    save();
    return { ok: true };
  }

  function updateAccountOpeningBalance(accountId, newBalance) {
    const acc = state.contractor.accounts.find((a) => a.id === accountId);
    if (!acc) return { ok: false, error: 'Account not found.' };
    const oldVal = acc.openingBalance;
    acc.openingBalance = parseAmount(newBalance);
    logAudit('contractor', 'UPDATE_OPENING_BALANCE', 'account', acc.id, `Updated ${acc.name} opening balance from ${formatETB(oldVal)} to ${formatETB(acc.openingBalance)}`);
    save();
    return { ok: true };
  }

  function addInstallment(data) {
    const amount = parseAmount(data.amount);
    if (amount <= 0) return { ok: false, error: 'Installment amount must be greater than zero.' };
    const item = {
      id: uid('inst'),
      projectId: data.projectId,
      accountId: data.accountId,
      amount,
      date: data.date || todayISO(),
      reference: String(data.reference || '').trim(),
      note: String(data.note || '').trim(),
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    state.contractor.installments.unshift(item);
    const prj = state.contractor.projects.find((p) => p.id === data.projectId);
    logAudit('contractor', 'RECORD_INSTALLMENT', 'installment', item.id, `Received ${formatETB(amount)} for ${prj ? prj.name : 'Project'}`);
    save();
    return { ok: true, item };
  }

  function addExpense(data) {
    const amount = parseAmount(data.amount);
    if (amount <= 0) return { ok: false, error: 'Expense amount must be greater than zero.' };
    const payee = String(data.payee || data.paidTo || '').trim();
    const desc = String(data.description || '').trim();
    const item = {
      id: uid('exp'),
      projectId: data.projectId,
      accountId: data.accountId || 'acc_cash',
      category: data.category || 'Workers',
      amount,
      date: data.date || todayISO(),
      payee,
      description: desc || payee,
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    state.contractor.expenses.unshift(item);
    const prj = state.contractor.projects.find((p) => p.id === data.projectId);
    logAudit('contractor', 'RECORD_EXPENSE', 'expense', item.id, `Logged ${item.category} expense ${formatETB(amount)}${payee ? ' to ' + payee : ''} on ${prj ? prj.name : 'Project'}`);
    save();
    return { ok: true, item };
  }

  function getProjectPayees(projectId) {
    const seen = new Set();
    const out = [];
    state.contractor.expenses.forEach((e) => {
      if (projectId && e.projectId !== projectId) return;
      const name = String(e.payee || e.description || '').trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        out.push(name);
      }
    });
    return out;
  }

  function addPersonalFlow(data) {
    const amount = parseAmount(data.amount);
    if (amount <= 0) return { ok: false, error: 'Amount must be greater than zero.' };
    const type = data.type === 'withdrawal' ? 'withdrawal' : 'contribution';
    const item = {
      id: uid('pf'),
      type,
      projectId: data.projectId || '',
      accountId: data.accountId,
      amount,
      date: data.date || todayISO(),
      note: String(data.note || '').trim(),
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    state.contractor.personalFlows.unshift(item);
    logAudit(
      'contractor',
      type === 'contribution' ? 'PERSONAL_CONTRIBUTION' : 'PERSONAL_WITHDRAWAL',
      'personal_flow',
      item.id,
      `Recorded personal ${type} of ${formatETB(amount)}`
    );
    save();
    return { ok: true, item };
  }

  function voidContractorEntry(collectionName, id, reason) {
    const list = state.contractor[collectionName];
    if (!Array.isArray(list)) return { ok: false, error: 'Invalid record collection.' };
    const entry = list.find((item) => item.id === id);
    if (!entry) return { ok: false, error: 'Record not found.' };
    if (entry.status === 'void' || entry.voided === true) return { ok: false, error: 'Record is already voided.' };

    entry.status = 'void';
    entry.voided = true;
    entry.voidReason = String(reason || 'Voided by user').trim();
    entry.voidedAt = new Date().toISOString();

    logAudit(
      'contractor',
      'VOID_ENTRY',
      collectionName,
      id,
      `Voided ${collectionName.slice(0, -1)} (${formatETB(entry.amount)})`,
      entry.voidReason
    );
    save();
    return { ok: true };
  }

  function restoreContractorEntry(collectionName, id) {
    const list = state.contractor[collectionName];
    if (!Array.isArray(list)) return { ok: false, error: 'Invalid record collection.' };
    const entry = list.find((item) => item.id === id);
    if (!entry) return { ok: false, error: 'Record not found.' };
    if (entry.status !== 'void' && entry.voided !== true) return { ok: false, error: 'Record is not voided.' };

    entry.status = 'active';
    entry.voided = false;
    delete entry.voidedAt;
    delete entry.voidReason;

    logAudit(
      'contractor',
      'RESTORE_ENTRY',
      collectionName,
      id,
      `Restored ${collectionName.slice(0, -1)} (${formatETB(entry.amount)})`,
      'Restored by user'
    );
    save();
    return { ok: true };
  }

  // =========================================================================
  // Distributor Business Logic (Strict Inventory & Credit Rules)
  // =========================================================================
  function getDistributorSummary() {
    const products = state.distributor.products;
    const totalAvailableCartons = products.reduce((s, p) => s + (Number(p.availableCartons) || 0), 0);
    const totalPendingIncoming = products.reduce((s, p) => s + (Number(p.pendingIncomingCartons) || 0), 0);
    const inventoryCostValue = products.reduce(
      (s, p) => s + (Number(p.availableCartons) || 0) * (Number(p.costPrice) || 0),
      0
    );
    const lowStockProducts = products.filter(
      (p) => (Number(p.availableCartons) || 0) <= (Number(p.lowStockThreshold) || 0)
    );

    const activeOrders = state.distributor.customerOrders.filter((o) => o.status !== 'void');
    const totalSalesValue = activeOrders.reduce((s, o) => s + (Number(o.orderTotal) || 0), 0);
    const totalCollected = activeOrders.reduce((s, o) => s + (Number(o.amountPaid) || 0), 0);
    const totalOutstandingCredit = activeOrders.reduce(
      (s, o) => s + Math.max(0, (Number(o.orderTotal) || 0) - (Number(o.amountPaid) || 0)),
      0
    );
    const pendingDeliveryOrders = activeOrders.filter((o) => o.deliveryStatus !== 'delivered');
    const pendingDeliveryCartons = pendingDeliveryOrders.reduce((sum, o) => {
      return (
        sum +
        o.items.reduce(
          (isum, it) => isum + Math.max(0, (Number(it.orderedCartons) || 0) - (Number(it.deliveredCartons) || 0)),
          0
        )
      );
    }, 0);

    const today = todayISO();
    const isSameMonth = global.EthioCal ? global.EthioCal.isSameECMonth : () => false;
    const dailySalesValue = activeOrders
      .filter((o) => o.orderDate === today)
      .reduce((s, o) => s + (Number(o.orderTotal) || 0), 0);
    const monthlySalesValue = activeOrders
      .filter((o) => isSameMonth(o.orderDate, today))
      .reduce((s, o) => s + (Number(o.orderTotal) || 0), 0);
    const monthlyCollected = state.distributor.customerPayments
      .filter((p) => p.status !== 'void' && isSameMonth(p.date, today))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const supplierPayables = state.distributor.purchaseOrders
      .filter((po) => po.status !== 'void' && po.status !== 'received')
      .reduce((sum, po) => {
        return (
          sum +
          po.items.reduce(
            (isum, it) => isum + Math.max(0, (Number(it.orderedCartons) || 0) - (Number(it.receivedCartons) || 0)) * (Number(it.unitCost) || 0),
            0
          )
        );
      }, 0);

    return {
      totalAvailableCartons,
      totalPendingIncoming,
      inventoryCostValue,
      lowStockProducts,
      totalSalesValue,
      totalCollected,
      totalOutstandingCredit,
      pendingDeliveryOrdersCount: pendingDeliveryOrders.length,
      pendingDeliveryCartons,
      dailySalesValue,
      monthlySalesValue,
      monthlyCollected,
      supplierPayables
    };
  }

  function addProduct(data) {
    const product = {
      id: uid('prd'),
      sku: String(data.sku || '').trim() || 'SKU-' + Math.floor(1000 + Math.random() * 9000),
      name: String(data.name || '').trim(),
      unitLabel: String(data.unitLabel || 'Carton').trim(),
      costPrice: Math.max(0, parseAmount(data.costPrice)),
      sellingPrice: Math.max(0, parseAmount(data.sellingPrice)),
      lowStockThreshold: Math.max(0, parseInt(data.lowStockThreshold, 10) || 10),
      availableCartons: Math.max(0, parseInt(data.availableCartons, 10) || 0),
      pendingIncomingCartons: 0
    };
    state.distributor.products.unshift(product);
    logAudit('distributor', 'CREATE_PRODUCT', 'product', product.id, `Added product "${product.name}" (Initial stock: ${product.availableCartons} cartons)`);
    save();
    return product;
  }

  function createPurchaseOrder(data) {
    const cleanItems = (data.items || [])
      .map((it) => ({
        productId: it.productId,
        orderedCartons: parseInt(it.orderedCartons, 10) || 0,
        receivedCartons: 0,
        unitCost: Math.max(0, Number(it.unitCost) || 0)
      }))
      .filter((it) => it.productId && it.orderedCartons > 0);

    if (cleanItems.length === 0) {
      return { ok: false, error: 'Add at least one product with quantity > 0.' };
    }

    const po = {
      id: uid('po'),
      factoryName: String(data.factoryName || '').trim(),
      orderDate: data.orderDate || todayISO(),
      note: String(data.note || '').trim(),
      status: 'pending',
      items: cleanItems
    };

    // Strict Rule: PO increases Pending Incoming Cartons ONLY, never Available Stock
    cleanItems.forEach((it) => {
      const prod = state.distributor.products.find((p) => p.id === it.productId);
      if (prod) {
        prod.pendingIncomingCartons = (Number(prod.pendingIncomingCartons) || 0) + it.orderedCartons;
      }
    });

    state.distributor.purchaseOrders.unshift(po);
    const totalQty = cleanItems.reduce((s, i) => s + i.orderedCartons, 0);
    logAudit('distributor', 'CREATE_PO', 'purchase_order', po.id, `Created PO from ${po.factoryName} for ${totalQty} incoming cartons`);
    save();
    return { ok: true, po };
  }

  function confirmGoodsReceipt(poId, receiptItems, note) {
    const po = state.distributor.purchaseOrders.find((p) => p.id === poId);
    if (!po || po.status === 'void') return { ok: false, error: 'Purchase Order not found or voided.' };

    const validReceipts = [];
    for (const req of receiptItems) {
      const qty = parseInt(req.receivedCartons, 10) || 0;
      if (qty <= 0) continue;
      const poItem = po.items.find((i) => i.productId === req.productId);
      if (!poItem) continue;
      const remaining = poItem.orderedCartons - poItem.receivedCartons;
      if (qty > remaining) {
        return { ok: false, error: `Cannot receive ${qty} cartons; only ${remaining} remaining on PO.` };
      }
      validReceipts.push({ poItem, qty });
    }

    if (validReceipts.length === 0) {
      return { ok: false, error: 'Enter at least 1 carton to receive.' };
    }

    // Strict Rule: Goods Receipt increases Available Stock & decreases Pending Incoming Cartons
    const receiptRecordItems = [];
    validReceipts.forEach(({ poItem, qty }) => {
      poItem.receivedCartons += qty;
      const prod = state.distributor.products.find((p) => p.id === poItem.productId);
      if (prod) {
        prod.availableCartons = (Number(prod.availableCartons) || 0) + qty;
        prod.pendingIncomingCartons = Math.max(0, (Number(prod.pendingIncomingCartons) || 0) - qty);
      }
      receiptRecordItems.push({ productId: poItem.productId, receivedCartons: qty });
    });

    const allReceived = po.items.every((i) => i.receivedCartons >= i.orderedCartons);
    po.status = allReceived ? 'received' : 'partial';

    state.distributor.goodsReceipts.unshift({
      id: uid('gr'),
      poId: po.id,
      date: todayISO(),
      note: String(note || '').trim(),
      items: receiptRecordItems
    });

    const totalRec = receiptRecordItems.reduce((s, i) => s + i.receivedCartons, 0);
    logAudit('distributor', 'GOODS_RECEIPT', 'purchase_order', po.id, `Received ${totalRec} cartons from ${po.factoryName} (${po.status})`);
    save();
    return { ok: true };
  }

  function voidPurchaseOrder(poId, reason) {
    if (!reason || !String(reason).trim()) {
      return { ok: false, error: 'A void reason is required for the Audit Trail.' };
    }
    const po = state.distributor.purchaseOrders.find((p) => p.id === poId);
    if (!po) return { ok: false, error: 'Purchase Order not found.' };
    if (po.status === 'void') return { ok: false, error: 'PO is already voided.' };

    const hasReceived = po.items.some((i) => i.receivedCartons > 0);
    if (hasReceived) {
      return { ok: false, error: 'Cannot void a PO that already has confirmed Goods Receipts.' };
    }

    po.items.forEach((it) => {
      const prod = state.distributor.products.find((p) => p.id === it.productId);
      if (prod) {
        prod.pendingIncomingCartons = Math.max(0, (Number(prod.pendingIncomingCartons) || 0) - it.orderedCartons);
      }
    });

    po.status = 'void';
    po.voidReason = String(reason).trim();
    po.voidedAt = new Date().toISOString();

    logAudit('distributor', 'VOID_PO', 'purchase_order', po.id, `Voided PO from ${po.factoryName}`, po.voidReason);
    save();
    return { ok: true };
  }

  function createCustomerOrder(data) {
    const deliverNow = Boolean(data.deliverImmediately);
    const cleanItems = [];

    for (const rawItem of data.items || []) {
      const qty = parseInt(rawItem.orderedCartons, 10) || 0;
      if (!rawItem.productId || qty <= 0) continue;
      const prod = state.distributor.products.find((p) => p.id === rawItem.productId);
      if (!prod) continue;

      if (deliverNow && qty > (Number(prod.availableCartons) || 0)) {
        return {
          ok: false,
          error: `Insufficient stock for "${prod.name}". Available: ${prod.availableCartons} cartons.`
        };
      }

      cleanItems.push({
        productId: prod.id,
        orderedCartons: qty,
        deliveredCartons: deliverNow ? qty : 0,
        unitPrice: Math.max(0, Number(rawItem.unitPrice) || Number(prod.sellingPrice) || 0)
      });
    }

    if (cleanItems.length === 0) {
      return { ok: false, error: 'Add at least one product with quantity > 0.' };
    }

    const orderTotal = cleanItems.reduce((s, i) => s + i.orderedCartons * i.unitPrice, 0);
    const amountPaid = Math.min(orderTotal, Math.max(0, parseAmount(data.amountPaid)));

    // Strict Rule: Deduct Available Stock ONLY if Immediate Delivery is confirmed
    if (deliverNow) {
      cleanItems.forEach((it) => {
        const prod = state.distributor.products.find((p) => p.id === it.productId);
        if (prod) {
          prod.availableCartons = Math.max(0, (Number(prod.availableCartons) || 0) - it.deliveredCartons);
        }
      });
    }

    const order = {
      id: uid('ord'),
      customerName: String(data.customerName || '').trim(),
      customerPhone: String(data.customerPhone || '').trim(),
      orderDate: data.orderDate || todayISO(),
      paymentMethod: data.paymentMethod || (amountPaid >= orderTotal ? 'Cash' : 'Credit'),
      orderTotal,
      amountPaid,
      deliveryStatus: deliverNow ? 'delivered' : 'pending',
      status: 'active',
      note: String(data.note || '').trim(),
      items: cleanItems
    };

    state.distributor.customerOrders.unshift(order);

    if (amountPaid > 0) {
      state.distributor.customerPayments.unshift({
        id: uid('cp'),
        orderId: order.id,
        customerName: order.customerName,
        amount: amountPaid,
        method: order.paymentMethod === 'Credit' ? 'Cash' : order.paymentMethod,
        date: order.orderDate,
        note: 'Initial payment on order',
        status: 'active'
      });
    }

    logAudit(
      'distributor',
      'CREATE_ORDER',
      'customer_order',
      order.id,
      `Order for ${order.customerName}: ${formatETB(orderTotal)} (${deliverNow ? 'Delivered immediately' : 'Pending delivery'})`
    );
    save();
    return { ok: true, order };
  }

  function confirmDelivery(orderId, deliveryItems) {
    const order = state.distributor.customerOrders.find((o) => o.id === orderId);
    if (!order || order.status === 'void') return { ok: false, error: 'Order not found or voided.' };

    const validated = [];
    for (const req of deliveryItems) {
      const qty = parseInt(req.deliverCartons, 10) || 0;
      if (qty <= 0) continue;
      const orderItem = order.items.find((i) => i.productId === req.productId);
      if (!orderItem) continue;
      const remainingToDeliver = orderItem.orderedCartons - orderItem.deliveredCartons;
      if (qty > remainingToDeliver) {
        return { ok: false, error: `Cannot deliver ${qty} cartons; only ${remainingToDeliver} remaining on order.` };
      }
      const prod = state.distributor.products.find((p) => p.id === orderItem.productId);
      if (!prod || qty > (Number(prod.availableCartons) || 0)) {
        return {
          ok: false,
          error: `Insufficient stock for "${prod ? prod.name : 'Product'}". Available: ${prod ? prod.availableCartons : 0}.`
        };
      }
      validated.push({ orderItem, prod, qty });
    }

    if (validated.length === 0) {
      return { ok: false, error: 'Enter at least 1 carton to confirm delivery.' };
    }

    // Strict Rule: Deduct ONLY confirmed delivered cartons from Available Stock
    let totalDeliveredNow = 0;
    validated.forEach(({ orderItem, prod, qty }) => {
      orderItem.deliveredCartons += qty;
      prod.availableCartons = Math.max(0, (Number(prod.availableCartons) || 0) - qty);
      totalDeliveredNow += qty;
    });

    const allDelivered = order.items.every((i) => i.deliveredCartons >= i.orderedCartons);
    order.deliveryStatus = allDelivered ? 'delivered' : 'partial';

    logAudit(
      'distributor',
      'CONFIRM_DELIVERY',
      'customer_order',
      order.id,
      `Delivered ${totalDeliveredNow} cartons to ${order.customerName} (${order.deliveryStatus})`
    );
    save();
    return { ok: true };
  }

  function recordCustomerPayment(orderId, data) {
    const order = state.distributor.customerOrders.find((o) => o.id === orderId);
    if (!order || order.status === 'void') return { ok: false, error: 'Order not found or voided.' };

    const outstanding = Math.max(0, (Number(order.orderTotal) || 0) - (Number(order.amountPaid) || 0));
    const amount = parseAmount(data.amount);
    if (amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
    if (amount > outstanding + 0.01) {
      return { ok: false, error: `Payment exceeds outstanding balance of ${formatETB(outstanding)}.` };
    }

    order.amountPaid = Math.min(order.orderTotal, (Number(order.amountPaid) || 0) + amount);

    const payment = {
      id: uid('cp'),
      orderId: order.id,
      customerName: order.customerName,
      amount,
      method: data.method || 'Cash',
      date: data.date || todayISO(),
      note: String(data.note || '').trim(),
      status: 'active'
    };
    state.distributor.customerPayments.unshift(payment);

    logAudit(
      'distributor',
      'RECORD_CUSTOMER_PAYMENT',
      'customer_payment',
      payment.id,
      `Collected ${formatETB(amount)} from ${order.customerName} via ${payment.method}`
    );
    save();
    return { ok: true, payment };
  }

  function voidCustomerOrder(orderId, reason) {
    if (!reason || !String(reason).trim()) {
      return { ok: false, error: 'A void reason is required for the Audit Trail.' };
    }
    const order = state.distributor.customerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (order.status === 'void') return { ok: false, error: 'Order is already voided.' };

    // Return any delivered cartons back to Available Stock
    order.items.forEach((it) => {
      if (it.deliveredCartons > 0) {
        const prod = state.distributor.products.find((p) => p.id === it.productId);
        if (prod) {
          prod.availableCartons = (Number(prod.availableCartons) || 0) + it.deliveredCartons;
        }
      }
    });

    // Void linked customer payments
    state.distributor.customerPayments.forEach((p) => {
      if (p.orderId === order.id && p.status !== 'void') {
        p.status = 'void';
        p.voidReason = 'Parent order voided: ' + String(reason).trim();
        p.voidedAt = new Date().toISOString();
      }
    });

    order.status = 'void';
    order.voidReason = String(reason).trim();
    order.voidedAt = new Date().toISOString();

    logAudit(
      'distributor',
      'VOID_ORDER',
      'customer_order',
      order.id,
      `Voided order for ${order.customerName} (${formatETB(order.orderTotal)}) and restored delivered stock`,
      order.voidReason
    );
    save();
    return { ok: true };
  }

  // =========================================================================
  // Backup, Restore & CSV Exports
  // =========================================================================
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportBackupJSON() {
    const ecToday = global.EthioCal ? global.EthioCal.todayEC().isoEC : '';
    const payload = {
      app: 'BirrFlex',
      schemaVersion: state.schemaVersion || 1,
      currency: 'ETB',
      calendarSystem: 'Ethiopian (E.C.)',
      exportedAt: new Date().toISOString(),
      exportedAtEC: ecToday,
      data: state
    };
    const filename = `birrflex-backup-${todayISO()}.json`;
    downloadFile(filename, JSON.stringify(payload, null, 2), 'application/json');
    logAudit('system', 'EXPORT_BACKUP', 'system', 'backup', `Downloaded JSON backup (${filename})`);
    save();
    return filename;
  }

  function restoreBackupJSON(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      const candidate = parsed && parsed.data ? parsed.data : parsed;
      if (
        !candidate ||
        !candidate.contractor ||
        !candidate.distributor ||
        !Array.isArray(candidate.contractor.projects) ||
        !Array.isArray(candidate.distributor.products)
      ) {
        return { ok: false, error: 'Invalid BirrFlex backup file structure.' };
      }
      state = candidate;
      if (!state.auditTrail) state.auditTrail = [];
      logAudit('system', 'RESTORE_BACKUP', 'system', 'restore', 'Restored full database from JSON backup.');
      save();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  }

  function csvEscape(val) {
    const str = String(val === null || val === undefined ? '' : val);
    if (/[",\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function toECIso(isoDate) {
    if (!isoDate || !global.EthioCal) return '';
    return global.EthioCal.toEthiopian(isoDate).isoEC;
  }

  function exportCSV(reportType) {
    let headers = [];
    let rows = [];
    let filename = `birrflex-${reportType}-${todayISO()}.csv`;

    if (reportType === 'project_expenses') {
      headers = ['Ethiopian_Date', 'Gregorian_ISO_Date', 'Project', 'Category', 'Account', 'Amount (ETB)', 'Description', 'Status', 'Void Reason'];
      rows = state.contractor.expenses.map((e) => {
        const prj = state.contractor.projects.find((p) => p.id === e.projectId);
        const acc = state.contractor.accounts.find((a) => a.id === e.accountId);
        return [toECIso(e.date), e.date, prj ? prj.name : '', e.category, acc ? acc.name : '', e.amount, e.description, e.status, e.voidReason || ''];
      });
    } else if (reportType === 'client_installments') {
      headers = ['Ethiopian_Date', 'Gregorian_ISO_Date', 'Project', 'Client', 'Account', 'Amount (ETB)', 'Reference', 'Note', 'Status', 'Void Reason'];
      rows = state.contractor.installments.map((i) => {
        const prj = state.contractor.projects.find((p) => p.id === i.projectId);
        const acc = state.contractor.accounts.find((a) => a.id === i.accountId);
        return [toECIso(i.date), i.date, prj ? prj.name : '', prj ? prj.client : '', acc ? acc.name : '', i.amount, i.reference, i.note, i.status, i.voidReason || ''];
      });
    } else if (reportType === 'inventory_stock') {
      const snapISO = todayISO();
      const snapEC = toECIso(snapISO);
      headers = ['Ethiopian_Date', 'Gregorian_ISO_Date', 'SKU', 'Product Name', 'Unit', 'Available Cartons', 'Pending Incoming Cartons', 'Low Stock Threshold', 'Cost Price (ETB)', 'Selling Price (ETB)', 'Stock Cost Value (ETB)'];
      rows = state.distributor.products.map((p) => [
        snapEC,
        snapISO,
        p.sku,
        p.name,
        p.unitLabel,
        p.availableCartons,
        p.pendingIncomingCartons,
        p.lowStockThreshold,
        p.costPrice,
        p.sellingPrice,
        (Number(p.availableCartons) || 0) * (Number(p.costPrice) || 0)
      ]);
    } else if (reportType === 'customer_credits') {
      headers = ['Ethiopian_Date', 'Gregorian_ISO_Date', 'Order ID', 'Customer', 'Phone', 'Payment Method', 'Order Total (ETB)', 'Amount Paid (ETB)', 'Outstanding Balance (ETB)', 'Delivery Status', 'Status'];
      rows = state.distributor.customerOrders.map((o) => [
        toECIso(o.orderDate),
        o.orderDate,
        o.id,
        o.customerName,
        o.customerPhone,
        o.paymentMethod,
        o.orderTotal,
        o.amountPaid,
        Math.max(0, (Number(o.orderTotal) || 0) - (Number(o.amountPaid) || 0)),
        o.deliveryStatus,
        o.status
      ]);
    } else {
      return null;
    }

    const csvContent = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    downloadFile(filename, csvContent, 'text/csv;charset=utf-8;');
    logAudit('system', 'EXPORT_CSV', 'report', reportType, `Exported CSV report: ${filename}`);
    save();
    return filename;
  }

  global.BirrFlexStore = {
    uid,
    todayISO,
    parseAmount,
    formatETB,
    formatNumber,
    getState,
    setTheme,
    setDateStyle,
    updateProfileSettings,
    setWorkspaceMode,
    getSecurity,
    setPatternLock,
    verifyPatternLock,
    disablePatternLock,
    setActiveWorkspace,
    setLockedWorkspace,
    clearAllData,
    // Contractor
    getAccountBalances,
    getProjectMetrics,
    getContractorSummary,
    addProject,
    updateProject,
    toggleProjectStatus,
    deleteProject,
    updateAccountOpeningBalance,
    addInstallment,
    addExpense,
    getProjectPayees,
    addPersonalFlow,
    voidContractorEntry,
    restoreContractorEntry,
    // Distributor
    getDistributorSummary,
    addProduct,
    createPurchaseOrder,
    confirmGoodsReceipt,
    voidPurchaseOrder,
    createCustomerOrder,
    confirmDelivery,
    recordCustomerPayment,
    voidCustomerOrder,
    // Backup & Export
    exportBackupJSON,
    restoreBackupJSON,
    exportCSV
  };
})(window);
