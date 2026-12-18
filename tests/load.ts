// A yardstick for how loaded the machine is right now, so a timing budget can scale with it
// instead of failing when other jobs share the cores. The work is fixed arithmetic that touches
// no project code: a real slowdown of the code under test therefore never scales its own budget.

/** Milliseconds `spin()` takes on an idle development machine (wall and CPU agree there). */
export const SPIN_IDLE_MS = 35

const spin = () => {
  let a = 0.1
  for (let i = 0; i < 2e6; i++) a = Math.sqrt(a * a + (i % 7)) + Math.atan2(a, 1.5) * 1e-9
  return a
}

const once = (cpu: boolean) => {
  if (cpu) {
    const t0 = process.cpuUsage()
    spin()
    const c = process.cpuUsage(t0)
    return (c.user + c.system) / 1000
  }
  const t0 = performance.now()
  spin()
  return performance.now() - t0
}

/**
 * How many times slower than an idle machine the same fixed work runs now (never below 1).
 * `cpu` measures CPU time instead of wall time, to match a budget that is counted in CPU time.
 * It takes the median of five runs, so one stalled run does not decide it.
 */
export const loadFactor = (cpu = false): number => {
  const ms = Array.from({ length: 5 }, () => once(cpu)).sort((x, y) => x - y)[2]
  return Math.max(1, ms / SPIN_IDLE_MS)
}
