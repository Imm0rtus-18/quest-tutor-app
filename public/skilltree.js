// Skill tree view — full-viewport takeover over the app. Builds its own
// DOM (same pattern as practice.js); index.html only calls
// window.SkillTree.open() and supplies hooks via window.SkillTree.configure().
//
// Code decides every state shown here: GET /api/skilltree returns mastery,
// availability and Nova's pick; this file only draws them. Positions come
// from the pure layout in skilltreeLayout.js. Pan/zoom is d3-zoom.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const STATE_LABEL = { untouched: 'Not started', in_progress: 'In progress', mastered: 'Mastered' };

  let root = null;
  let opener = null;
  let data = null;      // last /api/skilltree response
  let layout = null;
  let zoom = null;
  let svgSel = null;
  let selectedId = null;
  // onCampaign(): open the island map. onPractice(conceptId), onTeach(concept):
  // drawer actions. celebrate(anchorEl, message), onUnlock(): reuse the app's
  // confetti/jingle helpers. storageKey: localStorage key for last-seen states.
  const hooks = { onCampaign: null, onPractice: null, onTeach: null, celebrate: null, onUnlock: null, storageKey: null };

  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children) if (c != null) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    return node;
  }
  function svg(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }

  // Chamfered pixel block centred on 0,0 (corners cut at 45°).
  function chamferPoints(h, c) {
    return [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]]
      .map((p) => p.join(',')).join(' ');
  }
  function block(g, h, c, cls) {
    svg('polygon', { points: chamferPoints(h, c), class: 'st-shadow', transform: 'translate(4,4)' }, g);
    return svg('polygon', { points: chamferPoints(h, c), class: cls || 'st-block' }, g);
  }

  // Small pixel icons drawn with lines, so they match the blocks.
  function iconLock(g, x, y) {
    svg('rect', { x: x - 5, y: y - 1, width: 10, height: 8, class: 'st-icon-fill' }, g);
    svg('path', { d: `M${x - 3} ${y - 1} V${y - 5} H${x + 3} V${y - 1}`, class: 'st-icon' }, g);
  }
  function iconCheck(g, x, y) { svg('path', { d: `M${x - 5} ${y} L${x - 1} ${y + 4} L${x + 5} ${y - 4}`, class: 'st-icon', 'stroke-width': 3 }, g); }
  function iconCrack(g, x, y) { svg('path', { d: `M${x - 2} ${y - 6} L${x + 2} ${y - 2} L${x - 2} ${y + 1} L${x + 2} ${y + 5}`, class: 'st-icon' }, g); }
  function iconPip(g, x, y, on) { svg('rect', { x: x - 3, y: y - 3, width: 6, height: 6, class: 'st-pip' + (on ? ' on' : '') }, g); }
  function badge(g, h, draw) {
    const x = h - 1, y = -h + 1;
    svg('rect', { x: x - 8, y: y - 8, width: 16, height: 16, class: 'st-badge-bg' }, g);
    draw(g, x, y);
  }

  // ── Shell ─────────────────────────────────────────────────────────────
  function build() {
    root = el('div', { class: 'st-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'st-title', hidden: true });
    const campaignBtn = el('button', { type: 'button', 'aria-pressed': 'false', id: 'st-to-campaign' }, 'Campaign map');
    const header = el('div', { class: 'st-header' },
      el('h2', { class: 'st-title', id: 'st-title' }, 'Skill Tree'),
      el('div', { class: 'st-switch', role: 'group', 'aria-label': 'Map view' },
        el('button', { type: 'button', 'aria-pressed': 'true' }, 'Skill tree'),
        campaignBtn),
      el('p', { class: 'st-counter', id: 'st-counter', 'aria-live': 'polite' }, 'Skills …'),
      el('button', { class: 'st-close', type: 'button', id: 'st-close' }, '✕ Close')
    );
    const stage = el('div', { class: 'st-stage', id: 'st-stage' });
    root.append(header, stage);
    document.body.appendChild(root);

    root.querySelector('#st-close').addEventListener('click', close);
    campaignBtn.addEventListener('click', () => {
      close({ keepFocus: true });
      if (hooks.onCampaign) hooks.onCampaign();
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (closeDrawer()) return;
        close();
      }
    });
  }

  async function open() {
    opener = document.activeElement;
    if (!root) build();
    root.hidden = false;
    root.querySelector('#st-close').focus();
    const stage = root.querySelector('#st-stage');
    stage.textContent = '';
    stage.appendChild(el('p', { class: 'st-loading' }, 'Loading…'));
    try {
      const res = await fetch('/api/skilltree');
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not load the skill tree.');
      data = body;
      render();
      animateChanges();
    } catch (err) {
      stage.textContent = '';
      stage.appendChild(el('p', { class: 'st-loading' }, err.message || 'Could not load the skill tree.'));
    }
  }

  function close(opts) {
    if (!root || root.hidden) return;
    root.hidden = true;
    hideTip();
    closeDrawer({ keepFocus: true });
    if (hooks.onClose) hooks.onClose();
    if (!(opts && opts.keepFocus) && opener && opener.focus) opener.focus();
  }

  // ── Render ────────────────────────────────────────────────────────────
  const conceptById = () => Object.fromEntries(data.concepts.map((c) => [c.id, c]));
  const hubById = () => Object.fromEntries(data.hubs.map((h) => [h.id, h]));

  function nodeClass(c) {
    const cls = ['st-node', 'st-concept', c.state];
    if (!c.mastered && c.state !== 'in_progress') cls.push(c.available ? 'available' : 'locked');
    if (c.state === 'in_progress' && !c.available) cls.push('locked-prog');
    if (c.cracked) cls.push('cracked');
    if (c.recommended) cls.push('recommended');
    return cls.join(' ');
  }

  function ariaFor(c) {
    const parts = [c.title, STATE_LABEL[c.state]];
    if (!c.mastered && c.state !== 'in_progress') parts.push(c.available ? 'available' : 'locked');
    if (c.state === 'in_progress') parts.push(c.pips + ' of 3 pips');
    if (c.cracked) parts.push('needs a refresh');
    if (c.recommended) parts.push("Nova's pick");
    return parts.join(', ');
  }

  function render() {
    const stage = root.querySelector('#st-stage');
    stage.textContent = '';
    const byId = conceptById();
    layout = window.SkillTreeLayout.layoutSkillTree(data.concepts, data.hubs);
    const pos = {};
    for (const n of layout.nodes) pos[n.id] = n;
    const hubPos = Object.fromEntries(layout.hubs.map((h) => [h.id, h]));
    const R = window.SkillTreeLayout.SIZES;

    root.querySelector('#st-counter').innerHTML = '';
    root.querySelector('#st-counter').append('Skills ', el('strong', {}, String(data.totals.mastered)), ' / ' + data.totals.total);

    const svgEl = svg('svg', { class: 'st-svg', role: 'application', 'aria-label': 'Skill tree. Tab moves through skills hub by hub; Enter selects.' });
    stage.appendChild(svgEl);
    const world = svg('g', { class: 'st-world' }, svgEl);
    const edgeLayer = svg('g', { class: 'st-edges' }, world);
    const coreLayer = svg('g', { class: 'st-core' }, world);
    const nodeLayer = svg('g', { class: 'st-nodes' }, world);

    // Trunks: core → hub → each hub's innermost concepts.
    for (const h of layout.hubs) {
      svg('line', { x1: 0, y1: 0, x2: h.x, y2: h.y, class: 'st-edge trunk' }, edgeLayer);
    }
    for (const n of layout.nodes) {
      if (n.tier === 0) {
        const h = hubPos[n.hub];
        svg('line', { x1: h.x, y1: h.y, x2: n.x, y2: n.y, class: 'st-edge trunk' }, edgeLayer);
      }
    }
    // Prerequisite edges, lit once the source concept is mastered.
    for (const c of data.concepts) {
      for (const p of c.prerequisites) {
        const a = pos[p], b = pos[c.id];
        if (!a || !b) continue;
        const cross = a.hub !== b.hub;
        svg('line', {
          x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          class: 'st-edge' + (cross ? ' cross' : '') + (byId[p].mastered ? ' lit' : ''),
          'data-from': p, 'data-to': c.id
        }, edgeLayer);
      }
    }

    // Core: one segment per hub, lit when that hub is fully mastered.
    const totals = Object.fromEntries(data.hubTotals.map((t) => [t.id, t]));
    const seg = (2 * Math.PI) / layout.hubs.length;
    layout.hubs.forEach((h, i) => {
      const a0 = -Math.PI / 2 + (i - 0.5) * seg + 0.06, a1 = a0 + seg - 0.12;
      const r0 = layout.core.r - 2, r1 = layout.core.r - 16;
      const p = (r, a) => `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
      const t = totals[h.id];
      svg('polygon', {
        points: [p(r0, a0), p(r0, a1), p(r1, a1), p(r1, a0)].join(' '),
        class: 'st-core-seg' + (t && t.total && t.mastered === t.total ? ' lit' : ''),
        'data-hub': h.id
      }, coreLayer);
    });
    svg('polygon', { points: chamferPoints(layout.core.r - 22, 12), class: 'st-core-block' }, coreLayer);
    const coreText = svg('text', { class: 'st-core-label', y: -6 }, coreLayer);
    coreText.textContent = 'ALGEBRA';
    const coreText2 = svg('text', { class: 'st-core-label', y: 10 }, coreLayer);
    coreText2.textContent = '1';

    // Nodes, in tab order: each hub (clockwise from the top), then its
    // concepts from the center outward; ghost hubs last.
    const orderedHubs = data.hubs.slice().sort((a, b) => a.order - b.order);
    for (const hub of orderedHubs) {
      drawHub(nodeLayer, hub, hubPos[hub.id], totals[hub.id], R);
      const mine = layout.nodes.filter((n) => n.hub === hub.id)
        .sort((a, b) => a.tier - b.tier || a.angle - b.angle);
      for (const n of mine) drawConcept(nodeLayer, byId[n.id], n, R);
    }
    for (const g of layout.ghosts) drawGhost(nodeLayer, g, R);

    stage.append(buildControls(), buildLegend(), el('div', { class: 'st-tip', id: 'st-tip', hidden: true, role: 'tooltip' }),
      el('aside', { class: 'st-drawer', id: 'st-drawer', hidden: true, 'aria-labelledby': 'st-drawer-title' }),
      el('p', { class: 'st-sr', id: 'st-live', 'aria-live': 'polite' }));
    setupZoom(svgEl, world);
    nodeLayer.addEventListener('focusin', (e) => {
      const g = e.target.closest('.st-node');
      if (g) { showTip(g); highlight(g.dataset.id); ensureVisible(g); }
    });
    nodeLayer.addEventListener('focusout', () => { hideTip(); highlight(null); });
  }

  function drawConcept(layer, c, n, R) {
    const g = svg('g', {
      class: nodeClass(c), transform: `translate(${n.x},${n.y})`, tabindex: 0, role: 'button',
      'aria-label': ariaFor(c), 'data-id': c.id, 'data-kind': 'concept'
    }, layer);
    const h = R.node;
    if (c.recommended) {
      svg('rect', { x: -h - 8, y: -h - 8, width: 2 * h + 16, height: 2 * h + 16, class: 'st-pick-ring' }, g);
      svg('rect', { x: -46, y: -h - 27, width: 92, height: 16, class: 'st-pick-tag' }, g);
      const t = svg('text', { class: 'st-pick-label', y: -h - 19 }, g);
      t.textContent = "Nova's pick";
    }
    block(g, h, 6);
    if (c.state === 'in_progress') {
      const full = 2 * h - 8;
      const fh = Math.max(4, Math.round((full * c.pips) / 3));
      svg('rect', { x: -h + 4, y: h - 4 - fh, width: 2 * h - 8, height: fh, class: 'st-fill' }, g);
    }
    const sym = svg('text', { class: 'st-symbol' }, g);
    sym.textContent = c.symbol || '•';
    if (c.mastered) badge(g, h, c.cracked ? iconCrack : iconCheck);
    else if (!c.available && c.state !== 'in_progress') badge(g, h, iconLock);
    if (c.state === 'in_progress' || c.cracked) for (let i = 0; i < 3; i++) iconPip(g, -10 + i * 10, h + 9, i < c.pips);
    g.addEventListener('mouseenter', () => { showTip(g); highlight(c.id); });
    g.addEventListener('mouseleave', () => { if (document.activeElement !== g) { hideTip(); highlight(null); } });
    g.addEventListener('click', () => select(c.id));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(c.id); } });
  }

  function drawHub(layer, hub, p, t, R) {
    const complete = t && t.total && t.mastered === t.total;
    const g = svg('g', {
      class: 'st-node st-hub' + (complete ? ' complete' : ''), transform: `translate(${p.x},${p.y})`, tabindex: 0, role: 'img',
      'aria-label': `${hub.name} hub, ${hub.subtitle}: ${t.mastered} of ${t.total} skills mastered`, 'data-id': hub.id, 'data-kind': 'hub'
    }, layer);
    const h = R.hub;
    block(g, h, 12);
    const sym = svg('text', { class: 'st-symbol', y: -6 }, g);
    sym.textContent = hub.symbol;
    svg('rect', { x: -26, y: 12, width: 52, height: 8, class: 'st-hub-bar-bg' }, g);
    svg('rect', { x: -25, y: 13, width: Math.round((50 * t.mastered) / Math.max(1, t.total)), height: 6, class: 'st-hub-bar' }, g);
    const count = svg('text', { class: 'st-hub-count', y: 28 }, g);
    count.textContent = `${t.mastered}/${t.total}`;
    const name = svg('text', { class: 'st-hub-name', y: h + 18 }, g);
    name.textContent = hub.name.toUpperCase();
    g.addEventListener('mouseenter', () => showTip(g));
    g.addEventListener('mouseleave', () => { if (document.activeElement !== g) hideTip(); });
  }

  function drawGhost(layer, gh, R) {
    const g = svg('g', {
      class: 'st-node st-hub st-ghost', transform: `translate(${gh.x},${gh.y})`, tabindex: 0, role: 'img',
      'aria-label': `${gh.name}: coming soon`, 'data-id': gh.id, 'data-kind': 'ghost'
    }, layer);
    block(g, R.hub, 12);
    iconLock(g, 0, 0);
    const name = svg('text', { class: 'st-hub-name', y: R.hub + 18 }, g);
    name.textContent = gh.name.toUpperCase();
    g.addEventListener('mouseenter', () => showTip(g));
    g.addEventListener('mouseleave', () => { if (document.activeElement !== g) hideTip(); });
  }

  // ── Tooltip and edge highlight ────────────────────────────────────────
  function stateText(c) {
    if (c.mastered) return c.cracked ? 'Mastered, needs a refresh' : 'Mastered';
    if (c.state === 'in_progress') return `In progress, ${c.pips} of 3 pips`;
    return c.available ? 'Available' : 'Locked';
  }
  function stateMark(c) { return c.mastered ? '✓' : c.state === 'in_progress' ? '◐' : c.available ? '○' : '🔒'; }

  function showTip(g) {
    const tip = root.querySelector('#st-tip');
    if (!tip) return;
    tip.textContent = '';
    const kind = g.dataset.kind;
    if (kind === 'concept') {
      const byId = conceptById();
      const c = byId[g.dataset.id];
      const hub = hubById()[c.hub];
      tip.append(el('h3', {}, c.title), el('p', { class: 'st-tip-state' }, `${stateText(c).toUpperCase()} · ${hub.name}`), el('p', {}, c.description));
      if (c.prerequisites.length) {
        tip.append(el('p', { class: 'st-tip-label' }, 'NEEDS'));
        tip.append(el('ul', {}, ...c.prerequisites.map((p) => el('li', {}, `${stateMark(byId[p])} ${byId[p].title}`))));
      }
      const unlocks = data.concepts.filter((d) => d.prerequisites.includes(c.id));
      if (unlocks.length) {
        tip.append(el('p', { class: 'st-tip-label' }, 'UNLOCKS'));
        tip.append(el('ul', {}, ...unlocks.map((d) => el('li', {}, `${stateMark(d)} ${d.title}`))));
      }
    } else if (kind === 'hub') {
      const hub = hubById()[g.dataset.id];
      const t = data.hubTotals.find((x) => x.id === hub.id);
      tip.append(el('h3', {}, hub.name), el('p', {}, hub.subtitle), el('p', { class: 'st-tip-state' }, `${t.mastered} / ${t.total} SKILLS MASTERED`));
    } else {
      tip.append(el('h3', {}, g.getAttribute('aria-label').split(':')[0]), el('p', {}, 'Coming soon'));
    }
    tip.hidden = false;
    const stage = root.querySelector('#st-stage').getBoundingClientRect();
    const r = g.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.right + 12 - stage.left;
    if (x + tw > stage.width - 8) x = r.left - tw - 12 - stage.left;
    x = Math.max(8, Math.min(x, stage.width - tw - 8));
    let y = r.top - stage.top + r.height / 2 - th / 2;
    y = Math.max(8, Math.min(y, stage.height - th - 8));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() {
    const tip = root && root.querySelector('#st-tip');
    if (tip) tip.hidden = true;
  }
  function highlight(id) {
    const world = root.querySelector('.st-world');
    if (!world) return;
    world.querySelectorAll('.st-edge.focus').forEach((e) => e.classList.remove('focus'));
    const focusId = id || selectedId;
    world.classList.toggle('has-focus', !!focusId && !!data.concepts.find((c) => c.id === focusId));
    if (!focusId) return;
    world.querySelectorAll(`.st-edge[data-from="${focusId}"], .st-edge[data-to="${focusId}"]`).forEach((e) => e.classList.add('focus'));
  }

  function select(id) {
    selectedId = id;
    root.querySelectorAll('.st-node.selected').forEach((n) => n.classList.remove('selected'));
    const g = root.querySelector(`.st-node[data-id="${id}"]`);
    if (g) g.classList.add('selected');
    highlight(id);
    hideTip();
    openDrawer(conceptById()[id]);
  }
  function clearSelection() {
    selectedId = null;
    root.querySelectorAll('.st-node.selected').forEach((n) => n.classList.remove('selected'));
    highlight(null);
  }

  // ── Node drawer ───────────────────────────────────────────────────────
  // For a locked concept, actions point at the first unmet prerequisite;
  // if that one is locked too, keep following first unmet prerequisites
  // down to one the student can actually start.
  function startableFor(c) {
    const byId = conceptById();
    let cur = c;
    const seen = new Set();
    while (cur && !cur.available && !cur.mastered && !seen.has(cur.id)) {
      seen.add(cur.id);
      const next = cur.prerequisites.map((p) => byId[p]).find((p) => p && !p.mastered);
      if (!next) break;
      cur = next;
    }
    return cur;
  }

  function openDrawer(c) {
    const drawer = root.querySelector('#st-drawer');
    if (!drawer || !c) return;
    const byId = conceptById();
    const hub = hubById()[c.hub];
    const locked = !c.available && !c.mastered;
    drawer.textContent = '';
    const closeBtn = el('button', { type: 'button', class: 'st-drawer-close', 'aria-label': 'Close details' }, '✕');
    closeBtn.addEventListener('click', () => closeDrawer());
    const pips = el('div', { class: 'st-drawer-pips', role: 'img', 'aria-label': `${c.pips} of 3 pips` },
      ...[0, 1, 2].map((i) => el('span', { class: 'st-drawer-pip' + (i < c.pips ? ' on' : '') })));
    drawer.append(
      closeBtn,
      el('p', { class: 'st-drawer-codename' }, (c.codename || c.title).toUpperCase()),
      el('h3', { class: 'st-drawer-title', id: 'st-drawer-title' }, c.title),
      c.perk ? el('p', { class: 'st-drawer-perk' }, c.perk) : null,
      el('p', { class: 'st-drawer-state' }, `${stateMark(c)} ${stateText(c)} · ${hub.name}`),
      pips,
      el('p', {}, c.description)
    );
    if (c.prerequisites.length) {
      drawer.append(el('p', { class: 'st-drawer-label' }, 'NEEDS'),
        el('ul', { class: 'st-drawer-list' }, ...c.prerequisites.map((p) => el('li', {}, `${stateMark(byId[p])} ${byId[p].title}`))));
    }
    const target = locked ? startableFor(c) : c;
    if (locked) {
      const unmet = c.prerequisites.filter((p) => !byId[p].mastered).map((p) => byId[p].title);
      drawer.append(el('p', { class: 'st-drawer-locked' }, `Locked: master ${unmet.join(', ')} first.`));
      if (target && target.id !== c.id) drawer.append(el('p', { class: 'st-drawer-hint' }, `Start with ${target.title}:`));
    }
    const actions = el('div', { class: 'st-drawer-actions' });
    if (target && (target.available || target.mastered)) {
      if (target.practicable && window.Practice && hooks.onPractice) {
        const b = el('button', { type: 'button', class: 'st-action' }, locked ? `Practice ${target.title}` : 'Practice this');
        b.addEventListener('click', () => { close({ keepFocus: true }); hooks.onPractice(target.id); });
        actions.append(b);
      }
      if (hooks.onTeach) {
        const b = el('button', { type: 'button', class: 'st-action primary' }, locked ? `Ask Nova to teach ${target.title}` : 'Ask Nova to teach this');
        b.addEventListener('click', () => { close({ keepFocus: true }); hooks.onTeach(target); });
        actions.append(b);
      }
    }
    if (actions.childNodes.length) drawer.append(actions);
    drawer.hidden = false;
    closeBtn.focus({ preventScroll: true });
  }

  // Returns true if a drawer was open (so Escape closes just the drawer).
  function closeDrawer(opts) {
    const drawer = root && root.querySelector('#st-drawer');
    if (!drawer || drawer.hidden) return false;
    drawer.hidden = true;
    const id = selectedId;
    clearSelection();
    const g = id && root.querySelector(`.st-node[data-id="${id}"]`);
    if (g && !(opts && opts.keepFocus)) g.focus({ preventScroll: true });
    return true;
  }

  // ── Unlock animation ──────────────────────────────────────────────────
  // Compares each concept's state with the last state this browser saw
  // (localStorage) and animates what changed. First visit: just records.
  const storageKey = () => hooks.storageKey || 'novaSkillTreeSeen';
  function snapshot() {
    const s = {};
    for (const c of data.concepts) s[c.id] = c.mastered ? 'm' : c.available ? 'a' : 'l';
    return s;
  }
  function hubComplete(states, hubId) {
    const ids = data.concepts.filter((c) => c.hub === hubId).map((c) => c.id);
    return ids.length > 0 && ids.every((id) => states[id] === 'm');
  }

  function animateChanges() {
    let prev = null;
    try { prev = JSON.parse(localStorage.getItem(storageKey()) || 'null'); } catch (e) { prev = null; }
    const now = snapshot();
    try { localStorage.setItem(storageKey(), JSON.stringify(now)); } catch (e) { /* private mode etc. */ }
    if (!prev || typeof prev !== 'object') return;

    const mastered = data.concepts.filter((c) => now[c.id] === 'm' && prev[c.id] !== 'm').map((c) => c.id);
    const appeared = data.concepts.filter((c) => now[c.id] === 'a' && prev[c.id] === 'l').map((c) => c.id);
    const awakened = data.hubs.filter((h) => hubComplete(now, h.id) && !hubComplete(prev, h.id));
    if (!mastered.length && !appeared.length) return;

    const calm = reducedMotion();
    const node = (id) => root.querySelector(`.st-node[data-id="${id}"]`);
    for (const id of mastered) {
      const g = node(id);
      if (!g) continue;
      g.classList.add('st-anim-mastered');
      if (!calm) svg('rect', { x: -26, y: -26, width: 52, height: 52, class: 'st-burst' }, g);
    }
    root.querySelectorAll('.st-edge.lit').forEach((e) => {
      if (!mastered.includes(e.dataset.from)) return;
      if (calm || e.classList.contains('cross')) { e.classList.add('st-anim-fade'); return; }
      const len = Math.hypot(e.x2.baseVal.value - e.x1.baseVal.value, e.y2.baseVal.value - e.y1.baseVal.value);
      e.style.strokeDasharray = len;
      e.style.strokeDashoffset = len;
      e.getBoundingClientRect();
      e.style.transition = 'stroke-dashoffset 0.9s steps(12) 0.35s';
      e.style.strokeDashoffset = 0;
    });
    for (const id of appeared) { const g = node(id); if (g) g.classList.add('st-anim-appear'); }
    for (const h of awakened) {
      const g = node(h.id);
      if (g) {
        g.classList.add('st-anim-awaken');
        if (!calm) svg('rect', { x: -50, y: -50, width: 100, height: 100, class: 'st-burst big' }, g);
      }
      const seg = root.querySelector(`.st-core-seg[data-hub="${h.id}"]`);
      if (seg) seg.classList.add('st-anim-seg');
    }

    const parts = [];
    if (mastered.length) parts.push(`${mastered.length} new skill${mastered.length === 1 ? '' : 's'} mastered`);
    if (appeared.length) parts.push(`${appeared.length} unlocked`);
    for (const h of awakened) parts.push(`${h.name} awakened`);
    const live = root.querySelector('#st-live');
    if (live) live.textContent = parts.join('. ') + '.';
    if (awakened.length && hooks.celebrate) {
      const g = node(awakened[0].id);
      setTimeout(() => hooks.celebrate(g || root.querySelector('#st-counter'), `${awakened.map((h) => h.name).join(' and ')} awakened!`), calm ? 0 : 900);
    } else if (mastered.length && hooks.onUnlock) {
      hooks.onUnlock();
    }
  }

  // ── Camera ────────────────────────────────────────────────────────────
  function fitTransform() {
    const stage = root.querySelector('#st-stage');
    const w = stage.clientWidth, h = stage.clientHeight;
    const b = layout.bounds;
    const k = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
    const ext = zoom.scaleExtent();
    const kk = Math.max(ext[0], Math.min(ext[1], k));
    return d3.zoomIdentity.translate(w / 2 - kk * (b.minX + b.maxX) / 2, h / 2 - kk * (b.minY + b.maxY) / 2).scale(kk);
  }
  const dur = (ms) => (reducedMotion() ? 0 : ms);

  function setupZoom(svgEl, world) {
    const b = layout.bounds;
    const pad = 200;
    zoom = d3.zoom()
      .scaleExtent([0.15, 2.5])
      .translateExtent([[b.minX - pad, b.minY - pad], [b.maxX + pad, b.maxY + pad]])
      .on('zoom', (e) => {
        world.setAttribute('transform', e.transform.toString());
        hideTip();
      });
    svgSel = d3.select(svgEl).call(zoom).on('dblclick.zoom', null);
    svgSel.call(zoom.transform, fitTransform());
  }

  function centerOn(x, y, k) {
    const stage = root.querySelector('#st-stage');
    const t = d3.zoomTransform(svgSel.node());
    const kk = k || Math.max(t.k, 1);
    svgSel.transition().duration(dur(450)).call(zoom.transform,
      d3.zoomIdentity.translate(stage.clientWidth / 2 - kk * x, stage.clientHeight / 2 - kk * y).scale(kk));
  }

  function ensureVisible(g) {
    const stage = root.querySelector('#st-stage').getBoundingClientRect();
    const r = g.getBoundingClientRect();
    if (r.left < stage.left + 20 || r.right > stage.right - 20 || r.top < stage.top + 20 || r.bottom > stage.bottom - 20) {
      const n = layout.nodes.find((x) => x.id === g.dataset.id) || layout.hubs.find((x) => x.id === g.dataset.id) || layout.ghosts.find((x) => x.id === g.dataset.id);
      if (n) centerOn(n.x, n.y);
    }
  }

  function findPick() {
    const n = layout.nodes.find((x) => x.id === data.recommended);
    if (!n) return;
    centerOn(n.x, n.y, 1.4);
    const g = root.querySelector(`.st-node[data-id="${n.id}"]`);
    if (g) setTimeout(() => g.focus({ preventScroll: true }), dur(460));
  }

  function buildControls() {
    const btn = (label, aria, fn, cls) => {
      const b = el('button', { type: 'button', class: 'st-ctl' + (cls ? ' ' + cls : ''), 'aria-label': aria, title: aria }, label);
      b.addEventListener('click', fn);
      return b;
    };
    const pick = btn("Find Nova's pick", "Find Nova's pick", findPick, 'pick');
    if (!data.recommended) pick.disabled = true;
    return el('div', { class: 'st-controls' },
      pick,
      el('div', { class: 'st-controls-row' },
        btn('+', 'Zoom in', () => svgSel.transition().duration(dur(200)).call(zoom.scaleBy, 1.35)),
        btn('-', 'Zoom out', () => svgSel.transition().duration(dur(200)).call(zoom.scaleBy, 1 / 1.35)),
        btn('Reset', 'Reset view', () => svgSel.transition().duration(dur(350)).call(zoom.transform, fitTransform()))
      )
    );
  }

  function legendSwatch(draw) {
    const s = svg('svg', { width: 30, height: 30, viewBox: '-15 -15 30 30', 'aria-hidden': 'true' });
    draw(s);
    return s;
  }
  function buildLegend() {
    const mini = (cls, after) => legendSwatch((s) => {
      const g = svg('g', { class: 'st-node ' + cls }, s);
      svg('polygon', { points: chamferPoints(10, 3), class: 'st-block' }, g);
      if (after) after(g);
    });
    const items = [
      [mini('locked', (g) => iconLock(g, 0, 1)), 'Locked: master what it needs first'],
      [mini('available'), 'Available: ready to start'],
      [mini('in_progress', (g) => { svg('rect', { x: -7, y: 1, width: 14, height: 6, class: 'st-fill' }, g); }), 'In progress: pips show recent wins'],
      [mini('mastered', (g) => iconCheck(g, 0, 0)), 'Mastered'],
      [mini('mastered', (g) => iconCrack(g, 0, 0)), 'Cracked: mastered, but recent misses'],
      [legendSwatch((s) => svg('rect', { x: -12, y: -12, width: 24, height: 24, class: 'st-pick-ring' }, s)), "Nova's pick: a good next step"],
      [legendSwatch((s) => { svg('line', { x1: -13, y1: -4, x2: 13, y2: -4, class: 'st-edge' }, s); svg('line', { x1: -13, y1: 6, x2: 13, y2: 6, class: 'st-edge cross' }, s); }), 'Solid: same hub · dashed: other hub']
    ];
    const details = el('details', { class: 'st-legend' }, el('summary', {}, 'Legend'), el('ul', {}, ...items.map(([sw, label]) => el('li', {}, sw, label))));
    if (window.innerWidth > 640) details.open = true;
    return details;
  }

  const api = {
    open, close, configure(h) { Object.assign(hooks, h); },
    clearSelection, closeDrawer,
    get data() { return data; },
    _internals: { chamferPoints, fitTransform, centerOn, render, el, svg, conceptById }
  };
  window.SkillTree = api;
})();
