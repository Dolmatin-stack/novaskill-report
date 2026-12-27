(function () {
  'use strict';

  var DATA = {
    periods: {
      june: { label: 'Июнь', labelGen: 'июне', warm: 92, hot: 9 },
      july: { label: 'Июль', labelGen: 'июле', warm: 127, hot: 14 },
      august: { label: 'Август', labelGen: 'августе', warm: 176, hot: 18 }
    },
    periodOrder: ['june', 'july', 'august'],
    launch: {
      avgWarm: 420,
      peakWarm: 690,
      peakHot: 86,
      durationDays: 2
    },
    funnels: {
      warm: {
        title: 'Воронка: тёплые контакты (из 100)',
        badge: '7 оплат из 100',
        barClass: 'funnel-bar--warm',
        steps: [
          { label: 'Новые тёплые контакты', count: 100 },
          { label: 'Начали диалог', count: 64 },
          { label: 'Оформили заказ / внесли деньги', count: 18 },
          { label: 'Полностью оплатили за 14 дней', count: 7 }
        ]
      },
      hot: {
        title: 'Воронка: горячие заявки (из 100)',
        badge: '43 оплаты из 100',
        barClass: 'funnel-bar--hot',
        steps: [
          { label: 'Горячие заявки', count: 100 },
          { label: 'Начали диалог', count: 82 },
          { label: 'Оформили заказ / внесли деньги', count: 61 },
          { label: 'Полностью оплатили за 14 дней', count: 43 }
        ]
      }
    },
    staffing: {
      requiredHoursPerDay: 48,
      usefulHoursPerShift: 7,
      workDaysPerWeek: 7,
      shiftsPerWeek52: 5,
      shiftsPerWeek61: 6,
      reserveFactor: 1.25
    }
  };

  var state = {
    period: 'august',
    showLaunchPeak: false,
    funnelType: 'hot',
    managersInShift: 7
  };

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var lastModalTrigger = null;

  function fmtNum(value, decimals) {
    return Number(value).toFixed(decimals).replace('.', ',');
  }

  function formatPctDelta(current, base) {
    if (current === base) return { text: 'Базовый месяц', isBase: true };
    var pct = Math.round(((current - base) / base) * 100);
    return { text: (pct > 0 ? '+' : '') + pct + '% к июню', isBase: false };
  }

  function createSvgEl(tag, attrs, text) {
    var el = document.createElementNS(SVG_NS, tag);
    var key;
    if (attrs) {
      for (key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) {
          el.setAttribute(key, String(attrs[key]));
        }
      }
    }
    if (text !== undefined) el.textContent = String(text);
    return el;
  }

  function renderFlowChart() {
    var svg = document.getElementById('flowChart');
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var items = [];
    var i;
    for (i = 0; i < DATA.periodOrder.length; i++) {
      var key = DATA.periodOrder[i];
      var p = DATA.periods[key];
      items.push({
        key: key,
        label: p.label,
        warm: p.warm,
        hot: p.hot,
        isSelected: key === state.period,
        isPeak: false
      });
    }

    if (state.showLaunchPeak) {
      items.push({
        key: 'launchAvg',
        label: 'Запуск (ср.)',
        warm: DATA.launch.avgWarm,
        hot: null,
        isSelected: false,
        isPeak: true
      });
      items.push({
        key: 'launchPeak',
        label: 'Пик запуска',
        warm: DATA.launch.peakWarm,
        hot: DATA.launch.peakHot,
        isSelected: false,
        isPeak: true
      });
    }

    var maxVal = state.showLaunchPeak ? 750 : 210;
    var padLeft = 44;
    var padRight = 20;
    var padTop = 26;
    var padBottom = 46;
    var chartW = 640 - padLeft - padRight;
    var chartH = 280 - padTop - padBottom;
    var baseY = padTop + chartH;

    var ticks = state.showLaunchPeak ? [0, 200, 400, 600, 750] : [0, 50, 100, 150, 200];
    for (i = 0; i < ticks.length; i++) {
      var tVal = ticks[i];
      var y = baseY - (tVal / maxVal) * chartH;
      svg.appendChild(createSvgEl('line', {
        x1: padLeft,
        y1: y,
        x2: 640 - padRight,
        y2: y,
        stroke: tVal === 0 ? '#c7bcae' : '#dfd6c7',
        'stroke-width': 1,
        'stroke-dasharray': tVal === 0 ? 'none' : '4 4'
      }));
      svg.appendChild(createSvgEl('text', {
        x: padLeft - 8,
        y: y + 4,
        'text-anchor': 'end',
        'font-size': 11,
        fill: '#726c61'
      }, tVal));
    }

    var slotW = chartW / items.length;
    var barW = state.showLaunchPeak ? 28 : 42;
    var gap = 8;

    for (i = 0; i < items.length; i++) {
      var item = items[i];
      var centerX = padLeft + slotW * i + slotW / 2;
      var group = createSvgEl('g', {
        class: item.isPeak ? '' : 'chart-bar-group',
        'data-chart-period': item.isPeak ? '' : item.key
      });

      if (!item.isPeak) {
        group.setAttribute('tabindex', '0');
        group.setAttribute('role', 'button');
        group.setAttribute('aria-label', 'Выбрать период: ' + item.label + ' — ' + item.warm + ' тёплых, ' + item.hot + ' горячих');
        group.appendChild(createSvgEl('rect', {
          class: 'bar-hit',
          x: padLeft + slotW * i + 6,
          y: padTop - 16,
          width: slotW - 12,
          height: chartH + 54,
          rx: 10
        }));

        if (item.isSelected) {
          group.appendChild(createSvgEl('rect', {
            x: padLeft + slotW * i + 6,
            y: padTop - 16,
            width: slotW - 12,
            height: chartH + 54,
            rx: 10,
            fill: 'rgba(27, 94, 74, 0.06)',
            stroke: '#aed3c6',
            'stroke-width': 1
          }));
        }
      }

      var hasHot = item.hot !== null;
      var warmX = hasHot ? centerX - barW - gap / 2 : centerX - barW / 2;
      var hotX = centerX + gap / 2;

      var warmH = Math.max(4, (item.warm / maxVal) * chartH);
      var warmY = baseY - warmH;
      var warmFill = item.isPeak ? '#5c5549' : (item.isSelected ? '#b89762' : '#dfd2bc');

      group.appendChild(createSvgEl('rect', {
        x: warmX,
        y: warmY,
        width: barW,
        height: warmH,
        rx: 6,
        fill: warmFill
      }));
      group.appendChild(createSvgEl('text', {
        x: warmX + barW / 2,
        y: warmY - 7,
        'text-anchor': 'middle',
        'font-size': 12,
        'font-weight': item.isSelected || item.isPeak ? '700' : '600',
        fill: item.isPeak ? '#4f4b43' : (item.isSelected ? '#6b532c' : '#726c61')
      }, item.warm));

      if (hasHot) {
        var hotH = Math.max(4, (item.hot / maxVal) * chartH);
        var hotY = baseY - hotH;
        var hotFill = item.isPeak ? '#b83b2a' : (item.isSelected ? '#c45a1a' : '#e7c2a8');

        group.appendChild(createSvgEl('rect', {
          x: hotX,
          y: hotY,
          width: barW,
          height: hotH,
          rx: 6,
          fill: hotFill
        }));
        group.appendChild(createSvgEl('text', {
          x: hotX + barW / 2,
          y: hotY - 7,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-weight': item.isSelected || item.isPeak ? '700' : '600',
          fill: item.isPeak ? '#b83b2a' : (item.isSelected ? '#9e4210' : '#726c61')
        }, item.hot));
      }

      group.appendChild(createSvgEl('text', {
        x: centerX,
        y: baseY + 22,
        'text-anchor': 'middle',
        'font-size': 12.5,
        'font-weight': item.isSelected ? '700' : '500',
        fill: item.isSelected ? '#1c1b18' : '#4f4b43'
      }, item.label));

      if (!item.isPeak) {
        (function (periodKey) {
          group.addEventListener('click', function () {
            setPeriod(periodKey);
          });
          group.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              setPeriod(periodKey);
            }
          });
        })(item.key);
      }

      svg.appendChild(group);
    }
  }

  function renderPeriodSection() {
    var current = DATA.periods[state.period];
    var june = DATA.periods.june;

    var buttons = document.querySelectorAll('[data-period]');
    var i;
    for (i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var active = btn.getAttribute('data-period') === state.period;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    var warmDelta = formatPctDelta(current.warm, june.warm);
    var hotDelta = formatPctDelta(current.hot, june.hot);
    var ratio = current.warm / current.hot;
    var peakFactor = DATA.launch.peakWarm / current.warm;

    document.getElementById('kpiWarmValue').textContent = String(current.warm);
    var kpiWarmDelta = document.getElementById('kpiWarmDelta');
    kpiWarmDelta.textContent = warmDelta.text;
    kpiWarmDelta.classList.toggle('is-base', warmDelta.isBase);

    document.getElementById('kpiHotValue').textContent = String(current.hot);
    var kpiHotDelta = document.getElementById('kpiHotDelta');
    kpiHotDelta.textContent = hotDelta.text;
    kpiHotDelta.classList.toggle('is-base', hotDelta.isBase);

    document.getElementById('kpiRatioValue').textContent = fmtNum(ratio, 1);
    document.getElementById('kpiRatioMeta').textContent = 'в ' + current.labelGen + ' 2026';

    document.getElementById('kpiPeakFactor').textContent = fmtNum(peakFactor, 1) + '×';
    document.getElementById('kpiPeakMeta').textContent = 'пик ' + DATA.launch.peakWarm + ' контактов / ' + DATA.launch.peakHot + ' горячих';

    document.getElementById('chartNote').textContent =
      'Выбран: ' + current.label + ' 2026 (' + current.warm + ' тёплых и ' + current.hot + ' горячих/день). ' +
      (state.showLaunchPeak
        ? 'На графике добавлены дни живого запуска: среднее 420 контактов, максимум 690 (и 86 горячих заявок).'
        : 'Включите «Показать пик запуска», чтобы сравнить обычный месяц с нагрузкой в дни запуска (420–690 контактов).');

    renderFlowChart();
  }

  function renderFunnelSection() {
    var funnel = DATA.funnels[state.funnelType];
    var period = DATA.periods[state.period];

    var buttons = document.querySelectorAll('[data-funnel]');
    var i;
    for (i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var active = btn.getAttribute('data-funnel') === state.funnelType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    document.getElementById('funnelCardTitle').textContent = funnel.title;
    document.getElementById('funnelTotalBadge').textContent = funnel.badge;

    var container = document.getElementById('funnelSteps');
    while (container.firstChild) container.removeChild(container.firstChild);

    for (i = 0; i < funnel.steps.length; i++) {
      var step = funnel.steps[i];
      var prevCount = i === 0 ? step.count : funnel.steps[i - 1].count;
      var stepPct = i === 0 ? 100 : (step.count / prevCount) * 100;
      var dropped = i === 0 ? 0 : prevCount - step.count;

      var row = document.createElement('div');
      row.className = 'funnel-step';

      var head = document.createElement('div');
      head.className = 'funnel-step-head';

      var title = document.createElement('span');
      title.className = 'funnel-step-title';
      title.textContent = (i + 1) + '. ' + step.label;

      var nums = document.createElement('span');
      nums.className = 'funnel-step-nums';
      var strong = document.createElement('strong');
      strong.textContent = step.count + ' из 100';
      nums.appendChild(strong);
      nums.appendChild(document.createTextNode(' (' + step.count + '%)'));

      head.appendChild(title);
      head.appendChild(nums);

      var track = document.createElement('div');
      track.className = 'funnel-track';

      var bar = document.createElement('div');
      bar.className = 'funnel-bar ' + funnel.barClass;
      bar.style.width = step.count + '%';
      bar.textContent = step.count + '%';
      track.appendChild(bar);

      var meta = document.createElement('div');
      meta.className = 'funnel-step-meta';
      var leftMeta = document.createElement('span');
      var rightMeta = document.createElement('span');

      if (i === 0) {
        leftMeta.textContent = 'Стартовая база: 100 обращений';
        rightMeta.textContent = '100% на входе';
      } else {
        leftMeta.textContent = 'Конверсия этапа: ' + fmtNum(stepPct, 1) + '%';
        rightMeta.textContent = 'Отвалилось на шаге: ' + dropped;
      }

      meta.appendChild(leftMeta);
      meta.appendChild(rightMeta);

      row.appendChild(head);
      row.appendChild(track);
      row.appendChild(meta);
      container.appendChild(row);
    }

    var baseCount = state.funnelType === 'hot' ? period.hot : period.warm;
    var rate = state.funnelType === 'hot' ? 0.43 : 0.07;
    var payments = Math.round(baseCount * rate * 10) / 10;

    document.getElementById('impactPeriodLabel').textContent = period.label;
    document.getElementById('impactPaymentsValue').textContent = fmtNum(payments, 1);
    document.getElementById('impactPaymentsLabel').textContent =
      state.funnelType === 'hot'
        ? 'полных оплат в день из горячих заявок'
        : 'полных оплат в день из тёплых контактов';
    document.getElementById('impactFormulaText').textContent =
      baseCount + (state.funnelType === 'hot' ? ' горячих заявок/день × 43%' : ' тёплых контактов/день × 7%') +
      ' полной оплаты = ' + fmtNum(payments, 1) + ' оплат/день';
  }

  function renderStaffingSection() {
    var n = state.managersInShift;
    var s = DATA.staffing;
    var period = DATA.periods[state.period];

    var slider = document.getElementById('shiftSlider');
    slider.value = String(n);
    document.getElementById('shiftCountDisplay').textContent = String(n);

    var presets = document.querySelectorAll('.preset-btn');
    var i;
    for (i = 0; i < presets.length; i++) {
      var pVal = Number(presets[i].getAttribute('data-shift'));
      presets[i].classList.toggle('is-active', pVal === n);
    }

    var capacityHours = n * s.usefulHoursPerShift;
    var hoursPerManager = s.requiredHoursPerDay / n;
    var loadPct = Math.round((s.requiredHoursPerDay / capacityHours) * 100);
    var hoursDelta = capacityHours - s.requiredHoursPerDay;
    var base52 = Math.ceil((n * s.workDaysPerWeek) / s.shiftsPerWeek52);
    var withReserve = Math.ceil(base52 * s.reserveFactor);
    var base61 = Math.ceil((n * s.workDaysPerWeek) / s.shiftsPerWeek61);

    var statusText;
    var statusClass;
    var summary;

    if (n <= 6) {
      statusText = 'Дефицит';
      statusClass = 'status-deficit';
      summary = n + ' менеджеров в смене дают ' + capacityHours + ' полезных ч/день при потребности 48 ч — дефицит ' + Math.abs(hoursDelta) + ' ч. Нагрузка ' + fmtNum(hoursPerManager, 1) + ' ч на человека превышает норму 7,0 ч: вечерний SLA будет срываться, а очередь копиться.';
    } else if (n <= 8) {
      statusText = 'Баланс';
      statusClass = 'status-balance';
      summary = n + ' менеджеров в смене закрывают 48 полезных ч/день в пределах нормы (' + fmtNum(hoursPerManager, 1) + ' ч на человека, загрузка ' + loadPct + '%). ' +
        (n === 7
          ? 'Для защиты от отпусков и 2-дневных пиков запусков нужен резервный штат 12–13 человек.'
          : 'Запас ' + hoursDelta + ' ч/день сглаживает небольшие колебания без лишнего простоя.');
    } else {
      statusText = 'Резерв';
      statusClass = 'status-reserve';
      summary = n + ' менеджеров в смене создают мощность ' + capacityHours + ' ч/день (загрузка ' + loadPct + '%, запас +' + hoursDelta + ' ч). Такой буфер полезен на 2-дневных пиках запусков (420–690 контактов), но в обычные дни часть смены будет недозагружена.';
    }

    var statusBadge = document.getElementById('scenarioStatus');
    statusBadge.textContent = statusText;
    statusBadge.className = 'status-badge ' + statusClass;

    var barWidthPct = Math.min(100, (loadPct / 150) * 100);
    var loadBar = document.getElementById('loadBar');
    loadBar.style.width = barWidthPct.toFixed(1) + '%';
    loadBar.className = 'load-fill ' + statusClass;

    document.getElementById('loadPercentDisplay').textContent = loadPct + '%';
    document.getElementById('metricHoursPerManager').textContent = fmtNum(hoursPerManager, 1) + ' ч/день';
    document.getElementById('metricCapacityDelta').textContent = (hoursDelta >= 0 ? '+' : '−') + Math.abs(hoursDelta) + ' ч/день';
    document.getElementById('metricCapacityLabel').textContent = 'ёмкость ' + capacityHours + ' ч против ' + s.requiredHoursPerDay + ' ч';
    document.getElementById('metricMonthName').textContent = period.label;
    document.getElementById('metricContactsPerManager').textContent =
      fmtNum(period.warm / n, 1) + ' тёпл. + ' + fmtNum(period.hot / n, 1) + ' гор.';
    document.getElementById('metricHeadcount52').textContent = base52 + ' чел. (5/2)';
    document.getElementById('metricHeadcountDetails').textContent = 'с резервом +25%: ' + withReserve + ' · при 6/1: ' + base61;
    document.getElementById('scenarioSummary').textContent = summary;
  }

  function setPeriod(periodKey) {
    if (!DATA.periods[periodKey]) return;
    state.period = periodKey;
    renderPeriodSection();
    renderFunnelSection();
    renderStaffingSection();
  }

  function setFunnelType(type) {
    if (!DATA.funnels[type]) return;
    state.funnelType = type;
    renderFunnelSection();
  }

  function setManagersInShift(value) {
    var clamped = Math.max(4, Math.min(12, Math.round(Number(value) || 7)));
    state.managersInShift = clamped;
    renderStaffingSection();
  }

  function initControls() {
    var periodButtons = document.querySelectorAll('[data-period]');
    var i;
    for (i = 0; i < periodButtons.length; i++) {
      periodButtons[i].addEventListener('click', function () {
        setPeriod(this.getAttribute('data-period'));
      });
    }

    var peakToggle = document.getElementById('toggleLaunchPeak');
    peakToggle.addEventListener('change', function () {
      state.showLaunchPeak = peakToggle.checked;
      renderPeriodSection();
    });

    var funnelButtons = document.querySelectorAll('[data-funnel]');
    for (i = 0; i < funnelButtons.length; i++) {
      funnelButtons[i].addEventListener('click', function () {
        setFunnelType(this.getAttribute('data-funnel'));
      });
    }

    var slider = document.getElementById('shiftSlider');
    slider.addEventListener('input', function () {
      setManagersInShift(slider.value);
    });

    var presetButtons = document.querySelectorAll('.preset-btn');
    for (i = 0; i < presetButtons.length; i++) {
      presetButtons[i].addEventListener('click', function () {
        setManagersInShift(this.getAttribute('data-shift'));
      });
    }
  }

  function copyTextFallback(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } finally {
      document.body.removeChild(area);
    }
  }

  function initModal() {
    var modal = document.getElementById('recommendationModal');
    var openers = document.querySelectorAll('.js-open-recommendation');
    var closeBtn = document.getElementById('closeRecommendationBtn');
    var closeFooterBtn = document.getElementById('closeRecommendationFooterBtn');
    var copyBtn = document.getElementById('copySummaryBtn');
    var summaryEl = document.getElementById('executiveSummaryText');
    var i;

    function openModal(trigger) {
      lastModalTrigger = trigger || document.activeElement;
      modal.hidden = false;
      document.body.classList.add('modal-open');
      closeBtn.focus();
    }

    function closeModal() {
      modal.hidden = true;
      document.body.classList.remove('modal-open');
      if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
        lastModalTrigger.focus();
      }
    }

    for (i = 0; i < openers.length; i++) {
      openers[i].addEventListener('click', function () {
        openModal(this);
      });
    }

    closeBtn.addEventListener('click', closeModal);
    closeFooterBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) closeModal();
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !modal.hidden) closeModal();
    });

    copyBtn.addEventListener('click', function () {
      var text = summaryEl.textContent.trim();
      var defaultLabel = 'Скопировать вывод';

      function showCopied() {
        copyBtn.textContent = 'Скопировано ✓';
        window.setTimeout(function () {
          copyBtn.textContent = defaultLabel;
        }, 2000);
      }

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(showCopied, function () {
          copyTextFallback(text);
          showCopied();
        });
      } else {
        copyTextFallback(text);
        showCopied();
      }
    });
  }

  initControls();
  initModal();
  renderPeriodSection();
  renderFunnelSection();
  renderStaffingSection();
})();
