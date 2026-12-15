'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const pad = value => String(value).padStart(2, '0');
const clockText = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':');

function setMenu(open) {
  $('#menu').setAttribute('aria-expanded', open);
  $('#menu').setAttribute('aria-label', open ? '收起导航' : '打开导航');
  $('#links').classList.toggle('open', open);
}
$('#menu').onclick = () => {
  const open = !$('#links').classList.contains('open');
  setMenu(open);
  if (open) $('#links a').focus({preventScroll: true});
};
document.addEventListener('click', event => {
  if (!event.target.closest('#menu')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#links').classList.contains('open')) {
    setMenu(false);
    $('#menu').focus();
  }
});
$('header').addEventListener('focusout', event => {
  if (event.relatedTarget && !$('header').contains(event.relatedTarget)) setMenu(false);
});
matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false));

// 点按时间节点后继续走秒。拖动时间尺时停在所选时刻，方便对比读数。
const hour = 3600;
const goal = 16 * hour;
const lastMoment = goal + 20 * 60;
const slider = $('#elapsed');
const dialog = $('#confirmation');
let elapsed = +slider.value;
let mode = 'preview';
let countUp = false;
let clockInterval;
let draft = 0;
let saved = 0;
let checkpoint = null;

function at(seconds, withSeconds = false) {
  const fromMidnight = 19 * hour + seconds;
  const days = Math.floor(fromMidnight / (24 * hour));
  const day = days === 0 ? '当天' : days === 1 ? '次日' : '第 ' + (days + 1) + ' 天';
  return day + ' ' + clockText(fromMidnight % (24 * hour)).slice(0, withSeconds ? 8 : 5);
}
function durationLabel(seconds) {
  const hours = Math.floor(seconds / hour);
  const minutes = Math.floor(seconds / 60) % 60;
  return [hours && hours + ' 小时', minutes && minutes + ' 分钟'].filter(Boolean).join(' ') ||
    (seconds ? '不足 1 分钟' : '0 分钟');
}
function showClock() {
  const ready = mode === 'ready';
  const finished = mode === 'saved';
  const done = elapsed >= goal;
  $('#state').textContent = ready ? '准备开始断食' : finished ? '已保存到示例记录' : done ? '目标已完成' : '断食中';
  $('#readout').textContent = ready ? '16:8' : clockText(finished || countUp ? elapsed : Math.abs(goal - elapsed));
  $('#detail').textContent = ready ? '目标' : finished ? '实际时长' : countUp ?
    '已完成目标的 ' + Math.floor(elapsed / goal * 100) + '%' : done ? '超出目标' : '距离目标';
  $('#progress').setAttribute('stroke-dasharray', Math.min(100, elapsed / goal * 100) + ' 101');
  $('#progress').style.opacity = elapsed ? 1 : 0;
  $('#detail').classList.toggle('over', done && !finished && !countUp);
  $('#sample-time').textContent = at(elapsed);
  slider.max = Math.max(lastMoment, elapsed);
  slider.value = elapsed;
  slider.style.setProperty('--position', elapsed / slider.max * 100 + '%');
  slider.setAttribute('aria-valuetext', durationLabel(elapsed) + '，' + at(elapsed));
  for (const button of all('[data-seconds]')) button.setAttribute('aria-pressed', +button.dataset.seconds === checkpoint);
  $('#count-up').setAttribute('aria-pressed', countUp);
  $('#count-down').setAttribute('aria-pressed', !countUp);
  $('#finish').hidden = finished || ready;
  $('#finish').disabled = !elapsed;
  $('#start').hidden = !ready;
  $('#restart').hidden = ready;
  $('#modes').hidden = finished;
  $('#count-down').disabled = $('#count-up').disabled = ready;
  $('#timeline').hidden = finished;
  $('#result').hidden = !finished;
}
function jumpTo(seconds, nextMode) {
  clearInterval(clockInterval);
  mode = nextMode;
  checkpoint = mode === 'running' ? seconds : null;
  elapsed = seconds;
  showClock();
  if (mode === 'running') {
    const start = Date.now() - elapsed * 1000;
    clockInterval = setInterval(() => {
      elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
      showClock();
    }, 1000);
  }
}
$('#count-down').onclick = () => { countUp = false; showClock(); };
$('#count-up').onclick = () => { countUp = true; showClock(); };
for (const button of all('[data-seconds]')) {
  button.onclick = () => jumpTo(+button.dataset.seconds, 'running');
}
slider.oninput = () => jumpTo(+slider.value, +slider.value ? 'preview' : 'ready');
$('#restart').onclick = () => {
  countUp = false;
  jumpTo(0, 'ready');
  $('#start').focus({preventScroll: true});
};
$('#start').onclick = () => {
  jumpTo(0, 'running');
  $('#modes [aria-pressed=true]').focus({preventScroll: true});
};
$('#finish').onclick = () => {
  draft = elapsed;
  $('#duration').textContent = durationLabel(draft);
  $('#times').textContent = at(0, draft < 60) + ' — ' + at(draft, draft < 60);
  $('#save-note').textContent = saved ? '将替换上一笔示例，刷新后清除。' : '示例仅保存在本页，刷新后清除。';
  $('#cancel').textContent = mode === 'running' ? '继续断食' : '返回示例';
  dialog.showModal();
};
$('#cancel').onclick = () => dialog.close();
$('#save').onclick = () => {
  dialog.close();
  saved = draft;
  $('#result p').textContent = '已保存示例，实际时长 ' + durationLabel(saved) + '。';
  jumpTo(saved, 'saved');
  selectChart('duration', 0, 6);
  $('#result a').focus();
};
$('#result a').onclick = () => selectChart('duration', 0, 6);
showClock();

