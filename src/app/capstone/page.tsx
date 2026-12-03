import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const dynamic = "force-dynamic";

// Edit your report sentences here.
const copy = {
  decision: "Should your bakery bake 60 or 78 loaves a day next week?",

  recommendation: (option: string, target: string, risk: string) =>
    `I recommend baking ${option}. In the simulation, this option fell below the ${target} weekly profit target in ${risk} of weeks.`,

  comparison: (
    firstOption: string,
    firstProfit: string,
    firstRisk: string,
    secondOption: string,
    secondProfit: string,
    secondRisk: string,
  ) =>
    `At ${firstOption}, the median weekly profit was ${firstProfit} and the shortfall chance was ${firstRisk}. At ${secondOption}, the median was ${secondProfit} and the shortfall chance was ${secondRisk}.`,

  profitCaption: (target: string) =>
    `Each chart shows 10,000 possible weeks. The dashed line marks ${target}, and the bars to its left show the weeks that fell short.`,

  demandCaption:
    "Over the seven days of observations, customers wanted between 52 and 80 loaves per day.",

  method:
    "For each simulated week, I drew one average demand and then drew seven days of demand around that average. I used the same seven days to calculate profit for both baking quantities. I repeated the process 10,000 times.",

  emptyReport: "Your bakery decision will appear here after it has been saved.",
  emptyChart: "The simulated profit chart is unavailable.",
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const percentage = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
});

function OutcomeChart({
  candidates,
  results,
  target,
}: {
  candidates: { id: string; label: string }[];
  results: Record<string, number[]>;
  target: number;
}) {
  const binCount = 30;
  const allProfits = candidates.flatMap(({ id }) => results[id]);
  const min = Math.floor(Math.min(target, ...allProfits) / 10) * 10 - 10;
  const max = Math.ceil(Math.max(target, ...allProfits) / 10) * 10 + 10;
  const binSize = (max - min) / binCount;

  const histograms = candidates.map(({ id, label }) => {
    const counts = Array<number>(binCount).fill(0);

    for (const profit of results[id]) {
      const bin = Math.min(binCount - 1, Math.floor((profit - min) / binSize));
      counts[bin]++;
    }

    return { id, label, counts };
  });

  const maxCount = Math.max(1, ...histograms.flatMap(({ counts }) => counts));
  const left = 56;
  const width = 610;
  const height = 94;
  const firstTop = 57;
  const rowSpacing = 142;
  const bottom = firstTop + rowSpacing + height;
  const barWidth = width / binCount;
  const x = (profit: number) => left + ((profit - min) / (max - min)) * width;
  const targetX = x(target);
  const targetLabel = currency.format(target);

  return (
    <figure data-capstone="outcome-chart" style={{ margin: 0 }}>
      <svg
        viewBox="0 0 720 340"
        style={{ display: "block", width: "100%", height: "auto" }}
        role="img"
        aria-label="Weekly profit histograms for both baking quantities"
      >
        {histograms.map(({ id, label, counts }, row) => {
          const top = firstTop + row * rowSpacing;
          const baseline = top + height;

          return (
            <g key={id}>
              <text x={left} y={top - 10} fill="currentColor">{label}</text>
              <text x={left - 7} y={top + 4} textAnchor="end"
                fill="currentColor" fontSize={11}>
                {maxCount.toLocaleString("en-US")}
              </text>
              <text x={left - 7} y={baseline} textAnchor="end"
                fill="currentColor" fontSize={11}>
                0
              </text>
              <path
                d={`M ${left} ${top} V ${baseline} H ${left + width}`}
                fill="none"
                stroke="currentColor"
                opacity={0.4}
              />
              {counts.map((count, bin) => {
                const barHeight = (count / maxCount) * height;
                return (
                  <rect
                    key={bin}
                    x={left + bin * barWidth}
                    y={baseline - barHeight}
                    width={barWidth - 1}
                    height={barHeight}
                    fill={row === 0 ? "#327561" : "#605caf"}
                  />
                );
              })}
            </g>
          );
        })}

        <line x1={targetX} x2={targetX} y1={27} y2={bottom}
          stroke="currentColor" strokeWidth={2} strokeDasharray="5 4" />
        <text x={Math.max(100, Math.min(620, targetX))} y={18}
          textAnchor="middle" fill="currentColor" fontSize={12}>
          {targetLabel} weekly target
        </text>

        {Array.from({ length: 5 }, (_, i) => {
          const profit = min + ((max - min) * i) / 4;
          return (
            <text key={i} x={x(profit)} y={bottom + 18}
              textAnchor="middle" fill="currentColor" fontSize={11}>
              {currency.format(profit)}
            </text>
          );
        })}

        <text x={left + width / 2} y={bottom + 38}
          textAnchor="middle" fill="currentColor" fontSize={12}>
          Weekly profit (USD) · Bar height = simulated weeks
        </text>
      </svg>
      <figcaption>{copy.profitCaption(targetLabel)}</figcaption>
    </figure>
  );
}

