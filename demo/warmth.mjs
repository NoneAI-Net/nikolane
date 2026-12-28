// The temperatures of the invented car, for its past (past.mjs) and its present (car.mjs), so that every curve has something to show.
const MIN = 6e4, DAY = 864e5;
const round = v => +v.toFixed(1);
const hourOf = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };

// Outside, in °C: warmest in the afternoon, colder the higher the car is (0.65 °C per 100 m), with small changes along
// the way. `now` is the last day of the past; each day before it is a little warmer.
export function outside(t, now = t, height = 515) {
  const d = (now - t) / DAY;
  return round(5 + d * .13
    + 4 * Math.sin((hourOf(t) - 9) / 24 * 2 * Math.PI) // the time of day
    + 2.5 * Math.sin(d * .9)                           // warmer and colder days
    - (height - 515) * .0065
    + .4 * Math.sin(t / (7 * MIN)));
}

// Inside: heated while driving, otherwise slowly towards the air outside; by day the sun warms the parked car.
// `value` is the temperature at the time `at`. The function returned gives the one at a later time `t`.
export function cabin(value, at) {
  const sun = t => Math.max(0, 9 * Math.sin((hourOf(t) - 7) / 11 * Math.PI)) * (hourOf(t) > 7 && hourOf(t) < 18);
  return (t, out, heated) => {
    const min = Math.max(0, t - at) / MIN, goal = heated ? 21 + .5 * Math.sin(t / (11 * MIN)) : out + sun(t);
    at = Math.max(at, t);
    // The difference to the goal shrinks exponentially: quickly with the heating (4 minutes), slowly without (75 minutes).
    value = goal + (value - goal) * Math.exp(-min / (heated ? 4 : 75));
    return round(value);
  };
}
