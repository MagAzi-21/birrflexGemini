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
   * Renders a mobile-first 3-select Ethiopian Date Picker into a container
   * and keeps a hidden ISO input in sync.
   */
  function mountDatePicker(containerEl, hiddenInputId, initialISO, options) {
    if (!containerEl) return;
    const opts = options || {};
    const today = todayEC();
    const initialEC = initialISO ? toEthiopian(initialISO) : today;
    const style = opts.style || getDisplayStyle();

    const minYear = opts.minYear || Math.min(2017, initialEC.year);
    const maxYear = opts.maxYear || Math.max(2022, initialEC.year);

    const monthOptions = MONTHS.map((m) => {
      const label = style === 'am' ? `${m.am} (${m.en})` : m.en;
      return `<option value="${m.num}" ${m.num === initialEC.month ? 'selected' : ''}>${label}</option>`;
    }).join('');

    let yearOptions = '';
    for (let y = minYear; y <= maxYear; y++) {
      yearOptions += `<option value="${y}" ${y === initialEC.year ? 'selected' : ''}>${y}</option>`;
    }

    const initialISOVal = initialISO || toGregorian(initialEC.year, initialEC.month, initialEC.day);

    containerEl.innerHTML = `
      <input type="hidden" id="${hiddenInputId}" value="${initialISOVal}" />
      <div class="ec-picker-grid">
        <select class="form-control ec-month" aria-label="Ethiopian Month">${monthOptions}</select>
        <select class="form-control ec-day" aria-label="Ethiopian Day"></select>
        <select class="form-control ec-year" aria-label="Ethiopian Year">${yearOptions}</select>
      </div>
      <div class="form-hint ec-picker-preview"></div>
    `;

    const monthSel = containerEl.querySelector('.ec-month');
    const daySel = containerEl.querySelector('.ec-day');
    const yearSel = containerEl.querySelector('.ec-year');
    const hiddenInp = containerEl.querySelector('#' + hiddenInputId);
    const previewEl = containerEl.querySelector('.ec-picker-preview');

    function populateDays(selectedDay) {
      const y = parseInt(yearSel.value, 10);
      const m = parseInt(monthSel.value, 10);
      const maxDays = getDaysInECMonth(y, m);
      const clampedDay = Math.min(maxDays, Math.max(1, selectedDay || 1));

      let html = '';
      for (let d = 1; d <= maxDays; d++) {
        html += `<option value="${d}" ${d === clampedDay ? 'selected' : ''}>${d}</option>`;
      }
      daySel.innerHTML = html;
    }

    function sync() {
      const y = parseInt(yearSel.value, 10);
      const m = parseInt(monthSel.value, 10);
      const d = parseInt(daySel.value, 10);
      const iso = toGregorian(y, m, d);
      hiddenInp.value = iso;
      const ecLabel = formatEC(iso, { style });
      const gLabel = formatGregorianShort(iso);
      previewEl.textContent = `Selected: ${ecLabel} (${gLabel})`;
    }

    populateDays(initialEC.day);
    sync();

    monthSel.addEventListener('change', () => {
      populateDays(parseInt(daySel.value, 10));
      sync();
    });
    yearSel.addEventListener('change', () => {
      populateDays(parseInt(daySel.value, 10));
      sync();
    });
    daySel.addEventListener('change', sync);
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
    mountDatePicker
  };
})(window);