function DemandChart({ history }: { history: Record<string, number | string>[] }) {
  const maxDemand = Math.max(1, ...history.map(({ demand }) => Number(demand)));
  const spacing = 440 / Math.max(history.length, 1);

  return (
    <figure style={{ margin: 0 }}>
      <svg
        viewBox="0 0 480 160"
        style={{ display: "block", width: "100%", maxWidth: 480 }}
        role="img"
        aria-label="Daily demand for artisan loaves"
      >
        <line x1={20} x2={460} y1={115} y2={115} stroke="currentColor" />
        {history.map(({ day, demand }, index) => {
          const height = (Number(demand) / maxDemand) * 95;
          const x = 20 + (index + 0.5) * spacing;
          const barWidth = spacing * 0.55;

          return (
            <g key={day}>
              <rect x={x - barWidth / 2} y={115 - height}
                width={barWidth} height={height} fill="#327561" />
              <text x={x} y={109 - height} textAnchor="middle"
                fill="currentColor" fontSize={12}>
                {demand}
              </text>
              <text x={x} y={135} textAnchor="middle"
                fill="currentColor" fontSize={12}>
                Day {day}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>{copy.demandCaption}</figcaption>
    </figure>
  );
}

export default async function CapstonePage() {
  const latest = await loadLatest();

  if (!latest) {
    return (
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
        <h1>Bakery production decision</h1>
        <p>{copy.emptyReport}</p>
      </main>
    );
  }

  const { probe, answer } = latest;
  const results = simulateAll(probe);
  const recommended = answer.outcomes[answer.action];
  const chosen = probe.candidates.find(({ id }) => id === answer.action);
  const [first, second] = probe.candidates;
  const firstOutcome = answer.outcomes[first.id];
  const secondOutcome = answer.outcomes[second.id];
  const target = currency.format(probe.limit.atLeast);
  const params = probe.scenario.params;
  const averageDemand = probe.dag.nodes.find(({ id }) => id === "avg-demand");
  const dailyDemand = probe.dag.nodes.find(({ id }) => id === "demand");

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "2rem 1rem" }}>
      <header>
        <h1>Bakery production decision</h1>
        <p>{copy.decision}</p>
        <dl>
          <dt>Weekly profit target</dt>
          <dd>{target}</dd>
          <dt>Maximum acceptable shortfall chance</dt>
          <dd>{percentage.format(probe.limit.maxChance)}</dd>
        </dl>
      </header>

      <section>
        <h2>Recommendation</h2>
        <p>
          {copy.recommendation(
            chosen?.label ?? answer.action,
            target,
            percentage.format(recommended.chanceShort),
          )}
        </p>
        <dl>
          <dt>Recommended option ID</dt>
          <dd data-capstone="action">{answer.action}</dd>
          <dt>Typical weekly profit</dt>
          <dd data-capstone="typical-result">
            {currency.format(recommended.typical)}
          </dd>
          <dt>Chance of falling short</dt>
          <dd data-capstone="chance-short">
            {percentage.format(recommended.chanceShort)}
          </dd>
          <dt>Chance the recommendation earns more in the same week</dt>
          <dd>{percentage.format(answer.chanceActionBeatsOther)}</dd>
        </dl>
      </section>

      <section>
        <h2>Option comparison</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", textAlign: "left" }}>
            <thead>
              <tr>
                <th scope="col">Option</th>
                <th scope="col">Median profit</th>
                <th scope="col">5th–95th percentile range</th>
                <th scope="col">Shortfall chance</th>
              </tr>
            </thead>
            <tbody>
              {probe.candidates.map(({ id, label }) => {
                const outcome = answer.outcomes[id];

                return (
                  <tr key={id}>
                    <th scope="row">{label}</th>
                    <td>{currency.format(outcome.typical)}</td>
                    <td>
                      {currency.format(outcome.low)}–{currency.format(outcome.high)}
                    </td>
                    <td>{percentage.format(outcome.chanceShort)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          {copy.comparison(
            first.label,
            currency.format(firstOutcome.typical),
            percentage.format(firstOutcome.chanceShort),
            second.label,
            currency.format(secondOutcome.typical),
            percentage.format(secondOutcome.chanceShort),
          )}
        </p>
      </section>

      <section>
        <h2>Weekly profit distributions</h2>
        {results ? (
          <OutcomeChart
            candidates={probe.candidates}
            results={results}
            target={probe.limit.atLeast}
          />
        ) : (
          <p>{copy.emptyChart}</p>
        )}
      </section>

      <section>
        <h2>Past demand</h2>
        <DemandChart history={probe.history} />
      </section>

      <section>
        <h2>How the simulation works</h2>
        <p>{copy.method}</p>
        <dl>
          <dt>Simulated weeks per option</dt>
          <dd>{Number(params.runs).toLocaleString("en-US")}</dd>
          <dt>Days per week</dt>
          <dd>{params.periodLength}</dd>
          <dt>Sale price per loaf</dt>
          <dd>{currency.format(Number(params.salePrice))}</dd>
          <dt>Baking cost per loaf</dt>
          <dd>{currency.format(Number(params.unitCost))}</dd>
          <dt>Leftover value per loaf</dt>
          <dd>{currency.format(Number(params.salvageValue))}</dd>
          <dt>Center of the average-demand draw</dt>
          <dd>{averageDemand?.draw?.mean} loaves</dd>
          <dt>Standard deviation of the average-demand draw</dt>
          <dd>{averageDemand?.draw?.sd} loaves</dd>
          <dt>Standard deviation of the daily-demand draw</dt>
          <dd>{dailyDemand?.draw?.sd} loaves</dd>
        </dl>
      </section>
    </main>
  );
}
}
