import cn from "../../../utils/cn";
import type { Season } from "./daily";
import { SpringBranches } from "./spring-branches";

// The season behind a card's drawing: snow falling in winter, fireflies
// rising in summer, leaves falling in autumn, and in spring leafy branches
// that stay put (see spring-branches.tsx). Particles are drawn in a 240-wide
// viewBox; they fall or rise past its edges and the card clips them.
// Animations are in index.css (.art-*).

// "onOrange" for the solid orange card, "onLight" for the pale one
export type ParticleTone = "onOrange" | "onLight";

type Particle = {
  x: number;
  delay: number;
  duration: number;
  size: number;
  colour: number;
};

// Spread across the width, staggered so a few are always in view
const LAYOUT: Particle[] = [
  { x: 14, delay: 0, duration: 9, size: 1, colour: 0 },
  { x: 46, delay: -4.5, duration: 11, size: 0.8, colour: 1 },
  { x: 78, delay: -2, duration: 10, size: 1.1, colour: 2 },
  { x: 108, delay: -7, duration: 12, size: 0.9, colour: 0 },
  { x: 142, delay: -1, duration: 9.5, size: 1.2, colour: 1 },
  { x: 170, delay: -5.5, duration: 11.5, size: 0.8, colour: 2 },
  { x: 198, delay: -3, duration: 10.5, size: 1, colour: 0 },
  { x: 228, delay: -8, duration: 12.5, size: 0.9, colour: 1 },
];

type ParticleSeason = Exclude<Season, "spring">;

const COLOURS: Record<ParticleSeason, Record<ParticleTone, string[]>> = {
  // stroke, not fill: flakes are drawn as lines. Write each class out in
  // full; Tailwind only generates classes it can find in the source.
  winter: {
    onOrange: ["stroke-white/90", "stroke-orange-50/80", "stroke-white/70"],
    onLight: [
      "stroke-sky-200 dark:stroke-sky-100/70",
      "stroke-slate-300 dark:stroke-white/60",
      "stroke-sky-100 dark:stroke-sky-200/60",
    ],
  },
  summer: {
    onOrange: ["fill-amber-100", "fill-yellow-100", "fill-white"],
    onLight: ["fill-amber-400", "fill-yellow-400", "fill-orange-300"],
  },
  // orange and brown; on the orange card the oranges go pale and the
  // browns go deep so both stand out from the background
  autumn: {
    onOrange: ["fill-orange-200", "fill-amber-900/70", "fill-orange-800/80"],
    onLight: [
      "fill-orange-500 dark:fill-orange-400/80",
      "fill-amber-800 dark:fill-amber-700/80",
      "fill-orange-700 dark:fill-orange-600/80",
    ],
  },
};

// Six-armed flake, stroked, centred on the origin: each arm is a spoke with
// a V of side branches near its tip
const FLAKE = Array.from({ length: 6 }, (_, i) => {
  const a = (i * Math.PI) / 3;
  // point at distance r along angle t (0 = straight up), from (x, y)
  const pt = (r: number, t: number, x = 0, y = 0) =>
    [x + r * Math.sin(t), y - r * Math.cos(t)].map((n) => n.toFixed(2));
  const tip = pt(6, a);
  const [bx, by] = pt(3.4, a).map(Number);
  const left = pt(2, a - Math.PI / 4, bx, by);
  const right = pt(2, a + Math.PI / 4, bx, by);
  return `M0 0L${tip.join(" ")}M${left.join(" ")}L${bx} ${by}L${right.join(" ")}`;
}).join("");
// Leaf with a pointed tip, centred on the origin
const LEAF = "M0 -8C5 -6 6.5 2 0 8C-6.5 2 -5 -6 0 -8Z";

function Shape({
  season,
  className,
}: {
  season: ParticleSeason;
  className: string;
}) {
  switch (season) {
    case "winter":
      return (
        <path
          d={FLAKE}
          fill="none"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        />
      );
    case "summer":
      return (
        <>
          <circle r="6" className={className} opacity={0.25} />
          <circle r="2.2" className={className} />
        </>
      );
    case "autumn":
      return (
        <>
          <path d={LEAF} className={className} />
          <path d="M0 -6.5V7" strokeWidth="0.8" className="stroke-black/15" />
        </>
      );
  }
}

// Which way the particles travel and how they move on the way
const MOTION: Record<ParticleSeason, { travel: string; spin: string }> = {
  winter: { travel: "art-fall", spin: "art-sway" },
  summer: { travel: "art-rise", spin: "art-glow" },
  autumn: { travel: "art-fall", spin: "art-flutter" },
};

export function SeasonalParticles({
  season,
  tone,
}: {
  season: Season;
  tone: ParticleTone;
}) {
  if (season === "spring") return <SpringBranches tone={tone} />;

  const colours = COLOURS[season][tone];
  const { travel, spin } = MOTION[season];
  // fireflies start low and rise; everything else starts above the top
  const startY = season === "summer" ? 150 : -12;

  return (
    <g aria-hidden="true" className="art-particles">
      {LAYOUT.map((p, i) => (
        // position (attribute) > travel (CSS) > inner motion (CSS) > size;
        // separate groups because a CSS transform replaces the attribute
        <g key={i} transform={`translate(${p.x} ${startY})`}>
          <g
            className={travel}
            style={{
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
            }}
          >
            <g
              // alternate particles move the other way so they don't march
              className={cn(
                spin,
                i % 2 === 1 && "[animation-direction:reverse]",
              )}
              style={{ animationDelay: `${p.delay / 2}s` }}
            >
              <g transform={`scale(${p.size})`}>
                <Shape season={season} className={colours[p.colour]} />
              </g>
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}
