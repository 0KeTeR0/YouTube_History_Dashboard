/**
 * The cloud of logos (docs/05-CATALOGUE.md §3; D-52): the area of each logo proportional to its value (with a
 * minimal size), the logos packed around the largest. Pure and deterministic.
 *
 * Packing: the front-chain algorithm of Wang et al., "Visualization of large hierarchical data by circle
 * packing" (CHI 2006), as d3-hierarchy's `packSiblings` implements it (ISC licence), written again here: each
 * circle is placed tangent to two circles of the front chain, the pair closest to the centre first.
 */

/** Radii of the logos, the largest 1: area ∝ value, at least `minRadius`. */
export function cloudRadii(values: readonly number[], minRadius = 0.16): number[] {
  const max = Math.max(0, ...values);
  if (max <= 0) return values.map(() => minRadius);
  return values.map((value) => Math.max(minRadius, Math.sqrt(Math.max(0, value) / max)));
}

type Circle = { x: number; y: number; r: number };
type ChainNode = { circle: Circle; next: ChainNode; previous: ChainNode };

/** Places `c` tangent to `a` and `b`, on the left of a → b. */
function place(b: Circle, a: Circle, c: Circle) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2 === 0) {
    c.x = a.x + c.r;
    c.y = a.y;
    return;
  }
  const a2 = (a.r + c.r) ** 2;
  const b2 = (b.r + c.r) ** 2;
  if (a2 > b2) {
    const x = (d2 + b2 - a2) / (2 * d2);
    const y = Math.sqrt(Math.max(0, b2 / d2 - x * x));
    c.x = b.x - x * dx - y * dy;
    c.y = b.y - x * dy + y * dx;
  } else {
    const x = (d2 + a2 - b2) / (2 * d2);
    const y = Math.sqrt(Math.max(0, a2 / d2 - x * x));
    c.x = a.x + x * dx - y * dy;
    c.y = a.y + x * dy + y * dx;
  }
}

function intersects(a: Circle, b: Circle): boolean {
  const dr = a.r + b.r - 1e-6;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dr > 0 && dr * dr > dx * dx + dy * dy;
}

/** Squared distance to the origin of the weighted midpoint of a node and its successor. */
function score(node: ChainNode): number {
  const a = node.circle;
  const b = node.next.circle;
  const ab = a.r + b.r;
  const dx = (a.x * b.r + b.x * a.r) / ab;
  const dy = (a.y * b.r + b.y * a.r) / ab;
  return dx * dx + dy * dy;
}

function chainNode(circle: Circle): ChainNode {
  const node = { circle } as ChainNode;
  node.next = node;
  node.previous = node;
  return node;
}

/**
 * Centres of circles of these radii, packed without overlap (each radius grown by `gap`), in the given order
 * (largest first gives the largest in the middle); centred on the box that holds them all.
 */
export function packCircles(radii: readonly number[], gap = 0): { x: number; y: number }[] {
  const circles: Circle[] = radii.map((r) => ({ x: 0, y: 0, r: r + gap }));
  const n = circles.length;
  if (n === 0) return [];
  const [c0, c1, c2] = circles as [Circle, Circle | undefined, Circle | undefined];
  if (c1 !== undefined) {
    c0.x = -c1.r;
    c1.x = c0.r;
  }
  if (c1 !== undefined && c2 !== undefined) {
    place(c1, c0, c2);
    let a = chainNode(c0);
    let b = chainNode(c1);
    const c = chainNode(c2);
    a.next = c.previous = b;
    b.next = a.previous = c;
    c.next = b.previous = a;
    pack: for (let i = 3; i < n; i++) {
      const circle = circles[i] as Circle;
      place(a.circle, b.circle, circle);
      const node = chainNode(circle);
      // The closest intersecting circle of the front chain, by distance along the chain, if any.
      let j = b.next;
      let k = a.previous;
      let sj = b.circle.r;
      let sk = a.circle.r;
      do {
        if (sj <= sk) {
          if (intersects(j.circle, circle)) {
            b = j;
            a.next = b;
            b.previous = a;
            i--;
            continue pack;
          }
          sj += j.circle.r;
          j = j.next;
        } else {
          if (intersects(k.circle, circle)) {
            a = k;
            a.next = b;
            b.previous = a;
            i--;
            continue pack;
          }
          sk += k.circle.r;
          k = k.previous;
        }
      } while (j !== k.next);
      // Insert it between a and b, then start again from the pair closest to the centre.
      node.previous = a;
      node.next = b;
      a.next = node;
      b.previous = node;
      b = node;
      let best = score(a);
      for (let candidate = node.next; candidate !== b; candidate = candidate.next) {
        const value = score(candidate);
        if (value < best) {
          a = candidate;
          best = value;
        }
      }
      b = a.next;
    }
  }
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const circle of circles) {
    minX = Math.min(minX, circle.x - circle.r);
    maxX = Math.max(maxX, circle.x + circle.r);
    minY = Math.min(minY, circle.y - circle.r);
    maxY = Math.max(maxY, circle.y + circle.r);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return circles.map((circle) => ({ x: circle.x - cx, y: circle.y - cy }));
}
