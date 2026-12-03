import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";
import type { CapstoneProbe, Row } from "@/lib/capstone-helpers";

export const dynamic = "force-dynamic";

// Edit your report sentences here.
const copy = {
  decision: "Should your bakery bake 60 or 78 loaves a day next week?",

  recommendation: (
    option: string,
    typical: string,
    target: string,
    risk: string,
  ) =>
    `I recommend baking ${option} per day. Its typical weekly profit is ${typical}, and it would fall short of ${target} in ${risk} of simulated weeks.`,

  uncertainty: (
    low: string,
    high: string,
    chanceBeats: string,
    daysOfHistory: number,
  ) =>
    `In about 9 out of 10 simulated weeks, the recommended option's profit was between ${low} and ${high}. It earned more than the other option in ${chanceBeats} of weeks. The average daily demand estimate uses ${daysOfHistory} past days; more daily observations would make that estimate more certain.`,

  comparison: (
    firstOption: string,
    firstProfit: string,
    firstRisk: string,
    secondOption: string,
    secondProfit: string,
    secondRisk: string,
  ) =>
    `At ${firstOption}, the median weekly profit was ${firstProfit} and the chance of shortfall was ${firstRisk}. At ${secondOption}, the median was ${secondProfit} and the chance of shortfall was ${secondRisk}.`,

  profitCaption: (target: string) =>
    `Each chart shows 10,000 possible weeks. The dashed line marks ${target}, and the bars to its left show the weeks that the numbers fell short.`,

  demandCaption:
    "Over the seven days that were observed, the customers wanted between 52 and 80 loaves per day.",

  method:
    "For each simulated week, I drew one average demand and then drew seven other days of demand around that chosen average. I used the same seven days to calculate profit for both baking quantities. I repeated the process 10,000 times.",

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

function HistoryChart({ history }: { history: Row[] }) {
  const demands = history.map(({ demand }) => Number(demand));
  const rawMin = Math.min(...demands);
  const rawMax = Math.max(...demands);
  const spread = Math.max(rawMax - rawMin, 1);
  const min = rawMin - spread * 0.1;
  const max = rawMax + spread * 0.1;
  const left = 58;
  const right = 612;
  const top = 24;
  const bottom = 208;
  const x = (index: number) =>
    history.length === 1
      ? (left + right) / 2
      : left + (index / (history.length - 1)) * (right - left);
  const y = (demand: number) =>
    bottom - ((demand - min) / (max - min)) * (bottom - top);

  return (
    <figure
      data-capstone="all-data-chart"
      data-points={history.length}
      style={{ margin: 0 }}
    >
      <svg
        viewBox="0 0 660 250"
        style={{ display: "block", width: "100%", height: "auto" }}
        role="img"
        aria-label="Every historical daily bakery demand observation"
      >
        <line x1={left} x2={right} y1={bottom} y2={bottom}
          stroke="currentColor" opacity={0.55} />
        <line x1={left} x2={left} y1={top} y2={bottom}
          stroke="currentColor" opacity={0.55} />
        {[0, 0.5, 1].map((fraction) => {
          const value = min + fraction * (max - min);
          const tickY = y(value);
          return (
            <g key={fraction}>
              <line x1={left - 4} x2={right} y1={tickY} y2={tickY}
                stroke="currentColor" opacity={0.16} />
              <text x={left - 9} y={tickY + 4} textAnchor="end"
                fill="currentColor" fontSize={11}>
                {Math.round(value)}
              </text>
            </g>
          );
        })}
        {history.map((row, index) => {
          const demand = Number(row.demand);
          const pointX = x(index);
          const pointY = y(demand);
          return (
            <circle
              key={`${row.day ?? index}-${index}`}
              cx={pointX}
              cy={pointY}
              r={5}
              fill="#327561"
              stroke="white"
              strokeWidth={1.5}
            >
              <title>{`Day ${row.day ?? index + 1}: ${demand} loaves wanted`}</title>
            </circle>
          );
        })}
        {history.map((row, index) => (
          <text key={`day-${index}`} x={x(index)} y={bottom + 18}
            textAnchor="middle" fill="currentColor" fontSize={11}>
            {row.day ?? index + 1}
          </text>
        ))}
        <text x={(left + right) / 2} y={bottom + 40} textAnchor="middle"
          fill="currentColor" fontSize={12}>
          Historical day
        </text>
        <text transform={`translate(14 ${(top + bottom) / 2}) rotate(-90)`}
          textAnchor="middle" fill="currentColor" fontSize={12}>
          Loaves wanted
        </text>
        <circle cx={470} cy={18} r={5} fill="#327561" />
        <text x={482} y={22} fill="currentColor" fontSize={12}>
          Bakery
        </text>
      </svg>
      <figcaption>{copy.demandCaption}</figcaption>
    </figure>
  );
}

function wrapText(text: string, maxCharacters: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    if (line && `${line} ${word}`.length > maxCharacters) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function RecipeDag({ probe }: { probe: CapstoneProbe }) {
  const shortNames: Record<string, string> = {
    "avg-demand": "Average daily demand",
    demand: "Demand on one day",
    "profit-qty-60": "Weekly profit: bake 60 loaves a day",
    "profit-qty-78": "Weekly profit: bake 78 loaves a day",
  };
  const numberedNodes = probe.dag.nodes.map((node, index) => ({
    ...node,
    number: index + 1,
    shortName: shortNames[node.id] ?? node.plain,
  }));
  const tiers = [
    {
      label: "Once per run",
      nodes: numberedNodes.filter(({ repeat }) => repeat === "once"),
    },
    {
      label:
        numberedNodes.some(({ repeat }) => repeat === "daily") &&
        numberedNodes.some(({ repeat }) => repeat === "weekly")
          ? "Each day or week"
          : numberedNodes.some(({ repeat }) => repeat === "weekly")
            ? "Each week"
            : "Each day",
      nodes: numberedNodes.filter(
        ({ repeat }) => repeat === "daily" || repeat === "weekly",
      ),
    },
    {
      label: "Result",
      nodes: numberedNodes.filter(({ repeat }) => repeat === "result"),
    },
  ];
  const boxWidth = 220;
  const boxHeight = 100;
  const gap = 54;
  const rowY = [48, 203, 358];
  const maxColumns = Math.max(1, ...tiers.map(({ nodes }) => nodes.length));
  const svgWidth = Math.max(620, maxColumns * boxWidth + (maxColumns - 1) * gap + 48);
  const svgHeight = 490;
  const positions = new Map<string, { x: number; y: number }>();

  tiers.forEach(({ nodes }, tierIndex) => {
    const rowWidth = nodes.length * boxWidth + Math.max(0, nodes.length - 1) * gap;
    const startX = (svgWidth - rowWidth) / 2;
    nodes.forEach((node, nodeIndex) => {
      positions.set(node.id, {
        x: startX + nodeIndex * (boxWidth + gap),
        y: rowY[tierIndex],
      });
    });
  });

  return (
    <div
      data-capstone="dag"
      data-nodes={probe.dag.nodes.length}
    >
      <svg
        width="100%"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ display: "block", height: "auto" }}
        role="img"
        aria-label="Simulation recipe shown as a directed acyclic graph"
      >
        <defs>
          <marker id="recipe-arrow" markerWidth="10" markerHeight="8"
            refX="9" refY="4" orient="auto" markerUnits="strokeWidth">
            <path d="M 0 0 L 10 4 L 0 8 z" fill="currentColor" />
          </marker>
        </defs>
        {tiers.map(({ label }, tierIndex) => (
          <text key={label} x={24} y={rowY[tierIndex] - 12}
            fill="currentColor" fontSize={14} fontWeight="bold">
            {label}
          </text>
        ))}
        {probe.dag.edges.map(([from, to], index) => {
          const source = positions.get(from);
          const target = positions.get(to);
          if (!source || !target) return null;
          const startX = source.x + boxWidth / 2;
          const endX = target.x + boxWidth / 2;
          const startY = source.y + boxHeight;
          const endY = target.y;
          const middleY = (startY + endY) / 2;
          return (
            <path
              key={`${from}-${to}-${index}`}
              d={`M ${startX} ${startY} C ${startX} ${middleY}, ${endX} ${middleY}, ${endX} ${endY}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              opacity={0.7}
              markerEnd="url(#recipe-arrow)"
            />
          );
        })}
        {tiers.flatMap(({ nodes }) =>
          nodes.map((node) => {
            const position = positions.get(node.id)!;
            const lines = wrapText(node.shortName, 29);
            const lineHeight = 17;
            const textStartY =
              position.y + (boxHeight - (lines.length + 1) * lineHeight) / 2;

            return (
              <g key={node.id}>
                <rect
                  x={position.x}
                  y={position.y}
                  width={boxWidth}
                  height={boxHeight}
                  rx={8}
                  fill="var(--background, white)"
                  stroke="currentColor"
                  strokeWidth={1.5}
                />
                <text x={position.x + boxWidth / 2} y={textStartY}
                  textAnchor="middle" fill="currentColor"
                  fontSize={14} fontWeight="bold">
                  <tspan x={position.x + boxWidth / 2}>
                    {node.number}
                  </tspan>
                  {lines.map((line, lineIndex) => (
                    <tspan
                      key={lineIndex}
                      x={position.x + boxWidth / 2}
                      dy={lineHeight}
                      fontWeight="normal"
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          }),
        )}
      </svg>
      <ol>
        {numberedNodes.map(({ number, plain }) => (
          <li key={number}>{plain}</li>
        ))}
      </ol>
    </div>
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
        <p data-capstone="recommendation">
          {copy.recommendation(
            chosen?.label ?? answer.action,
            currency.format(recommended.typical),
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
                <th scope="col">Likely profit range (9 weeks out of 10)</th>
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
        <h2>How sure can I be?</h2>
        <p data-capstone="uncertainty">
          {copy.uncertainty(
            currency.format(recommended.low),
            currency.format(recommended.high),
            percentage.format(answer.chanceActionBeatsOther),
            averageDemand?.basedOn ?? probe.history.length,
          )}
        </p>
      </section>

      <section>
        <h2>Past demand</h2>
        <HistoryChart history={probe.history} />
      </section>

      <section>
        <h2>Simulation recipe</h2>
        <RecipeDag probe={probe} />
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
          <dt>Starting estimate for average daily demand</dt>
          <dd>{averageDemand?.draw?.mean} loaves</dd>
          <dt>Uncertainty in average daily demand</dt>
          <dd>{averageDemand?.draw?.sd} loaves</dd>
          <dt>Usual day-to-day change in demand</dt>
          <dd>{dailyDemand?.draw?.sd} loaves</dd>
        </dl>
      </section>
    </main>
  );
}
