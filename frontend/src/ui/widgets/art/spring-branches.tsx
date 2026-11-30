import type { ParticleTone } from "./seasonal-particles";

// Spring: two leafy branches reaching in from the card's edges, swaying
// gently while their leaves rustle. Nothing falls. Drawn in the same
// 240x200 viewBox as the particles; the card crops roughly the top and
// bottom 25 units on wide cards, so the branches sit inside that band.
// Animations are in index.css (.art-branch, .art-rustle).

type Leaf = {
  x: number;
  y: number;
  // degrees clockwise from pointing straight up
  rotate: number;
  size: number;
  colour: number;
};

type Branch = {
  // where the branch enters the card; it sways around this point
  anchor: [number, number];
  limb: string;
  twigs: string[];
  leaves: Leaf[];
};

const BRANCHES: Branch[] = [
  {
    // top right, reaching down and left
    anchor: [250, 14],
    limb: "M250 14C228 18 206 30 184 36C172 39 162 38 152 42",
    twigs: [
      "M206 29C202 38 198 44 190 50",
      "M184 36C182 28 176 22 168 20",
    ],
    leaves: [
      { x: 236, y: 17, rotate: -25, size: 0.85, colour: 0 },
      { x: 230, y: 19, rotate: 165, size: 0.75, colour: 1 },
      { x: 216, y: 24, rotate: -5, size: 0.9, colour: 2 },
      { x: 212, y: 26, rotate: 200, size: 0.8, colour: 0 },
      { x: 199, y: 42, rotate: 120, size: 0.7, colour: 1 },
      { x: 190, y: 50, rotate: 215, size: 0.85, colour: 2 },
      { x: 177, y: 24, rotate: 10, size: 0.7, colour: 0 },
      { x: 168, y: 20, rotate: -70, size: 0.8, colour: 1 },
      { x: 170, y: 39, rotate: 170, size: 0.75, colour: 2 },
      { x: 160, y: 40, rotate: 25, size: 0.7, colour: 0 },
      { x: 152, y: 42, rotate: -95, size: 0.85, colour: 1 },
    ],
  },
  {
    // left edge, reaching right below the caption
    anchor: [-10, 104],
    limb: "M-10 104C10 100 30 92 48 90C58 89 66 92 74 88",
    twigs: ["M24 96C28 104 34 110 42 112"],
    leaves: [
      { x: 6, y: 101, rotate: 10, size: 0.8, colour: 1 },
      { x: 12, y: 100, rotate: 170, size: 0.75, colour: 2 },
      { x: 26, y: 95, rotate: -20, size: 0.85, colour: 0 },
      { x: 33, y: 108, rotate: 150, size: 0.7, colour: 1 },
      { x: 42, y: 112, rotate: 110, size: 0.8, colour: 2 },
      { x: 40, y: 91, rotate: -10, size: 0.75, colour: 0 },
      { x: 50, y: 90, rotate: 190, size: 0.7, colour: 1 },
      { x: 62, y: 90, rotate: 20, size: 0.75, colour: 2 },
      { x: 74, y: 88, rotate: 80, size: 0.85, colour: 0 },
    ],
  },
];

// Leaf with its base on the origin, pointing up, and its midrib
const LEAF = "M0 0C-4 -2 -5 -9 0 -14C5 -9 4 -2 0 0Z";
const MIDRIB = "M0 -1V-12";

// Each class written out in full so Tailwind generates it
const COLOURS: Record<ParticleTone, { wood: string; leaves: string[] }> = {
  onOrange: {
    wood: "stroke-amber-900/50",
    leaves: ["fill-lime-200", "fill-green-300", "fill-emerald-200"],
  },
  onLight: {
    wood: "stroke-amber-800/60 dark:stroke-amber-200/30",
    leaves: [
      "fill-green-500 dark:fill-green-400/70",
      "fill-lime-500 dark:fill-lime-400/60",
      "fill-emerald-400 dark:fill-emerald-300/60",
    ],
  },
};

export function SpringBranches({ tone }: { tone: ParticleTone }) {
  const { wood, leaves } = COLOURS[tone];

  return (
    <g aria-hidden="true">
      {BRANCHES.map((branch, b) => (
        <g
          key={b}
          className="art-branch"
          style={{
            transformOrigin: `${branch.anchor[0]}px ${branch.anchor[1]}px`,
            animationDelay: `${-b * 2.5}s`,
          }}
        >
          <path
            d={branch.limb}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className={wood}
          />
          {branch.twigs.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              strokeWidth="1.8"
              strokeLinecap="round"
              className={wood}
            />
          ))}
          {branch.leaves.map((leaf, i) => (
            // placement (attribute) > rustle (CSS); separate groups because
            // a CSS transform replaces the attribute
            <g
              key={i}
              transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate}) scale(${leaf.size})`}
            >
              <g
                className="art-rustle"
                style={{ animationDelay: `${-i * 0.7}s` }}
              >
                <path d={LEAF} className={leaves[leaf.colour]} />
                <path
                  d={MIDRIB}
                  strokeWidth="0.8"
                  className="stroke-black/15"
                />
              </g>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}