// 拖动、点击预设、加减及键盘操作共用同一组小时边界。
const dial = $('#plan-dial');
// 内圈的每格代表一小时，圆点之外的区域保留滚动。
$('#hour-marks').innerHTML = Array.from({length: 24}, (_, i) =>
  '<path transform="rotate(' + i * 15 + ' 160 160)" d="M160 54v' + (i % 6 ? 4 : 8) + '"/>'
).join('');
let hours = 16;
function chooseHours(value) {
  hours = Math.max(12, Math.min(23, value));
  const angle = hours * Math.PI / 12;
  const x = 160 + 133 * Math.sin(angle);
  const y = 160 - 133 * Math.cos(angle);
  $('#eating').setAttribute('d', 'M' + x + ' ' + y + ' A133 133 0 0 1 160 27');
  $('#handle').setAttribute('transform', 'translate(' + x + ' ' + y + ')');
  $('#plan-name').textContent = hours + ':' + (24 - hours);
  $('#ratio').textContent = '断食 ' + hours + ' 小时 · 进食 ' + (24 - hours) + ' 小时';
  $('#less').disabled = hours === 12;
  $('#more').disabled = hours === 23;
  dial.setAttribute('aria-valuenow', hours);
  dial.setAttribute('aria-valuetext', $('#ratio').textContent);
  for (const preset of all('[data-hours]')) preset.setAttribute('aria-pressed', +preset.dataset.hours === hours);
}
for (const preset of all('[data-hours]')) preset.onclick = () => chooseHours(+preset.dataset.hours);
$('#less').onclick = () => chooseHours(hours - 1);
$('#more').onclick = () => chooseHours(hours + 1);
dial.onkeydown = event => {
  const values = {ArrowLeft: hours - 1, ArrowDown: hours - 1, ArrowRight: hours + 1, ArrowUp: hours + 1, Home: 12, End: 23};
  if (!Object.hasOwn(values, event.key)) return;
  event.preventDefault();
  chooseHours(values[event.key]);
};
function pointToHour(event) {
  const rect = dial.getBoundingClientRect();
  const dx = event.clientX - rect.left - rect.width / 2;
  const dy = event.clientY - rect.top - rect.height / 2;
  if (Math.hypot(dx, dy) < rect.width * .23) return;
  // 越过 12 或 23 后沿右半圆移动，仍停在刚才抵达的端点。
  if (dx > 0) {
    if (hours <= 13 && dy > 0) chooseHours(12);
    else if (hours >= 22 && dy < 0) chooseHours(23);
    return;
  }
  chooseHours(Math.round(18 - 12 * Math.atan2(dy, -dx) / Math.PI));
}
dial.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || !event.target.closest('#handle')) return;
  dial.setPointerCapture(event.pointerId);
  dial.classList.add('dragging');
};
dial.onlostpointercapture = () => dial.classList.remove('dragging');
dial.onpointermove = event => {
  if (dial.hasPointerCapture(event.pointerId)) pointToHour(event);
};
chooseHours(16);

