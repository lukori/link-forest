// Every tunable value. URL overrides (?fog=0.02&walk=3); ?debug shows +/- buttons.
export const DEF = {
  travel: [2.6, .5, 10, .2], walk: [4.8, 1, 14, .4], run: [10, 3, 25, 1], turn: [1.3, .4, 4, .1], toad: [37.5, 5, 900, 7.5], dive: [.4, .1, 20, .1], sinkv: [4, .5, 12, .5], climb: [.32, .1, 1, .02], jump: [28, 2, 60, 2], jumptime: [1.6, .5, 3, .05], tilt: [.76, 0, 1.4, .05], lift: [1.8, 0, 8, .2], rise: [1.5, .3, 5, .1], fall: [2, .3, 6, .1], eye: [1.65, .5, 8, .25], grow: [7, 1, 14, .5], growtime: [4, 1, 15, .5], growlook: [.45, 0, 1.2, .05], soar: [6.5, 0, 14, .5], soarv: [1.1, .2, 5, .1], soart: [2, 0, 8, .5], spacing: [2.1, 1.8, 6, .1],
  fog: [.028, 0, .08, .002], mist: [.4, 0, 3, .1], sun: [2.6, 0, 6, .15], ambient: [2.5, 0, 5, .1],
  wind: [1, 0, 4, .2], grass: [1, 0, 2, .1], butterflies: [1, 0, 3, .2], birds: [24, 6, 120, 4], life: [1, 0, 3, .2], flowers: [1, 0, 3, .2], tone: [1, 0, 1.6, .1], green: [1, 0, 1.6, .1], grain: [.035, 0, .2, .01],
};
const q = new URLSearchParams(location.search);
export const P = {};
for (const k in DEF) { const v = parseFloat(q.get(k)); P[k] = Number.isFinite(v) ? Math.max(DEF[k][1], Math.min(DEF[k][2], v)) : DEF[k][0]; }
export const DEBUG = q.has('debug');
export function setParam(k, d) {
  P[k] = +Math.max(DEF[k][1], Math.min(DEF[k][2], P[k] + d * DEF[k][3])).toFixed(4);
  const u = new URL(location.href); u.searchParams.set(k, P[k]); history.replaceState(null, '', u);
}
