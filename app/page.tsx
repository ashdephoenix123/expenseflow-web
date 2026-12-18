"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Session } from "./session";
import { api, message, postExpense, type Account, type LiveData } from "./api";
import { Icon } from "./icons";
import { CategoryChart, Summary, TrendChart } from "./charts";
import {
  Advisor,
  CategoryIcon,
  Dialog,
  ExpenseForm,
  ExpenseList,
  ManageForm,
  MonthControl,
} from "./widgets";
import {
  dateKey,
  demoLedger,
  defaultCategories,
  daysIn,
  shiftMonth,
  total,
  exportCsv,
  money,
  breakdown,
  type Ledger,
  type Expense,
} from "./ledger";

const nav = {
  Overview: "view-dashboard-outline",
  Activity: "chart-timeline-variant",
  Analytics: "chart-box-outline",
  "Ask AI": "creation-outline",
  Accounts: "bank-outline",
  Categories: "tag-outline",
  Reminders: "bell-ring-outline",
  Settings: "cog-outline",
} as const;
const selectedIcons = {
  ...nav,
  Overview: "view-dashboard",
  Analytics: "chart-box",
  "Ask AI": "creation",
  Settings: "cog",
} as const;
type Page = keyof typeof nav;
const pages = Object.keys(nav) as Page[];
const viewId = (page: Page) => page.toLowerCase().replace(" ", "-");
function currentPage(): Page {
  const view = new URLSearchParams(window.location.search).get("view");
  return pages.find((name) => viewId(name) === view) ?? "Overview";
}

const subscribe = () => () => {};
export default function Home() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted ? (
    <Session>{(data, exit) => <Workspace data={data} exit={exit} />}</Session>
  ) : (
    <div className="loading" aria-label="Loading ExpenseFlow" />
  );
}

