(() => {
  'use strict';

  const STORAGE_KEY = 'osaka-plan-v1';
  const OSAKA = { lat: 34.6937, lng: 135.5023 };

  const $ = (sel, root = document) => root.querySelector(sel);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---------- hotel (fixed base, shown on every day) ---------- */
  const HOTEL = {
    name: '에스리드 호텔 오사카 쓰루하시',
    address: '16-3 Ajiharachō, Tennoji Ward, Osaka, 543-0023',
    lat: 34.6655767,
    lng: 135.5284681,
  };

  /* ---------- state ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (s && Array.isArray(s.days) && s.days.length) {
        return { days: s.days, active: Math.min(Math.max(s.active || 0, 0), s.days.length - 1) };
      }
    } catch (e) { /* fall through */ }
    return { days: [{ date: '', places: [] }], active: 0 };
  }
  const state = load();
  let onSaved = () => {};
  const save = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); onSaved(); };
  const day = () => state.days[state.active];

  /* ---------- tiny DOM helper (textContent only, so place names never become HTML) ---------- */
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) el.append(c);
    return el;
  }
  const ICONS = {
    up: 'M6 15l6-6 6 6',
    out: 'M7 17L17 7M9 7h8v8',
    share: 'M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7',
    down: 'M6 9l6 6 6-6',
    x: 'M6 6l12 12M18 6L6 18',
    plus: 'M12 5v14M5 12h14',
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONS[name]);
    svg.append(p);
    return svg;
  }
  const iconBtn = (name, label, props = {}) =>
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, ...props }, icon(name));

  /* ---------- list rendering ---------- */
  function render(focus) {
    // hotel
    $('#hotel').replaceChildren(
      h('span', { class: 'plate-no hotel-no', 'aria-hidden': 'true' }, '숙'),
      h('div', { class: 'stop-body' },
        h('button', { class: 'stop-name', type: 'button', title: '지도에서 보기', onclick: () => focusPlace(HOTEL) }, HOTEL.name),
        h('p', { class: 'stop-addr' }, '숙소 · 쓰루하시역 인근'),
      ),
      h('a', {
        class: 'stop-link', target: '_blank', rel: 'noopener',
        href: `https://www.google.com/maps/search/?api=1&query=${HOTEL.lat},${HOTEL.lng}`,
      }, '지도'),
    );

    // tabs
    const tabs = $('#tabs');
    tabs.replaceChildren(
      ...state.days.map((d, i) =>
        h('button', {
          class: 'tab', type: 'button', 'aria-pressed': String(i === state.active),
          onclick: () => { state.active = i; save(); render(); renderMap(true); },
        }, `${i + 1}일차`)),
      h('button', {
        class: 'tab tab-add', type: 'button', 'aria-label': '일차 추가', title: '일차 추가',
        onclick: () => {
          state.days.push({ date: '', places: [] });
          state.active = state.days.length - 1;
          save(); render(); renderMap(true);
        },
      }, icon('plus')),
    );

    // day head
    $('#day-title').textContent = `${state.active + 1}일차`;
    $('#day-date').value = day().date || '';
    $('#del-day').disabled = state.days.length < 2;

    // stops
    const places = day().places;
    const list = $('#stops');
    list.replaceChildren(...places.map((p, i) => stopItem(p, i, places.length)));
    $('#empty').hidden = places.length > 0;

    // summary
    const total = state.days.reduce((n, d) => n + d.places.length, 0);
    $('#summary').replaceChildren(h('span', {}, `${state.days.length}일`), ' ', h('span', {}, `장소 ${total}곳`));

    if (focus) {
      const el = $(`[data-id="${focus.id}"] [data-act="${focus.act}"]:not(:disabled)`)
        || $(`[data-id="${focus.id}"] [data-act]:not(:disabled)`);
      el?.focus();
    }
  }

  function stopItem(p, i, n) {
    const hasPos = p.lat != null && p.lng != null;
    return h('li', { class: 'stop', 'data-id': p.id },
      h('span', { class: 'plate-no', 'aria-hidden': 'true' }, String(i + 1)),
      h('div', { class: 'stop-body' },
        h('button', {
          class: 'stop-name', type: 'button', disabled: !hasPos,
          title: hasPos ? '지도에서 보기' : '',
          onclick: () => focusPlace(p),
        }, p.name),
        p.address ? h('p', { class: 'stop-addr' }, p.address) : null,
      ),
      h('div', { class: 'stop-x' },
        hasPos ? h('a', {
          class: 'icon-btn', target: '_blank', rel: 'noopener', 'aria-label': `${p.name} 구글 지도에서 열기`, title: '구글 지도에서 열기',
          href: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`,
        }, icon('out')) : null,
        iconBtn('x', `${p.name} 삭제`, { 'data-act': 'del', onclick: () => remove(p.id) })),
      h('input', {
        class: 'note', type: 'text', value: p.note || '', placeholder: '메모, 예: 11시 입장',
        'aria-label': `${p.name} 메모`, enterkeyhint: 'done',
        oninput: (e) => { p.note = e.target.value; save(); },
      }),
      h('div', { class: 'stop-move' },
        iconBtn('up', `${p.name} 위로`, { 'data-act': 'up', disabled: i === 0, onclick: () => move(p.id, -1, 'up') }),
        iconBtn('down', `${p.name} 아래로`, { 'data-act': 'down', disabled: i === n - 1, onclick: () => move(p.id, 1, 'down') })),
    );
  }

  /* short confirmation near the thumb, above the tab bar */
  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function addPlace(p) {
    const place = { id: uid(), note: '', address: '', lat: null, lng: null, ...p };
    day().places.push(place);
    save(); render(); renderMap(true);
  }
  function move(id, dir, act) {
    const arr = day().places;
    const i = arr.findIndex((p) => p.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    save(); render({ id, act }); renderMap(false);
  }
  function remove(id) {
    day().places = day().places.filter((p) => p.id !== id);
    save(); render(); renderMap(false);
  }
  function highlight(id) {
    document.querySelectorAll('.stop').forEach((el) => el.classList.toggle('is-on', el.dataset.id === id));
    $(`.stop[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  /* header and day controls */
  $('#day-date').addEventListener('change', (e) => { day().date = e.target.value; save(); });
  $('#del-day').addEventListener('click', () => {
    if (state.days.length < 2) return;
    if (!confirm(`${state.active + 1}일차 일정을 삭제할까요?`)) return;
    state.days.splice(state.active, 1);
    state.active = Math.min(state.active, state.days.length - 1);
    save(); render(); renderMap(true);
  });
  $('#reset').addEventListener('click', () => {
    if (!confirm('모든 일정을 지울까요? 되돌릴 수 없어요.')) return;
    state.days = [{ date: '', places: [] }];
    state.active = 0;
    save(); render(); renderMap(true);
  });

  /* ---------- Google Maps ---------- */
  const gm = { ready: false, map: null, line: null, lib: {}, token: null };

  function showPlate(kind) {
    const copy = {
      nokey: ['지도가 아직 연결되지 않았어요', '아래 파일에 Google Maps API 키를 넣으면 지도와 장소 검색이 켜져요. 그 전에도 장소 이름은 직접 추가할 수 있어요.'],
      authfail: ['API 키가 거부됐어요', '키의 HTTP referrer 제한과 Maps JavaScript API, Places API (New) 활성화를 확인하세요. 아래 파일에서 키를 고칠 수 있어요.'],
      loadfail: ['지도를 불러오지 못했어요', '네트워크 연결을 확인한 뒤 새로고침하세요. 키는 아래 파일에 있어요.'],
    }[kind];
    $('#plate-title').textContent = copy[0];
    $('#plate-text').textContent = copy[1];
    $('#plate').hidden = false;
    $('#map').hidden = true;
    gm.ready = false;
    updateHint();
  }

  function updateHint() {
    const q = $('#q');
    if (gm.ready) {
      q.placeholder = '장소 검색, 예: 오사카성';
      $('#hint').textContent = '';
    } else {
      q.placeholder = '장소 이름 입력 후 Enter';
      $('#hint').textContent = '지도가 연결되기 전에는 이름만 저장돼요.';
    }
  }

  // With loading=async the API is only ready when Google calls the callback, not on script onload.
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      window.__gmapsReady = resolve;
      const s = document.createElement('script');
      s.src = `${src}&callback=__gmapsReady`;
      s.async = true;
      s.onerror = () => reject(new Error('Google Maps 스크립트 로드 실패'));
      document.head.append(s);
    });
  }

  async function initMaps() {
    const key = (window.GOOGLE_MAPS_API_KEY || '').trim();
    if (!key) { showPlate('nokey'); return; }
    window.gm_authFailure = () => showPlate('authfail');
    try {
      await loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=ko&region=JP`);
      const maps = await google.maps.importLibrary('maps');
      gm.lib = { ...maps };
      // No mapId on purpose: that keeps the lighter raster renderer (no WebGL) and lets one canvas draw every pin.
      gm.map = new maps.Map($('#map'), {
        center: OSAKA, zoom: 11,
        disableDefaultUI: true, clickableIcons: false, keyboardShortcuts: false,
        gestureHandling: 'greedy', zoomControl: matchMedia('(min-width: 60rem)').matches,
        styles: [
          { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
          { featureType: 'poi.medical', stylers: [{ visibility: 'off' }] },
          { featureType: 'transit.station.bus', stylers: [{ visibility: 'off' }] },
          { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
        ],
      });
      gm.map.addListener('click', (e) => { if (!layer.tap(e.latLng)) closeCard(); });
      layer.attach();
      gm.ready = true;
      updateHint();
      renderMap(true);
    } catch (e) {
      console.error(e);
      showPlate('loadfail');
      const why = e && (e.message || e.type);
      if (why) $('#plate-text').textContent += ` (사유: ${why})`;
    }
  }

  /* Places is only needed once someone types in the search box, so it loads on first focus. */
  let placesReady = null;
  function ensurePlaces() {
    if (!gm.ready) return Promise.resolve(false);
    placesReady = placesReady || google.maps.importLibrary('places').then((pl) => {
      Object.assign(gm.lib, pl);
      gm.token = new pl.AutocompleteSessionToken();
      return true;
    }).catch((e) => { console.error(e); placesReady = null; return false; });
    return placesReady;
  }

  /* ---------- pin layer: every pin is drawn on one canvas (hundreds of DOM markers made phones crawl) ---------- */
  const layer = {
    items: [], hits: [], canvas: null, ctx: null, raf: 0, sel: null, w: 0, h: 0, dpr: 1,
    wx: (lng) => (lng + 180) / 360,
    wy: (lat) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); },
    attach() {
      const wrap = $('#map').parentElement;
      this.canvas = h('canvas', { class: 'pins', 'aria-hidden': 'true' });
      this.ctx = this.canvas.getContext('2d');
      wrap.insertBefore(this.canvas, $('#map').nextSibling);
      new ResizeObserver(() => this.size()).observe(wrap);
      gm.map.addListener('bounds_changed', () => this.paint());
      this.size();
    },
    size() {
      const wrap = this.canvas.parentElement;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = wrap.clientWidth; this.h = wrap.clientHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.paint();
    },
    set(items) { this.items = items; this.sel = null; for (const it of items) { it.x0 = this.wx(it.lng); it.y0 = this.wy(it.lat); } this.paint(); },
    // screen position of a world coordinate, relative to the current map view
    view() {
      const c = gm.map.getCenter();
      const z = gm.map.getZoom();
      const k = 256 * 2 ** z;
      return { z, k, cx: this.wx(c.lng()), cy: this.wy(c.lat()) };
    },
    paint() {
      if (this.raf || !this.canvas) return;
      this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
    },
    draw() {
      const ctx = this.ctx;
      if (!ctx || !gm.map || !gm.map.getCenter()) return;
      const { z, k, cx, cy } = this.view();
      const { w, h, dpr } = this;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const pad = 30;
      const vis = [];
      for (const it of this.items) {
        const x = (it.x0 - cx) * k + w / 2;
        const y = (it.y0 - cy) * k + h / 2;
        if (x < -pad || y < -pad || x > w + pad || y > h + pad) continue;
        vis.push({ it, x, y });
      }
      // nearby pins fold into one numbered bubble until you zoom in
      const out = [];
      const grid = new Map();
      for (const v of vis) {
        if (v.it.solo || z >= 16) { out.push({ x: v.x, y: v.y, list: [v.it] }); continue; }
        const key = `${Math.floor(v.x / 54)},${Math.floor(v.y / 54)}`;
        const g = grid.get(key);
        if (g) { g.list.push(v.it); g.sx += v.x; g.sy += v.y; } else grid.set(key, { list: [v.it], sx: v.x, sy: v.y });
      }
      for (const g of grid.values()) out.push({ x: g.sx / g.list.length, y: g.sy / g.list.length, list: g.list });
      out.sort((a, b) => (a.list[0].z || 0) - (b.list[0].z || 0));
      const ink = cssVar('--color-ink') || '#1a1a1a';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      this.hits = [];
      for (const o of out) {
        const many = o.list.length > 1;
        const it = o.list[0];
        const r = many ? 16 : it.r || 13;
        if (!many && this.sel === it) {
          ctx.beginPath(); ctx.arc(o.x, o.y, r + 6, 0, 6.2832); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 6.2832);
        ctx.fillStyle = many ? ink : it.bg; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.fillStyle = many ? '#fff' : it.fg;
        ctx.font = `700 ${many ? 12 : 11}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(many ? String(o.list.length) : it.label, o.x, o.y + 0.5);
        this.hits.push({ x: o.x, y: o.y, r, list: o.list });
      }
    },
    // map tap: nearest pin within a finger-sized radius
    tap(latLng) {
      const { k, cx, cy } = this.view();
      const x = (this.wx(latLng.lng()) - cx) * k + this.w / 2;
      const y = (this.wy(latLng.lat()) - cy) * k + this.h / 2;
      let best = null; let bd = Infinity;
      for (const t of this.hits) {
        const d = Math.hypot(t.x - x, t.y - y);
        if (d <= Math.max(t.r + 10, 22) && d < bd) { best = t; bd = d; }
      }
      if (!best) return false;
      if (best.list.length > 1) {
        const b = new google.maps.LatLngBounds();
        best.list.forEach((it) => b.extend({ lat: it.lat, lng: it.lng }));
        const z0 = gm.map.getZoom();
        gm.map.fitBounds(b, 70);
        google.maps.event.addListenerOnce(gm.map, 'idle', () => { if (gm.map.getZoom() <= z0) gm.map.setZoom(z0 + 2); });
        return true;
      }
      this.sel = best.list[0];
      best.list[0].onTap();
      this.paint();
      return true;
    },
    select(id) { this.sel = this.items.find((it) => it.id === id) || null; this.paint(); },
  };

  /* ---------- pin card: tapping a pin opens details at the bottom of the map ---------- */
  function closeCard() { $('#pincard').hidden = true; if (layer.sel) { layer.sel = null; layer.paint(); } }
  function openInfo(marker, { title, sub, lines = [], links = [], action }) {
    const card = $('#pincard');
    card.replaceChildren(
      h('h3', {}, title),
      sub ? h('p', { class: 'pc-sub' }, sub) : null,
      ...lines.filter(Boolean).map((t) => h('p', { class: 'pc-line' }, t)),
      h('div', { class: 'pc-actions' },
        ...links.map((l) => h('a', { class: 'stop-link', target: '_blank', rel: 'noopener', href: l.href }, l.label)),
        action ? h('button', { class: 'btn btn-ghost add', type: 'button', onclick: () => { action.run(); closeCard(); } }, action.label) : null),
      iconBtn('x', '닫기', { class: 'icon-btn pc-close', onclick: closeCard }),
    );
    card.hidden = false;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCard(); });

  function renderMap(fit) {
    if (!gm.ready) return;
    closeCard();
    gm.line?.setMap(null);
    gm.line = null;

    const accent = cssVar('--color-accent');
    const items = [{
      id: 'hotel', lat: HOTEL.lat, lng: HOTEL.lng, label: '숙', bg: cssVar('--color-ink'), fg: cssVar('--color-accent-2'), r: 15, z: 9, solo: true,
      onTap: () => openInfo(null, { title: HOTEL.name, sub: '숙소', lines: [HOTEL.address] }),
    }];

    if (mode === 'food') { drawFoodMarkers(items); return; }
    if (mode === 'spot') { drawSpotMarkers(items); return; }
    if (mode === 'guide') { drawGuideMarkers(items, fit); return; }

    const pts = [];
    day().places.forEach((p, i) => {
      if (p.lat == null || p.lng == null) return;
      pts.push({ lat: p.lat, lng: p.lng });
      items.push({
        id: p.id, lat: p.lat, lng: p.lng, label: String(i + 1), bg: accent, fg: cssVar('--color-accent-ink'), r: 14, z: 5, solo: true,
        onTap: () => {
          highlight(p.id);
          openInfo(null, { title: `${i + 1}. ${p.name}`, sub: `${state.active + 1}일차`, lines: [p.address, p.note],
            links: [{ label: '구글 지도', href: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` }] });
        },
      });
    });
    layer.set(items);
    if (pts.length > 1) {
      gm.line = new gm.lib.Polyline({ map: gm.map, path: pts, strokeColor: accent, strokeOpacity: 0.85, strokeWeight: 3, clickable: false });
    }
    if (!fit) return;
    if (pts.length === 0) { gm.map.setCenter({ lat: HOTEL.lat, lng: HOTEL.lng }); gm.map.setZoom(14); }
    else {
      const b = new google.maps.LatLngBounds({ lat: HOTEL.lat, lng: HOTEL.lng });
      pts.forEach((pt) => b.extend(pt));
      gm.map.fitBounds(b, 56);
    }
  }

  function focusPlace(p) {
    highlight(p.id);
    layer.select(p.id);
    if (!gm.ready || p.lat == null) return;
    gm.map.panTo({ lat: p.lat, lng: p.lng });
    if (gm.map.getZoom() < 15) gm.map.setZoom(15);
  }

  /* ---------- place search (Places API New: AutocompleteSuggestion) ---------- */
  const q = $('#q');
  const box = $('#suggest');
  let sugg = [];
  let active = -1;
  let reqId = 0;
  let timer = 0;

  function closeList() {
    sugg = []; active = -1;
    box.hidden = true;
    box.replaceChildren();
    q.setAttribute('aria-expanded', 'false');
  }
  function paintActive() {
    [...box.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  }
  function openList(items) {
    sugg = items; active = -1;
    box.replaceChildren(...items.map((s, i) => {
      const pp = s.placePrediction;
      return h('li', {
        role: 'option', id: `opt-${i}`, 'aria-selected': 'false',
        onmousedown: (e) => { e.preventDefault(); pick(i); },
      },
      h('span', { class: 'main' }, pp.mainText?.text || pp.text.text),
      pp.secondaryText?.text ? h('span', { class: 'sub' }, pp.secondaryText.text) : null);
    }));
    box.hidden = items.length === 0;
    q.setAttribute('aria-expanded', String(items.length > 0));
  }

  async function onType() {
    const text = q.value.trim();
    if (!gm.ready || !text) { closeList(); return; }
    const mine = ++reqId;
    try {
      if (!(await ensurePlaces())) throw new Error('places');
      const { suggestions } = await gm.lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: text,
        sessionToken: gm.token,
        language: 'ko',
        region: 'jp',
        locationBias: { center: OSAKA, radius: 50000 },
      });
      if (mine !== reqId) return;
      openList(suggestions.filter((s) => s.placePrediction));
    } catch (e) {
      console.error(e);
      if (mine === reqId) {
        closeList();
        $('#hint').textContent = '검색에 실패했어요. Places API (New)가 켜져 있는지 확인하세요.';
      }
    }
  }

  async function pick(i) {
    const s = sugg[i];
    if (!s) return;
    closeList();
    try {
      const place = s.placePrediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      gm.token = new gm.lib.AutocompleteSessionToken();
      q.value = '';
      addPlace({
        name: place.displayName,
        address: place.formattedAddress || '',
        lat: place.location.lat(),
        lng: place.location.lng(),
      });
    } catch (e) {
      console.error(e);
      $('#hint').textContent = '장소 정보를 가져오지 못했어요. 다시 시도해 주세요.';
    }
  }

  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(onType, 250); });
  q.addEventListener('blur', closeList);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && sugg.length) {
      e.preventDefault(); active = (active + 1) % sugg.length; paintActive();
    } else if (e.key === 'ArrowUp' && sugg.length) {
      e.preventDefault(); active = (active - 1 + sugg.length) % sugg.length; paintActive();
    } else if (e.key === 'Escape') {
      closeList();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (sugg.length) { pick(active >= 0 ? active : 0); return; }
      const name = q.value.trim();
      if (name && !gm.ready) { q.value = ''; addPlace({ name }); }
    }
  });

  /* ---------- restaurants near the hotel (data: restaurants.js) ---------- */
  /* the 260 KB restaurant list is fetched after first paint (or when the tab opens), not before it */
  let FOOD = window.RESTAURANTS || [];
  let foodLoading = null;
  function ensureFood() {
    if (FOOD.length) return Promise.resolve();
    foodLoading = foodLoading || new Promise((resolve) => {
      const el = h('script', { src: 'restaurants.js' });
      el.onload = () => { FOOD = window.RESTAURANTS || []; resolve(); };
      el.onerror = () => { foodLoading = null; resolve(); };
      document.head.append(el);
    });
    return foodLoading;
  }
  const STATION_JA = { '쓰루하시역': '鶴橋駅', '다마쓰쿠리역': '玉造駅', '오사카우에혼마치역': '大阪上本町駅', '다니마치큐역': '谷町九丁目駅' };
  let mode = 'plan';

  const walkText = (r) => (r.exact ? `숙소에서 도보 ${r.walkLo}분`
    : r.walkLo === r.walkHi ? `숙소에서 도보 약 ${r.walkLo}분` : `숙소에서 도보 약 ${r.walkLo}에서 ${r.walkHi}분`);
  const foodGoogleUrl = (r) => (r.exact && r.placeId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name)}&query_place_id=${r.placeId}`
    : r.exact
      ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${STATION_JA[r.station] || r.station}`)}`);

  function setMode(m) {
    mode = m;
    for (const k of ['guide', 'plan', 'food', 'spot']) {
      $(`#mode-${k}`).setAttribute('aria-pressed', String(m === k));
      $(`#view-${k}`).hidden = m !== k;
    }
    $('#panel').scrollTop = 0;
    $('#hotel').hidden = m !== 'plan';
    $('#legend').hidden = m !== 'spot';
    if (m === 'guide') renderGuide();
    if (m === 'food') {
      renderFood();
      if (!FOOD.length) {
        $('#food-status').textContent = '맛집 목록을 불러오는 중…';
        ensureFood().then(() => { if (mode === 'food') { renderFood(); renderMap(true); } });
      }
    }
    if (m === 'spot') renderSpots();
    renderMap(true);
  }
  $('#mode-guide').addEventListener('click', () => setMode('guide'));
  $('#mode-plan').addEventListener('click', () => setMode('plan'));
  $('#mode-food').addEventListener('click', () => setMode('food'));

  /* a group's rows are built the first time it opens, so 600 closed rows never touch the DOM */
  function lazyGroup(key, open, head, build) {
    const body = h('div', { class: 'stops' });
    const el = h('details', { class: 'genre', 'data-genre': key, open }, h('summary', {}, ...head), body);
    const fill = () => { if (!body.firstChild) body.append(...build()); };
    if (open) fill();
    el.addEventListener('toggle', () => { if (el.open) fill(); });
    return el;
  }

  function foodItem(r) {
    const prices = [r.dinner && `저녁 ${r.dinner.replace(/JPY /g, '¥')}`, r.lunch && `점심 ${r.lunch.replace(/JPY /g, '¥')}`]
      .filter((x) => x && !/^(저녁|점심) ?-?$/.test(x));
    return h('div', { class: 'stop food-item', 'data-id': r.id },
      h('span', { class: 'plate-no rate' }, r.rating.toFixed(2)),
      h('div', { class: 'stop-body' },
        h('button', {
          class: 'stop-name', type: 'button', disabled: !r.exact,
          title: r.exact ? '지도에서 보기' : '위치가 확정되지 않아 지도 핀이 없어요',
          onclick: () => { if (gm.ready && r.exact) { highlightFood(r.id); gm.map.panTo({ lat: r.lat, lng: r.lng }); gm.map.setZoom(17); } },
        }, r.name),
        h('p', { class: 'stop-addr' }, r.genres.join(', ')),
        h('p', { class: 'stop-addr' }, `${r.station} ${r.stationM}m, ${walkText(r)}${r.exact ? '' : ' (추정)'}`),
        prices.length ? h('p', { class: 'stop-addr' }, prices.join(', ')) : null,
        h('p', { class: 'stop-addr' }, [r.award ? '백명점 선정' : null, r.holiday && r.holiday !== '-' ? `휴무 ${r.holiday}` : null].filter(Boolean).join(', ') || null),
        h('div', { class: 'links' },
          h('a', { class: 'stop-link', target: '_blank', rel: 'noopener', href: r.url }, '타베로그'),
          h('a', { class: 'stop-link', target: '_blank', rel: 'noopener', href: foodGoogleUrl(r) }, '구글 지도'),
          h('button', { class: 'btn btn-ghost add', type: 'button', onclick: () => addFood(r) }, '일정에 추가')),
      ),
    );
  }

  let foodQ = '';
  const foodMatch = (r) => !foodQ || `${r.name} ${r.genre} ${r.genres.join(' ')} ${r.station}`.toLowerCase().includes(foodQ);
  $('#food-q').addEventListener('input', (e) => { foodQ = e.target.value.trim().toLowerCase(); renderFood(); renderMap(true); });

  function renderFood() {
    const list = FOOD.filter(foodMatch);
    const wasOpen = new Set([...document.querySelectorAll('#food-list details[open]')].map((d) => d.dataset.genre));
    const groups = new Map();
    list.forEach((r) => { if (!groups.has(r.genre)) groups.set(r.genre, []); groups.get(r.genre).push(r); });
    const order = [...groups.entries()].sort((a, b) => b[1][0].rating - a[1][0].rating);
    $('#food-status').textContent = `${list.length}곳`;
    $('#food-list').replaceChildren(...order.map(([genre, items]) =>
      lazyGroup(genre, !!foodQ || wasOpen.has(genre),
        [h('span', { class: 'genre-name' }, genre), h('span', { class: 'genre-meta' }, `${items.length}곳 · 최고 ${items[0].rating.toFixed(2)}`)],
        () => items.map(foodItem))));
  }

  $('#food-toggle').addEventListener('click', () => {
    const all = [...document.querySelectorAll('#food-list details')];
    const open = all.some((d) => !d.open);
    all.forEach((d) => { d.open = open; });
    $('#food-toggle').textContent = open ? '전체 접기' : '전체 펼치기';
  });

  function addFood(r) {
    const p = { name: r.name, address: `${r.station} ${r.stationM}m, 타베로그 ${r.rating.toFixed(2)}` };
    if (r.exact) { p.lat = r.lat; p.lng = r.lng; }
    day().places.push({ id: uid(), note: '', address: '', lat: null, lng: null, ...p });
    save(); render(); renderMap(false);
    toast(`${state.active + 1}일차에 ${r.name} 추가`);
  }

  function highlightFood(id) {
    layer.select(id);
    document.querySelectorAll('.food-item').forEach((el) => el.classList.toggle('is-on', el.dataset.id === id));
    $(`.food-item[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  function drawFoodMarkers(items) {
    const b = new google.maps.LatLngBounds({ lat: HOTEL.lat, lng: HOTEL.lng });
    const bg = cssVar('--color-accent-2');
    const fg = cssVar('--color-ink');
    FOOD.filter((r) => r.exact && foodMatch(r)).forEach((r) => {
      items.push({
        id: r.id, lat: r.lat, lng: r.lng, label: r.rating.toFixed(1), bg, fg, r: 14, z: 1,
        onTap: () => {
          highlightFood(r.id);
          openInfo(null, { title: r.name, sub: `타베로그 ${r.rating.toFixed(2)} · ${r.genre}`,
            lines: [r.genres.join(', '), `${r.station} ${r.stationM}m, ${walkText(r)}`, r.award ? '백명점 선정' : null],
            links: [{ label: '타베로그', href: r.url }, { label: '구글 지도', href: foodGoogleUrl(r) }],
            action: { label: '일정에 추가', run: () => addFood(r) } });
        },
      });
      b.extend({ lat: r.lat, lng: r.lng });
    });
    layer.set(items);
    gm.map.fitBounds(b, 56);
  }

  /* ---------- nearby sights, shopping, activities (data: places.js) ---------- */
  const SPOTS = [...(window.SPOTS || []), ...(window.SPOTS_KN || [])].sort((a, b) => a.min - b.min);
  const CITIES = ['전체', '오사카', '교토', '나라', '근교·특별'];
  const spotCity = (s) => s.city || '오사카';
  let spotCityNow = '전체';
  let spotQ = '';
  const spotFiltered = () => spotCityNow !== '전체' || !!spotQ;
  const spotMatch = (s) => (spotCityNow === '전체' || spotCity(s) === spotCityNow)
    && (!spotQ || `${s.name} ${s.ja} ${s.area} ${s.cat} ${s.note || ''}`.toLowerCase().includes(spotQ));
  const spotList = () => SPOTS.filter(spotMatch);
  $('#spot-q').addEventListener('input', (e) => { spotQ = e.target.value.trim().toLowerCase(); renderSpots(); renderMap(true); });
  const SPOT_COLORS = {
    '시장·상점가': '#e8590c', '쇼핑몰·백화점': '#d6336c', '명소·역사': '#7048e8', '번화가·거리': '#0c8599',
    '전망·야경': '#1c3d8f', '가족·체험': '#2f9e44', '온천·휴식': '#c92a2a', '경계 (30분 초과 가능)': '#868e96',
    '근교 하루 코스 (오사카 밖)': '#8d5524', '한국에선 못 하는 경험·맛집': '#fab005',
    '교토 명소': '#a61e4d', '교토 맛집·카페': '#099268', '나라 명소': '#5c940d', '나라 맛집·카페': '#1971c2',
  };
  const CAT_LABEL = { '한국에선 못 하는 경험·맛집': '특별한 경험·맛집', '경계 (30분 초과 가능)': '30분 넘는 곳', '근교 하루 코스 (오사카 밖)': '근교 하루 코스' };
  const catLabel = (c) => CAT_LABEL[c] || c;
  const spotColor = (s) => SPOT_COLORS[s.cat || s] || '#495057';
  const spotInk = (s) => ((s.cat || s) === '한국에선 못 하는 경험·맛집' ? '#1a1a1a' : '#fff');
  const spotUrl = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.ja} 大阪`)}`;
  $('#mode-spot').addEventListener('click', () => setMode('spot'));

  function spotItem(s) {
    return h('div', { class: 'stop food-item', 'data-id': s.id },
      h('span', { class: 'plate-no rate', style: `background:${spotColor(s)};color:${spotInk(s)}` }, `${s.min}분`),
      h('div', { class: 'stop-body' },
        h('button', {
          class: 'stop-name', type: 'button', title: '지도에서 보기',
          onclick: () => { if (gm.ready) { highlightFood(s.id); gm.map.panTo({ lat: s.lat, lng: s.lng }); gm.map.setZoom(16); } },
        }, s.name),
        h('p', { class: 'stop-addr' }, `${s.ja}, ${s.area}`),
        h('p', { class: 'stop-addr' }, `${s.how}${s.approx ? ' (위치 추정)' : ''}`),
        h('p', { class: 'stop-addr' }, s.note || null),
        s.flag ? h('p', { class: 'stop-addr' }, `휴무·운영: ${s.flag}`) : null,
        h('div', { class: 'links' },
          h('a', { class: 'stop-link', target: '_blank', rel: 'noopener', href: spotUrl(s) }, '구글 지도'),
          h('button', { class: 'btn btn-ghost add', type: 'button', onclick: () => addSpot(s) }, '일정에 추가')),
      ),
    );
  }

  function renderSpots() {
    const wasOpen = new Set([...document.querySelectorAll('#spot-list details[open]')].map((d) => d.dataset.genre));
    const list = spotList();
    const groups = new Map();
    list.forEach((s) => { if (!groups.has(s.cat)) groups.set(s.cat, []); groups.get(s.cat).push(s); });
    const order = [...groups.entries()].sort((a, b) => a[1][0].min - b[1][0].min);
    $('#spot-status').textContent = `${list.length}곳`;
    $('#spot-chips').replaceChildren(...CITIES.map((c) => {
      const n = c === '전체' ? SPOTS.length : SPOTS.filter((s) => spotCity(s) === c).length;
      return n || c === '전체' ? h('button', {
        class: 'chip', type: 'button', 'aria-pressed': String(c === spotCityNow),
        onclick: () => { spotCityNow = c; renderSpots(); renderMap(true); },
      }, `${c} ${n}`) : null;
    }));
    $('#legend-list').replaceChildren(...order.map(([cat]) => h('li', {}, h('span', { class: 'swatch', style: `background:${spotColor(cat)}`, 'aria-hidden': 'true' }), catLabel(cat))));
    $('#spot-list').replaceChildren(...(order.length ? order.map(([cat, items]) =>
      lazyGroup(cat, spotFiltered() || wasOpen.has(cat),
        [h('span', { class: 'swatch', style: `background:${spotColor(cat)}`, 'aria-hidden': 'true' }), h('span', { class: 'genre-name' }, catLabel(cat)), h('span', { class: 'genre-meta' }, `${items.length}곳 · 가장 가까운 ${items[0].min}분`)],
        () => items.map(spotItem))) : [h('p', { class: 'empty' }, '조건에 맞는 곳이 없어요.')]));
  }

  $('#spot-toggle').addEventListener('click', () => {
    const all = [...document.querySelectorAll('#spot-list details')];
    const open = all.some((d) => !d.open);
    all.forEach((d) => { d.open = open; });
    $('#spot-toggle').textContent = open ? '전체 접기' : '전체 펼치기';
  });

  function addSpot(s) {
    day().places.push({ id: uid(), note: '', lat: s.lat, lng: s.lng, name: s.name, address: `${s.area}, 숙소에서 약 ${s.min}분` });
    save(); render(); renderMap(false);
    toast(`${state.active + 1}일차에 ${s.name} 추가`);
  }

  let spotAll = false;
  $('#spot-fit').addEventListener('click', () => {
    spotAll = !spotAll;
    $('#spot-fit').textContent = spotAll ? '숙소 주변만 보기' : '지도에 전체 보기';
    renderMap(true);
  });

  function drawSpotMarkers(items) {
    const far = spotCityNow === '교토' || spotCityNow === '나라' || spotCityNow === '근교·특별';
    const b = far ? new google.maps.LatLngBounds() : new google.maps.LatLngBounds({ lat: HOTEL.lat, lng: HOTEL.lng });
    spotList().forEach((s) => {
      items.push({
        id: s.id, lat: s.lat, lng: s.lng, label: String(s.min), bg: spotColor(s), fg: spotInk(s), r: 14, z: 1,
        onTap: () => {
          highlightFood(s.id);
          openInfo(null, { title: s.name, sub: `${catLabel(s.cat)} · 숙소에서 약 ${s.min}분`,
            lines: [s.ja, s.how + (s.approx ? ' (위치 추정)' : ''), s.note, s.flag ? `휴무·운영: ${s.flag}` : null],
            links: [{ label: '구글 지도', href: spotUrl(s) }],
            action: { label: '일정에 추가', run: () => addSpot(s) } });
        },
      });
      // 기본은 30분 이내만 화면에 맞추고, 먼 곳은 '지도에 전체 보기'로 확인합니다.
      if (s.min <= 30 || spotAll || spotFiltered()) b.extend({ lat: s.lat, lng: s.lng });
    });
    layer.set(items);
    gm.map.fitBounds(b, 56);
  }


  /* ---------- trip draft (data: trip.js) ---------- */
  const TRIP = window.TRIP || { days: [], deals: [], assumptions: [] };
  const SPOT_BY_ID = new Map([...(window.SPOTS || []), ...(window.SPOTS_KN || [])].map((s) => [s.id, s]));
  const DEAL_BY_ID = new Map((TRIP.deals || []).map((d) => [d.id, d]));
  let gTab = 0; // 0..n-1 = day, -1 = deals
  const gDate = (d) => { const [, m, dd] = d.date.split('-'); return `${+m}/${+dd}(${d.dow})`; };
  const gItems = (d) => d.items.map((it, i) => {
    const sp = it.spot ? SPOT_BY_ID.get(it.spot) : null;
    const pos = sp || it.at || null;
    return { ...it, id: `g${i}`, name: it.name || (sp && sp.name) || '', lat: pos ? pos.lat : null, lng: pos ? pos.lng : null, pin: !it.free && !!pos };
  });
  const dealChip = (id) => {
    const d = DEAL_BY_ID.get(id);
    return d ? h('a', { class: 'deal-chip', target: '_blank', rel: 'noopener noreferrer', href: d.url, title: d.name }, d.booked ? `예약 완료 · ${d.short || d.name.slice(0, 12)}` : `${d.short || d.name.slice(0, 12)} ${d.price}${d.cut ? ` · ${d.cut}↓` : ''}`) : null;
  };
  const dealChips = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(dealChip).filter(Boolean);

  /* ---- meal suggestions: Tabelog data near the hotel + hand-picked local spots, filtered by the weekday ---- */
  const EAT_CATS = {
    '라멘': (r) => r.genres.some((g) => /라멘|쓰케멘|마제소바/.test(g)),
    '야키니쿠': (r) => r.genre === '야키니쿠·내장구이' && r.genres.includes('야키니쿠'),
    '이자카야': (r) => r.genre === '이자카야·주점',
    '해산물·스시': (r) => r.genre === '해산물·스시',
    '일본 요리·면': (r) => r.genre === '일본 요리·면' && !EAT_CATS['라멘'](r),
    '오코노미야키': (r) => r.genre === '오코노미야키·철판',
    '카페·디저트': (r) => r.genre === '카페·디저트',
  };
  const yen = (t) => (t || '').replace(/JPY /g, '¥').replace(/ - /g, '~');
  const closedOn = (text, dow) => {
    const m = /정기휴일\s*([월화수목금토일·, ]+)요일/.exec(text || '') || /^([월화수목금토일·, ]+)요일/.exec(text || '');
    return !!m && m[1].includes(dow);
  };
  function eatRow(title, rate, lines, links) {
    return h('div', { class: 'eat-row' },
      h('div', { class: 'eat-top' }, h('strong', {}, title), rate ? h('span', { class: 'eat-rate' }, rate) : null),
      ...lines.filter(Boolean).map((t) => h('p', { class: 'stop-addr' }, t)),
      h('div', { class: 'links' }, links.map((l) => h('a', { class: 'stop-link', target: '_blank', rel: 'noopener noreferrer', href: l.href }, l.label))));
  }
  function buildEat(eat, d) {
    const out = [];
    if (eat.extras?.length) {
      out.push(...eat.extras.map((x) => x.head ? h('h4', {}, x.head) : eatRow(x.name, '', [x.ja, x.note],
        x.ja ? [{ label: '구글 지도', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.q || x.ja)}` }] : [])));
    }
    const per = eat.per || 3;
    const walk = eat.walk || 12;
    for (const cat of eat.cats || []) {
      const test = EAT_CATS[cat];
      if (!test) continue;
      const list = FOOD.filter((r) => r.exact && r.walkLo <= walk && r.reviews >= 100 && test(r) && !closedOn(r.holiday, d.dow))
        .sort((a, b) => b.rating - a.rating).slice(0, per);
      if (!list.length) continue;
      out.push(h('h4', {}, `${cat} · 타베로그 평점순`),
        ...list.map((r) => eatRow(r.name, r.rating.toFixed(2),
          [`${r.genres.slice(0, 3).join(' · ')}`, `숙소에서 도보 약 ${r.walkLo}분 · ${r.station} ${r.stationM}m`,
            `${eat.lunch ? '점심' : '저녁'} ${yen(eat.lunch ? r.lunch : r.dinner) || '가격 정보 없음'}${r.holiday && r.holiday !== '-' ? ` · 휴무 ${r.holiday}` : ''}${r.award ? ' · 백명점' : ''}`],
          [{ label: '타베로그', href: r.url }, { label: '구글 지도', href: foodGoogleUrl(r) }])));
    }
    const picks = (eat.picks || []).map((id) => SPOT_BY_ID.get(id)).filter((s) => s && !closedOn(s.flag, d.dow));
    if (picks.length) {
      out.push(h('h4', {}, '현지 인기 가게'),
        ...picks.map((s) => eatRow(s.name, '', [s.ja, s.note, s.flag ? `운영: ${s.flag}` : null],
          [{ label: '구글 지도', href: spotUrl(s) }])));
    }
    return out.length ? out : [h('p', { class: 'stop-addr' }, '이 날 조건에 맞는 곳이 없어요.')];
  }
  /* A plain disclosure: a button that toggles the panel directly beneath it. The button never moves when it opens. */
  function dropdown(label, fill) {
    const panel = h('div', { class: 'drop-panel', hidden: true });
    const btn = h('button', { class: 'drop-btn', type: 'button', 'aria-expanded': 'false' }, h('span', {}, label), h('span', { class: 'drop-caret', 'aria-hidden': 'true' }));
    let filled = false;
    btn.addEventListener('click', async () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
      if (open && !filled) {
        filled = true;
        panel.replaceChildren(h('p', { class: 'stop-addr' }, '불러오는 중…'));
        panel.replaceChildren(...(await fill()));
      }
    });
    return h('div', { class: 'drop' }, btn, panel);
  }

  /* transport candidates: Waug products and public transit side by side */
  function moveBox(opts) {
    return dropdown(`이동 후보 ${opts.length}가지 비교`, async () => opts.map((o) => h('div', { class: `eat-row${o.rec ? ' is-rec' : ''}` },
      h('div', { class: 'eat-top' }, h('strong', {}, o.mode), o.rec ? h('span', { class: 'rec' }, '추천') : null),
      h('p', { class: 'stop-addr' }, `${o.time} · ${o.cost}`),
      o.note ? h('p', { class: 'stop-addr' }, o.note) : null,
      ...(o.deal ? [h('div', { class: 'g-acts' }, ...dealChips(o.deal))] : []))));
  }
  function eatBox(eat, d) {
    return dropdown(eat.title, async () => {
      if (eat.cats) await ensureFood();
      return buildEat(eat, d);
    });
  }

  function renderGuide() {
    const days = TRIP.days;
    $('#g-tabs').replaceChildren(
      ...days.map((d, i) => h('button', { class: 'tab', type: 'button', 'aria-pressed': String(i === gTab), onclick: () => { gTab = i; renderGuide(); renderMap(true); $('#panel').scrollTop = 0; } }, `${i + 1}일차 ${gDate(d)}`)),
      h('button', { class: 'tab', type: 'button', 'aria-pressed': String(gTab === -1), onclick: () => { gTab = -1; renderGuide(); renderMap(true); $('#panel').scrollTop = 0; } }, '와그 혜택'),
    );
    const body = $('#g-body');
    if (!days.length) { body.replaceChildren(h('p', { class: 'empty' }, '여행 초안(trip.js)을 불러오지 못했어요.')); return; }
    const assume = h('details', { class: 'g-assume' }, h('summary', {}, '이 초안의 전제와 주의'), h('ul', {}, TRIP.assumptions.map((t) => h('li', {}, t))));
    if (gTab === -1) {
      body.replaceChildren(
        h('div', { class: 'g-head' }, h('h2', {}, '와그 혜택·가성비 상품'), h('p', { class: 'g-sum' }, `와그(waug.com)에서 일정에 맞는 것만 골랐어요. 가격은 ${TRIP.updated} 화면 기준이라 결제 전에 다시 확인하세요.`)),
        h('div', {}, TRIP.deals.map((d) => h('div', { class: 'deal' },
          h('h3', {}, d.name),
          h('div', { class: 'deal-price' }, h('strong', {}, d.price), d.was ? h('s', {}, d.was) : null, d.cut ? h('span', { class: 'cut' }, `${d.cut} 할인`) : null,
            h('span', { class: 'stop-addr' }, [d.booked && '예약 완료', d.rating && `★${d.rating} (${d.reviews.toLocaleString()})`, d.day ? `${d.day}일차` : '미리 준비'].filter(Boolean).join(' · '))),
          h('p', {}, d.why),
          h('div', { class: 'links' }, h('a', { class: 'stop-link', target: '_blank', rel: 'noopener noreferrer', href: d.url }, '와그에서 보기'))))),
        TRIP.skipped?.length ? h('div', { class: 'g-tips' }, h('strong', {}, '일부러 뺀 것'), ...TRIP.skipped.map((t) => h('p', {}, t))) : null,
        assume);
      return;
    }
    const d = days[gTab];
    const its = gItems(d);
    let n = 0;
    body.replaceChildren(
      h('div', { class: 'g-head' }, h('h2', {}, `${gTab + 1}일차 · ${d.title}`), h('span', { class: 'g-mood' }, d.mood), h('p', { class: 'g-sum' }, d.summary)),
      h('ol', { class: 'g-line' }, its.map((it) => {
        const num = it.pin ? ++n : 0;
        return h('li', { class: `g-item${it.move ? ' g-move' : ''}`, 'data-id': it.id },
          h('span', { class: 'g-time' }, it.t),
          h('div', { class: 'g-main' },
            h('div', { class: 'g-name' },
              num ? h('span', { class: 'plate-no', 'aria-hidden': 'true' }, String(num)) : null,
              it.pin ? h('button', { class: 'stop-name', type: 'button', title: '지도에서 보기', onclick: () => guideFocus(it) }, it.name) : h('span', { class: 'stop-name', style: 'cursor:default' }, it.name)),
            it.note ? h('p', { class: 'stop-addr' }, it.note) : null,
            it.opts ? moveBox(it.opts) : null,
            it.eat ? eatBox(it.eat, d) : null,
            h('div', { class: 'g-acts' },
              ...dealChips(it.deal),
              ...(it.links || []).map((l) => h('a', { class: 'stop-link', target: '_blank', rel: 'noopener noreferrer', href: l.href }, l.label)),
              it.pin ? h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => addGuideItem(it, d) }, '내 일정에 추가') : null)));
      })),
      d.tips?.length ? h('ul', { class: 'g-tips' }, d.tips.map((t) => h('li', {}, t))) : null,
      d.alt ? h('div', { class: 'g-alt' }, h('h3', {}, d.alt.title), h('p', {}, d.alt.text), h('div', { class: 'g-acts' }, ...dealChips(d.alt.deal))) : null,
      h('button', { class: 'btn', type: 'button', onclick: () => importGuideDay(gTab) }, `${gTab + 1}일차 전체를 내 일정에 담기`),
      assume);
  }

  function guideFocus(it) {
    layer.select(it.id);
    document.querySelectorAll('.g-item').forEach((el) => el.classList.toggle('is-on', el.dataset.id === it.id));
    if (!gm.ready) return;
    gm.map.panTo({ lat: it.lat, lng: it.lng });
    if (gm.map.getZoom() < 15) gm.map.setZoom(15);
  }

  function drawGuideMarkers(items, fit) {
    const accent = cssVar('--color-accent');
    const b = new google.maps.LatLngBounds({ lat: HOTEL.lat, lng: HOTEL.lng });
    const pts = [];
    if (gTab >= 0 && TRIP.days[gTab]) {
      let n = 0;
      gItems(TRIP.days[gTab]).filter((it) => it.pin).forEach((it) => {
        n += 1;
        pts.push({ lat: it.lat, lng: it.lng });
        b.extend({ lat: it.lat, lng: it.lng });
        items.push({
          id: it.id, lat: it.lat, lng: it.lng, label: String(n), bg: accent, fg: cssVar('--color-accent-ink'), r: 14, z: 5, solo: true,
          onTap: () => {
            document.querySelectorAll('.g-item').forEach((el) => el.classList.toggle('is-on', el.dataset.id === it.id));
            $(`.g-item[data-id="${it.id}"]`)?.scrollIntoView({ block: 'nearest' });
            openInfo(null, { title: `${n}. ${it.name}`, sub: `${it.t} · ${TRIP.days[gTab].title}`, lines: [it.note],
              links: [{ label: '구글 지도', href: `https://www.google.com/maps/search/?api=1&query=${it.lat},${it.lng}` }],
              action: { label: '내 일정에 추가', run: () => addGuideItem(it, TRIP.days[gTab]) } });
          },
        });
      });
    }
    layer.set(items);
    if (pts.length > 1) gm.line = new gm.lib.Polyline({ map: gm.map, path: pts, strokeColor: accent, strokeOpacity: 0.7, strokeWeight: 3, clickable: false });
    if (!fit) return;
    if (!pts.length) { gm.map.setCenter({ lat: HOTEL.lat, lng: HOTEL.lng }); gm.map.setZoom(13); } else gm.map.fitBounds(b, 56);
  }

  const planPlace = (it) => ({ id: uid(), name: it.name, address: '', note: it.t, lat: it.lat, lng: it.lng });
  function addGuideItem(it, d) {
    day().places.push(planPlace(it));
    save(); render();
    toast(`${state.active + 1}일차에 ${it.name} 추가 (${gDate(d)} 초안)`);
  }
  /* copy one draft day into the matching day of the user's own plan, creating days and dates as needed */
  function importGuideDay(i) {
    const d = TRIP.days[i];
    const pins = gItems(d).filter((it) => it.pin);
    while (state.days.length <= i) state.days.push({ date: '', places: [] });
    const target = state.days[i];
    if (target.places.length && !confirm(`내 일정 ${i + 1}일차에 이미 ${target.places.length}곳이 있어요.\n초안 ${pins.length}곳을 뒤에 이어 붙일까요?`)) return;
    target.places.push(...pins.map(planPlace));
    if (!target.date) target.date = d.date;
    state.active = i;
    save(); render();
    toast(`${i + 1}일차에 ${pins.length}곳을 담았어요. "일정" 탭에서 고칠 수 있어요`);
  }


  /* ---------- sharing: the whole plan travels inside the link (no server) ---------- */
  const MAX = { days: 14, places: 60, text: 200 };
  const b64 = {
    enc: (bytes) => {
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    dec: (str) => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  };
  async function pipe(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }
  const slimPlan = () => state.days.map((d) => ({
    d: d.date || '',
    p: d.places.map((p) => [p.name, p.address || '', p.lat, p.lng, p.note || '']),
  }));
  async function packPlan() {
    const slim = slimPlan();
    const bytes = new TextEncoder().encode(JSON.stringify(slim));
    if (typeof CompressionStream === 'function') {
      try { return `z${b64.enc(await pipe(bytes, new CompressionStream('deflate-raw')))}`; } catch (e) { /* fall through */ }
    }
    return `r${b64.enc(bytes)}`;
  }
  const clip = (v) => String(v ?? '').slice(0, MAX.text);
  const coord = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  /* a shared link is untrusted input: accept only the expected shape and clamp everything */
  function sanitizePlan(raw) {
    if (!Array.isArray(raw) || !raw.length) return null;
    const days = raw.slice(0, MAX.days).map((d) => ({
      date: /^\d{4}-\d{2}-\d{2}$/.test(d && d.d) ? d.d : '',
      places: (Array.isArray(d && d.p) ? d.p : []).slice(0, MAX.places).filter(Array.isArray).map((p) => {
        const lat = coord(p[2], -90, 90);
        const lng = coord(p[3], -180, 180);
        return { id: uid(), name: clip(p[0]) || '이름 없음', address: clip(p[1]), lat: lat != null && lng != null ? lat : null, lng: lat != null && lng != null ? lng : null, note: clip(p[4]) };
      }),
    }));
    return { days, active: 0 };
  }
  async function unpackPlan(code) {
    const kind = code[0];
    const bytes = b64.dec(code.slice(1));
    const text = kind === 'z' ? new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))) : new TextDecoder().decode(bytes);
    return sanitizePlan(JSON.parse(text));
  }

  async function sharePlan() {
    const total = state.days.reduce((n, d) => n + d.places.length, 0);
    if (!total) { toast('아직 공유할 장소가 없어요'); return; }
    const url = `${location.origin}${location.pathname}#p=${await packPlan()}`;
    const data = { title: '오사카 가족 여행 일정', text: `${state.days.length}일 · 장소 ${total}곳`, url };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); }
    catch (e) { prompt('이 링크를 복사해서 보내 주세요', url); }
  }

  async function importFromHash() {
    const room = /^#room=([A-Za-z0-9_-]{16,40})$/.exec(location.hash);
    if (room) {
      history.replaceState(null, '', location.pathname + location.search);
      if (!DB) { toast('이 사이트는 함께 편집이 아직 설정되지 않았어요'); return; }
      if (live.code === room[1]) { toast('이미 이 방에 연결돼 있어요'); return; }
      if (confirm('함께 편집하는 일정에 참여할까요?\n참여하면 이 일정이 가족과 실시간으로 공유돼요.')) connectRoom(room[1], true);
      return;
    }
    const m = /^#p=([zr][A-Za-z0-9_-]+)$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    let plan = null;
    try { plan = await unpackPlan(m[1]); } catch (e) { plan = null; }
    if (!plan) { toast('공유 링크를 읽지 못했어요'); return; }
    const n = plan.days.reduce((c, d) => c + d.places.length, 0);
    const mine = state.days.reduce((c, d) => c + d.places.length, 0);
    if (mine && !confirm(`공유받은 일정(${plan.days.length}일, 장소 ${n}곳)을 불러올까요?\n지금 내 일정(장소 ${mine}곳)은 사라져요.`)) return;
    state.days = plan.days;
    state.active = 0;
    save(); render(); renderMap(true);
    toast(`일정을 불러왔어요 (장소 ${n}곳)`);
  }


  /* ---------- live sync: Firebase Realtime Database over plain REST + server-sent events ----------
     One room = one JSON document at rooms/<code>. The code is random and unguessable, so the link is the key.
     Last write wins for the whole plan; edits reach everyone within about a second. */
  const DB = (window.FIREBASE_DB_URL || '').trim();
  const ROOM_KEY = 'osaka-room-v1';
  const live = { code: '', es: null, id: uid() + uid(), lastAt: 0, rev: 0, dirty: false, pushing: false, timer: 0, retry: 0, applying: false, pending: null, synced: false, explicit: false, status: 'off' };
  const validRoom = (c) => /^[A-Za-z0-9_-]{16,40}$/.test(c || '');
  const newRoom = () => b64.enc(crypto.getRandomValues(new Uint8Array(16)));
  const roomUrl = (code) => {
    const u = new URL(DB);
    u.pathname = `${u.pathname.replace(/\/$/, '')}/rooms/${code}.json`;
    return u.toString();
  };
  const planCount = () => state.days.reduce((n, d) => n + d.places.length, 0);
  const roomLink = () => `${location.origin}${location.pathname}#room=${live.code}`;
  onSaved = () => {
    if (!live.code || live.applying) return;
    live.dirty = true;
    clearTimeout(live.timer);
    live.timer = setTimeout(pushNow, 600);
  };

  function setLive(status) {
    live.status = status;
    const btn = $('#share');
    btn.classList.toggle('is-live', status === 'on');
    btn.classList.toggle('is-offline', status === 'offline');
    btn.setAttribute('aria-label', status === 'on' ? '일정 공유 (함께 편집 중)' : status === 'offline' ? '일정 공유 (연결 끊김)' : '일정 공유');
    if ($('#sharebox').open) renderShareBox();
  }

  async function pushNow() {
    if (!live.code || live.pushing) return;
    live.pushing = true;
    live.dirty = false;
    try {
      const body = JSON.stringify({ rev: live.rev + 1, by: live.id, at: { '.sv': 'timestamp' }, data: JSON.stringify(slimPlan()) });
      const r = await fetch(roomUrl(live.code), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      live.rev += 1;
      clearTimeout(live.retry);
      if (live.status !== 'on') setLive('on');
    } catch (e) {
      live.dirty = true;
      setLive('offline');
      clearTimeout(live.retry);
      live.retry = setTimeout(pushNow, 4000);
    } finally {
      live.pushing = false;
      if (live.dirty && live.status === 'on') { clearTimeout(live.timer); live.timer = setTimeout(pushNow, 300); }
    }
  }

  function applyRemote(doc) {
    let plan = null;
    try { plan = sanitizePlan(JSON.parse(doc.data)); } catch (e) { plan = null; }
    if (!plan) return;
    const el = document.activeElement;
    if (el && el.matches && el.matches('input.note, #q')) { live.pending = doc; return; } // do not pull the keyboard out from under someone typing
    live.pending = null;
    live.applying = true;
    state.days = plan.days;
    state.active = Math.min(state.active, plan.days.length - 1);
    save(); render(); renderMap(false);
    live.applying = false;
    live.lastAt = Math.max(live.lastAt, Number(doc.at) || 0);
    live.rev = Math.max(live.rev, Number(doc.rev) || 0);
    toast('가족이 일정을 바꿨어요');
  }
  document.addEventListener('focusout', () => { if (live.pending) setTimeout(() => live.pending && applyRemote(live.pending), 0); });

  function leaveRoom(msg) {
    live.es?.close();
    live.es = null; live.code = ''; live.synced = false; live.dirty = false; live.pending = null;
    clearTimeout(live.timer); clearTimeout(live.retry);
    localStorage.removeItem(ROOM_KEY);
    setLive('off');
    if (msg) toast(msg);
  }

  function onRoomDoc(doc) {
    if (!doc) { // brand-new room: publish what this phone has
      if (!live.synced) { live.synced = true; pushNow(); }
      return;
    }
    const at = Number(doc.at) || 0;
    if (doc.by === live.id) { live.lastAt = Math.max(live.lastAt, at); live.rev = Math.max(live.rev, Number(doc.rev) || 0); live.synced = true; return; }
    if (live.synced && at <= live.lastAt) return;
    if (!live.synced) { // first contact with an existing room
      live.synced = true;
      let same = false;
      try { same = JSON.stringify(sanitizePlan(JSON.parse(doc.data))?.days.map((d) => d.places.map((p) => p.name))) === JSON.stringify(state.days.map((d) => d.places.map((p) => p.name))); } catch (e) { /* ignore */ }
      if (same) { live.lastAt = at; live.rev = Number(doc.rev) || 0; return; }
      if (live.dirty && !live.explicit) { // edited while offline, someone else edited meanwhile
        if (!confirm('연결이 끊긴 동안 가족도 일정을 바꿨어요.\n확인: 가족의 일정을 불러오기\n취소: 내 일정으로 덮어쓰기')) { live.lastAt = at; live.rev = Number(doc.rev) || 0; pushNow(); return; }
      } else if (live.explicit && planCount() && !confirm(`이 방에는 이미 일정이 있어요.\n방의 일정으로 바꿀까요? 지금 내 일정(장소 ${planCount()}곳)은 사라져요.`)) {
        leaveRoom('참여를 취소했어요');
        return;
      }
      applyRemote(doc);
      return;
    }
    if (live.dirty || live.pushing) return; // my own pending write goes out last and wins
    applyRemote(doc);
  }

  function openStream() {
    live.es?.close();
    const es = new EventSource(roomUrl(live.code));
    live.es = es;
    es.addEventListener('put', (e) => {
      let m = null;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      setLive('on');
      if (m.path === '/') onRoomDoc(m.data);
      else fetch(roomUrl(live.code)).then((r) => r.json()).then(onRoomDoc).catch(() => {});
    });
    es.addEventListener('patch', () => { fetch(roomUrl(live.code)).then((r) => r.json()).then(onRoomDoc).catch(() => {}); });
    es.addEventListener('cancel', () => leaveRoom('이 방에 접근할 수 없어요. 데이터베이스 규칙을 확인하세요'));
    es.addEventListener('auth_revoked', () => leaveRoom('이 방에 접근할 수 없어요'));
    es.onerror = () => {
      setLive('offline');
      if (es.readyState === 2) setTimeout(() => { if (live.es === es && live.code) openStream(); }, 5000);
    };
  }

  function connectRoom(code, explicit) {
    if (!DB || !validRoom(code)) return;
    live.code = code; live.explicit = !!explicit; live.synced = false; live.lastAt = 0; live.rev = 0;
    localStorage.setItem(ROOM_KEY, code);
    setLive('offline');
    openStream();
  }

  async function sendLink(url, title, text) {
    const data = { title, text, url };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); }
    catch (e) { prompt('이 링크를 복사해서 보내 주세요', url); }
  }

  /* share sheet: live editing on top, one-off copy below */
  function renderShareBox() {
    const on = !!live.code;
    const stateText = { on: '연결됨 · 가족과 실시간으로 같은 일정을 보고 있어요', offline: '연결이 끊겼어요 · 다시 연결을 시도하고 있어요', off: '' }[live.status];
    $('#sharebox-body').replaceChildren(
      h('h2', {}, '일정 공유'),
      on ? h('section', { class: 'sheet-sec' },
        h('h3', {}, '함께 편집 중'),
        h('p', { class: 'sheet-note' }, stateText),
        h('button', { class: 'btn', type: 'button', onclick: () => sendLink(roomLink(), '오사카 가족 여행 일정 함께 편집', '이 링크를 열면 같은 일정을 함께 볼 수 있어요') }, '초대 링크 보내기'),
        h('button', { class: 'btn btn-quiet btn-danger', type: 'button', onclick: () => { if (confirm('함께 편집을 끝낼까요?\n이 폰의 일정은 그대로 남고, 더는 가족과 동기화되지 않아요.')) { leaveRoom('함께 편집을 끝냈어요'); renderShareBox(); } } }, '연결 끊기'),
      ) : h('section', { class: 'sheet-sec' },
        h('h3', {}, '함께 편집'),
        h('p', { class: 'sheet-note' }, '링크를 받은 가족이 같은 일정을 같이 보고 고쳐요. 누가 바꾸면 모두의 화면에 바로 반영돼요.'),
        h('button', { class: 'btn', type: 'button', onclick: () => { connectRoom(newRoom(), false); setTimeout(renderShareBox, 400); toast('함께 편집을 시작했어요. 초대 링크를 보내세요'); } }, '함께 편집 시작'),
      ),
      h('section', { class: 'sheet-sec' },
        h('h3', {}, '사본 한 번 보내기'),
        h('p', { class: 'sheet-note' }, '지금 일정을 그대로 복사한 링크예요. 보낸 뒤에 고친 내용은 전달되지 않아요.'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { $('#sharebox').close(); sharePlan(); } }, '일정 사본 링크 보내기'),
      ),
      h('button', { class: 'btn btn-quiet sheet-close', type: 'button', onclick: () => $('#sharebox').close() }, '닫기'),
    );
  }
  $('#share').addEventListener('click', () => {
    if (!DB) { sharePlan(); return; }
    renderShareBox();
    $('#sharebox').showModal();
  });
  $('#sharebox').addEventListener('click', (e) => { if (e.target === $('#sharebox')) $('#sharebox').close(); });
  window.addEventListener('online', () => { if (live.code && live.dirty) pushNow(); });

  /* ---------- start ---------- */
  render();
  updateHint();
  const view = new URLSearchParams(location.search).get('view');
  const hasPlan = state.days.some((d) => d.places.length);
  if (view === 'food') setMode('food');
  else if (view === 'spot') setMode('spot');
  else if (view === 'plan' || (hasPlan && view !== 'guide')) setMode('plan');
  else setMode('guide');
  initMaps();
  if (window.requestIdleCallback) requestIdleCallback(() => ensureFood(), { timeout: 4000 }); else setTimeout(ensureFood, 2500);
  importFromHash();
  if (DB && validRoom(localStorage.getItem(ROOM_KEY))) connectRoom(localStorage.getItem(ROOM_KEY), false);
})();
