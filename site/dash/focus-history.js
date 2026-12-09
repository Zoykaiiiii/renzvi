// Le tableau et le panneau lisent les mêmes totaux journaliers, sans réécrire les séances.
function focusHistoryWidget({ body, focusLogs, apercu }) {
  const total = el('strong', 'week-total');
  const hint = el('p', 'focus-week-caption');
  const weekSummary = el('div', 'focus-week-summary');
  weekSummary.append(total, hint);
  const breakdown = el('dl', 'focus-week-breakdown');
  const sources = [renzviT('focusFlight'), renzviT('focusTimer')].map(name => {
    const value = el('dd');
    const line = el('div');
    line.append(el('dt', '', name), value);
    breakdown.append(line);
    return value;
  });
  const openButton = button('ghost focus-history-open', renzviT('openFocusHistory'), () => ouvrir(body.parentElement.contains(document.activeElement) ? document.activeElement : openButton));
  const locale = document.documentElement.lang || 'fr';
  const dateLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const periods = [['7', 'focus7Days'], ['14', 'focus14Days'], ['month', 'focusThisMonth']];
  let dialog, refresh;
  const calendarDay = (now, offset) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
  const minutesOn = (date, logs) => logs.reduce((sum, log) => sum + (log[dayKey(date)] ?? 0), 0);

  const dateText = day => `${dateLabel.format(day.date)} · ${focusDurationLabel(day.minutes)}`;
  const graph = el('div', 'focus-week-graph');
  const bars = el('div', 'focus-history-bars');
  bars.setAttribute('role', 'group');
  bars.ariaLabel = renzviT('focusPerDay');
  const detail = el('p', 'focus-week-detail');
  detail.setAttribute('role', 'status');
  graph.append(bars, detail);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  let inspected;

  function dayButton(d, maximum, selectedKey, dayLabel, select) {
    const column = button('focus-history-day', '', () => select(d, column));
    column.dataset.day = d.key;
    if (!d.minutes) column.dataset.zero = '';
    column.ariaLabel = dateText(d);
    column.ariaPressed = String(d.key === selectedKey);
    const track = el('span', 'focus-history-track');
    const bar = el('i');
    bar.style.setProperty('--focus-value', `${100 * d.minutes / maximum}%`);
    track.append(bar);
    const label = el('span', 'focus-history-day-label', dayLabel);
    column.append(track, label);
    return column;
  }

  function draw() {
    const now = new Date(), logs = focusLogs();
    const sinceMonday = (now.getDay() + 6) % 7;
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = calendarDay(now, i - sinceMonday);
      return { date, key: dayKey(date), minutes: i <= sinceMonday ? minutesOn(date, logs) : 0 };
    });
    const sum = days.reduce((n, day) => n + day.minutes, 0);
    const maximum = Math.max(1, ...days.map(day => day.minutes));
    const selected = days.find(day => day.key === inspected) ?? days[sinceMonday];
    detail.textContent = dateText(selected);
    bars.replaceChildren(...days.map(day => dayButton(day, maximum, selected.key, weekday.format(day.date), (day, column) => {
      inspected = day.key;
      for (const b of bars.children) b.ariaPressed = String(b === column);
      detail.textContent = dateText(day);
    })));
    total.textContent = focusDurationLabel(sum);
    hint.textContent = renzviT(sum > 0 ? 'thisWeek' : 'emptyFocusWeek');
    sources.forEach((value, i) => {
      const minutes = days.slice(0, sinceMonday + 1).reduce((n, day) => n + (logs[i]?.[day.key] ?? 0), 0);
      value.textContent = focusDurationLabel(minutes);
    });
    refresh?.();
  }

  function ouvrir(trigger) {
    if (dialog?.open) return;
    let period = '7', selection;
    const content = el('div', 'focus-history-content');
    const summary = el('div', 'focus-history-summary');
    const amount = el('strong', 'focus-history-total');
    const tabs = el('div', 'choices focus-history-periods');
    tabs.setAttribute('role', 'group');
    tabs.ariaLabel = renzviT('focusPeriod');
    const buttons = periods.map(([id, label]) => button('', renzviT(label), () => {
      if (period === id) return;
      period = id;
      selection = undefined;
      renderPeriod();
    }));
    tabs.append(...buttons);
    summary.append(amount, tabs);
    const graph = el('div', 'focus-history-graph');
    const scale = el('div', 'focus-history-scale');
    scale.setAttribute('aria-hidden', 'true');
    const bars = el('div', 'focus-history-bars');
    bars.setAttribute('role', 'group');
    bars.ariaLabel = renzviT('focusPerDay');
    const detail = el('p', 'focus-history-detail');
    detail.setAttribute('role', 'status');
    const empty = el('p', 'focus-history-empty', renzviT('emptyFocusPeriod'));
    graph.append(scale, bars, empty);
    content.append(summary, graph, detail);

    function renderPeriod() {
      const now = new Date(), logs = focusLogs();
      const month = period === 'month';
      const start = month ? 1 - now.getDate() : 1 - Number(period);
      const count = month ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() : Number(period);
      const days = Array.from({ length: count }, (_, i) => {
        const date = calendarDay(now, start + i), key = dayKey(date);
        return { date, key, minutes: start + i > 0 ? 0 : minutesOn(date, logs) };
      });
      const sum = days.reduce((acc, d) => acc + d.minutes, 0);
      const maxSeconds = Math.round(Math.max(...days.map(d => d.minutes)) * 60);
      const maximum = Math.max(60, Math.ceil(maxSeconds / 3600) * 60);
      amount.textContent = focusDurationLabel(sum);
      empty.hidden = sum > 0;
      buttons.forEach((b, i) => b.ariaPressed = String(periods[i][0] === period));
      scale.replaceChildren(...[maximum, maximum / 2, 0].map(n => el('span', '', focusDurationLabel(n))));
      bars.style.setProperty('--focus-days', count);
      const labelEvery = month ? 5 : count === 14 ? 2 : 1;
      const selected = days.find(d => d.key === selection) ?? days.find(d => d.key === dayKey(now));
      detail.textContent = dateText(selected);
      bars.replaceChildren(...days.map((d, i) => {
        return dayButton(d, maximum, selected.key, i % labelEvery === 0 ? String(d.date.getDate()) : '', (day, column) => {
          selection = day.key;
          for (const b of bars.children) b.ariaPressed = String(b === column);
          detail.textContent = dateText(day);
        });
      }));
    }

    refresh = renderPeriod;
    renderPeriod();
    const panel = qFiche(renzviT('focusHistory'), content, {
      onClose: () => {
        if (dialog !== panel) return;
        refresh = undefined;
        dialog = undefined;
        trigger.focus({ preventScroll: true });
      },
    });
    dialog = panel;
    panel.classList.add('focus-history');
  }

  body.append(weekSummary, graph, breakdown, openButton);
  draw();
  if (!apercu) {
    document.addEventListener('renzvi:focus', draw);
    document.addEventListener('visibilitychange', draw);
  }
  return () => {
    dialog?.close();
    document.removeEventListener('renzvi:focus', draw);
    document.removeEventListener('visibilitychange', draw);
  };
}
