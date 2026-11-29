/* SOLCAT 资料库浏览器 v1.0 — 零依赖，自适应主题色
 * 依赖：window.SOLCAT_CASES（由 cases.js 提供）
 * 用法：把本文件内联进 index.html 的 </body> 前，自动挂载案例库标签页。
 */
(function () {
  'use strict';
  var DATA = window.SOLCAT_CASES;
  if (!DATA || !DATA.cases) return;

  // 读取项目主题色
  var css = getComputedStyle(document.documentElement);
  var ACCENT = (css.getPropertyValue('--accent') || '#5eead4').trim() || '#5eead4';
  var ACCENT2 = (css.getPropertyValue('--accent2') || '#a78bfa').trim() || '#a78bfa';

  // 每个案例实时生成专属 SVG 插画（seed 不同 → 配色/波形不同）
  function art(c) {
    var seed = c.seed || 0;
    var palettes = [
      [ACCENT, '#0a0e1a'], [ACCENT2, '#0a0e1a'], ['#fbbf24', '#12101f'],
      ['#f87171', '#1a0a0a'], ['#4ade80', '#081a10'], ['#60a5fa', '#0a1020']
    ];
    var p = palettes[seed % palettes.length];
    var lvl = c.level || '';
    var danger = /立即|危急|高危|紧急|急/.test(lvl);
    var warns = /建议|中度|就医|就诊/.test(lvl);
    var col = danger ? '#f87171' : (warns ? '#fbbf24' : p[0]);
    var h = 0; for (var i = 0; i < (c.diag || '').length; i++) h = (h * 31 + (c.diag || '').charCodeAt(i)) % 360;
    var rings = '', waves = '';
    for (var r = 0; r < 4; r++) rings += '<circle cx="180" cy="88" r="' + (34 + r * 20) + '" fill="none" stroke="' + p[0] + '" stroke-opacity="' + (0.22 - r * 0.045).toFixed(2) + '"/>';
    for (var w = 0; w < 12; w++) waves += (w ? ' ' : '') + (16 + w * 30) + ',' + (96 - ((seed * 13 + w * 29 + h) % 58));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="176" viewBox="0 0 360 176">'
      + '<defs><linearGradient id="bg' + seed + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + p[1] + '"/><stop offset="1" stop-color="#05060d"/></linearGradient></defs>'
      + '<rect width="360" height="176" fill="url(#bg' + seed + ')"/>'
      + '<g stroke="' + p[0] + '" stroke-opacity=".06">' + (function(){var s='';for(var x=0;x<=360;x+=24)s+='<line x1="'+x+'" y1="0" x2="'+x+'" y2="176"/>';for(var y=0;y<=176;y+=24)s+='<line x1="0" y1="'+y+'" x2="360" y2="'+y+'"/>';return s;})() + '</g>'
      + rings
      + '<polyline points="' + waves + '" fill="none" stroke="' + col + '" stroke-opacity=".55" stroke-width="2"/>'
      + '<circle cx="180" cy="88" r="40" fill="' + p[0] + '" fill-opacity=".12" stroke="' + p[0] + '" stroke-opacity=".45"/>'
      + '<text x="180" y="98" font-size="34" text-anchor="middle">' + (DATA.icon || '🧠') + '</text>'
      + '<text x="180" y="152" font-size="14" fill="#e8eefc" text-anchor="middle" font-family="sans-serif">' + esc((c.diag || '').slice(0, 14)) + '</text>'
      + '<text x="12" y="20" font-size="11" fill="' + col + '" font-family="monospace">CF ' + Number(c.cf).toFixed(2) + ' · ' + esc((c.level || '').slice(0, 8)) + '</text>'
      + '<text x="348" y="20" font-size="11" fill="' + p[0] + '" text-anchor="end" font-family="monospace">' + esc(c.id) + '</text>'
      + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

  var PAGE = 12;
  var state = { q: '', level: '', rule: '', page: 0, detail: null };

  function levels() {
    var m = {}; DATA.cases.forEach(function (c) { if (c.level) m[c.level] = (m[c.level] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.cases.filter(function (c) {
      if (state.level && c.level !== state.level) return false;
      if (state.rule && c.rule !== state.rule) return false;
      if (q) {
        var hay = (c.diag + c.narr + c.basis + c.advice + c.facts.join('')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function render() {
    var host = document.getElementById('solcat-cases');
    if (!host) return;
    var list = filtered();
    var pages = Math.max(1, Math.ceil(list.length / PAGE));
    if (state.page >= pages) state.page = pages - 1;
    var slice = list.slice(state.page * PAGE, (state.page + 1) * PAGE);

    var lvOpts = '<option value="">全部等级</option>' + levels().map(function (l) { return '<option value="' + esc(l) + '"' + (state.level === l ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');

    var html = '<div class="cs-head">'
      + '<div class="cs-stat">📚 资料库共 <b>' + DATA.total.toLocaleString() + '</b> 条' + esc(DATA.unit) + ' · 由 <b>' + DATA.source_rules + '</b> 条规则派生</div>'
      + '<div class="cs-filters">'
      + '<input id="cs-q" class="cs-input" placeholder="🔍 搜索诊断 / 症状 / 关键词…" value="' + esc(state.q) + '"/>'
      + '<select id="cs-level" class="cs-select">' + lvOpts + '</select>'
      + '<button id="cs-clear" class="cs-btn">清除筛选</button>'
      + '</div>'
      + '<div class="cs-note">' + esc(DATA.note || '') + '</div>'
      + '</div>';

    if (state.detail) {
      var c = state.detail;
      html += '<div class="cs-detail"><button class="cs-back" id="cs-back">← 返回列表</button>'
        + '<div class="cs-dgrid"><img class="cs-dimg" src="' + art(c) + '" alt="配图"/>'
        + '<div class="cs-dinfo"><div class="cs-dtitle">' + esc(c.diag) + '</div>'
        + '<div class="cs-chips"><span class="cs-chip">编号 ' + esc(c.id) + '</span><span class="cs-chip">规则 ' + esc(c.rule) + '</span><span class="cs-chip">' + esc(c.level) + '</span><span class="cs-chip cf">置信度 ' + Number(c.cf).toFixed(2) + '</span></div>'
        + '<div class="cs-sec-t">📝 案例叙述</div><p class="cs-p">' + esc(c.narr) + '</p>'
        + '<div class="cs-sec-t">🔎 推理依据（命中条件）</div><p class="cs-p mono">' + esc(c.basis) + '</p>'
        + '<div class="cs-sec-t">💡 处置建议</div><p class="cs-p">' + esc(c.advice) + '</p>'
        + '</div></div></div>';
    } else {
      html += '<div class="cs-grid">';
      slice.forEach(function (c, i) {
        html += '<div class="cs-card" data-i="' + (state.page * PAGE + i) + '">'
          + '<img class="cs-img" src="' + art(c) + '" alt="配图"/>'
          + '<div class="cs-body"><div class="cs-row"><span class="cs-id">' + esc(c.id) + '</span><span class="cs-cf">CF ' + Number(c.cf).toFixed(2) + '</span></div>'
          + '<div class="cs-diag">' + esc(c.diag) + '</div>'
          + '<div class="cs-narr">' + esc(c.narr.slice(0, 52)) + '…</div>'
          + '<div class="cs-tags"><span class="cs-tag">' + esc(c.level) + '</span><span class="cs-tag alt">' + esc(c.rule) + '</span></div>'
          + '</div></div>';
      });
      html += '</div>';
      html += '<div class="cs-pager"><button class="cs-btn" id="cs-prev"' + (state.page === 0 ? ' disabled' : '') + '>← 上一页</button>'
        + '<span class="cs-page">第 ' + (state.page + 1) + ' / ' + pages + ' 页 · 共 ' + list.length.toLocaleString() + ' 条结果</span>'
        + '<button class="cs-btn" id="cs-next"' + (state.page >= pages - 1 ? ' disabled' : '') + '>下一页 →</button></div>';
    }
    host.innerHTML = html;
    bind();
  }

  function bind() {
    var q = document.getElementById('cs-q');
    if (q) q.addEventListener('input', function (e) { state.q = e.target.value; state.page = 0; render(); var n = document.getElementById('cs-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
    var lv = document.getElementById('cs-level');
    if (lv) lv.addEventListener('change', function (e) { state.level = e.target.value; state.page = 0; render(); });
    var clr = document.getElementById('cs-clear');
    if (clr) clr.addEventListener('click', function () { state.q = ''; state.level = ''; state.rule = ''; state.page = 0; render(); });
    var pv = document.getElementById('cs-prev');
    if (pv) pv.addEventListener('click', function () { if (state.page > 0) { state.page--; render(); scrollTop(); } });
    var nx = document.getElementById('cs-next');
    if (nx) nx.addEventListener('click', function () { state.page++; render(); scrollTop(); });
    var bk = document.getElementById('cs-back');
    if (bk) bk.addEventListener('click', function () { state.detail = null; render(); });
    Array.prototype.forEach.call(document.querySelectorAll('.cs-card'), function (el) {
      el.addEventListener('click', function () {
        var list = filtered();
        state.detail = list[parseInt(el.getAttribute('data-i'), 10)];
        render(); scrollTop();
      });
    });
  }
  function scrollTop() { var h = document.getElementById('solcat-cases'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  // 注入样式
  var style = document.createElement('style');
  style.textContent = ''
    + '.cs-head{margin-bottom:18px}'
    + '.cs-stat{font-size:15px;margin-bottom:12px}.cs-stat b{color:' + ACCENT + ';font-size:20px}'
    + '.cs-filters{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px}'
    + '.cs-input,.cs-select{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:inherit;border-radius:9px;padding:9px 13px;font-size:13px;outline:none}'
    + '.cs-input{flex:1;min-width:220px}.cs-input:focus{border-color:' + ACCENT + '}'
    + '.cs-select option{background:#12182b}'
    + '.cs-btn{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);color:inherit;border-radius:9px;padding:9px 15px;cursor:pointer;font-size:13px}'
    + '.cs-btn:hover:not(:disabled){border-color:' + ACCENT + ';color:' + ACCENT + '}.cs-btn:disabled{opacity:.4;cursor:not-allowed}'
    + '.cs-note{font-size:12px;color:#9db1b8;line-height:1.6}'
    + '.cs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}'
    + '.cs-card{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:13px;overflow:hidden;cursor:pointer;transition:.2s}'
    + '.cs-card:hover{transform:translateY(-3px);border-color:' + ACCENT + ';box-shadow:0 10px 30px rgba(0,0,0,.3)}'
    + '.cs-img{width:100%;height:130px;object-fit:cover;display:block}'
    + '.cs-body{padding:12px 14px}.cs-row{display:flex;justify-content:space-between;font-size:11px;color:#8fa3b8;font-family:monospace;margin-bottom:6px}'
    + '.cs-cf{color:' + ACCENT2 + '}.cs-diag{font-size:16px;font-weight:700;margin-bottom:6px}'
    + '.cs-narr{font-size:12px;color:#a8b8c8;line-height:1.55;min-height:38px}'
    + '.cs-tags{margin-top:9px;display:flex;gap:6px}.cs-tag{font-size:10px;padding:2px 8px;border-radius:20px;background:rgba(' + '94,234,212,.12' + ');color:' + ACCENT + ';border:1px solid rgba(94,234,212,.25)}'
    + '.cs-tag.alt{background:rgba(167,139,250,.1);color:' + ACCENT2 + ';border-color:rgba(167,139,250,.25)}'
    + '.cs-pager{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:22px;flex-wrap:wrap}'
    + '.cs-page{font-size:13px;color:#9db1b8}'
    + '.cs-detail{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:20px}'
    + '.cs-back{background:none;border:none;color:' + ACCENT + ';cursor:pointer;font-size:14px;margin-bottom:16px;padding:0}'
    + '.cs-dgrid{display:grid;grid-template-columns:minmax(260px,360px) 1fr;gap:22px}'
    + '@media(max-width:720px){.cs-dgrid{grid-template-columns:1fr}}'
    + '.cs-dimg{width:100%;border-radius:12px;display:block}'
    + '.cs-dtitle{font-size:24px;font-weight:800;margin-bottom:12px}'
    + '.cs-chips{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:18px}'
    + '.cs-chip{font-size:11px;padding:4px 10px;border-radius:20px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14)}'
    + '.cs-chip.cf{color:' + ACCENT + ';border-color:' + ACCENT + '}'
    + '.cs-sec-t{font-size:13px;font-weight:700;color:' + ACCENT + ';margin:15px 0 6px}'
    + '.cs-p{font-size:14px;color:#c8d4e0;line-height:1.75}.cs-p.mono{font-family:monospace;font-size:12px;color:#9db1b8}';
  document.head.appendChild(style);

  // 注入标签按钮（挂到现有 tab 栏，或自建）
  function mount() {
    var tabBar = document.querySelector('.tabs, .tabbar, [class*="tab"]') || document.getElementById('form')?.parentElement;
    var host = document.createElement('div');
    host.id = 'solcat-cases';
    host.style.display = 'none';
    // 找到主容器
    var wrap = document.querySelector('.wrap, .container, main') || document.body;
    wrap.appendChild(host);

    var btn = document.createElement('button');
    btn.className = 'btn-ghost cs-tab-btn';
    btn.textContent = '📚 案例库 (' + DATA.total.toLocaleString() + ')';
    btn.style.cssText = 'margin:4px 6px 4px 0;border:1px solid ' + ACCENT + ';color:' + ACCENT + ';border-radius:9px;padding:8px 14px;cursor:pointer;background:rgba(94,234,212,.08)';
    // 放到“开始推理”按钮旁
    var runBtn = document.getElementById('run');
    var anchor = runBtn ? runBtn.parentElement : (tabBar || document.body);
    if (anchor && anchor.insertBefore) anchor.appendChild(btn); else document.body.appendChild(btn);

    var panels = [];
    ['form', 'out', 'back', 'backOut', 'devRules'].forEach(function (id) { var e = document.getElementById(id); if (e) panels.push(e); });
    var inCases = false;

    btn.addEventListener('click', function () {
      inCases = !inCases;
      host.style.display = inCases ? 'block' : 'none';
      panels.forEach(function (p) { p.style.display = inCases ? 'none' : ''; });
      btn.textContent = inCases ? '← 返回诊断' : '📚 案例库 (' + DATA.total.toLocaleString() + ')';
      if (inCases) { render(); host.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
