// Concept graph for the skill tree: one entry per quiz concept tag in
// quizzes.js (the id IS the tag), with a short title, a one-sentence
// description, and its prerequisites. Prerequisites are real dependencies
// only (max 4, never padded), and never point at a later chapter: the
// course order forbids, say, quadratics (ch 9) depending on factoring
// (ch 10), so those links are simply left out.
//
// Checked by scripts/validate-concepts.js (no cycles, every prerequisite
// exists, no later-chapter prerequisites, ids match the quiz tags both ways).

// [id, title, description, prerequisites]
const RAW = {
  'algebra1-01': [
    ['order-of-operations-pemdas', 'Order of operations', 'Evaluate expressions by doing multiplication and division before addition and subtraction.', []],
    ['order-of-operations-left-to-right', 'Left-to-right ties', 'Work multiplication and division, or addition and subtraction, from left to right when they share a step.', ['order-of-operations-pemdas']],
    ['order-of-operations-with-exponents', 'Exponents in the order', 'Evaluate exponents after parentheses and before multiplication or division.', ['order-of-operations-pemdas']],
    ['variables-as-unknowns', 'Variables', 'A variable is a letter standing for a number that can change or is not yet known.', []],
    ['evaluating-expressions-by-substitution', 'Substitution', 'Replace a variable with its value and evaluate the expression.', ['variables-as-unknowns', 'order-of-operations-pemdas']],
    ['evaluating-multi-term-expressions', 'Multi-term expressions', 'Evaluate expressions with several terms by substituting each value and following the order of operations.', ['evaluating-expressions-by-substitution', 'order-of-operations-with-exponents']],
    ['translating-sum-phrases', 'Sum phrases', "Turn phrases like 'the sum of n and 9' into addition expressions.", ['variables-as-unknowns']],
    ['less-than-phrase-order-reversal', "'Less than' phrases", "Write 'seven less than x' as x − 7, reversing the spoken order.", ['translating-sum-phrases']],
    ['translating-product-and-difference-phrases', 'Product and difference phrases', "Translate 'times', 'product' and 'difference' phrases into expressions.", ['translating-sum-phrases']],
    ['translating-quotient-and-sum-phrases', 'Quotient phrases', 'Translate phrases that combine a quotient and a sum into one expression.', ['translating-product-and-difference-phrases']]
  ],
  'algebra1-02': [
    ['absolute-value-basics', 'Absolute value', 'The absolute value of a number is its distance from zero, so it is never negative.', []],
    ['adding-signed-numbers', 'Adding signed numbers', 'Add positive and negative numbers using their signs and absolute values.', ['absolute-value-basics']],
    ['subtracting-negative-numbers', 'Subtracting negatives', 'Subtracting a negative number is the same as adding its opposite.', ['adding-signed-numbers']],
    ['combining-signed-number-operations', 'Mixed signed operations', 'Evaluate expressions that mix signed numbers across several operations.', ['subtracting-negative-numbers', 'order-of-operations-pemdas']],
    ['commutative-property-identification', 'Commutative property', 'Changing the order of numbers in a sum or product does not change the result.', []],
    ['associative-property-identification', 'Associative property', 'Changing the grouping of numbers in a sum or product does not change the result.', ['commutative-property-identification']],
    ['applying-distributive-property', 'Distributive property', 'Multiply a number across each term inside parentheses: a(b + c) = ab + ac.', ['order-of-operations-pemdas']],
    ['additive-inverse', 'Additive inverse', 'A number plus its opposite equals zero.', ['adding-signed-numbers']],
    ['identity-property-of-multiplication', 'Multiplicative identity', 'Multiplying any number by 1 leaves it unchanged.', []],
    ['multiplicative-inverse', 'Multiplicative inverse', 'A nonzero number times its reciprocal equals 1.', ['identity-property-of-multiplication']]
  ],
  'algebra1-03': [
    ['addition-property-of-equality', 'Addition property of equality', 'Adding or subtracting the same amount on both sides keeps an equation true.', ['additive-inverse']],
    ['multiplication-property-of-equality', 'Multiplication property of equality', 'Multiplying or dividing both sides by the same nonzero number keeps an equation true.', ['multiplicative-inverse']],
    ['one-step-equations-addition-subtraction', 'One-step equations (add, subtract)', 'Solve equations like x + 5 = 12 with a single addition or subtraction.', ['addition-property-of-equality']],
    ['one-step-equations-multiplication-division', 'One-step equations (multiply, divide)', 'Solve equations like 4x = 20 with a single multiplication or division.', ['multiplication-property-of-equality']],
    ['two-step-equations', 'Two-step equations', 'Undo addition or subtraction, then multiplication or division, to solve.', ['one-step-equations-addition-subtraction', 'one-step-equations-multiplication-division']],
    ['equations-with-negative-coefficients', 'Negative coefficients', 'Solve equations where the variable is multiplied by a negative number.', ['one-step-equations-multiplication-division', 'adding-signed-numbers']],
    ['verifying-solutions-by-substitution', 'Checking solutions', 'Substitute a solution back into the equation to confirm it makes the equation true.', ['two-step-equations', 'evaluating-expressions-by-substitution']],
    ['multi-step-equations-with-distribution', 'Distribute, then solve', 'Clear parentheses with the distributive property, then solve the equation.', ['two-step-equations', 'applying-distributive-property']],
    ['equations-variable-terms-both-sides', 'Variables on both sides', 'Collect variable terms on one side and constants on the other, then solve.', ['two-step-equations']],
    ['multi-step-equations-distribute-and-both-sides', 'Distribute with both sides', 'Solve equations that need distributing and have variable terms on both sides.', ['multi-step-equations-with-distribution', 'equations-variable-terms-both-sides']]
  ],
  'algebra1-04': [
    ['reading-ordered-pairs', 'Ordered pairs', 'Read and plot points written as (x, y) on the coordinate plane.', []],
    ['verifying-points-on-a-line', 'Points on a line', "Check whether a point lies on a line by substituting its coordinates into the line's equation.", ['reading-ordered-pairs', 'verifying-solutions-by-substitution']],
    ['finding-x-intercepts', 'x-intercepts', 'Find where a line crosses the x-axis by setting y = 0 and solving.', ['reading-ordered-pairs', 'two-step-equations']],
    ['finding-y-intercepts', 'y-intercepts', 'Find where a line crosses the y-axis by setting x = 0 and solving.', ['reading-ordered-pairs', 'two-step-equations']],
    ['computing-slope-from-two-points', 'Slope from two points', 'Find slope as the change in y divided by the change in x between two points.', ['reading-ordered-pairs']],
    ['slope-with-negative-values', 'Slope with negatives', 'Compute slope correctly when the coordinates or the result are negative.', ['computing-slope-from-two-points', 'subtracting-negative-numbers']],
    ['interpreting-slope-sign-from-graph-direction', 'Slope sign from a graph', 'Tell whether a slope is positive or negative from which way the line goes, left to right.', ['computing-slope-from-two-points']],
    ['interpreting-zero-slope', 'Zero slope', 'A horizontal line has a slope of zero because y never changes.', ['computing-slope-from-two-points']],
    ['identifying-slope-from-slope-intercept-form', 'Slope in y = mx + b', 'Read the slope as m in an equation written y = mx + b.', ['computing-slope-from-two-points']],
    ['identifying-y-intercept-from-slope-intercept-form', 'Intercept in y = mx + b', 'Read the y-intercept as b in an equation written y = mx + b.', ['finding-y-intercepts']]
  ],
  'algebra1-05': [
    ['slope-from-two-points-for-writing-equations', 'Slope for writing equations', "Find the slope between two given points as the first step in writing a line's equation.", ['computing-slope-from-two-points']],
    ['writing-point-slope-form', 'Point-slope form', 'Write a line as y − y1 = m(x − x1) from one point and a slope.', ['identifying-slope-from-slope-intercept-form', 'reading-ordered-pairs']],
    ['point-slope-form-with-negative-values', 'Point-slope with negatives', 'Write point-slope form correctly when the point or the slope has negative values.', ['writing-point-slope-form', 'subtracting-negative-numbers']],
    ['converting-point-slope-to-slope-intercept', 'Point-slope to y = mx + b', 'Distribute and solve for y to rewrite point-slope form as y = mx + b.', ['writing-point-slope-form', 'applying-distributive-property']],
    ['writing-equation-from-two-points', 'Line through two points', 'Write the equation of the line that passes through two given points.', ['slope-from-two-points-for-writing-equations', 'converting-point-slope-to-slope-intercept']],
    ['identifying-parallel-slopes', 'Spotting parallel slopes', 'Recognize that parallel lines have equal slopes.', ['identifying-slope-from-slope-intercept-form']],
    ['parallel-lines-same-slope', 'Writing parallel lines', 'Write the equation of a line parallel to a given line through a given point.', ['identifying-parallel-slopes', 'writing-point-slope-form']],
    ['identifying-perpendicular-slopes', 'Spotting perpendicular slopes', 'Recognize that perpendicular lines have slopes that are negative reciprocals.', ['identifying-slope-from-slope-intercept-form', 'multiplicative-inverse']],
    ['perpendicular-lines-negative-reciprocal-slope', 'Perpendicular slope', 'Find a perpendicular slope by flipping the fraction and changing its sign.', ['identifying-perpendicular-slopes']],
    ['perpendicular-lines-with-negative-slope', 'Perpendicular to a negative slope', 'Find the perpendicular slope when the original slope is negative.', ['perpendicular-lines-negative-reciprocal-slope']]
  ],
  'algebra1-06': [
    ['one-step-inequalities-addition-subtraction', 'One-step inequalities', 'Solve inequalities like x + 3 < 9 by adding or subtracting on both sides.', ['one-step-equations-addition-subtraction']],
    ['flipping-inequality-sign', 'Flipping the sign', 'Reverse the inequality sign when multiplying or dividing both sides by a negative number.', ['one-step-inequalities-addition-subtraction', 'equations-with-negative-coefficients']],
    ['flipping-inequality-with-negative-one', 'Dividing by −1', 'Flip the inequality sign when dividing both sides by −1.', ['flipping-inequality-sign']],
    ['two-step-inequalities', 'Two-step inequalities', 'Solve inequalities that take two inverse operations, flipping the sign when needed.', ['flipping-inequality-sign', 'two-step-equations']],
    ['testing-solutions-to-inequalities', 'Testing inequality solutions', 'Substitute a value to check whether it makes an inequality true.', ['one-step-inequalities-addition-subtraction', 'evaluating-expressions-by-substitution']],
    ['open-vs-closed-circle-notation', 'Open vs closed circles', 'Use an open circle for < or > and a closed circle for ≤ or ≥ on a number line.', ['one-step-inequalities-addition-subtraction']],
    ['closed-circle-identification', 'Closed circles', 'Recognize which inequalities include their endpoint and get a closed circle.', ['open-vs-closed-circle-notation']],
    ['graphing-solved-inequalities', 'Graphing solved inequalities', 'Solve an inequality, then graph its solution set on a number line.', ['open-vs-closed-circle-notation', 'two-step-inequalities']],
    ['dashed-vs-solid-boundary-lines', 'Dashed vs solid boundaries', 'Draw a dashed boundary line for < or > and a solid one for ≤ or ≥ when graphing in two variables.', ['open-vs-closed-circle-notation', 'identifying-slope-from-slope-intercept-form']],
    ['shading-inequality-regions', 'Shading regions', 'Shade the side of the boundary line whose points make the inequality true.', ['dashed-vs-solid-boundary-lines', 'testing-solutions-to-inequalities']]
  ],
  'algebra1-07': [
    ['graphical-meaning-of-system-solution', "What a system's solution means", 'The solution of a system of two linear equations is the point where their lines intersect.', ['verifying-points-on-a-line']],
    ['systems-with-no-solution', 'No-solution systems', 'Parallel lines with different intercepts never meet, so the system has no solution.', ['graphical-meaning-of-system-solution', 'identifying-parallel-slopes']],
    ['systems-with-infinite-solutions', 'Infinite-solution systems', 'Two equations for the same line share every point, so the system has infinitely many solutions.', ['graphical-meaning-of-system-solution']],
    ['solving-systems-by-substitution', 'Substitution method', 'Solve one equation for a variable and substitute that expression into the other equation.', ['graphical-meaning-of-system-solution', 'multi-step-equations-with-distribution']],
    ['substitution-with-coefficients', 'Substitution with coefficients', 'Use substitution when the substituted variable has a coefficient to carry through.', ['solving-systems-by-substitution']],
    ['solving-systems-by-elimination', 'Elimination method', 'Add or subtract the equations to cancel one variable, then solve for the other.', ['graphical-meaning-of-system-solution', 'equations-variable-terms-both-sides']],
    ['elimination-with-matching-coefficients', 'Matching coefficients', 'Eliminate directly when a variable already has equal or opposite coefficients.', ['solving-systems-by-elimination']],
    ['preparing-equations-for-elimination', 'Scaling for elimination', "Multiply one or both equations so a variable's coefficients cancel.", ['elimination-with-matching-coefficients']],
    ['choosing-substitution-vs-elimination', 'Choosing a method', 'Pick substitution or elimination based on how the system is written.', ['substitution-with-coefficients', 'preparing-equations-for-elimination']],
    ['solution-region-for-systems-of-inequalities', 'Overlapping regions', 'The solution of a system of inequalities is the region where their shaded areas overlap.', ['shading-inequality-regions', 'graphical-meaning-of-system-solution']]
  ],
  'algebra1-08': [
    ['product-rule-of-exponents', 'Product rule', 'When multiplying powers with the same base, add the exponents.', ['order-of-operations-with-exponents']],
    ['quotient-rule-of-exponents', 'Quotient rule', 'When dividing powers with the same base, subtract the exponents.', ['product-rule-of-exponents']],
    ['power-of-a-power-rule', 'Power of a power', 'When raising a power to another power, multiply the exponents.', ['product-rule-of-exponents']],
    ['zero-exponent-rule', 'Zero exponent', 'Any nonzero base raised to the zero power equals 1.', ['quotient-rule-of-exponents']],
    ['negative-exponent-rule', 'Negative exponents', 'A negative exponent means a reciprocal: x to the −n equals 1 over x to the n.', ['quotient-rule-of-exponents', 'multiplicative-inverse']],
    ['evaluating-negative-exponents', 'Evaluating negative exponents', 'Compute the numeric value of a power with a negative exponent.', ['negative-exponent-rule']],
    ['interpreting-exponential-function-parameters', 'Reading y = a·b^x', 'In y = a·b^x, a is the starting value and b is the growth or decay factor.', ['order-of-operations-with-exponents', 'evaluating-expressions-by-substitution']],
    ['identifying-growth-vs-decay', 'Growth or decay', 'A factor b greater than 1 means growth; a factor between 0 and 1 means decay.', ['interpreting-exponential-function-parameters']],
    ['recognizing-exponential-decay-equations', 'Spotting decay equations', 'Pick out which exponential equations describe decay.', ['identifying-growth-vs-decay']],
    ['applying-exponential-growth-models', 'Growth models', 'Use an exponential growth model to compute a future amount.', ['interpreting-exponential-function-parameters']]
  ],
  'algebra1-09': [
    ['identifying-standard-form-of-a-quadratic', 'Standard form', 'Write a quadratic as ax² + bx + c = 0 and identify a, b and c.', ['equations-variable-terms-both-sides']],
    ['parabola-direction-from-leading-coefficient', 'Which way it opens', 'A parabola opens up when a is positive and down when a is negative.', ['identifying-standard-form-of-a-quadratic']],
    ['graphical-meaning-of-quadratic-roots', 'Roots on the graph', "A quadratic's real roots are where its parabola crosses the x-axis.", ['identifying-standard-form-of-a-quadratic', 'finding-x-intercepts']],
    ['solving-quadratics-by-factoring', 'Solving by factoring', 'Factor the quadratic, then set each factor equal to zero and solve.', ['identifying-standard-form-of-a-quadratic', 'graphical-meaning-of-quadratic-roots']],
    ['factoring-with-negative-constant-term', 'Negative constant term', 'Factor quadratics whose constant term is negative, so the two factors have opposite signs.', ['solving-quadratics-by-factoring']],
    ['identifying-the-discriminant-formula', 'The discriminant', 'The discriminant of ax² + bx + c is b² − 4ac.', ['identifying-standard-form-of-a-quadratic']],
    ['using-discriminant-to-count-solutions', 'Counting solutions', 'A positive discriminant gives two real solutions, zero gives one, and a negative one gives none.', ['identifying-the-discriminant-formula']],
    ['negative-discriminant-meaning', 'Negative discriminant', 'A negative discriminant means the parabola never crosses the x-axis.', ['using-discriminant-to-count-solutions', 'graphical-meaning-of-quadratic-roots']],
    ['applying-the-quadratic-formula', 'Quadratic formula', 'Solve ax² + bx + c = 0 with x = (−b ± √(b² − 4ac)) / 2a.', ['identifying-the-discriminant-formula']],
    ['quadratic-formula-with-non-integer-solutions', 'Non-integer solutions', 'Use the quadratic formula when the solutions are not whole numbers.', ['applying-the-quadratic-formula']]
  ],
  'algebra1-10': [
    ['adding-polynomials', 'Adding polynomials', 'Add polynomials by combining like terms.', ['combining-signed-number-operations']],
    ['subtracting-polynomials', 'Subtracting polynomials', 'Subtract polynomials by distributing the minus sign, then combining like terms.', ['adding-polynomials', 'subtracting-negative-numbers']],
    ['distributing-a-monomial-over-a-polynomial', 'Monomial times polynomial', 'Multiply a single term across every term of a polynomial.', ['applying-distributive-property', 'product-rule-of-exponents']],
    ['multiplying-binomials-foil', 'Multiplying binomials', 'Multiply two binomials by multiplying every term of one by every term of the other.', ['distributing-a-monomial-over-a-polynomial']],
    ['foil-with-mixed-signs', 'Binomials with mixed signs', 'Multiply binomials when some terms are negative, keeping track of each sign.', ['multiplying-binomials-foil', 'adding-signed-numbers']],
    ['factoring-out-the-gcf', 'Factoring out the GCF', 'Pull the greatest common factor out of every term of a polynomial.', ['distributing-a-monomial-over-a-polynomial']],
    ['factoring-trinomials-positive-terms', 'Factoring trinomials', 'Factor x² + bx + c with positive terms into two binomials.', ['multiplying-binomials-foil']],
    ['factoring-trinomials-negative-constant', 'Trinomials with a negative constant', 'Factor x² + bx + c when c is negative, so the binomials have opposite signs.', ['factoring-trinomials-positive-terms', 'foil-with-mixed-signs']],
    ['recognizing-difference-of-squares', 'Spotting a difference of squares', 'Recognize expressions of the form a² − b².', ['multiplying-binomials-foil']],
    ['difference-of-squares-factoring', 'Factoring a difference of squares', 'Factor a² − b² as (a + b)(a − b).', ['recognizing-difference-of-squares']]
  ],
  'algebra1-11': [
    ['identifying-domain-restrictions', 'Domain restrictions', 'Values that make a denominator zero are excluded from a rational expression.', ['one-step-equations-addition-subtraction']],
    ['domain-restrictions-with-factorable-denominators', 'Restrictions from factoring', 'Factor the denominator to find every value that makes it zero.', ['identifying-domain-restrictions', 'factoring-trinomials-positive-terms']],
    ['simplifying-rational-expressions-by-factoring', 'Simplifying rational expressions', 'Factor the numerator and denominator, then cancel common factors.', ['factoring-trinomials-positive-terms', 'factoring-out-the-gcf']],
    ['multiplying-rational-expressions', 'Multiplying rational expressions', 'Multiply numerators and denominators, then simplify by canceling common factors.', ['simplifying-rational-expressions-by-factoring']],
    ['dividing-rational-expressions', 'Dividing rational expressions', 'Multiply by the reciprocal of the divisor, then simplify.', ['multiplying-rational-expressions', 'multiplicative-inverse']],
    ['adding-rational-expressions-same-denominator', 'Adding, same denominator', 'Add the numerators and keep the shared denominator.', ['simplifying-rational-expressions-by-factoring', 'adding-polynomials']],
    ['adding-rational-expressions-different-denominators', 'Adding, different denominators', 'Rewrite each expression over a common denominator, then add.', ['adding-rational-expressions-same-denominator']],
    ['solving-rational-equations-by-cross-multiplying', 'Cross-multiplying', 'Solve an equation of two rational expressions by cross-multiplying.', ['multi-step-equations-with-distribution', 'identifying-domain-restrictions']],
    ['solving-rational-equations-with-variable-denominators', 'Variable denominators', 'Clear variable denominators by multiplying through, then solve.', ['solving-rational-equations-by-cross-multiplying', 'domain-restrictions-with-factorable-denominators']],
    ['checking-solutions-against-domain-restrictions', 'Rejecting extraneous solutions', 'Throw out any solution that would make a denominator zero.', ['solving-rational-equations-with-variable-denominators']]
  ],
  'algebra1-12': [
    ['simplifying-square-roots', 'Simplifying square roots', 'Pull perfect-square factors out from under the square root.', ['product-rule-of-exponents']],
    ['simplifying-square-roots-larger-numbers', 'Simplifying larger roots', 'Simplify square roots of larger numbers by finding their largest perfect-square factor.', ['simplifying-square-roots']],
    ['multiplying-radicals', 'Multiplying radicals', 'Multiply square roots by multiplying the numbers under them, then simplify.', ['simplifying-square-roots']],
    ['combining-like-radicals', 'Combining like radicals', 'Add or subtract radicals with the same number under the root by combining their coefficients.', ['simplifying-square-roots', 'adding-polynomials']],
    ['combining-unlike-radicals-after-simplifying', 'Simplify, then combine', 'Simplify radicals first so ones that look different can be combined.', ['combining-like-radicals', 'simplifying-square-roots-larger-numbers']],
    ['identifying-the-pythagorean-theorem-formula', 'Pythagorean theorem', 'In a right triangle, a² + b² = c², where c is the hypotenuse.', ['order-of-operations-with-exponents']],
    ['pythagorean-theorem-finding-hypotenuse', 'Finding the hypotenuse', 'Use a² + b² = c² to find the longest side of a right triangle.', ['identifying-the-pythagorean-theorem-formula', 'simplifying-square-roots']],
    ['pythagorean-theorem-finding-a-leg', 'Finding a leg', 'Use a² + b² = c² to find a missing shorter side of a right triangle.', ['pythagorean-theorem-finding-hypotenuse']],
    ['using-the-distance-formula', 'Distance formula', 'Find the distance between two points as the square root of the sum of the squared differences.', ['pythagorean-theorem-finding-hypotenuse', 'reading-ordered-pairs']],
    ['distance-formula-with-negative-coordinates', 'Distance with negatives', 'Use the distance formula when coordinates are negative, keeping the signs straight.', ['using-the-distance-formula', 'subtracting-negative-numbers']]
  ]
};

const CONCEPTS = [];
for (const [chapterId, rows] of Object.entries(RAW)) {
  for (const [id, title, description, prerequisites] of rows) {
    CONCEPTS.push({ id, title, chapterId, description, prerequisites });
  }
}
const CONCEPT_BY_ID = Object.fromEntries(CONCEPTS.map((c) => [c.id, c]));

module.exports = { CONCEPTS, CONCEPT_BY_ID };
