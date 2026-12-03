import { RUNS, draw, seededRandom, type CapstoneProbe } from "@/lib/capstone-helpers";

/**
 * Challenge 5: the simulation behind your decision service and your report.
 * Step 4 of the build guide ("Build Your Capstone", end of Lane 5 in the
 * course book) explains every line. Everything here is complete EXCEPT
 * simulateRun(), which is yours to write for the domain you chose.
 */

// TODO(yours): Step 4b of the build guide. Run the problem's recipe
// (probe.dag) once and return both options' results for that run, keyed by
// option id, for example { "shop-1": 4210, "shop-2": 4388 }.
//   - Draw every "once" node one time.
//   - Draw every "daily" or "weekly" node once per day or week of the period
//     (probe.scenario.params.periodLength), using the "once" value it is
//     centered on.
//   - Work out each "result" node as its `compute` text says.
// // draw(probe, rand, id, center) does one draw for you.
export function simulateRun(
  probe: CapstoneProbe,
  rand: () => number,
): Record<string, number> | null {
  const { periodLength, salePrice, unitCost, salvageValue } =
    probe.scenario.params;

  const days = Number(periodLength);
  const averageDemand = draw(probe, rand, "avg-demand");

  const options = probe.candidates.map(({ id }) => ({
    id,
    quantity: Number(id.replace("qty-", "")),
  }));

  const totals: Record<string, number> = {};
  for (const { id } of options) {
    totals[id] = 0;
  }

  for (let day = 0; day < days; day++) {
    const demand = draw(probe, rand, "demand", averageDemand);

    for (const { id, quantity } of options) {
      const sold = Math.min(demand, quantity);
      const leftovers = Math.max(quantity - demand, 0);

      totals[id] +=
        Number(salePrice) * sold +
        Number(salvageValue) * leftovers -
        Number(unitCost) * quantity;
    }
  }

  return totals;
}

/**
 * Runs the recipe RUNS times and returns every option's list of results.
 * Seeded with the probe id, so the same problem always gives the same lists
 * (your report and your decide route see identical numbers).
 */
export function simulateAll(
  probe: CapstoneProbe,
): Record<string, number[]> | null {
  const rand = seededRandom(probe.probeId);
  const results: Record<string, number[]> = {};

  for (const { id } of probe.candidates) {
    results[id] = [];
  }

  for (let run = 0; run < RUNS; run++) {
    const outcome = simulateRun(probe, rand);
    if (outcome === null) return null;

    for (const { id } of probe.candidates) {
      results[id].push(outcome[id]);
    }
  }

  return results;
}