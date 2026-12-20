import { useState } from "react";
import { Icon } from "./icons";
import { breakdown, daysIn, type Expense, money, pad, total } from "./ledger";

export function Summary({
  spent,
  daily,
  projected,
  budget,
  previous,
  edit,
  monthlyTotal,
}: {
  spent: number;
  daily: number;
  projected: number;
  budget: number;
  previous: number;
  edit: () => void;
  monthlyTotal: number;
}) {
  const [visible, setVisible] = useState(true);
  const used = budget > 0 ? Math.round((monthlyTotal / budget) * 100) : 0;
  const change = previous ? Math.round((spent / previous - 1) * 100) : 0;
  const over = monthlyTotal > budget;
  return (
    <section className="summary panel">
      <div className="summaryMain">
        <div className="totalLabel">
          Total spent this month{" "}
          <button
            aria-label={visible ? "Hide spending" : "Show spending"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? (
              <Icon name="eye-outline" size={17} />
            ) : (
              <Icon name="eye-off-outline" size={17} />
            )}
          </button>
          {visible && (
            <span className={over ? "status over" : "status"}>
              • {over ? "Over Cap" : "On Track"}
            </span>
          )}
        </div>
        <div className="amountLine">
          <strong>{visible ? money(spent) : "₹•••••"}</strong>
          {visible && previous > 0 && (
            <div className="delta">
              <span className={change > 0 ? "increase" : ""}>
                <Icon
                  name={change > 0 ? "trending-up" : "trending-down"}
                  size={14}
                />
                {Math.abs(change)}%
              </span>{" "}
              vs last month
            </div>
          )}
        </div>
        <div className="budget">
          <div>
            <span>
              Monthly budget {visible && <b>{money(budget)}</b>}{" "}
              <button onClick={edit} aria-label="Edit monthly budget">
                <Icon name="pencil-outline" size={14} />
              </button>
            </span>
            <b>{visible && budget > 0 && used + "% used"}</b>
          </div>
          <div className={over ? "progress over" : "progress"}>
            <div
              style={{
                width: visible ? (over ? 100 : Math.min(100, used)) + "%" : "0",
              }}
            />
          </div>
          <small>
            {visible && (
              <>
                <b>{money(Math.abs(budget - monthlyTotal))}</b>{" "}
                {monthlyTotal > budget ? "over" : "left in"}{" "}
                {monthlyTotal === spent
                  ? "your budget"
                  : "your budget across all accounts"}
              </>
            )}
          </small>
        </div>
      </div>
      <div className="summaryStats">
        <div className="statBox">
          Daily Average
          <strong>
            {visible ? money(Math.round(daily)) : "₹••••"} <small>/ day</small>
          </strong>
        </div>
        <div className="statBox">
          Projected Run-Rate
          <strong>{visible ? money(Math.round(projected)) : "₹••••"}</strong>
        </div>
      </div>
    </section>
  );
}

function smooth(values: number[]) {
  const dx = 100 / (values.length - 1);
  return values.reduce((path, v, i) => {
    if (!i) return "M0 " + v;
    const x = dx * i;
    const a = values[i - 1],
      b = values[i - 2] ?? a,
      c = values[i + 1] ?? v;
    const slope = (p: number, q: number) =>
      p * q <= 0 ? 0 : (2 * p * q) / (p + q);
    return (
      path +
      " C" +
      [
        x - (dx * 2) / 3,
        a + slope(a - b, v - a) / 3,
        x - dx / 3,
        v - slope(v - a, c - v) / 3,
        x,
        v,
      ].join(" ")
    );
  }, "");
}
type ChartProps = { items: Expense[]; month: string; today: string };

