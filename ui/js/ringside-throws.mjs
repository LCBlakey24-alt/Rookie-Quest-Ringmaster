// Seconds for each stage, ending at the scheduled mat cue.
export const throws = {
  suplex: { drive: 0.747, brace: 0.46, drop: 0.714 },
  powerbomb: { drive: 0.95, brace: 0.53, drop: 0.452 },
  chokeslam: { drive: 0.68, brace: 0.37, drop: 0.426 },
};

// The setup absorbs the variable time. Hips drive, brace and drop in seconds.
// Suplex recovery needs extra time to turn and change ends.
export function throwPhase(key, u, length, form) {
  if (key === "powerbomb" && form === "popup") return popPhase(u, length);
  if (key === "powerbomb" && form === "standing") return standPhase(u, length);
  const arch = key === "suplex";
  const span = length * (arch ? 0.79 : 1);
  const phase = arch ? u / 0.79 : u;
  if (phase <= 0.25 || phase >= 0.62) return phase;
  const { drop, brace, drive } = throws[key];
  // Leave room for knee flexion even in the shortest scheduled bout.
  const rate = Math.min(1, (0.32 * span) / (drop + brace + drive));
  const left = ((0.62 - phase) * span) / rate;
  if (left < drop) return 0.62 - 0.13 * (left / drop);
  if (left < drop + brace) return 0.49 - 0.05 * ((left - drop) / brace);
  if (left < drop + brace + drive) return 0.44 - 0.115 * ((left - drop - brace) / drive);
  const load = 0.37 * span - (drop + brace + drive) * rate;
  return 0.25 + 0.075 * (((phase - 0.25) * span) / load);
}

// A charging opponent is popped up and caught instead of being lifted from
// a bent-over setup. The run and the pop keep their share of the exchange,
// the high seat takes what is left, and the drop keeps the classic seconds
// so the mat cue is unchanged. Returns the classic clock for each stage.
function popPhase(u, length) {
  if (u <= 0.25 || u >= 0.62) return u;
  const left = (0.62 - u) * length;
  const { drop } = throws.powerbomb;
  if (left < drop) return 0.62 - 0.13 * (left / drop);
  const release = Math.max(0.46, 0.62 - drop / length);
  if (u >= 0.45) return 0.44 + 0.05 * Math.min(1, (u - 0.45) / (release - 0.45));
  return 0.25 + 0.19 * ((u - 0.25) / 0.2);
}

// A standing pop-up, asked for only by the opt-in viewer. Timed back from
// the landing cue in seconds: the classic drop, a short seat so the catch
// flows into the slam, and the toss. The walk in takes what is left.
export const standing = { seat: 0.4, pop: 1.4 };
function standPhase(u, length) {
  if (u <= 0 || u >= 0.62) return u;
  const left = (0.62 - u) * length;
  const { drop } = throws.powerbomb;
  const { seat, pop } = standing;
  if (left < drop) return 0.62 - 0.13 * (left / drop);
  if (left < drop + seat) return 0.49 - 0.05 * ((left - drop) / seat);
  if (left < drop + seat + pop) return 0.44 - 0.19 * ((left - drop - seat) / pop);
  return (0.25 * u) / (0.62 - (drop + seat + pop) / length);
}
