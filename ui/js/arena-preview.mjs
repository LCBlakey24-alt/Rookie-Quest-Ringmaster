// A small plan of ringside for the booking page and the Arena Workshop, drawn
// from the same numbers as the hall in 3D matches.
import { around, barricade, bellTable, timekeeper, wallFor } from "./hall-plan.mjs";
import { commentary } from "./hall-desks.mjs";
import { apronEdge, frameOf, ringSize, ropeLine, useRing } from "./ring-plan.mjs";

const n = (value) => value.toFixed(2);
const path = (points) => `M${points.map(({ x, z }) => `${n(x)} ${n(z)}`).join("L")}Z`;

// `show` is the date it is for, with the equipment booked: its ring may be bigger.
export function floorPlanSvg(arena, show) {
  const booked = { ...show, arena };
  useRing(ringSize(booked), frameOf(booked));
  const wall = wallFor(booked),
    shape = barricade(arena.barricade, wall);
  const edge = around(shape, wall, 0.12),
    rows = [0.8, 1.5, 2.2].map((back) => around(shape, wall + back, 0.52));
  const gate = (at, half) => at.filter(({ x, z }) => z > 0 || Math.abs(x) > half);
  const seats = rows
    .flatMap((row) => gate(row, 2.1))
    .map(({ x, z }) => `<circle cx="${n(x)}" cy="${n(z)}" r=".17"/>`)
    .join("");
  const desk = ({ x, z, heading, length }) =>
    `<rect x="${n(-length / 2)}" y="-.35" width="${n(length)}" height=".7" transform="translate(${n(x)} ${n(z)}) rotate(${n((-heading * 180) / Math.PI)})"/>`;
  const tables = [{ ...timekeeper, x: bellTable(shape, wall), z: 0 }, commentary({ shape, wall })].filter(
    Boolean,
  );
  // The gap is measured out to the side across from the ramp.
  const from = apronEdge,
    to = wall;
  return `<svg viewBox="-10.4 -11 20.8 21.6" role="img" aria-label="Plan of ringside from above. ${n(wall - apronEdge).slice(0, -1)} metres from the ring to the barricade. The ramp meets one side of the ring.">
<path d="${path(edge)}" fill="#1a2438"/>
<g fill="#39465c">${seats}</g>
<path d="M-1.8 -11L-1.8 -4.78L1.8 -4.78L1.8 -11Z" fill="#46546b"/>
<path d="${path(edge)}" fill="none" stroke="#d4af37" stroke-width=".24" stroke-linejoin="round" mask="url(#gate)"/>
<mask id="gate"><rect x="-12" y="-12" width="24" height="24" fill="#fff"/><rect x="-1.95" y="-12" width="3.9" height="12" fill="#000"/></mask>
<rect x="${-apronEdge}" y="${-apronEdge}" width="${2 * apronEdge}" height="${2 * apronEdge}" fill="#f2f2f2"/>
<rect x="${-ropeLine}" y="${-ropeLine}" width="${2 * ropeLine}" height="${2 * ropeLine}" fill="none" stroke="#9b7a20" stroke-width=".09"/>
<g fill="#6d7f9a">${tables.map(desk).join("")}</g>
<path d="M0 ${n(from)}V${n(to)}M-.35 ${n(from + 0.02)}H.35M-.35 ${n(to - 0.02)}H.35" stroke="#f2f2f2" stroke-width=".09" fill="none"/>
<text x=".4" y="${n((from + to) / 2 + 0.3)}" fill="#f2f2f2" font-size=".95" font-family="Inter, Arial, sans-serif">${n(wall - apronEdge).slice(0, -1)} m</text>
</svg>`;
}
