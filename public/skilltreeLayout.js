// Skill-tree layout: a pure, deterministic function (no DOM, no
// randomness, no force simulation). Loadable in the browser
// (window.SkillTreeLayout) and from Node (module.exports).
//
// A core sits at the origin; the hubs sit at evenly spaced angles around
// it, clockwise from the top; each hub's concepts fan outward inside the
// hub's own angular sector, one arc per TIER. A concept's tier is the
// longest chain of same-hub prerequisites below it (cross-hub
// prerequisites don't add tiers). Nodes in a tier are ordered by chapter
// then id. A tier too crowded for its arc is pushed to a larger radius
// until its nodes fit.
(function (root) {
  const SIZES = {
    core: 64,          // core radius
    hub: 40,           // hub node half-size
    node: 20,          // concept node half-size
    gap: 10,           // minimum empty space between concept nodes' bounding circles
    hubRadius: 230,    // distance from origin to each hub
    firstTier: 120,    // distance from a hub to its first concept arc
    tierGap: 78,       // minimum distance between consecutive arcs
    sectorFill: 0.86,  // share of a hub's sector its nodes may use
    ghostGap: 150      // ghost hubs sit this far past the outermost arc
  };
  const GHOSTS = [
    { id: 'ghost-geometry', name: 'Geometry' },
    { id: 'ghost-algebra2', name: 'Algebra II' },
    { id: 'ghost-precalc', name: 'Pre-Calculus' }
  ];

  const chapterNum = (ch) => parseInt(String(ch).split('-')[1], 10) || 0;
  const byChapterThenId = (a, b) => chapterNum(a.chapterId) - chapterNum(b.chapterId) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const round = (v) => Math.round(v * 100) / 100;

  // concepts: [{ id, chapterId, hub, prerequisites }]
  // hubs: [{ id, order }]
  function layoutSkillTree(concepts, hubs) {
    const S = SIZES;
    const byId = {};
    for (const c of concepts) byId[c.id] = c;

    const tierMemo = {};
    function tier(id) {
      if (tierMemo[id] !== undefined) return tierMemo[id];
      tierMemo[id] = 0; // cycle guard (the graph is validated acyclic)
      const c = byId[id];
      let t = 0;
      for (const p of c.prerequisites || []) {
        if (byId[p] && byId[p].hub === c.hub) t = Math.max(t, tier(p) + 1);
      }
      return (tierMemo[id] = t);
    }

    const ordered = hubs.slice().sort((a, b) => a.order - b.order);
    const sector = (2 * Math.PI) / ordered.length;
    // Nodes are square blocks, so spacing uses their bounding circle.
    const minStep = 2 * S.node * Math.SQRT2 + S.gap;
    const hubOut = [];
    const nodes = [];
    let outer = 0;

    ordered.forEach((hub, i) => {
      const angle = -Math.PI / 2 + i * sector; // top, then clockwise (screen y points down)
      const hx = Math.cos(angle) * S.hubRadius;
      const hy = Math.sin(angle) * S.hubRadius;
      hubOut.push({ id: hub.id, x: round(hx), y: round(hy), angle: round(angle), r: S.hub });

      const mine = concepts.filter((c) => c.hub === hub.id);
      const tiers = [];
      for (const c of mine) (tiers[tier(c.id)] = tiers[tier(c.id)] || []).push(c);
      const span = sector * S.sectorFill;

      let radius = S.hubRadius + S.firstTier - S.tierGap;
      tiers.forEach((list) => {
        if (!list || !list.length) return;
        list.sort(byChapterThenId);
        const n = list.length;
        radius += S.tierGap;
        // Straight-line distance between neighbours on the arc is
        // 2r·sin(step/2); push outward until it fits a node plus the gap.
        const needed = n > 1 ? minStep / (2 * Math.sin(span / n / 2)) : 0;
        if (radius < needed) radius = Math.ceil(needed) + 1; // +1 absorbs coordinate rounding
        list.forEach((c, k) => {
          const a = angle - span / 2 + ((k + 0.5) * span) / n;
          nodes.push({ id: c.id, hub: hub.id, tier: tier(c.id), x: round(Math.cos(a) * radius), y: round(Math.sin(a) * radius), angle: round(a), radius, r: S.node });
        });
        outer = Math.max(outer, radius);
      });
    });

    // Locked placeholder hubs for future subjects, on the outer rim,
    // centred between hub sectors so they never sit on a branch.
    const ghostRadius = outer + S.ghostGap;
    const ghosts = GHOSTS.map((g, i) => {
      const a = -Math.PI / 2 + sector / 2 + Math.round(((i + 0.5) * ordered.length) / GHOSTS.length - 0.5) * sector;
      return { id: g.id, name: g.name, x: round(Math.cos(a) * ghostRadius), y: round(Math.sin(a) * ghostRadius), r: S.hub, ghost: true };
    });

    const extent = ghostRadius + S.hub + 40;
    return {
      core: { x: 0, y: 0, r: S.core },
      hubs: hubOut,
      nodes,
      ghosts,
      bounds: { minX: -extent, minY: -extent, maxX: extent, maxY: extent }
    };
  }

  const api = { layoutSkillTree, SIZES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkillTreeLayout = api;
})(typeof window !== 'undefined' ? window : this);
