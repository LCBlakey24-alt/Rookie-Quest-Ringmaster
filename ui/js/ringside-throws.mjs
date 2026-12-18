// Seconds for each stage, ending at the scheduled mat cue.
export const throws = {
  suplex: { drive: 0.747, brace: 0.46, drop: 0.714 },
  powerbomb: { drive: 0.68, brace: 0.53, drop: 0.452 },
  chokeslam: { drive: 0.68, brace: 0.37, drop: 0.426 },
};

// The setup absorbs the variable time. Hips drive, brace and drop in seconds.
// Suplex recovery needs extra time to turn and change ends.
export function throwPhase(key, u, length) {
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
