// Skill-tree hubs: each Algebra 1 chapter belongs to exactly one hub.
// `order` runs clockwise starting from the top of the tree. `symbol` reuses
// the Knowledge Map topic symbol of the hub's first chapter.
const HUBS = [
  { id: 'number-sense', name: 'Number Sense', subtitle: 'Foundations', order: 0, chapters: ['algebra1-01', 'algebra1-02'], symbol: 'x' },
  { id: 'equation-forge', name: 'Equation Forge', subtitle: 'Solving equations', order: 1, chapters: ['algebra1-03'], symbol: '⚖' },
  { id: 'line-runner', name: 'Line Runner', subtitle: 'Lines and graphs', order: 2, chapters: ['algebra1-04', 'algebra1-05'], symbol: '╱' },
  { id: 'constraint-zone', name: 'Constraint Zone', subtitle: 'Inequalities and systems', order: 3, chapters: ['algebra1-06', 'algebra1-07'], symbol: '≤' },
  { id: 'power-core', name: 'Power Core', subtitle: 'Exponents, polynomials and factoring', order: 4, chapters: ['algebra1-08', 'algebra1-10'], symbol: 'xⁿ' },
  { id: 'parabola-peak', name: 'Parabola Peak', subtitle: 'Quadratics', order: 5, chapters: ['algebra1-09'], symbol: '∪' },
  { id: 'radical-rift', name: 'Radical Rift', subtitle: 'Radicals and rational expressions', order: 6, chapters: ['algebra1-11', 'algebra1-12'], symbol: '√' }
];

const HUB_OF_CHAPTER = {};
for (const hub of HUBS) for (const ch of hub.chapters) HUB_OF_CHAPTER[ch] = hub.id;

module.exports = { HUBS, HUB_OF_CHAPTER };
