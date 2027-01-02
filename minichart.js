/* Auto Wealth OS v9.0.3 — generated from 02_Apps_Script/FoldApp.html by 07_Build_Tools/build_pages.py. Edit the source, not this file. */

/* MiniChart v8.0 — dependency-free canvas renderer implementing the small Chart.js subset Wealth OS uses
   (line / bar / stacked bar / bar+line combo / doughnut, legend, grid, tick callbacks, index tooltips).
   Replaces the 200 KB Chart.js CDN script: no third-party code runs next to your vault. */
(function(){
  if (window.Chart) return;
  const FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",system-ui,sans-serif';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const fmtDefault = v => {
    const a = Math.abs(v);
    if (a >= 1e7) return (v / 1e7).toFixed(1) + 'Cr';
    if (a >= 1e5) return (v / 1e5).toFixed(1) + 'L';
    if (a >= 1e3) return Math.round(v / 1e3) + 'k';
    return String(Math.round(v));
  };
  function niceStep(range, target){
    const raw = range / Math.max(1, target);
    const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  function roundRect(ctx, x, y, w, h, r){
    r = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    if (h < 0) { y += h; h = -h; }
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, [r, r, 0, 0]); else ctx.rect(x, y, w, h);
  }
  class MiniChart {
    constructor(canvas, cfg){
      this.canvas = canvas;
      this.cfg = cfg || {};
      this.type = this.cfg.type || 'line';
      this.data = this.cfg.data || { labels: [], datasets: [] };
      this.options = this.cfg.options || {};
      this.hover = -1;
      this._onMove = e => this._pointer(e);
      this._onLeave = () => { this.hover = -1; this.draw(); };
      canvas.addEventListener('pointermove', this._onMove);
      canvas.addEventListener('pointerdown', this._onMove);
      canvas.addEventListener('pointerleave', this._onLeave);
      if (window.ResizeObserver && canvas.parentElement) {
        this._ro = new ResizeObserver(() => this.draw());
        this._ro.observe(canvas.parentElement);
      }
      this._a11y();
      this.draw();
    }
    // VoiceOver: a spoken summary on the canvas plus a hidden data table with every value
    _a11y(){
      try {
        const c = this.canvas, labels = this.data.labels || [], dss = this.data.datasets || [];
        const money = v => '₹' + Math.round(v).toLocaleString('en-IN');
        let summary;
        if (this.type === 'doughnut') {
          const vals = ((dss[0] || {}).data || []).map(v => Math.max(0, Number(v) || 0));
          const tot = vals.reduce((a, b) => a + b, 0) || 1;
          summary = 'Breakdown: ' + labels.map((l, i) => `${l} ${Math.round((vals[i] || 0) / tot * 100)}%`).join(', ');
        } else {
          summary = dss.map(d => {
            const pts = (d.data || []).map((v, i) => [v, i]).filter(x => isNum(x[0]));
            if (!pts.length) return '';
            const last = pts[pts.length - 1], hi = pts.reduce((a, b) => (b[0] > a[0] ? b : a));
            return `${d.label || 'Series'}: latest ${money(last[0])} (${labels[last[1]]}), highest ${money(hi[0])} (${labels[hi[1]]})`;
          }).filter(Boolean).join('. ');
        }
        c.setAttribute('role', 'img');
        c.setAttribute('aria-label', 'Chart. ' + (summary || 'No data'));
        const rows = labels.slice(0, 60).map((l, i) => `<tr><th scope="row">${String(l).replace(/[<>&]/g, '')}</th>${dss.map(d => `<td>${isNum((d.data || [])[i]) ? money(d.data[i]) : '—'}</td>`).join('')}</tr>`).join('');
        const tbl = document.createElement('table');
        tbl.className = 'sr-only';
        tbl.innerHTML = `<caption>Chart data</caption><thead><tr><th scope="col">Label</th>${dss.map(d => `<th scope="col">${String(d.label || 'Value').replace(/[<>&]/g, '')}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>`;
        c.insertAdjacentElement('afterend', tbl);
        this._tbl = tbl;
      } catch (_) {}
    }
    destroy(){
      if (this._ro) this._ro.disconnect();
      this.canvas.removeEventListener('pointermove', this._onMove);
      this.canvas.removeEventListener('pointerdown', this._onMove);
      this.canvas.removeEventListener('pointerleave', this._onLeave);
      const ctx = this.canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (this._tbl && this._tbl.parentNode) this._tbl.parentNode.removeChild(this._tbl);
      this._destroyed = true;
    }
    update(){ this.draw(); }
    _size(){
      const p = this.canvas.parentElement;
      const w = Math.max(10, (p && p.clientWidth) || this.canvas.clientWidth || 300);
      const h = Math.max(10, (p && p.clientHeight) || this.canvas.clientHeight || 200);
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      }
      this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
      return { w, h, dpr };
    }
    _legend(ctx, w, y, items, color, size){
      ctx.font = `600 ${size}px ${FONT}`;
      const box = 9, gap = 14;
      const widths = items.map(it => box + 5 + ctx.measureText(it.label).width);
      const rows = []; let row = [], rw = 0;
      widths.forEach((iw, i) => { if (row.length && rw + iw + gap > w - 8) { rows.push({ row, rw }); row = []; rw = 0; } row.push(i); rw += iw + (row.length > 1 ? gap : 0); });
      if (row.length) rows.push({ row, rw });
      rows.forEach((r, ri) => {
        let x = (w - r.rw) / 2; const yy = y + ri * (size + 8);
        r.row.forEach(i => {
          const it = items[i];
          ctx.fillStyle = it.color; ctx.strokeStyle = it.color;
          if (it.dash) { ctx.setLineDash([3, 2]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, yy + size / 2); ctx.lineTo(x + box, yy + size / 2); ctx.stroke(); ctx.setLineDash([]); }
          else { roundRect(ctx, x, yy + (size - box) / 2, box, box, 2); ctx.fill(); }
          ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          ctx.fillText(it.label, x + box + 5, yy + size / 2);
          x += widths[i] + gap;
        });
      });
      return rows.length * (size + 8);
    }
    draw(){
      if (this._destroyed) return;
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return;
      const { w, h, dpr } = this._size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (this.type === 'doughnut') return this._drawDoughnut(ctx, w, h);
      this._drawCartesian(ctx, w, h);
    }
    _colorOf(ds){ const c = ds.borderColor || ds.backgroundColor; return typeof c === 'string' ? c : '#2563EB'; }
    _drawCartesian(ctx, w, h){
      const o = this.options, sc = o.scales || {}, sx = sc.x || {}, sy = sc.y || {};
      const plugins = o.plugins || {}, leg = plugins.legend || {};
      const labels = this.data.labels || [];
      const dss = (this.data.datasets || []).map(ds => Object.assign({ _type: ds.type || this.type }, ds));
      const txt = (sy.ticks && sy.ticks.color) || '#64748B';
      const legSize = (leg.labels && leg.labels.font && leg.labels.font.size) || 11;
      let top = 4;
      if (leg.display !== false && dss.length) {
        top += this._legend(ctx, w, 2, dss.map(d => ({ label: d.label || '', color: this._colorOf(d), dash: Boolean(d.borderDash) && d._type === 'line' })), (leg.labels && leg.labels.color) || txt, legSize) + 2;
      }
      const stacked = Boolean(sx.stacked || sy.stacked);
      let min = Infinity, max = -Infinity;
      const n = labels.length;
      if (stacked) {
        for (let i = 0; i < n; i++) {
          let pos = 0, neg = 0;
          dss.filter(d => d._type === 'bar').forEach(d => { const v = d.data[i]; if (isNum(v)) { if (v >= 0) pos += v; else neg += v; } });
          max = Math.max(max, pos); min = Math.min(min, neg);
        }
      }
      dss.forEach(d => { if (stacked && d._type === 'bar') return; (d.data || []).forEach(v => { if (isNum(v)) { max = Math.max(max, v); min = Math.min(min, v); } }); });
      if (!isFinite(min)) { min = 0; max = 1; }
      if (dss.some(d => d._type === 'bar') || min > 0) min = Math.min(0, min);
      if (max === min) max = min + 1;
      const step = niceStep(max - min, 4);
      const yMin = Math.floor(min / step) * step, yMax = Math.ceil(max / step) * step;
      const tickCb = (sy.ticks && sy.ticks.callback) || (v => fmtDefault(v));
      ctx.font = `500 10.5px ${FONT}`;
      const ticks = [];
      for (let v = yMin; v <= yMax + step / 2; v += step) ticks.push(v);
      const tickLabels = ticks.map(v => String(tickCb(v)));
      const left = Math.ceil(Math.max(...tickLabels.map(s => ctx.measureText(s).width))) + 8;
      const bottom = 18, right = 6;
      const plot = { x: left, y: top + 4, w: Math.max(10, w - left - right), h: Math.max(10, h - top - 4 - bottom) };
      this._plot = plot; this._n = n;
      const yPx = v => plot.y + plot.h - ((v - yMin) / (yMax - yMin)) * plot.h;
      const hasBar = dss.some(d => d._type === 'bar');
      const band = n > 0 ? plot.w / (hasBar ? n : Math.max(1, n - 1)) : plot.w;
      const xPx = i => hasBar ? plot.x + band * (i + 0.5) : plot.x + (n <= 1 ? plot.w / 2 : band * i);
      this._xPx = xPx;
      // grid + y ticks
      const gridCol = (sy.grid && sy.grid.color) || 'rgba(100,116,139,.12)';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = txt;
      ticks.forEach((v, i) => {
        const y = Math.round(yPx(v)) + 0.5;
        if (!(sy.grid && sy.grid.display === false)) { ctx.strokeStyle = gridCol; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke(); }
        ctx.fillText(tickLabels[i], left - 6, y);
      });
      // x labels
      const xTxt = (sx.ticks && sx.ticks.color) || txt;
      const maxT = (sx.ticks && sx.ticks.maxTicksLimit) || 10;
      const every = Math.max(1, Math.ceil(n / maxT));
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = xTxt;
      for (let i = 0; i < n; i += every) {
        const s = String(labels[i]), tw = ctx.measureText(s).width;
        const cx = Math.min(w - 2 - tw / 2, Math.max(tw / 2 + 2, xPx(i)));
        ctx.fillText(s, cx, plot.y + plot.h + 5);
      }
      // bars
      const bars = dss.filter(d => d._type === 'bar');
      const groups = stacked ? 1 : Math.max(1, bars.length);
      const bw = Math.max(2, Math.min(28, band * 0.72 / groups));
      const posAcc = new Array(n).fill(0), negAcc = new Array(n).fill(0);
      bars.forEach((d, bi) => {
        for (let i = 0; i < n; i++) {
          const v = d.data[i]; if (!isNum(v)) continue;
          let y0, y1;
          if (stacked) { const base = v >= 0 ? posAcc[i] : negAcc[i]; y0 = yPx(base); y1 = yPx(base + v); if (v >= 0) posAcc[i] += v; else negAcc[i] += v; }
          else { y0 = yPx(0); y1 = yPx(v); }
          const x = xPx(i) - (bw * groups) / 2 + bw * (stacked ? 0 : bi);
          ctx.fillStyle = Array.isArray(d.backgroundColor) ? d.backgroundColor[i % d.backgroundColor.length] : (d.backgroundColor || this._colorOf(d));
          roundRect(ctx, x + 0.5, y1, bw - 1, y0 - y1, typeof d.borderRadius === 'number' ? Math.min(d.borderRadius, 6) : 0);
          ctx.fill();
        }
      });
      // lines
      dss.filter(d => d._type === 'line').forEach(d => {
        const pts = (d.data || []).map((v, i) => isNum(v) ? [xPx(i), yPx(v)] : null);
        const t = typeof d.tension === 'number' ? d.tension : 0;
        const segs = []; let cur = [];
        pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } });
        if (cur.length) segs.push(cur);
        const trace = seg => {
          ctx.moveTo(seg[0][0], seg[0][1]);
          for (let i = 1; i < seg.length; i++) {
            if (!t) { ctx.lineTo(seg[i][0], seg[i][1]); continue; }
            const p0 = seg[i - 2] || seg[i - 1], p1 = seg[i - 1], p2 = seg[i], p3 = seg[i + 1] || p2;
            const k = t / 2;
            ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k / 1.5, p1[1] + (p2[1] - p0[1]) * k / 1.5, p2[0] - (p3[0] - p1[0]) * k / 1.5, p2[1] - (p3[1] - p1[1]) * k / 1.5, p2[0], p2[1]);
          }
        };
        segs.forEach(seg => {
          if (d.fill && seg.length > 1) {
            ctx.beginPath(); trace(seg);
            ctx.lineTo(seg[seg.length - 1][0], yPx(Math.max(yMin, 0))); ctx.lineTo(seg[0][0], yPx(Math.max(yMin, 0))); ctx.closePath();
            ctx.fillStyle = d.backgroundColor || 'rgba(37,99,235,.12)'; ctx.fill();
          }
          ctx.beginPath(); trace(seg);
          ctx.setLineDash(d.borderDash || []); ctx.lineWidth = d.borderWidth || 2; ctx.strokeStyle = this._colorOf(d);
          ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
          if (d.pointRadius) seg.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], d.pointRadius, 0, Math.PI * 2); ctx.fillStyle = this._colorOf(d); ctx.fill(); });
        });
      });
      // tooltip
      const tip = plugins.tooltip || {};
      if (this.hover >= 0 && this.hover < n && tip.enabled !== false) {
        const i = this.hover, x = xPx(i);
        ctx.strokeStyle = 'rgba(100,116,139,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 0.5, plot.y); ctx.lineTo(x + 0.5, plot.y + plot.h); ctx.stroke();
        const lines = [String(labels[i])].concat(dss.filter(d => isNum(d.data[i])).map(d => `${d.label ? d.label + ': ' : ''}₹${Math.round(d.data[i]).toLocaleString('en-IN')}`));
        ctx.font = `600 11px ${FONT}`;
        const tw = Math.max(...lines.map(s => ctx.measureText(s).width)) + 16, th = lines.length * 15 + 10;
        let bx = x + 10; if (bx + tw > w - 2) bx = x - 10 - tw; bx = Math.max(2, bx);
        const by = plot.y + 2;
        ctx.fillStyle = 'rgba(15,23,42,.92)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, th, 8); else ctx.rect(bx, by, tw, th); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        lines.forEach((s, li) => { ctx.font = `${li ? 500 : 700} 11px ${FONT}`; ctx.fillText(s, bx + 8, by + 6 + li * 15); });
      }
    }
    _drawDoughnut(ctx, w, h){
      const o = this.options, leg = (o.plugins && o.plugins.legend) || {};
      const ds = (this.data.datasets || [])[0] || { data: [] };
      const vals = (ds.data || []).map(v => Math.max(0, Number(v) || 0));
      const total = vals.reduce((a, b) => a + b, 0);
      const colors = Array.isArray(ds.backgroundColor) ? ds.backgroundColor : ['#2563EB', '#7C3AED', '#059669', '#D97706', '#0EA5E9'];
      const legColor = (leg.labels && leg.labels.color) || '#64748B';
      let legH = 0;
      if (leg.display !== false) {
        ctx.save(); ctx.translate(0, 0);
        const items = (this.data.labels || []).map((l, i) => ({ label: String(l), color: colors[i % colors.length] }));
        ctx.globalAlpha = 0; legH = this._legend(ctx, w, 0, items, legColor, (leg.labels && leg.labels.font && leg.labels.font.size) || 11); ctx.globalAlpha = 1;
        this._legend(ctx, w, h - legH, items, legColor, (leg.labels && leg.labels.font && leg.labels.font.size) || 11);
        ctx.restore();
      }
      const cx = w / 2, cy = (h - legH) / 2, r = Math.max(10, Math.min(w, h - legH) / 2 - 6);
      const cut = parseFloat(o.cutout || '50%') / 100;
      let a = -Math.PI / 2;
      this._arcs = [];
      vals.forEach((v, i) => {
        if (!total || !v) return;
        const sweep = (v / total) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx, cy, r, a, a + sweep); ctx.arc(cx, cy, r * cut, a + sweep, a, true); ctx.closePath();
        ctx.fillStyle = colors[i % colors.length]; ctx.globalAlpha = (this.hover === -1 || this.hover === i) ? 1 : 0.45; ctx.fill(); ctx.globalAlpha = 1;
        this._arcs.push({ i, a0: a, a1: a + sweep });
        a += sweep;
      });
      this._donut = { cx, cy, r, inner: r * cut };
      if (this.hover >= 0 && total) {
        const lab = String((this.data.labels || [])[this.hover] || ''), pct = Math.round((vals[this.hover] / total) * 100);
        ctx.fillStyle = legColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 13px ${FONT}`; ctx.fillText(pct + '%', cx, cy - 7);
        ctx.font = `500 10px ${FONT}`; ctx.fillText(lab.length > 22 ? lab.slice(0, 21) + '…' : lab, cx, cy + 9);
      }
    }
    _pointer(e){
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      let idx = -1;
      if (this.type === 'doughnut' && this._donut) {
        const d = this._donut, dx = x - d.cx, dy = y - d.cy, dist = Math.hypot(dx, dy);
        if (dist >= d.inner && dist <= d.r) {
          let ang = Math.atan2(dy, dx); if (ang < -Math.PI / 2) ang += Math.PI * 2;
          const hit = (this._arcs || []).find(s => ang >= s.a0 && ang < s.a1); idx = hit ? hit.i : -1;
        }
      } else if (this._plot && this._n) {
        let best = Infinity;
        for (let i = 0; i < this._n; i++) { const d = Math.abs(this._xPx(i) - x); if (d < best) { best = d; idx = i; } }
      }
      if (idx !== this.hover) { this.hover = idx; this.draw(); }
    }
  }
  window.Chart = MiniChart;
})();
