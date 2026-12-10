(function (global) {
  'use strict';

  const PAYMENT_METHODS = ['Cash', 'Telebirr', 'Bank Transfer', 'Credit'];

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
      { id: 'inventory', label: 'Inventory & POs', icon: 'boxes' },
      { id: 'orders', label: 'Orders & Deliveries', icon: 'shopping-cart' },
      { id: 'credit', label: 'Customers & Ledger', icon: 'credit-card' }
    ];
  }

  function render(view, container, app) {
    const store = global.BirrFlexStore;
    if (view === 'inventory') {
      renderInventory(container, store, app);
    } else if (view === 'orders') {
      renderOrders(container, store, app);
    } else if (view === 'credit') {
      renderCredit(container, store, app);
    } else {
      renderDashboard(container, store, app);
    }
  }

  function renderActionStrip(store) {
    const hasProducts = store.getState().distributor.products.length > 0;
    return `
      <div class="action-strip">
        <button type="button" class="btn btn-primary" data-d-action="new-order" ${!hasProducts ? 'disabled title="Add a product first"' : ''}>
          <i data-lucide="shopping-bag"></i>
          <span>New Order</span>
        </button>
        <button type="button" class="btn btn-secondary" data-d-action="new-po" ${!hasProducts ? 'disabled title="Add a product first"' : ''}>
          <i data-lucide="truck"></i>
          <span>Factory PO</span>
        </button>
        <button type="button" class="btn btn-ghost" data-d-action="new-product">
          <i data-lucide="package-plus"></i>
          <span>Add Product</span>
        </button>
      </div>
    `;
  }

  function renderDashboard(container, store, app) {
    const state = store.getState();
    const summary = store.getDistributorSummary();
    const userName = state.settings && state.settings.profileName ? state.settings.profileName : '';
    const todayEC = global.EthioCal ? global.EthioCal.formatEC(store.todayISO()) : store.todayISO();

    const productsEmpty = state.distributor.products.length === 0;
    const pendingOrders = state.distributor.customerOrders.filter(
      (o) => o.status !== 'void' && o.deliveryStatus !== 'delivered'
    );
    const openPOs = state.distributor.purchaseOrders.filter(
      (po) => po.status !== 'void' && po.status !== 'received'
    );

    const lowStockHtml =
      summary.lowStockProducts.length === 0
        ? '<p class="record-sub">All products are above low-stock thresholds.</p>'
        : summary.lowStockProducts
            .map(
              (p) => `
              <div class="record-item">
                <div class="record-main">
                  <div class="record-info">
                    <div class="record-title">${esc(p.name)}</div>
                    <div class="record-sub">Threshold: ${p.lowStockThreshold} &bull; Incoming PO: ${p.pendingIncomingCartons} cartons</div>
                  </div>
                  <span class="badge badge-danger">${p.availableCartons} left</span>
                </div>
              </div>
            `
            )
            .join('');

    const pendingDeliveriesHtml =
      pendingOrders.length === 0
        ? '<p class="record-sub">No pending customer deliveries.</p>'
        : pendingOrders
            .map((o) => {
              const ordered = o.items.reduce((s, i) => s + i.orderedCartons, 0);
              const delivered = o.items.reduce((s, i) => s + i.deliveredCartons, 0);
              const remaining = ordered - delivered;
              return `
                <div class="record-item">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(o.customerName)}</div>
                      <div class="record-sub">${fmtDate(o.orderDate)} &bull; Delivered ${delivered} of ${ordered} cartons (${remaining} remaining)</div>
                    </div>
                    <span class="badge ${o.deliveryStatus === 'partial' ? 'badge-warning' : 'badge-info'}">${esc(o.deliveryStatus)}</span>
                  </div>
                  <div class="record-footer">
                    <span class="etb">Order: ${store.formatETB(o.orderTotal)}</span>
                    <button type="button" class="btn btn-sm btn-primary" data-d-action="confirm-delivery" data-id="${o.id}">
                      <i data-lucide="package-check"></i>
                      <span>Confirm Delivery</span>
                    </button>
                  </div>
                </div>
              `;
            })
            .join('');

    const openPOsHtml =
      openPOs.length === 0
        ? '<p class="record-sub">No pending factory purchase orders.</p>'
        : openPOs
            .map((po) => {
              const ordered = po.items.reduce((s, i) => s + i.orderedCartons, 0);
              const received = po.items.reduce((s, i) => s + i.receivedCartons, 0);
              return `
                <div class="record-item">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(po.factoryName)}</div>
                      <div class="record-sub">${fmtDate(po.orderDate)} &bull; Received ${received} of ${ordered} cartons</div>
                    </div>
                    <span class="badge ${po.status === 'partial' ? 'badge-warning' : 'badge-neutral'}">${esc(po.status)}</span>
                  </div>
                  <div class="record-footer">
                    <span>Pending Incoming: ${ordered - received} cartons</span>
                    <button type="button" class="btn btn-sm btn-secondary" data-d-action="receive-goods" data-id="${po.id}">
                      <i data-lucide="clipboard-check"></i>
                      <span>Receive Goods</span>
                    </button>
                  </div>
                </div>
              `;
            })
            .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="dash-greeting-card">
          <h1 class="page-title">${userName ? `Welcome back, ${esc(userName)}` : 'Welcome back'}</h1>
          <div class="dash-greeting-meta">
            <button type="button" class="badge badge-accent ec-date-pill-btn" data-open-ec-cal="true" title="Open Ethiopian Calendar">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              <span>${esc(todayEC)}</span>
            </button>
            <span class="page-subtitle">${summary.pendingDeliveryOrdersCount} pending deliver${summary.pendingDeliveryOrdersCount === 1 ? 'y' : 'ies'}</span>
          </div>
        </div>
        ${renderActionStrip(store)}
      </div>

      ${
        productsEmpty
          ? `
          <div class="empty-state" style="margin-bottom:16px;">
            <div class="empty-state-icon"><i data-lucide="package"></i></div>
            <h3>No Wholesale Products Yet</h3>
            <p>Add your FMCG carton products to start tracking Available Stock, Factory POs, Deliveries, and Customer Credit.</p>
            <div class="empty-actions">
              <button type="button" class="btn btn-primary" data-d-action="new-product">
                <i data-lucide="package-plus"></i>
                <span>Add First Product</span>
              </button>
            </div>
          </div>
          `
          : ''
      }

      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <div class="kpi-top">
            <span class="kpi-label">Available Stock Value</span>
            <span class="kpi-icon"><i data-lucide="boxes"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.inventoryCostValue)}</div>
          <div class="kpi-meta tabular">${store.formatNumber(summary.totalAvailableCartons)} Cartons &bull; ${summary.lowStockProducts.length} Low-Stock Alert(s)</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pending Deliveries</span>
            <span class="kpi-icon"><i data-lucide="clock"></i></span>
          </div>
          <div class="kpi-value tabular">${store.formatNumber(summary.pendingDeliveryCartons)} Cartons</div>
          <div class="kpi-meta">Across ${summary.pendingDeliveryOrdersCount} open order(s) &bull; Incoming POs: ${store.formatNumber(summary.totalPendingIncoming)}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Ethiopian Month Sales</span>
            <span class="kpi-icon"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.monthlySalesValue)}</div>
          <div class="kpi-meta etb">Today: ${store.formatETB(summary.dailySalesValue)} &bull; Cash Collected: ${store.formatETB(summary.totalCollected)}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Credit &amp; Payables</span>
            <span class="kpi-icon"><i data-lucide="credit-card"></i></span>
          </div>
          <div class="kpi-value etb">${store.formatETB(summary.totalOutstandingCredit)}</div>
          <div class="kpi-meta etb">Customer Receivables &bull; Supplier Payables: ${store.formatETB(summary.supplierPayables)}</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="package-check"></i> Pending Deliveries Queue</h2>
            <button type="button" class="btn btn-sm btn-ghost" data-nav-view="orders">All Orders</button>
          </div>
          <div class="record-list">${pendingDeliveriesHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="truck"></i> Open Factory Purchase Orders</h2>
            <button type="button" class="btn btn-sm btn-ghost" data-nav-view="inventory">Stock &amp; POs</button>
          </div>
          <div class="record-list">${openPOsHtml}</div>
        </section>
      </div>

      <section class="card" style="margin-top:14px;">
        <div class="card-header">
          <h2 class="card-title"><i data-lucide="alert-triangle"></i> Low-Stock Alerts</h2>
        </div>
        <div class="record-list">${lowStockHtml}</div>
      </section>
    `;

    bindActions(container, store, app);
  }

  function renderInventory(container, store, app) {
    const state = store.getState();
    const products = state.distributor.products;
    const pos = state.distributor.purchaseOrders;

    const prodHtml =
      products.length === 0
        ? `
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="boxes"></i></div>
            <h3>No Products in Catalog</h3>
            <p>Add your wholesale products in cartons/boxes with cost, selling price, and low-stock threshold.</p>
            <button type="button" class="btn btn-primary" data-d-action="new-product">
              <i data-lucide="package-plus"></i>
              <span>Add Product</span>
            </button>
          </div>
        `
        : products
            .map((p) => {
              const isLow = p.availableCartons <= p.lowStockThreshold;
              return `
                <div class="record-item">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(p.name)}</div>
                      <div class="record-sub">SKU: ${esc(p.sku)} &bull; Cost: <span class="etb">${store.formatETB(p.costPrice)}</span> &bull; Sell: <span class="etb">${store.formatETB(p.sellingPrice)}</span></div>
                    </div>
                    <span class="badge ${isLow ? 'badge-danger' : 'badge-success'}">${p.availableCartons} Available</span>
                  </div>
                  <div class="record-footer">
                    <span>Pending Incoming (PO): <strong>${p.pendingIncomingCartons} ${esc(p.unitLabel)}s</strong></span>
                    <span>Low-Stock Alert: &le; ${p.lowStockThreshold}</span>
                  </div>
                </div>
              `;
            })
            .join('');

    const poHtml =
      pos.length === 0
        ? '<p class="record-sub">No Factory Purchase Orders created yet.</p>'
        : pos
            .map((po) => {
              const isVoid = po.status === 'void';
              const itemsText = po.items
                .map((it) => {
                  const pr = products.find((p) => p.id === it.productId);
                  return `${pr ? pr.name : 'Product'}: ${it.receivedCartons}/${it.orderedCartons}`;
                })
                .join(' • ');
              const hasAnyReceived = po.items.some((i) => i.receivedCartons > 0);
              return `
                <div class="record-item ${isVoid ? 'is-void' : ''}">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(po.factoryName)}</div>
                      <div class="record-sub">${fmtDate(po.orderDate)} &bull; ${esc(itemsText)}</div>
                      ${isVoid ? `<div class="record-sub" style="color:var(--danger);">VOIDED: ${esc(po.voidReason)}</div>` : ''}
                    </div>
                    <span class="badge ${po.status === 'received' ? 'badge-success' : po.status === 'partial' ? 'badge-warning' : isVoid ? 'badge-danger' : 'badge-info'}">${esc(po.status.toUpperCase())}</span>
                  </div>
                  ${
                    !isVoid
                      ? `
                        <div class="record-footer">
                          <span>${esc(po.note || 'Factory PO')}</span>
                          <div class="record-actions">
                            ${
                              po.status !== 'received'
                                ? `<button type="button" class="btn btn-sm btn-primary" data-d-action="receive-goods" data-id="${po.id}">
                                    <i data-lucide="clipboard-check"></i>
                                    <span>Receive Goods</span>
                                  </button>`
                                : ''
                            }
                            ${
                              !hasAnyReceived
                                ? `<button type="button" class="btn btn-sm btn-danger" data-d-action="void-po" data-id="${po.id}">
                                    <i data-lucide="ban"></i>
                                    <span>Void</span>
                                  </button>`
                                : ''
                            }
                          </div>
                        </div>
                      `
                      : ''
                  }
                </div>
              `;
            })
            .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Inventory &amp; Factory POs</h1>
            <p class="page-subtitle">POs track Pending Incoming Cartons; Goods Receipts add to Available Stock</p>
          </div>
        </div>
        ${renderActionStrip(store)}
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="boxes"></i> Product Catalog</h2>
          </div>
          <div class="record-list">${prodHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="truck"></i> Factory Purchase Orders</h2>
          </div>
          <div class="record-list">${poHtml}</div>
        </section>
      </div>
    `;

    bindActions(container, store, app);
  }

  function renderOrders(container, store, app) {
    const state = store.getState();
    const orders = state.distributor.customerOrders;
    const products = state.distributor.products;

    const listHtml =
      orders.length === 0
        ? `
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="shopping-cart"></i></div>
            <h3>No Customer Orders Yet</h3>
            <p>Create a wholesale order with Immediate Delivery or Scheduled Delivery. Available Stock is only deducted upon confirmed delivery.</p>
          </div>
        `
        : orders
            .map((o) => {
              const isVoid = o.status === 'void';
              const balance = Math.max(0, (Number(o.orderTotal) || 0) - (Number(o.amountPaid) || 0));
              const linesSummary = o.items
                .map((it) => {
                  const p = products.find((x) => x.id === it.productId);
                  return `${p ? p.name : 'Item'}: Ordered ${it.orderedCartons}, Delivered ${it.deliveredCartons}`;
                })
                .join(' • ');

              return `
                <div class="record-item ${isVoid ? 'is-void' : ''}">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(o.customerName)}</div>
                      <div class="record-sub">${fmtDate(o.orderDate)} &bull; ${esc(o.paymentMethod)}${o.customerPhone ? ' • ' + esc(o.customerPhone) : ''}</div>
                      <div class="record-sub">${esc(linesSummary)}</div>
                      ${isVoid ? `<div class="record-sub" style="color:var(--danger);">VOIDED: ${esc(o.voidReason)}</div>` : ''}
                    </div>
                    <div class="record-amount etb">${store.formatETB(o.orderTotal)}</div>
                  </div>
                  <div class="record-footer">
                    <div class="record-actions">
                      <span class="badge ${o.deliveryStatus === 'delivered' ? 'badge-success' : o.deliveryStatus === 'partial' ? 'badge-warning' : 'badge-info'}">
                        Delivery: ${esc(o.deliveryStatus)}
                      </span>
                      <span class="badge ${balance === 0 ? 'badge-success' : 'badge-warning'} etb">
                        ${balance === 0 ? 'Paid in Full' : 'Balance: ' + store.formatETB(balance)}
                      </span>
                      ${isVoid ? '<span class="badge badge-danger">VOID</span>' : ''}
                    </div>
                    ${
                      !isVoid
                        ? `
                          <div class="record-actions">
                            ${
                              o.deliveryStatus !== 'delivered'
                                ? `<button type="button" class="btn btn-sm btn-primary" data-d-action="confirm-delivery" data-id="${o.id}">
                                    <i data-lucide="package-check"></i>
                                    <span>Deliver</span>
                                  </button>`
                                : ''
                            }
                            ${
                              balance > 0
                                ? `<button type="button" class="btn btn-sm btn-secondary" data-d-action="record-payment" data-id="${o.id}">
                                    <i data-lucide="banknote"></i>
                                    <span>Pay</span>
                                  </button>`
                                : ''
                            }
                            <button type="button" class="btn btn-sm btn-danger" data-d-action="void-order" data-id="${o.id}">
                              <i data-lucide="ban"></i>
                              <span>Void</span>
                            </button>
                          </div>
                        `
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
            <h1 class="page-title">Customer Orders</h1>
            <p class="page-subtitle">Multi-item wholesale orders with partial delivery &amp; payment tracking</p>
          </div>
          <button type="button" class="btn btn-primary" data-d-action="new-order" ${products.length === 0 ? 'disabled' : ''}>
            <i data-lucide="shopping-bag"></i>
            <span>New Order</span>
          </button>
        </div>
      </div>
      <div class="record-list">${listHtml}</div>
    `;

    bindActions(container, store, app);
  }

  function renderCredit(container, store, app) {
    const state = store.getState();
    const creditOrders = state.distributor.customerOrders.filter(
      (o) => o.status !== 'void' && (Number(o.orderTotal) || 0) - (Number(o.amountPaid) || 0) > 0.01
    );
    const totalReceivable = creditOrders.reduce(
      (s, o) => s + Math.max(0, o.orderTotal - o.amountPaid),
      0
    );

    const creditHtml =
      creditOrders.length === 0
        ? `
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="check-circle-2"></i></div>
            <h3>Zero Outstanding Customer Credit</h3>
            <p>All active customer orders have been paid in full.</p>
          </div>
        `
        : creditOrders
            .map((o) => {
              const balance = Math.max(0, o.orderTotal - o.amountPaid);
              return `
                <div class="record-item">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(o.customerName)}</div>
                      <div class="record-sub">${fmtDate(o.orderDate)} &bull; Total: <span class="etb">${store.formatETB(o.orderTotal)}</span> &bull; Paid: <span class="etb">${store.formatETB(o.amountPaid)}</span></div>
                    </div>
                    <div class="record-amount etb negative">${store.formatETB(balance)}</div>
                  </div>
                  <div class="record-footer">
                    <span>${esc(o.customerPhone || 'No phone')}</span>
                    <button type="button" class="btn btn-sm btn-primary" data-d-action="record-payment" data-id="${o.id}">
                      <i data-lucide="banknote"></i>
                      <span>Record Customer Payment</span>
                    </button>
                  </div>
                </div>
              `;
            })
            .join('');

    const paymentsHtml =
      state.distributor.customerPayments.length === 0
        ? '<p class="record-sub">No customer payments recorded yet.</p>'
        : state.distributor.customerPayments
            .slice(0, 15)
            .map((p) => {
              const isVoid = p.status === 'void';
              return `
                <div class="record-item ${isVoid ? 'is-void' : ''}">
                  <div class="record-main">
                    <div class="record-info">
                      <div class="record-title">${esc(p.customerName)}</div>
                      <div class="record-sub">${fmtDate(p.date)} &bull; ${esc(p.method)}${p.note ? ' • ' + esc(p.note) : ''}</div>
                    </div>
                    <div class="record-amount etb positive">+${store.formatETB(p.amount)}</div>
                  </div>
                </div>
              `;
            })
            .join('');

    container.innerHTML = `
      <div class="page-header">
        <div class="page-title-row">
          <div>
            <h1 class="page-title">Customer Credit Ledger</h1>
            <p class="page-subtitle">Total Outstanding Receivable: <strong class="etb">${store.formatETB(totalReceivable)}</strong></p>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="credit-card"></i> Open Credit Balances</h2>
          </div>
          <div class="record-list">${creditHtml}</div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title"><i data-lucide="history"></i> Recent Payment Settlements</h2>
          </div>
          <div class="record-list">${paymentsHtml}</div>
        </section>
      </div>
    `;

    bindActions(container, store, app);
  }

  function bindActions(container, store, app) {
    container.querySelectorAll('[data-d-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.dAction;
        const id = btn.dataset.id;
        if (action === 'new-product') openNewProductModal(store, app);
        else if (action === 'new-po') openNewPOModal(store, app);
        else if (action === 'receive-goods') openGoodsReceiptModal(store, app, id);
        else if (action === 'void-po') openVoidPOModal(store, app, id);
        else if (action === 'new-order') openNewOrderModal(store, app);
        else if (action === 'confirm-delivery') openConfirmDeliveryModal(store, app, id);
        else if (action === 'record-payment') openRecordPaymentModal(store, app, id);
        else if (action === 'void-order') openVoidOrderModal(store, app, id);
      });
    });
  }

  // =========================================================================
  // Modals
  // =========================================================================
  function openNewProductModal(store, app) {
    app.openModal('Add Wholesale Product', `
      <form id="d-prod-form" class="form-stack">
        <div class="form-group">
          <label class="form-label" for="dp-name">Product Name (Carton / Box)</label>
          <input id="dp-name" class="form-control" type="text" required placeholder="Enter product name" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="dp-sku">SKU / Code</label>
            <input id="dp-sku" class="form-control" type="text" placeholder="Enter SKU or code" />
          </div>
          <div class="form-group">
            <label class="form-label" for="dp-unit">Unit Label</label>
            <input id="dp-unit" class="form-control" type="text" value="Carton" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="dp-cost">Cost Price (ETB)</label>
            <input id="dp-cost" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
          </div>
          <div class="form-group">
            <label class="form-label" for="dp-sell">Selling Price (ETB)</label>
            <input id="dp-sell" class="form-control etb" type="text" inputmode="decimal" required placeholder="0.00" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="dp-stock">Opening Available Cartons</label>
            <input id="dp-stock" class="form-control" type="number" min="0" value="0" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="dp-thresh">Low-Stock Threshold</label>
            <input id="dp-thresh" class="form-control" type="number" min="0" value="15" required />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Product</button>
      </form>
    `);

    document.getElementById('d-prod-form').addEventListener('submit', (e) => {
      e.preventDefault();
      store.addProduct({
        name: document.getElementById('dp-name').value,
        sku: document.getElementById('dp-sku').value,
        unitLabel: document.getElementById('dp-unit').value,
        costPrice: document.getElementById('dp-cost').value,
        sellingPrice: document.getElementById('dp-sell').value,
        availableCartons: document.getElementById('dp-stock').value,
        lowStockThreshold: document.getElementById('dp-thresh').value
      });
      app.closeModal();
      app.toast('Product added to catalog.');
      app.render();
    });
  }

  function openNewPOModal(store, app) {
    const products = store.getState().distributor.products;
    if (products.length === 0) return app.toast('Add a product first.', true);

    app.openModal('Create Factory Purchase Order (PO)', `
      <form id="d-po-form" class="form-stack">
        <div class="callout callout-accent">
          <i data-lucide="info"></i>
          <span>Creating a PO increases <strong>Pending Incoming Cartons</strong> only. Available Stock updates only when you confirm a Goods Receipt.</span>
        </div>
        <div class="form-group">
          <label class="form-label" for="po-factory">Factory / Supplier Name</label>
          <input id="po-factory" class="form-control" type="text" required placeholder="Enter supplier or factory name" />
        </div>
        <div class="form-group">
          <label class="form-label">Order Date (Ethiopian Calendar)</label>
          <div id="po-date-picker"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="po-prod">Product</label>
          <select id="po-prod" class="form-control" required>
            ${products.map((p) => `<option value="${p.id}">${esc(p.name)} (Avail: ${p.availableCartons})</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="po-qty">Ordered Cartons</label>
            <input id="po-qty" class="form-control" type="number" min="1" required placeholder="0" />
          </div>
          <div class="form-group">
            <label class="form-label" for="po-note">Note</label>
            <input id="po-note" class="form-control" type="text" placeholder="Optional PO reference" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Submit Purchase Order</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('po-date-picker'), 'po-date', store.todayISO());

    document.getElementById('d-po-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const prodId = document.getElementById('po-prod').value;
      const prod = products.find((p) => p.id === prodId);
      const res = store.createPurchaseOrder({
        factoryName: document.getElementById('po-factory').value,
        orderDate: document.getElementById('po-date').value,
        note: document.getElementById('po-note').value,
        items: [
          {
            productId: prodId,
            orderedCartons: document.getElementById('po-qty').value,
            unitCost: prod ? prod.costPrice : 0
          }
        ]
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Factory PO created (Pending Incoming updated).');
      app.render();
    });
  }

  function openGoodsReceiptModal(store, app, poId) {
    const state = store.getState();
    const po = state.distributor.purchaseOrders.find((p) => p.id === poId);
    if (!po) return;

    const rowsHtml = po.items
      .map((it) => {
        const prod = state.distributor.products.find((p) => p.id === it.productId);
        const remaining = it.orderedCartons - it.receivedCartons;
        if (remaining <= 0) return '';
        return `
          <div class="form-group">
            <label class="form-label">${esc(prod ? prod.name : 'Product')} (Remaining: ${remaining} cartons)</label>
            <input
              class="form-control gr-qty-input"
              type="number"
              min="0"
              max="${remaining}"
              value="${remaining}"
              data-product-id="${it.productId}"
            />
          </div>
        `;
      })
      .join('');

    app.openModal(`Confirm Goods Receipt — ${po.factoryName}`, `
      <form id="d-gr-form" class="form-stack">
        <div class="callout callout-accent">
          <i data-lucide="package-check"></i>
          <span>Supports partial receipts. Confirmed cartons move from Pending Incoming into Available Stock.</span>
        </div>
        ${rowsHtml}
        <div class="form-group">
          <label class="form-label" for="gr-note">Delivery / Truck Note</label>
          <input id="gr-note" class="form-control" type="text" placeholder="Delivery or vehicle note" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Confirm Goods Receipt</button>
      </form>
    `);

    document.getElementById('d-gr-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const items = Array.from(document.querySelectorAll('.gr-qty-input')).map((inp) => ({
        productId: inp.dataset.productId,
        receivedCartons: inp.value
      }));
      const res = store.confirmGoodsReceipt(poId, items, document.getElementById('gr-note').value);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Goods receipt confirmed; Available Stock increased.');
      app.render();
    });
  }

  function openNewOrderModal(store, app) {
    const products = store.getState().distributor.products;
    if (products.length === 0) return app.toast('Add a product first.', true);

    app.openModal('New Customer Order', `
      <form id="d-ord-form" class="form-stack">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="o-cust">Customer Name</label>
            <input id="o-cust" class="form-control" type="text" required placeholder="Enter customer name" />
          </div>
          <div class="form-group">
            <label class="form-label" for="o-phone">Phone (Optional)</label>
            <input id="o-phone" class="form-control" type="tel" placeholder="Phone number" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Order Line Items</label>
          <div id="o-lines-container" class="section-stack"></div>
          <button type="button" class="btn btn-sm btn-ghost" id="o-add-line-btn" style="align-self:flex-start;">
            <i data-lucide="plus"></i>
            <span>Add Another Product</span>
          </button>
        </div>

        <div class="record-item" style="background:var(--bg-muted);">
          <div class="record-main">
            <span class="record-title">Calculated Order Total</span>
            <span class="record-amount etb" id="o-calc-total">0.00 ETB</span>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="o-delivery-mode">Delivery Timing</label>
            <select id="o-delivery-mode" class="form-control">
              <option value="scheduled">Scheduled / Pending Delivery (Do NOT deduct stock yet)</option>
              <option value="immediate">Immediate Delivery Now (Deduct Available Stock)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="o-method">Payment Method</label>
            <select id="o-method" class="form-control">
              ${PAYMENT_METHODS.map((m) => `<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="o-paid">Amount Paid Now (ETB)</label>
          <input id="o-paid" class="form-control etb" type="text" inputmode="decimal" value="0" />
          <span class="form-hint">Leave 0 for full credit, or enter partial/full payment.</span>
        </div>
        <div class="form-group">
          <label class="form-label">Order Date (Ethiopian Calendar)</label>
          <div id="o-date-picker"></div>
        </div>

        <button type="submit" class="btn btn-primary btn-block">Create Customer Order</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('o-date-picker'), 'o-date', store.todayISO());

    const linesContainer = document.getElementById('o-lines-container');
    const calcTotalEl = document.getElementById('o-calc-total');

    function recalc() {
      let total = 0;
      linesContainer.querySelectorAll('.line-item-row').forEach((row) => {
        const pid = row.querySelector('.o-line-prod').value;
        const qty = parseInt(row.querySelector('.o-line-qty').value, 10) || 0;
        const p = products.find((x) => x.id === pid);
        if (p && qty > 0) total += qty * p.sellingPrice;
      });
      calcTotalEl.textContent = store.formatETB(total);
    }

    function addLine() {
      const row = document.createElement('div');
      row.className = 'line-item-row';
      row.innerHTML = `
        <select class="form-control o-line-prod">
          ${products.map((p) => `<option value="${p.id}">${esc(p.name)} (${p.availableCartons} avail &bull; ${store.formatNumber(p.sellingPrice)} ETB)</option>`).join('')}
        </select>
        <input class="form-control o-line-qty" type="number" min="1" value="1" aria-label="Cartons" />
        <button type="button" class="icon-btn o-remove-line" aria-label="Remove line" title="Remove">
          <i data-lucide="trash-2"></i>
        </button>
      `;
      linesContainer.appendChild(row);
      row.querySelector('.o-line-prod').addEventListener('change', recalc);
      row.querySelector('.o-line-qty').addEventListener('input', recalc);
      row.querySelector('.o-remove-line').addEventListener('click', () => {
        if (linesContainer.children.length > 1) {
          row.remove();
          recalc();
        }
      });
      app.refreshIcons();
      recalc();
    }

    addLine();
    document.getElementById('o-add-line-btn').addEventListener('click', addLine);

    document.getElementById('d-ord-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const items = Array.from(linesContainer.querySelectorAll('.line-item-row')).map((row) => {
        const pid = row.querySelector('.o-line-prod').value;
        const p = products.find((x) => x.id === pid);
        return {
          productId: pid,
          orderedCartons: row.querySelector('.o-line-qty').value,
          unitPrice: p ? p.sellingPrice : 0
        };
      });

      const res = store.createCustomerOrder({
        customerName: document.getElementById('o-cust').value,
        customerPhone: document.getElementById('o-phone').value,
        orderDate: document.getElementById('o-date').value,
        paymentMethod: document.getElementById('o-method').value,
        amountPaid: document.getElementById('o-paid').value,
        deliverImmediately: document.getElementById('o-delivery-mode').value === 'immediate',
        items
      });

      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Customer order saved.');
      app.render();
    });
  }

  function openConfirmDeliveryModal(store, app, orderId) {
    const state = store.getState();
    const order = state.distributor.customerOrders.find((o) => o.id === orderId);
    if (!order) return;

    const rowsHtml = order.items
      .map((it) => {
        const prod = state.distributor.products.find((p) => p.id === it.productId);
        const remaining = it.orderedCartons - it.deliveredCartons;
        if (remaining <= 0) return '';
        const avail = prod ? prod.availableCartons : 0;
        return `
          <div class="form-group">
            <label class="form-label">${esc(prod ? prod.name : 'Product')}</label>
            <span class="form-hint">Ordered: ${it.orderedCartons} &bull; Delivered: ${it.deliveredCartons} &bull; Remaining: ${remaining} &bull; Available Stock: ${avail}</span>
            <input
              class="form-control del-qty-input"
              type="number"
              min="0"
              max="${Math.min(remaining, avail)}"
              value="${Math.min(remaining, avail)}"
              data-product-id="${it.productId}"
            />
          </div>
        `;
      })
      .join('');

    app.openModal(`Confirm Delivery — ${order.customerName}`, `
      <form id="d-del-form" class="form-stack">
        <div class="callout callout-accent">
          <i data-lucide="package-check"></i>
          <span>Supports partial delivery. Only the confirmed delivered cartons below will be deducted from Available Stock.</span>
        </div>
        ${rowsHtml}
        <button type="submit" class="btn btn-primary btn-block">Confirm Delivery &amp; Deduct Stock</button>
      </form>
    `);

    document.getElementById('d-del-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const items = Array.from(document.querySelectorAll('.del-qty-input')).map((inp) => ({
        productId: inp.dataset.productId,
        deliverCartons: inp.value
      }));
      const res = store.confirmDelivery(orderId, items);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Delivery confirmed and stock updated.');
      app.render();
    });
  }

  function openRecordPaymentModal(store, app, orderId) {
    const order = store.getState().distributor.customerOrders.find((o) => o.id === orderId);
    if (!order) return;
    const outstanding = Math.max(0, order.orderTotal - order.amountPaid);

    app.openModal(`Record Customer Payment — ${order.customerName}`, `
      <form id="d-pay-form" class="form-stack">
        <div class="record-item" style="background:var(--bg-muted);">
          <div class="record-main">
            <span class="record-title">Outstanding Balance</span>
            <span class="record-amount etb negative">${store.formatETB(outstanding)}</span>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="cp-amt">Payment Amount (ETB)</label>
            <input id="cp-amt" class="form-control etb" type="text" inputmode="decimal" value="${store.formatNumber(outstanding)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="cp-method">Method</label>
            <select id="cp-method" class="form-control">
              <option value="Cash">Cash</option>
              <option value="Telebirr">Telebirr</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Payment Date (Ethiopian Calendar)</label>
          <div id="cp-date-picker"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="cp-note">Reference / Note</label>
          <input id="cp-note" class="form-control" type="text" placeholder="Payment reference or note" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Customer Payment</button>
      </form>
    `);

    global.EthioCal.mountDatePicker(document.getElementById('cp-date-picker'), 'cp-date', store.todayISO());

    document.getElementById('d-pay-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.recordCustomerPayment(orderId, {
        amount: document.getElementById('cp-amt').value,
        method: document.getElementById('cp-method').value,
        date: document.getElementById('cp-date').value,
        note: document.getElementById('cp-note').value
      });
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Customer payment recorded.');
      app.render();
    });
  }

  function openVoidOrderModal(store, app, orderId) {
    app.openModal('Void Customer Order', `
      <form id="d-void-ord-form" class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>Voiding reverses this order, restores any delivered cartons back to Available Stock, and logs the reason in the Audit Trail.</span>
        </div>
        <div class="form-group">
          <label class="form-label" for="vo-reason">Void Reason</label>
          <input id="vo-reason" class="form-control" type="text" required placeholder="Enter reason for voiding" />
        </div>
        <button type="submit" class="btn btn-danger btn-block">Confirm Void Order</button>
      </form>
    `);

    document.getElementById('d-void-ord-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.voidCustomerOrder(orderId, document.getElementById('vo-reason').value);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Customer order voided.');
      app.render();
    });
  }

  function openVoidPOModal(store, app, poId) {
    app.openModal('Void Factory Purchase Order', `
      <form id="d-void-po-form" class="form-stack">
        <div class="callout callout-warning">
          <i data-lucide="alert-triangle"></i>
          <span>Voiding removes these cartons from Pending Incoming Stock and records the reason in the Audit Trail.</span>
        </div>
        <div class="form-group">
          <label class="form-label" for="vpo-reason">Void Reason</label>
          <input id="vpo-reason" class="form-control" type="text" required placeholder="Enter reason for voiding" />
        </div>
        <button type="submit" class="btn btn-danger btn-block">Confirm Void PO</button>
      </form>
    `);

    document.getElementById('d-void-po-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = store.voidPurchaseOrder(poId, document.getElementById('vpo-reason').value);
      if (!res.ok) return app.toast(res.error, true);
      app.closeModal();
      app.toast('Purchase Order voided.');
      app.render();
    });
  }

  global.BirrFlexDistributor = {
    getNavItems,
    render
  };
})(window);
