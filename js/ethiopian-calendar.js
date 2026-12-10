(function (global) {
  'use strict';

  const JD_EPOCH_OFFSET_AMETE_MIHRET = 1723856;

  const MONTHS = [
    { num: 1, en: 'Meskerem', am: 'መስከረም' },
    { num: 2, en: 'Tikimt', am: 'ጥቅምት' },
    { num: 3, en: 'Hidar', am: 'ሕዳር' },
    { num: 4, en: 'Tahsas', am: 'ታህሳስ' },
    { num: 5, en: 'Tir', am: 'ጥር' },
    { num: 6, en: 'Yekatit', am: 'የካቲት' },
    { num: 7, en: 'Megabit', am: 'መጋቢት' },
    { num: 8, en: 'Miyazia', am: 'ሚያዝያ' },
    { num: 9, en: 'Ginbot', am: 'ግንቦት' },
    { num: 10, en: 'Sene', am: 'ሰኔ' },
    { num: 11, en: 'Hamle', am: 'ሐምሌ' },
    { num: 12, en: 'Nehase', am: 'ነሐሴ' },
    { num: 13, en: 'Pagume', am: 'ጳጉሜ' }
  ];

  const GREGORIAN_MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  function isEthiopianLeapYear(ecYear) {
    return Number(ecYear) % 4 === 3;
  }

  function getDaysInECMonth(ecYear, ecMonth) {
    const m = Number(ecMonth);
    if (m === 13) {
      return isEthiopianLeapYear(ecYear) ? 6 : 5;
    }
    return 30;
  }

  function parseGregorianInput(input) {
    if (input instanceof Date) {
      return {
        year: input.getFullYear(),
        month: input.getMonth() + 1,
        day: input.getDate()
      };
    }
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) {
      const parts = input.slice(0, 10).split('-');
      return {
        year: parseInt(parts[0], 10),
        month: parseInt(parts[1], 10),
        day: parseInt(parts[2], 10)
      };
    }
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate()
    };
  }

  function gregorianToJDN(gy, gm, gd) {
    const a = Math.floor((14 - gm) / 12);
    const y = gy + 4800 - a;
    const m = gm + 12 * a - 3;
    return (
      gd +
      Math.floor((153 * m + 2) / 5) +
      365 * y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) -
      32045
    );
  }

  function jdnToGregorian(jdn) {
    const f = jdn + 1401 + Math.floor((Math.floor((4 * jdn + 274277) / 146097) * 3) / 4) - 38;
    const e = 4 * f + 3;
    const g = Math.floor((e % 1461) / 4);
    const h = 5 * g + 2;
    const day = Math.floor((h % 153) / 5) + 1;
    const month = ((Math.floor(h / 153) + 2) % 12) + 1;
    const year = Math.floor(e / 1461) - 4716 + Math.floor((12 + 2 - month) / 12);
    return { year, month, day };
  }

  function jdnToEthiopian(jdn) {
    const r = (jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) % 1461;
    const n = (r % 365) + 365 * Math.floor(r / 1460);
    const year =
      4 * Math.floor((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) / 1461) +
      Math.floor(r / 365) -
      Math.floor(r / 1460);
    const month = Math.floor(n / 30) + 1;
    const day = (n % 30) + 1;
    return { year, month, day };
  }

  function ethiopianToJDN(ecYear, ecMonth, ecDay) {
    return (
      JD_EPOCH_OFFSET_AMETE_MIHRET +
      365 +
      365 * (ecYear - 1) +
      Math.floor(ecYear / 4) +
      30 * ecMonth +
      ecDay -
      31
    );
  }

  function toEthiopian(gregorianDate) {
    const g = parseGregorianInput(gregorianDate);
    const jdn = gregorianToJDN(g.year, g.month, g.day);
    const ec = jdnToEthiopian(jdn);
    const mObj = MONTHS[ec.month - 1] || MONTHS[0];
    const dd = String(ec.day).padStart(2, '0');
    const mm = String(ec.month).padStart(2, '0');

    return {
      year: ec.year,
      month: ec.month,
      day: ec.day,
      monthName: mObj.en,
      monthNameAm: mObj.am,
      formatted: `${mObj.en} ${ec.day}, ${ec.year} E.C.`,
      formattedAm: `${mObj.am} ${ec.day}, ${ec.year} ዓ.ም.`,
      shortFormatted: `${dd}/${mm}/${ec.year}`,
      isoEC: `${ec.year}-${mm}-${dd} E.C.`
    };
  }

  function toGregorian(ecYear, ecMonth, ecDay) {
    const y = parseInt(ecYear, 10);
    const m = Math.min(13, Math.max(1, parseInt(ecMonth, 10) || 1));
    const maxD = getDaysInECMonth(y, m);
    const d = Math.min(maxD, Math.max(1, parseInt(ecDay, 10) || 1));
    const jdn = ethiopianToJDN(y, m, d);
    const g = jdnToGregorian(jdn);
    return `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
  }

  function todayEC() {
    return toEthiopian(new Date());
  }

  function formatGregorianShort(isoDateString) {
    if (!isoDateString || !/^\d{4}-\d{2}-\d{2}/.test(isoDateString)) return '';
    const g = parseGregorianInput(isoDateString);
    return `${GREGORIAN_MONTHS_SHORT[g.month - 1]} ${g.day}, ${g.year}`;
  }

  function getDisplayStyle() {
    if (global.BirrFlexStore && typeof global.BirrFlexStore.getState === 'function') {
      const st = global.BirrFlexStore.getState();
      if (st && st.settings && st.settings.dateStyle) {
        return st.settings.dateStyle;
      }
    }
    return 'en';
  }

  function formatEC(isoDateString, options) {
    if (!isoDateString) return '';
    const opts = options || {};
    const ec = toEthiopian(isoDateString);
    const style = opts.style || getDisplayStyle();

    let mainText = ec.formatted;
    if (opts.compact) {
      mainText = ec.shortFormatted;
    } else if (style === 'am') {
      mainText = ec.formattedAm;
    }

    if (opts.withGregorian) {
      const gShort = formatGregorianShort(isoDateString);
      return gShort ? `${mainText} (${gShort})` : mainText;
    }
    return mainText;
  }

  function isSameECMonth(isoDate1, isoDate2) {
    if (!isoDate1 || !isoDate2) return false;
    const ec1 = toEthiopian(isoDate1);
    const ec2 = toEthiopian(isoDate2);
    return ec1.year === ec2.year && ec1.month === ec2.month;
  }

  /**
   * Renders a custom interactive 7-column Ethiopian Calendar Date Picker
   * and keeps a hidden Gregorian ISO input (YYYY-MM-DD) in sync.
   */
  function mountDatePicker(containerEl, hiddenInputId, initialISO, options) {
    if (!containerEl) return;
    const opts = options || {};
    const today = todayEC();
    const initialEC = initialISO ? toEthiopian(initialISO) : today;
    const style = opts.style || getDisplayStyle();

    const minYear = opts.minYear || Math.min(2015, initialEC.year - 2);
    const maxYear = opts.maxYear || Math.max(2025, initialEC.year + 3);
    const initialISOVal = initialISO || toGregorian(initialEC.year, initialEC.month, initialEC.day);

    let selectedYear = initialEC.year;
    let selectedMonth = initialEC.month;
    let selectedDay = initialEC.day;
    let viewYear = initialEC.year;
    let viewMonth = initialEC.month;
    let isOpen = false;

    let yearOptions = '';
    for (let y = minYear; y <= maxYear; y++) {
      yearOptions += `<option value="${y}">${y} E.C.</option>`;
    }

    containerEl.innerHTML = `
      <div class="ec-cal-wrap">
        <input type="hidden" id="${hiddenInputId}" value="${initialISOVal}" />
        <button type="button" class="form-control ec-cal-trigger" aria-expanded="false">
          <span class="ec-cal-trigger-text"></span>
          <svg class="ec-cal-trigger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        </button>
        <div class="form-hint ec-picker-preview"></div>
        <div class="ec-cal-popover hidden" role="dialog" aria-label="Ethiopian Calendar Picker">
          <div class="ec-cal-nav">
            <button type="button" class="ec-cal-arrow ec-cal-prev" aria-label="Previous Ethiopian Month">&#8249;</button>
            <div class="ec-cal-title-group">
              <span class="ec-cal-month-label"></span>
              <select class="ec-cal-year-sel" aria-label="Ethiopian Year">${yearOptions}</select>
            </div>
            <button type="button" class="ec-cal-arrow ec-cal-next" aria-label="Next Ethiopian Month">&#8250;</button>
          </div>
          <div class="ec-cal-weekdays">
            <span>እሁድ</span><span>ሰኞ</span><span>ማክሰኞ</span><span>ዕሮብ</span><span>ሐሙስ</span><span>አርብ</span><span>ቅዳሜ</span>
          </div>
          <div class="ec-cal-days"></div>
          <div class="ec-cal-footer">
            <button type="button" class="btn btn-sm btn-ghost ec-cal-today">Today</button>
            <button type="button" class="btn btn-sm btn-secondary ec-cal-close">Done</button>
          </div>
        </div>
      </div>
    `;

    const wrap = containerEl.querySelector('.ec-cal-wrap');
    const hiddenInp = containerEl.querySelector('#' + hiddenInputId);
    const triggerBtn = containerEl.querySelector('.ec-cal-trigger');
    const triggerText = containerEl.querySelector('.ec-cal-trigger-text');
    const previewEl = containerEl.querySelector('.ec-picker-preview');
    const popover = containerEl.querySelector('.ec-cal-popover');
    const monthLabel = containerEl.querySelector('.ec-cal-month-label');
    const yearSel = containerEl.querySelector('.ec-cal-year-sel');
    const daysGrid = containerEl.querySelector('.ec-cal-days');
    const prevBtn = containerEl.querySelector('.ec-cal-prev');
    const nextBtn = containerEl.querySelector('.ec-cal-next');
    const todayBtn = containerEl.querySelector('.ec-cal-today');
    const closeBtn = containerEl.querySelector('.ec-cal-close');

    function syncSelectedDisplay() {
      const iso = toGregorian(selectedYear, selectedMonth, selectedDay);
      hiddenInp.value = iso;
      const ecLabel = formatEC(iso, { style });
      const gLabel = formatGregorianShort(iso);
      triggerText.textContent = ecLabel;
      previewEl.textContent = `Gregorian: ${gLabel}`;
    }

    function renderGrid() {
      const mObj = MONTHS[viewMonth - 1] || MONTHS[0];
      monthLabel.textContent = style === 'am' ? mObj.am : mObj.en;
      yearSel.value = String(viewYear);

      const maxDays = getDaysInECMonth(viewYear, viewMonth);
      const firstISO = toGregorian(viewYear, viewMonth, 1);
      const startWeekday = new Date(firstISO + 'T12:00:00').getDay();

      let html = '';
      for (let i = 0; i < startWeekday; i++) {
        html += '<span class="ec-cal-empty"></span>';
      }
      for (let d = 1; d <= maxDays; d++) {
        const isSel = d === selectedDay && viewMonth === selectedMonth && viewYear === selectedYear;
        const isToday = d === today.day && viewMonth === today.month && viewYear === today.year;
        const cls = 'ec-cal-day' + (isSel ? ' selected' : '') + (isToday ? ' today' : '');
        html += `<button type="button" class="${cls}" data-ec-day="${d}">${d}</button>`;
      }
      daysGrid.innerHTML = html;

      daysGrid.querySelectorAll('[data-ec-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedYear = viewYear;
          selectedMonth = viewMonth;
          selectedDay = parseInt(btn.dataset.ecDay, 10);
          syncSelectedDisplay();
          setOpen(false);
        });
      });
    }

    function setOpen(open) {
      isOpen = open;
      popover.classList.toggle('hidden', !isOpen);
      triggerBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (isOpen) {
        viewYear = selectedYear;
        viewMonth = selectedMonth;
        renderGrid();
      }
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(!isOpen);
    });

    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      viewMonth -= 1;
      if (viewMonth < 1) {
        viewMonth = 13;
        viewYear = Math.max(minYear, viewYear - 1);
      }
      renderGrid();
    });

    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      viewMonth += 1;
      if (viewMonth > 13) {
        viewMonth = 1;
        viewYear = Math.min(maxYear, viewYear + 1);
      }
      renderGrid();
    });

    yearSel.addEventListener('change', () => {
      viewYear = parseInt(yearSel.value, 10);
      renderGrid();
    });

    todayBtn.addEventListener('click', () => {
      const tNow = todayEC();
      selectedYear = tNow.year;
      selectedMonth = tNow.month;
      selectedDay = tNow.day;
      viewYear = tNow.year;
      viewMonth = tNow.month;
      syncSelectedDisplay();
      setOpen(false);
    });

    closeBtn.addEventListener('click', () => setOpen(false));

    document.addEventListener('click', (e) => {
      if (isOpen && !wrap.contains(e.target)) {
        setOpen(false);
      }
    });

    syncSelectedDisplay();
  }

  function openCalendarModal(app, initialISO) {
    if (!app || typeof app.openModal !== 'function') return;
    const today = todayEC();
    const initialEC = initialISO ? toEthiopian(initialISO) : today;
    const style = getDisplayStyle();
    const minYear = Math.min(2015, initialEC.year - 2);
    const maxYear = Math.max(2025, initialEC.year + 3);

    let selectedYear = initialEC.year;
    let selectedMonth = initialEC.month;
    let selectedDay = initialEC.day;
    let viewYear = initialEC.year;
    let viewMonth = initialEC.month;

    let yearOptions = '';
    for (let y = minYear; y <= maxYear; y++) {
      yearOptions += `<option value="${y}">${y} E.C.</option>`;
    }

    app.openModal('Ethiopian Calendar', `
      <div class="ec-cal-modal-wrap">
        <div class="ec-cal-nav">
          <button type="button" class="ec-cal-arrow" id="ec-modal-prev" aria-label="Previous Ethiopian Month">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <div class="ec-cal-title-group">
            <span class="ec-cal-month-label" id="ec-modal-month-lbl"></span>
            <select class="ec-cal-year-sel" id="ec-modal-year-sel" aria-label="Ethiopian Year">${yearOptions}</select>
          </div>
          <button type="button" class="ec-cal-arrow" id="ec-modal-next" aria-label="Next Ethiopian Month">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
        <div class="ec-cal-weekdays">
          <span>እሁድ</span><span>ሰኞ</span><span>ማክሰኞ</span><span>ዕሮብ</span><span>ሐሙስ</span><span>አርብ</span><span>ቅዳሜ</span>
        </div>
        <div class="ec-cal-days" id="ec-modal-days"></div>
        <div class="ec-cal-footer">
          <div class="form-hint" id="ec-modal-preview"></div>
          <button type="button" class="btn btn-sm btn-primary" id="ec-modal-today">Today</button>
        </div>
      </div>
    `);

    const monthLbl = document.getElementById('ec-modal-month-lbl');
    const yearSel = document.getElementById('ec-modal-year-sel');
    const daysGrid = document.getElementById('ec-modal-days');
    const previewEl = document.getElementById('ec-modal-preview');

    function updatePreview() {
      const iso = toGregorian(selectedYear, selectedMonth, selectedDay);
      const ecLabel = formatEC(iso, { style });
      const gLabel = formatGregorianShort(iso);
      previewEl.textContent = `${ecLabel} (${gLabel})`;
    }

    function renderModalGrid() {
      const mObj = MONTHS[viewMonth - 1] || MONTHS[0];
      monthLbl.textContent = style === 'am' ? `${mObj.am} (${mObj.en})` : `${mObj.en} (${mObj.am})`;
      yearSel.value = String(viewYear);

      const maxDays = getDaysInECMonth(viewYear, viewMonth);
      const firstISO = toGregorian(viewYear, viewMonth, 1);
      const startWeekday = new Date(firstISO + 'T12:00:00').getDay();

      let html = '';
      for (let i = 0; i < startWeekday; i++) {
        html += '<span class="ec-cal-empty"></span>';
      }
      for (let d = 1; d <= maxDays; d++) {
        const isSel = d === selectedDay && viewMonth === selectedMonth && viewYear === selectedYear;
        const isToday = d === today.day && viewMonth === today.month && viewYear === today.year;
        const cls = 'ec-cal-day' + (isSel ? ' selected' : '') + (isToday ? ' today' : '');
        html += `<button type="button" class="${cls}" data-ec-modal-day="${d}">${d}</button>`;
      }
      daysGrid.innerHTML = html;

      daysGrid.querySelectorAll('[data-ec-modal-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedYear = viewYear;
          selectedMonth = viewMonth;
          selectedDay = parseInt(btn.dataset.ecModalDay, 10);
          renderModalGrid();
          updatePreview();
        });
      });
    }

    document.getElementById('ec-modal-prev').addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 1) {
        viewMonth = 13;
        viewYear = Math.max(minYear, viewYear - 1);
      }
      renderModalGrid();
    });

    document.getElementById('ec-modal-next').addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 13) {
        viewMonth = 1;
        viewYear = Math.min(maxYear, viewYear + 1);
      }
      renderModalGrid();
    });

    yearSel.addEventListener('change', () => {
      viewYear = parseInt(yearSel.value, 10);
      renderModalGrid();
    });

    document.getElementById('ec-modal-today').addEventListener('click', () => {
      const tNow = todayEC();
      selectedYear = tNow.year;
      selectedMonth = tNow.month;
      selectedDay = tNow.day;
      viewYear = tNow.year;
      viewMonth = tNow.month;
      renderModalGrid();
      updatePreview();
    });

    updatePreview();
    renderModalGrid();
  }

  global.EthioCal = {
    MONTHS,
    isEthiopianLeapYear,
    getDaysInECMonth,
    toEthiopian,
    toGregorian,
    todayEC,
    formatEC,
    formatGregorianShort,
    isSameECMonth,
    mountDatePicker,
    openCalendarModal
  };
})(window);