// 同一笔 16:8 计划。提醒示意取达标前一小时，切换示意不改变正在体验的计时。
const examples = {
  home: ['主屏幕小组件', $('#device-copy').innerText],
  lock: ['锁定屏幕实时活动', '开启实时活动后，在锁定屏幕\n就能查看计时状态和剩余时间。'],
  island: ['灵动岛', '在支持灵动岛的 iPhone 上，\n实时活动也能显示断食进度。'],
  reminder: ['达标前提醒', '定时提醒你开始，断食中自动跳过。\n达标前 1 小时和达标时可分别提醒。']
};
for (const tab of all('[data-device]')) tab.onclick = () => {
  const place = tab.dataset.device;
  const [label, copy] = examples[place];
  for (const button of all('[data-device]')) button.setAttribute('aria-pressed', button === tab);
  $('.devices').dataset.view = place;
  const detail = place === 'reminder' ? '10:00，距离断食目标还有 1 小时，预计在 11:00 达成目标。' :
    '16:8 断食中，距离目标 9 小时 41 分钟';
  $('.devices').setAttribute('aria-label', label + '示意，' + detail);
  $('#device-copy').innerText = copy;
};
$('.wallpaper').innerHTML = Array.from({length: 62}, (_, i) =>
  `<path d="M-100 ${310 + i * 6}C${205 + i * 3} ${525 - i * 6} ${200 + i} ${60 + i * 6} 540 ${60 + i * 6}"/>`
).join('');

// 固定样本止于 8 月 31 日（周日）。本次演示占用最后一格，重试只替换这笔样本。
const monthMinutes = [
  901, 969, 0, 840, 770, 964, 991, 0, 822, 960, 969, 801, 0, 965, 983, 653,
  777, 0, 814, 959, 972, 0, 897, 990, 958, 762, 0, 874, 982, 938
];
const weights = [68.5, 68.1, 68.2, 67.9, 68.3, 68.5, 68.3, 68.1, 68.6, 68.7, 68.4, 68.2,
  68.6, 68.1, 67.9, 68.4, 68.5, 68.9, 68.5, 68.4, 68.7, 68.3, 68.6, 68.7, 68.9, 68.3,
  68.1, 68.6, 68.4, 68.8, 68.6];
const periods = all('[data-period]');
const plot = $('#plot');
let chart = 'duration';
let period = 0;
let selected = -1;
let series = [];
const weekdays = '一二三四五六日';
const sumTime = days => days.reduce((sum, day) => sum + day.value, 0);
// 2024/09 至 2025/08，每天最多一笔，按结束日记入。示例用周一作为一周的开始。
const days = Array.from({length: 365}, (_, i) => {
  const day = new Date(Date.UTC(2024, 8, i + 1));
  const month = pad(day.getUTCMonth() + 1);
  const index = month === '08' ? day.getUTCDate() - 1 : (i * 7 + Math.floor(i / 7)) % monthMinutes.length;
  return {date: month + '/' + pad(day.getUTCDate()), month: day.getUTCFullYear() + '/' + month,
    tick: weekdays[(day.getUTCDay() + 6) % 7], value: (monthMinutes[index] || 0) * 60};
});

function fastingSeries() {
  days.at(-1).value = saved;
  if (chart === 'distribution') return days.slice(-98);
  if (period === 0) return days.slice(-7);
  if (period === 1) {
    const recent = days.slice(-35);
    return Array.from({length: 5}, (_, i) => {
      const week = recent.slice(i * 7, i * 7 + 7);
      return {date: week[0].date + ' - ' + week[6].date,
        tick: i === 4 ? '本周' : week[0].date, value: sumTime(week)};
    });
  }
  return Array.from(new Set(days.map(d => d.month)), date => ({
    date, tick: date.slice(-2), value: sumTime(days.filter(day => day.month === date))
  }));
}