function Workspace({
  data,
  exit,
}: {
  data: LiveData | null;
  exit: () => void;
}) {
  const [today] = useState(() => dateKey(new Date()));
  const storageKey = data
    ? "expenseflow-preferences-" + data.profile.id
    : "expenseflow-web-demo-1";
  const [initial] = useState(() => {
    let saved;
    let issue = false;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch {
      issue = true;
    }
    const ledger: Ledger = data
      ? {
          accounts: data.accounts.map((a) => a.name),
          expenses: data.expenses,
          categories: [
            ...new Set<string>([
              ...(saved?.categories ?? defaultCategories),
              ...data.expenses.map((e) => e.category),
            ]),
          ],
          budgets: saved?.budgets ?? {},
          theme: saved?.theme ?? "System",
        }
      : (saved ?? demoLedger(today));
    return { ledger, issue };
  });
  const [ledger, setLedger] = useState(initial.ledger);
  const [sources, setSources] = useState<Account[]>(data?.accounts ?? []);
  const [issue, setIssue] = useState(initial.issue);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const displayName = data?.profile.name || data?.profile.email || "Demo";
  const primary = data
    ? sources.find((a) => a.is_primary)?.name
    : ledger.accounts[0];
  async function signOut() {
    setSigningOut(true);
    try {
      if (data) await api("auth/logout", {});
      exit();
    } catch (err) {
      setSignOutError(message(err));
      setSigningOut(false);
    }
  }

  function update(next: Ledger) {
    setLedger(next);
    const { budgets, categories, theme } = next;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(data ? { budgets, categories, theme } : next),
      );
      setIssue(false);
    } catch {
      setIssue(true);
    }
  }

  const [page, setPage] = useState<Page>(currentPage);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [account, setAccount] = useState("");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [entry, setEntry] = useState<Expense | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [manage, setManage] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [reset, setReset] = useState(false);
  const [toast, setToast] = useState("");
  const { expenses, accounts, categories, budgets } = ledger;
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const reminders = sorted.filter((e) => e.reminder);
  const byMonth = (key: string) =>
    sorted.filter(
      (e) => e.date.startsWith(key) && (!account || e.account === account),
    );
  const current = byMonth(month);
  const filtered = current.filter(
    (e) =>
      (!category || category === e.category) &&
      [e.note, e.category, e.account, String(e.amount), e.date]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const budget = budgets[month] ?? 50000;
  const spent = total(current);
  const monthlyTotal = total(sorted.filter((e) => e.date.startsWith(month)));
  const daily =
    spent / (today.startsWith(month) ? Number(today.slice(-2)) : daysIn(month));
  const group = page === "Accounts" ? "accounts" : "categories";
  const inLedger = ["Activity", "Analytics", "Overview", "Ask AI"].includes(
    page,
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!drawer) return;
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawer(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [drawer]);
  useEffect(() => {
    function restore() {
      setPage(currentPage());
      setDrawer(false);
      setManage(null);
      setBudgetOpen(false);
      setEntry(null);
      setReset(false);
      setCategory("");
      setQuery("");
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function go(to: Page, cat = "") {
    if (to !== page) {
      const url = new URL(window.location.href);
      if (to === "Overview") url.searchParams.delete("view");
      else url.searchParams.set("view", viewId(to));
      window.history.pushState(null, "", url);
    }
    setCategory(cat);
    setQuery("");
    setPage(to);
    setDrawer(false);
    window.scrollTo(0, 0);
  }
  function add() {
    setDrawer(false);
    setEntry({
      id: "",
      category: category || categories[0],
      date: !inLedger || today.startsWith(month) ? today : month + "-01",
      amount: 0,
      account: account || primary || accounts[0] || "",
      note: "",
      reminder: page === "Reminders",
    });
  }
  async function createAccount(name: string) {
    const created = await api<Account>("accounts", { name });
    setSources((prev) => [...prev, created]);
    // Keep this successful write even if the following expense request fails.
    setLedger((prev) => ({
      ...prev,
      accounts: [...prev.accounts, created.name],
    }));
    return created;
  }

  async function save(item: Expense) {
    let saved: Expense;
    if (data) {
      const source =
        sources.find((a) => a.name === item.account) ??
        (await createAccount(item.account));
      saved = await postExpense(item, source);
    } else {
      saved = {
        ...item,
        id: item.id || crypto.getRandomValues(new Uint32Array(4)).join("-"),
      };
    }
    update({
      ...ledger,
      expenses: [saved, ...expenses.filter((e) => e.id !== saved.id)],
      categories: Array.from(new Set([...categories, saved.category])),
      accounts: Array.from(new Set([...accounts, saved.account])),
    });
    setEntry(null);
    setMonth(item.date.slice(0, 7));
    if (account !== item.account) setAccount("");
    setCategory("");
    setQuery("");
    if (
      (!inLedger && !(page === "Reminders" && item.reminder)) ||
      page === "Ask AI"
    )
      go("Activity");
    setToast(item.id ? "Expense updated" : "Expense added");
  }
  function menu(to: Page) {
    const icon = page === to ? selectedIcons[to] : nav[to];
    return (
      <button
        key={to}
        aria-current={page === to ? "page" : undefined}
        onClick={() => go(to)}
      >
        <Icon name={icon} size={24} />
        {to}
        {to === "Reminders" && reminders.length > 0 && (
          <span className="badge">{reminders.length}</span>
        )}
      </button>
    );
  }
  return (
    <div className={"workspace " + ledger.theme.toLowerCase()}>
      {drawer && (
        <button
          className="overlay"
          aria-label="Dismiss menu"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={drawer ? "shown" : ""}>
        <div className="brand">
          <span />
          ExpenseFlow
          <button
            className="mobile"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
          >
            <Icon name="close" />
          </button>
        </div>
        <button className="primary add" onClick={add}>
          <Icon name="plus" size={19} />
          Add expense
        </button>
        <nav>
          {pages.slice(0, 4).map(menu)}
          <h3>Manage</h3>
          {pages.slice(4, 7).map(menu)}
        </nav>
        <div className="sidebarBottom">
          {menu("Settings")}
          <button className="profile" onClick={() => go("Settings")}>
            <span className="avatar">
              {displayName.slice(0, 2).toUpperCase()}
            </span>
            <span>
              {displayName}
              <small>{data ? "Personal account" : "Local demo"}</small>
            </span>
            <Icon name="unfold-more-horizontal" size={16} />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="title">
            <button
              className="mobile"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" />
            </button>
            <h1>{page}</h1>
            <button
              className="primary mobile"
              onClick={add}
              aria-label="Add expense"
            >
              <Icon name="plus" size={19} />
            </button>
          </div>
          {inLedger && (
            <div className="filters">
              <label className="control">
                <Icon name="wallet-outline" size={17} />
                <select
                  aria-label="Filter account"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                >
                  <option value="">All accounts</option>
                  {accounts.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <Icon name="chevron-down" size={15} />
              </label>
              <MonthControl month={month} change={setMonth} today={today} />
            </div>
          )}
          {(page === "Accounts" || page === "Categories") && (
            <button className="primary" onClick={() => setManage("")}>
              <Icon name="plus" size={18} />
              Add {group === "accounts" ? "account" : "category"}
            </button>
          )}
        </header>
        {issue && (
          <p role="alert">
            Browser storage unavailable.{" "}
            {data
              ? "Preferences may be lost on reload."
              : "Demo changes may be lost on reload."}
          </p>
        )}
        {(page === "Overview" || page === "Analytics") && (
          <>
            {page === "Overview" ? (
              <Summary
                daily={daily}
                projected={daily * daysIn(month)}
                spent={spent}
                previous={total(byMonth(shiftMonth(month, -1)))}
                budget={budget}
                monthlyTotal={monthlyTotal}
                edit={() => setBudgetOpen(true)}
              />
            ) : (
              <>
                <div className="stats">
                  {[
                    ["Total spent", spent],
                    ["Daily average", daily],
                    ["Projected total", daily * daysIn(month)],
                  ].map(([label, value]) => (
                    <div key={label} className="panel">
                      <span>{label}</span>
                      <h2>{money(Number(value))}</h2>
                    </div>
                  ))}
                </div>
                <div className="sectionHead">
                  <button className="link" onClick={() => setBudgetOpen(true)}>
                    Monthly budget · {money(budget)}{" "}
                    <Icon name="arrow-top-right" size={16} />
                  </button>
                  <button
                    className="control"
                    onClick={() => exportCsv(current, month)}
                  >
                    <Icon name="tray-arrow-down" size={16} />
                    Export CSV
                  </button>
                </div>
              </>
            )}
            <div className="charts">
              <TrendChart
                key={month + account}
                items={current}
                month={month}
                today={today}
              />
              <CategoryChart
                items={current}
                open={(name) => go("Activity", name)}
                more={page === "Overview" ? () => go("Analytics") : undefined}
              />
            </div>
            {page === "Overview" ? (
              <ExpenseList
                title="Recent expenses"
                items={current}
                edit={setEntry}
                more={() => go("Activity")}
              />
            ) : (
              <section className="panel rows">
                <h2>Category breakdown</h2>
                {breakdown(current).map(({ name, amount }) => (
                  <button key={name} onClick={() => go("Activity", name)}>
                    <CategoryIcon name={name} />
                    {name}
                    <b>{money(amount)}</b>
                    <Icon name="chevron-right" size={16} />
                  </button>
                ))}
                {!current.length && (
                  <p className="empty">No expenses to break down</p>
                )}
              </section>
            )}
          </>
        )}
        {page === "Activity" && (
          <>
            <div className="tools">
              <label className="control search">
                <Icon name="magnify" size={18} />
                <input
                  placeholder="Search expenses"
                  aria-label="Search expenses"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label className="control">
                <Icon name="tune-variant" size={16} />
                <select
                  aria-label="Filter category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <Icon name="chevron-down" size={15} />
              </label>
              <button
                className="control"
                onClick={() => exportCsv(filtered, month)}
              >
                <Icon name="tray-arrow-down" size={16} />
                Export CSV
              </button>
            </div>
            <ExpenseList
              items={filtered}
              title={"Expenses · " + money(total(filtered))}
              edit={setEntry}
            />
          </>
        )}
        {page === "Reminders" && (
          <>
            <div className="sectionHead">
              <p>All expenses marked as reminders, across all months.</p>
              <button className="control" onClick={add}>
                <Icon name="plus" size={17} />
                Add reminder
              </button>
            </div>
            <ExpenseList
              items={reminders}
              title={"Reminders · " + money(total(reminders))}
              edit={setEntry}
            />
          </>
        )}
        {(page === "Accounts" || page === "Categories") && (
          <section className="panel rows">
            <h2>Manage {group}</h2>
            {data && (
              <p className="hint">
                {group === "accounts"
                  ? accounts.length
                    ? "The first account you add is primary. Accounts are read-only once created."
                    : "Add your first account to start tracking expenses."
                  : "Category choices are saved in this browser. Categories used on expenses are read-only."}
              </p>
            )}
            {ledger[group].map((name) => (
              <button
                key={name}
                disabled={!!data && group === "accounts"}
                onClick={() => setManage(name)}
              >
                {group === "accounts" ? (
                  <Icon
                    name={primary === name ? "star" : "bank-outline"}
                    size={20}
                  />
                ) : (
                  <Icon name="tag-outline" size={20} />
                )}
                <span>{name}</span>
                {group === "accounts" && primary === name && (
                  <small>Primary</small>
                )}
                {(!data || group !== "accounts") && (
                  <Icon name="chevron-right" size={17} />
                )}
              </button>
            ))}
          </section>
        )}
        {page === "Ask AI" && (
          <Advisor
            key={month + account + budget}
            live={!!data}
            month={month}
            account={account}
            items={current}
            budget={budget}
            monthlyTotal={monthlyTotal}
          />
        )}
        {page === "Settings" && (
          <section className="panel rows">
            <h2>{data ? displayName : "Local demo"}</h2>
            {data && <p className="hint">{data.profile.email}</p>}
            <div className="appearance">
              <Icon name="palette-outline" size={20} /> Appearance
              <div className="themeSwitch" role="group" aria-label="Appearance">
                {(["System", "Light", "Dark"] as const).map((mode) => (
                  <button
                    type="button"
                    key={mode}
                    aria-pressed={ledger.theme === mode}
                    onClick={() => update({ ...ledger, theme: mode })}
                  >
                    <Icon
                      name={
                        mode === "System"
                          ? "cellphone"
                          : mode === "Light"
                            ? "white-balance-sunny"
                            : "weather-night"
                      }
                      size={14}
                    />
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            {pages.slice(4, 7).map((to) => (
              <button key={to} onClick={() => go(to)}>
                <Icon name={nav[to]} size={20} />
                {to}
                <Icon name="chevron-right" size={17} />
              </button>
            ))}
            <button onClick={signOut} disabled={signingOut}>
              <Icon name="arrow-right" size={20} />
              {data ? "Sign out" : "Exit demo"}
            </button>
            {signOutError && <p role="alert">{signOutError}</p>}
            {data ? (
              <p className="hint">
                Budgets, category choices and appearance are saved in this
                browser. Reminder flags are saved with expenses.
              </p>
            ) : (
              <>
                <button className="delete" onClick={() => setReset(true)}>
                  <Icon name="delete-forever" size={20} />
                  Reset demo data
                  <Icon name="chevron-right" size={17} />
                </button>
                <p>
                  Local demo · Changes are stored only in this browser.
                  Reminders are displayed in the app.
                </p>
              </>
            )}
          </section>
        )}
      </main>
      {entry && (
        <ExpenseForm
          live={!!data}
          item={entry}
          ledger={ledger}
          save={save}
          close={() => setEntry(null)}
          remove={() => {
            update({
              ...ledger,
              expenses: expenses.filter((e) => e.id !== entry.id),
            });
            setEntry(null);
            setToast("Expense deleted");
          }}
        />
      )}
      {budgetOpen && (
        <Dialog title="Monthly budget" close={() => setBudgetOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({
                ...ledger,
                budgets: {
                  ...budgets,
                  [month]: Number(new FormData(e.currentTarget).get("amount")),
                },
              });
              setBudgetOpen(false);
              setToast("Budget updated");
            }}
          >
            <label>
              Budget across all accounts (INR){data && " · This browser only"}
              <input
                autoFocus
                required
                type="number"
                name="amount"
                min="1"
                step="0.01"
                max="999999999"
                defaultValue={budget}
              />
            </label>
            <button className="primary">Save budget</button>
          </form>
        </Dialog>
      )}
      {manage !== null && (
        <ManageForm
          live={!!data}
          group={group}
          ledger={ledger}
          name={manage}
          close={() => setManage(null)}
          change={async (next) => {
            if (data && group === "accounts") {
              await createAccount(next.accounts[next.accounts.length - 1]);
            } else update(next);
            setManage(null);
            setAccount("");
            setToast("Changes saved");
          }}
        />
      )}
      {!data && reset && (
        <Dialog title="Reset demo data?" close={() => setReset(false)}>
          <p>
            This will replace all your local changes with the original sample
            data.
          </p>
          <div className="actions">
            <button onClick={() => setReset(false)}>Cancel</button>
            <button
              className="primary danger"
              onClick={() => {
                update(demoLedger(today));
                setAccount("");
                setMonth(today.slice(0, 7));
                setReset(false);
                go("Overview");
              }}
            >
              Reset
            </button>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