export function TrendChart({ items, month, today }: ChartProps) {
  const [period, setPeriod] = useState("Daily");
  const [hover, setHover] = useState<number | null>(null);
  const weekly = period === "Weekly";
  const end = Math.max(
    ...items.map((e) => Number(e.date.slice(-2))),
    month === today.slice(0, 7) ? Number(today.slice(-2)) : daysIn(month),
  );
  const count = weekly ? Math.ceil(end / 7) : end;
  const points = Array.from({ length: count }, (_, i) => {
    const amount = total(
      items.filter(
        (item) =>
          Math.floor((Number(item.date.slice(-2)) - 1) / (weekly ? 7 : 1)) ===
          i,
      ),
    );
    const name = weekly
      ? "Week " + (i + 1)
      : pad(i + 1) +
        " " +
        new Date(month + "-01T12:00:00").toLocaleString("en", {
          month: "short",
        });
    return { name, amount };
  });
  const peak = Math.max(...points.map((p) => p.amount));
  const unit = 10 ** Math.floor(Math.log10(peak / 4 || 1));
  const tick =
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * unit * 4 >= peak)! *
    unit;
  const y = points.map((p) => 100 - (25 * p.amount) / tick);
  const line = smooth(count === 1 ? [y[0], y[0]] : y);
  const active = Math.min(hover ?? y.indexOf(Math.min(...y)), count - 1);
  const x = count === 1 ? 50 : (active * 100) / (count - 1);
  const labels = Array.from({ length: Math.min(6, count) }, (_, i) =>
    Math.round((i * (count - 1)) / Math.max(Math.min(5, count - 1), 1)),
  );
  return (
    <section className="panel chart trend">
      <div className="sectionHead">
        <h2>Spending trend</h2>
        <label className="miniSelect">
          <select
            aria-label="Trend interval"
            value={period}
            onChange={(e) => {
              setHover(null);
              setPeriod(e.target.value);
            }}
          >
            <option>Daily</option>
            <option>Weekly</option>
          </select>
          <Icon name="chevron-down" size={14} />
        </label>
      </div>
      {peak === 0 ? (
        <div className="empty">No spending in this period</div>
      ) : (
        <div className="plot" onMouseLeave={() => setHover(null)}>
          {[4, 3, 2, 1, 0].map((i) => (
            <div key={i} className="gridline" style={{ bottom: i * 25 + "%" }}>
              <span>
                ₹
                {i * tick >= 1000
                  ? Number(((i * tick) / 1000).toFixed(2)) + "k"
                  : i * tick}
              </span>
            </div>
          ))}
          <svg
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fill" x2="0" y2="1">
                <stop stopColor="var(--accent)" stopOpacity=".35" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <path fill="url(#fill)" d={line + " L100 100 H0Z"} />
            <path
              d={line}
              vectorEffect="non-scaling-stroke"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </svg>
          {labels.map((i) => (
            <small
              key={i}
              style={{
                left: (count === 1 ? 50 : (i * 100) / (count - 1)) + "%",
              }}
            >
              {points[i].name}
            </small>
          ))}
          <div
            className="marker"
            style={{ left: x + "%", top: y[active] + "%" }}
          >
            <b
              style={{
                transform:
                  "translateX(" + (x > 88 ? -85 : x < 12 ? -15 : -50) + "%)",
              }}
            >
              {money(points[active].amount)}
            </b>
          </div>
          <div className="touchPoints">
            {points.map((point, i) => (
              <button
                type="button"
                key={i}
                aria-label={point.name + " " + money(point.amount)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                onMouseEnter={() => setHover(i)}
                onBlur={() => setHover(null)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const colors = Array.from(
  { length: 6 },
  (_, i) => "var(--chart-" + (i + 1) + ")",
);
export function CategoryChart({
  items,
  open,
  more,
}: {
  items: Expense[];
  open: (name: string) => void;
  more?: () => void;
}) {
  const groups = breakdown(items);
  const [focus, setFocus] = useState<number | null>(null);
  const sum = total(items);
  const slices =
    groups.length > 6
      ? [
          ...groups.slice(0, 5),
          { name: "More", amount: total(groups.slice(5)) },
        ]
      : groups;
  const selected = focus !== null ? slices[focus] : null;
  return (
    <section className="panel chart categories">
      <div className="sectionHead">
        <h2>Spending by category</h2>
        {more && (
          <button
            onClick={more}
            className="smallBtn"
            aria-label="View analytics"
          >
            <Icon name="arrow-top-right" size={17} />
          </button>
        )}
      </div>
      {sum === 0 ? (
        <div className="empty">No categories to show</div>
      ) : (
        <div className="categoryBody" onMouseLeave={() => setFocus(null)}>
          <div className="ring">
            <svg viewBox="0 0 120 120">
              {slices.map((s, i) => {
                const fraction = (100 * s.amount) / sum,
                  offset = slices
                    .slice(0, i)
                    .reduce((n, v) => n + (100 * v.amount) / sum, 0);
                const gap =
                  slices.length === 1 ? 0 : Math.min(0.65, fraction / 3);
                return (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="51"
                    fill="none"
                    stroke={colors[i]}
                    strokeWidth={focus === i ? 17 : 14}
                    pathLength="100"
                    strokeDasharray={Math.max(0.001, fraction - gap) + " 100"}
                    strokeDashoffset={-offset - gap / 2}
                    transform="rotate(-90 60 60)"
                    onMouseEnter={() => setFocus(i)}
                  />
                );
              })}
            </svg>
            <div>
              <strong>
                {selected
                  ? Math.round((selected.amount / sum) * 100) + "%"
                  : groups.length}
              </strong>
              <span>
                {selected
                  ? money(selected.amount)
                  : groups.length === 1
                    ? "Category"
                    : "Categories"}
              </span>
            </div>
          </div>
          <div className="legend">
            {slices.map(({ name, amount }, i) => (
              <button
                key={i}
                onMouseEnter={() => setFocus(i)}
                onClick={() => open(groups.length > 6 && i === 5 ? "" : name)}
                title={name + " · " + money(amount)}
              >
                <i style={{ backgroundColor: colors[i] }} />
                <span>{name}</span>
                <b>{Math.round((amount / sum) * 100)}%</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