function selectChart(next, span = 0, index = -1) {
  chart = next;
  period = span;
  selected = index;
  for (const tab of all('[data-chart]')) tab.setAttribute('aria-pressed', tab.dataset.chart === chart);
  periods.forEach((button, i) => {
    button.textContent = (chart === 'weight' ? ['30 天', '90 天', '全部'] : ['周', '月', '年'])[i];
    button.setAttribute('aria-pressed', i === period);
  });
  $('#periods').hidden = chart === 'distribution';
  $('#legend').hidden = chart !== 'distribution';
  plot.dataset.kind = chart;
  if (chart === 'weight') {
    // 每五天一个样本。
    series = weights.slice(-[6, 18, weights.length][period]).map((value, i, items) => {
      const day = new Date(Date.UTC(2025, 7, 31 - (items.length - 1 - i) * 5));
      const date = pad(day.getUTCMonth() + 1) + '/' + pad(day.getUTCDate());
      return {value, date, tick: date};
    });
  } else series = fastingSeries();
  plot.setAttribute('role', 'slider');
  plot.tabIndex = 0;
  plot.setAttribute('aria-label', '按方向键查看' + $('[data-chart][aria-pressed=true]').textContent);
  plot.setAttribute('aria-valuemin', 0);
  plot.setAttribute('aria-valuemax', series.length);
  drawChart();
}
function showMetric() {
  const point = series[selected];
  const weight = chart === 'weight';
  const grid = chart === 'distribution';
  const value = entry => weight ? entry.value.toFixed(1) + ' kg' : entry.value ? durationLabel(entry.value) : '暂无记录';
  let caption, metric;
  if (point) {
    caption = point.date;
    if (grid && point.value) caption += ' · 16:8 · ' + (point.value >= goal ? '达成目标' : '提前结束');
    metric = value(point);
  } else if (weight) {
    caption = '最近一次 · ' + series.at(-1).date;
    metric = value(series.at(-1));
  } else if (grid) {
    caption = '近 14 周';
    metric = series.filter(x => x.value).length + ' 天有记录';
  } else {
    caption = ['近 7 天', '近 5 周', '近 12 个月'][period] + ' · 总时长';
    const seconds = sumTime(series);
    metric = period === 2 ? (seconds / hour).toFixed(1) + ' 小时' : durationLabel(seconds);
  }
  $('#graph-label').textContent = caption;
  // 单位跟随读数，长时长保留在同一行。
  $('#metric').innerHTML = metric.replace(/小时|分钟|kg/g, '<small>$&</small>');
  $('#explore').textContent = point ? '再点同一处返回概览' : '点按或横滑查看数据';
  plot.setAttribute('aria-valuenow', selected + 1);
  plot.setAttribute('aria-valuetext', caption + '，' + metric);
}
// 绘制与命中测试共用同一坐标系，排除左侧星期列和右侧刻度列。
function gridLayout(w, h) {
  const size = Math.min((w - 24) / 14, h / 7);
  return {size, left: (w + 24 - size * 14) / 2, top: (h - size * 7) / 2};
}
function drawChart() {
  const w = plot.clientWidth;
  const h = plot.clientHeight;
  const n = series.length;
  const elements = [];
  function label(x, y, text, anchor = 'middle') {
    elements.push('<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + text + '</text>');
  }
  if (chart === 'distribution') {
    const {size, left, top} = gridLayout(w, h);
    const gap = size * .18;
    [...weekdays].forEach((day, i) => label(left - 15, top + size * (i + .5) + 4, day));
    series.forEach(({value}, i) => {
      const x = left + size * Math.floor(i / 7) + gap / 2;
      const y = top + size * (i % 7) + gap / 2;
      const color = value >= goal ? '#f6f6f6' : value ? '#888' : '#303030';
      elements.push(`<rect x="${x}" y="${y}" width="${size-gap}" height="${size-gap}" rx="3" fill="${color}"/>`);
      if (selected === i) elements.push(`<circle cx="${x+(size-gap)/2}" cy="${y+(size-gap)/2}" r="${size*.21}" fill="#111" stroke="white" stroke-width="2"/>`);
    });
  } else {
    const weight = chart === 'weight';
    // 长时间停留在计时页后，纵轴仍要容纳整笔记录，给选中标记留出空间。
    const max = weight ? 73 : Math.max([24, 120, 480][period],
      Math.ceil(Math.max(...series.map(item => item.value)) / hour * 1.08 / 4) * 4);
    const min = weight ? 63 : 0;
    const spacing = (w - 34) / n;
    const baseline = h - 28;
    const line = [];
    for (let j = 0; j <= 4; j++) {
      const y = j * baseline / 4;
      elements.push(`<path d="M0 ${y}H${w - 34}" stroke="#393939" stroke-dasharray="2 4"/>`);
      label(w, y + 4, max - (max - min) * j / 4, 'end');
    }
    series.forEach(({value, tick}, i) => {
      const x = (i + .5) * spacing;
      const y = baseline * (1 - ((weight ? value : value / hour) - min) / (max - min));
      if (weight) {
        line.push(x + ',' + y);
        elements.push(`<circle cx="${x}" cy="${y}" r="${i === selected ? 6 : 3}" fill="white"/>`);
      } else {
        const width = Math.min(spacing * .62, (w - 34) / 7 * .62);
        const height = value ? Math.max(2, baseline - y) : 4;
        elements.push(`<rect x="${x-width/2}" y="${baseline-height}" width="${width}" height="${height}" rx="${Math.min(5, width/4)}" class="${value ? 'bar' : ''} ${i === selected ? 'active' : ''}" fill="#444"/>`);
        if (selected === i) elements.push(`<circle cx="${x}" cy="${baseline-height-7}" r="3" fill="white"/>`);
      }
      const every = Math.max(1, Math.ceil((weight ? 62 : 23) / spacing));
      if (i % every === 0) label(x, h - 3, tick, weight && i === 0 ? 'start' : weight && i >= n-2 ? 'end' : 'middle');
    });
    if (weight) elements.push(`<polyline points="${line.join(' ')}" fill="none" stroke="white" stroke-width="2"/>`);
  }
  plot.innerHTML = '<svg aria-hidden="true">' + elements.join('') + '</svg>';
  showMetric();
}
for (const tab of all('[data-chart]')) tab.onclick = () => {
  if (chart !== tab.dataset.chart) selectChart(tab.dataset.chart);
};
periods.forEach((button, i) => {
  button.onclick = () => { if (period !== i) selectChart(chart, i); };
});
function itemAt(event) {
  const rect = plot.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (chart === 'distribution') {
    const {size, left, top} = gridLayout(plot.clientWidth, plot.clientHeight);
    const col = Math.floor((x - left) / size);
    const row = Math.floor((y - top) / size);
    return row < 0 || row > 6 || col < 0 || col > 13 ? -1 : col * 7 + row;
  }
  const index = Math.floor(x / (plot.clientWidth - 34) * series.length);
  return index >= 0 && index < series.length ? index : -1;
}
// 竖向手势由浏览器滚动页面。轻点同一格退出，横滑结束时保留最后一格。
let drag;
plot.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = {x: event.clientX, y: event.clientY, moved: false};
  plot.setPointerCapture(event.pointerId);
};
plot.onpointermove = event => {
  if (!drag || !event.isPrimary) return;
  if (!drag.moved) {
    const dx = Math.abs(event.clientX - drag.x);
    const dy = Math.abs(event.clientY - drag.y);
    if (Math.max(dx, dy) < 5) return;
    if (dy > dx) { drag = null; return; }
    drag.moved = true;
  }
  const index = itemAt(event);
  if (index >= 0 && index !== selected) { selected = index; drawChart(); }
};
plot.onpointerup = event => {
  if (!drag || !event.isPrimary) return;
  const index = itemAt(event);
  if (index >= 0) {
    selected = !drag.moved && selected === index ? -1 : index;
    drawChart();
  }
  drag = null;
};
plot.onpointercancel = () => { drag = null; };
plot.onkeydown = event => {
  const end = series.length - 1;
  const values = {ArrowRight: selected + 1, ArrowLeft: selected - 1,
    ArrowUp: selected + 1, ArrowDown: selected - 1, Home: -1, End: end, Escape: -1};
  if (!Object.hasOwn(values, event.key)) return;
  event.preventDefault();
  selected = Math.max(-1, Math.min(end, values[event.key]));
  drawChart();
};
selectChart('duration');
new ResizeObserver(drawChart).observe(plot);
