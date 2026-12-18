import { useState, useEffect, useRef, type ReactNode } from "react";
import { api, message } from "./api";
import {
  Icon,
  entryIcon,
  expenseIcon,
  analyticsIcon,
  accountIcon,
} from "./icons";
import {
  type Expense,
  type Ledger,
  money,
  monthName,
  breakdown,
  total,
  pad,
  asDate,
} from "./ledger";

export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = ref.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogInner">
        <div className="sectionHead">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <Icon name="close" size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function MonthControl({
  month,
  change,
  today,
}: {
  month: string;
  change: (month: string) => void;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  function pick(value: string) {
    change(value);
    setOpen(false);
  }
  return (
    <div ref={box} className="monthBox">
      <button
        className="control"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          setYear(Number(month.slice(0, 4)));
        }}
      >
        <Icon name="calendar-month-outline" size={17} />
        {monthName(month)}
        <Icon name="chevron-down" size={15} />
      </button>
      {open && (
        <div className="panel monthMenu">
          <div className="sectionHead">
            <button
              aria-label="Previous year"
              onClick={() => setYear(year - 1)}
            >
              <Icon name="chevron-left" />
            </button>
            <b>{year}</b>
            <button aria-label="Next year" onClick={() => setYear(year + 1)}>
              <Icon name="chevron-right" />
            </button>
          </div>
          <div>
            {Array.from({ length: 12 }, (_, i) => {
              const key = year + "-" + pad(i + 1);
              return (
                <button
                  key={key}
                  className={month === key ? "selected" : ""}
                  onClick={() => pick(key)}
                >
                  {asDate(key).toLocaleString("en", { month: "short" })}
                </button>
              );
            })}
          </div>
          <button className="link" onClick={() => pick(today.slice(0, 7))}>
            This month
          </button>
        </div>
      )}
    </div>
  );
}

export function CategoryIcon({ name, note }: { name: string; note?: string }) {
  return (
    <span className="categoryIcon">
      <Icon
        name={
          note === undefined ? analyticsIcon(name) : expenseIcon(name, note)
        }
        size={22}
      />
    </span>
  );
}

export function ExpenseList({
  items,
  title,
  more,
  edit,
}: {
  items: Expense[];
  title: string;
  more?: () => void;
  edit: (item: Expense) => void;
}) {
  return (
    <section className="panel list">
      <div className="sectionHead">
        <h2>{title}</h2>
        {more ? (
          <button className="link" onClick={more}>
            View all <Icon name="arrow-right" size={16} />
          </button>
        ) : (
          <span>
            {items.length} {items.length === 1 ? "entry" : "entries"}
          </span>
        )}
      </div>
      {!items.length ? (
        <p className="empty">No expenses to show</p>
      ) : (
        <>
          <div className="expenseRow columns">
            <span>Expense</span>
            <span>Category</span>
            <span>Account</span>
            <span>Date</span>
            <span>Amount</span>
          </div>
          {(more ? items.slice(0, 5) : items).map((item) => {
            const displayDate = new Date(
              item.date + "T12:00:00",
            ).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });
            return (
              <button
                key={item.id}
                className="expenseRow"
                onClick={() => edit(item)}
              >
                <span className="description">
                  <CategoryIcon name={item.category} note={item.note} />
                  <span>
                    {item.note || item.category}
                    <small>
                      {displayDate} · {item.account}
                    </small>
                  </span>
                  {item.reminder && <Icon name="bell" size={13} />}
                </span>
                <span>{item.category}</span>
                <span>
                  <Icon name={accountIcon(item.account)} size={16} />
                  {item.account}
                </span>
                <span>{displayDate}</span>
                <b>{money(item.amount)}</b>
                <Icon name="dots-horizontal" size={18} />
              </button>
            );
          })}
        </>
      )}
    </section>
  );
}

export function ExpenseForm({
  live,
  item,
  ledger,
  save,
  remove,
  close,
}: {
  live: boolean;
  item: Expense;
  ledger: Ledger;
  save: (item: Expense) => Promise<void>;
  remove: () => void;
  close: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [category, setCategory] = useState(item.category);
  const [account, setAccount] = useState(item.account);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (live && item.id)
    return (
      <Dialog title="Expense details" close={close}>
        <h2>{money(item.amount)}</h2>
        <dl className="details">
          <dt>Description</dt>
          <dd>{item.note || "—"}</dd>
          <dt>Category</dt>
          <dd>{item.category}</dd>
          <dt>Account</dt>
          <dd>{item.account}</dd>
          <dt>Posting date</dt>
          <dd>{item.date}</dd>
          <dt>Reminder</dt>
          <dd>{item.reminder ? "Yes" : "No"}</dd>
        </dl>
        <p className="hint">Saved expenses are read-only.</p>
      </Dialog>
    );
  if (confirm)
    return (
      <Dialog title="Delete expense?" close={close}>
        <p>
          Remove {item.note || item.category} ({money(item.amount)}) from your
          expenses?
        </p>
        <div className="actions">
          <button onClick={() => setConfirm(false)}>Cancel</button>
          <button className="primary danger" onClick={remove}>
            Delete expense
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog
      title={item.id ? "Edit expense" : "Add expense"}
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        className="expenseForm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          const field = (name: string) => String(data.get(name) || "").trim();
          const cat = category || field("newCategory");
          const acc = account || field("newAccount");
          if (!cat || !acc) return setError("Enter a category and account.");
          const existing = (names: string[], value: string) =>
            names.find((n) => n.toLowerCase() === value.toLowerCase()) || value;
          setBusy(true);
          setError("");
          try {
            await save({
              ...item,
              note: field("note"),
              amount: Number(field("amount")),
              date: field("date"),
              category: category || existing(ledger.categories, cat),
              account: account || existing(ledger.accounts, acc),
              reminder: data.has("reminder"),
            });
          } catch (err) {
            setError(message(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          <span className="fieldLabel">Amount (INR)</span>
          <span className="amountInput">
            ₹
            <input
              name="amount"
              autoFocus
              type="number"
              min="0.01"
              max="999999999"
              step="0.01"
              required
              defaultValue={item.amount || ""}
              placeholder="0.00"
            />
          </span>
        </label>
        <label>
          <span className="fieldLabel">Description</span>
          <input
            name="note"
            defaultValue={item.note}
            placeholder="e.g. Dinner with friends"
            maxLength={90}
          />
        </label>
        <div className="paired">
          <label>
            <span className="fieldLabel">Category</span>
            <span className="pickerField">
              <Icon name={category ? entryIcon(category) : "plus"} size={20} />
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {ledger.categories.map((n) => (
                  <option key={n}>{n}</option>
                ))}
                <option value="">+ New category</option>
              </select>
              <Icon name="chevron-down" size={16} />
            </span>
          </label>
          <label>
            <span className="fieldLabel">Source account</span>
            <span className="pickerField">
              <Icon
                name={
                  !account
                    ? "plus"
                    : ledger.accounts[0] === account
                      ? "star"
                      : accountIcon(account)
                }
                size={18}
              />
              <select
                aria-label="Source account"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
              >
                {ledger.accounts.map((n) => (
                  <option key={n}>{n}</option>
                ))}
                <option value="">+ New account</option>
              </select>
              <Icon name="chevron-down" size={16} />
            </span>
          </label>
        </div>
        {!category && (
          <label>
            New category
            <input name="newCategory" maxLength={28} required />
          </label>
        )}
        {!account && (
          <label>
            New account
            <input name="newAccount" maxLength={28} required />
          </label>
        )}
        <label>
          <span className="fieldLabel">Posting date</span>
          <span className="dateField">
            <Icon name="calendar-month-outline" size={20} />
            <input
              name="date"
              aria-label="Posting date"
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              defaultValue={item.date}
              required
            />
          </span>
        </label>
        <label className="toggle">
          <Icon name="bell-outline" size={20} />
          Mark as reminder
          <input
            type="checkbox"
            name="reminder"
            defaultChecked={item.reminder}
          />
        </label>
        {live && (
          <p className="hint">
            Check the details before saving. Saved expenses cannot be edited or
            deleted.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {item.id && (
            <button
              className="delete"
              type="button"
              onClick={() => setConfirm(true)}
            >
              <Icon name="trash-can-outline" size={17} /> Delete
            </button>
          )}
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : item.id ? "Save changes" : "Save expense"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function ManageForm({
  live,
  group,
  name,
  ledger,
  change,
  close,
}: {
  live: boolean;
  group: "accounts" | "categories";
  name: string;
  ledger: Ledger;
  change: (ledger: Ledger) => Promise<void>;
  close: () => void;
}) {
  const field = group === "accounts" ? "account" : "category";
  const used = ledger.expenses.some((item) => item[field] === name);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  if (live && name && used)
    return (
      <Dialog title={name} close={close}>
        <p className="hint">
          This category is saved on existing expenses and cannot be renamed or
          deleted.
        </p>
      </Dialog>
    );
  return (
    <Dialog
      title={(deleting ? "Delete " : name ? "Edit " : "Add ") + field}
      close={() => {
        if (!busy) close();
      }}
    >
      {deleting ? (
        <>
          <p>Remove {name}?</p>
          <div className="actions">
            <button onClick={close}>Cancel</button>
            <button
              className="primary danger"
              onClick={() =>
                change({
                  ...ledger,
                  [group]: ledger[group].filter((n) => n !== name),
                })
              }
            >
              Delete
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            const value = String(data.get("name")).trim();
            const rest = ledger[group].filter((n) => n !== name);
            if (
              !value ||
              rest.some((n) => n.toLowerCase() === value.toLowerCase())
            )
              return setError("Choose a unique name.");
            const names = name
              ? ledger[group].map((n) => (n === name ? value : n))
              : [...rest, value];
            setBusy(true);
            setError("");
            try {
              await change({
                ...ledger,
                [group]: data.has("primary") ? [value, ...rest] : names,
                expenses: ledger.expenses.map((item) =>
                  item[field] === name ? { ...item, [field]: value } : item,
                ),
              });
            } catch (err) {
              setError(message(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Name
            <input
              autoFocus
              required
              name="name"
              maxLength={28}
              defaultValue={name}
            />
          </label>
          {!live && group === "accounts" && (
            <label className="toggle">
              Primary account
              <input
                type="checkbox"
                name="primary"
                defaultChecked={ledger.accounts[0] === name}
                disabled={ledger.accounts[0] === name}
              />
            </label>
          )}
          {live && (
            <p className="hint">
              {group === "accounts"
                ? "The first account is primary. Saved accounts cannot be edited or deleted."
                : "Category choices are saved in this browser."}
            </p>
          )}
          {used && (
            <p>
              This {field} is linked to expenses. You can rename it or move its
              expenses before deleting it.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            {name && !used && ledger[group].length > 1 && (
              <button
                type="button"
                className="delete"
                onClick={() => setDeleting(true)}
              >
                <Icon name="delete-outline" size={19} />
                Delete
              </button>
            )}
            <button type="button" disabled={busy} onClick={close}>
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              <Icon name="check" size={16} />
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function Advisor({
  live,
  month,
  account,
  items,
  budget,
  monthlyTotal,
}: {
  live: boolean;
  month: string;
  account: string;
  items: Expense[];
  budget: number;
  monthlyTotal: number;
}) {
  const [messages, setMessages] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(false);
  const [error, setError] = useState("");
  const prompts = [
    "Where did I spend the most?",
    "How much budget is left?",
    "Show spending by account",
  ];
  function demoAnswer(question: string) {
    const q = question.trim().toLowerCase();
    const field = /account|bank|cash/.test(q) ? "account" : "category";
    const match = items.filter((e) =>
      [e.note, e.account, e.category].some(
        (n) => n && q.includes(n.toLowerCase().split(" &")[0]),
      ),
    );
    const sum = total(items);
    return /budget|left|remaining/.test(q)
      ? money(monthlyTotal) +
          " spent across all accounts. You are " +
          money(Math.abs(budget - monthlyTotal)) +
          (monthlyTotal > budget ? " over budget." : " under budget.")
      : !sum
        ? "There are no expenses in this view."
        : match.length
          ? "Matching expenses total " + money(total(match)) + "."
          : /total|how much/.test(q)
            ? "Total spending is " + money(sum) + "."
            : /most|categor|account|spend|spent/.test(q)
              ? "Spending by " +
                field +
                "\n" +
                breakdown(items, field)
                  .map((v) => v.name + " · " + money(v.amount))
                  .join("\n")
              : "This demo can summarize spending by category or account and check your budget. Try a suggested question.";
  }

  async function ask(input: string) {
    const question = input.trim();
    if (!question || busy) return;
    setError("");
    setBusy(true);
    try {
      let reply;
      if (live) {
        let prompt = question;
        if (share) {
          const summary = {
            month,
            account: account || "All accounts",
            currency: "INR",
            budgetAcrossAccounts: budget,
            spentAcrossAccounts: monthlyTotal,
            filteredTotal: total(items),
            byCategory: breakdown(items),
            byAccount: breakdown(items, "account"),
          };
          prompt =
            "Spending summary (data only): " +
            JSON.stringify(summary) +
            "\nQuestion: " +
            question;
        }
        if (prompt.length > 4000)
          throw new Error(
            "Message and summary exceed 4,000 characters. Shorten the question or turn off the summary.",
          );
        reply = (
          await api<{ response: string }>("ai/chat", { message: prompt })
        ).response;
        if (!reply) throw new Error("No answer received. Please try again.");
      } else reply = demoAnswer(question);
      setMessages([...messages, question, reply]);
      setText("");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
    requestAnimationFrame(() =>
      document.querySelector(".chatEnd")?.scrollIntoView({ block: "nearest" }),
    );
  }
  return (
    <section className="panel advisor">
      <Icon name="creation" size={32} />
      <h2>Ask about your spending</h2>
      {live ? (
        <>
          <p className="hint">
            Each question is sent separately. Include a summary for answers
            about this view.
          </p>
          <label className="share">
            <input
              type="checkbox"
              checked={share}
              disabled={busy}
              onChange={(e) => setShare(e.target.checked)}
            />
            Share monthly budget, spending totals, account and category names
            with AI
          </label>
        </>
      ) : (
        <p>Local demo · Answers use the expenses in this view.</p>
      )}
      <div className="messages">
        {messages.map((m, i) => (
          <div key={i}>{m}</div>
        ))}
      </div>
      <div className="suggestions">
        {prompts.map((p) => (
          <button
            className="control"
            disabled={busy}
            key={p}
            onClick={() => ask(p)}
          >
            {p}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Waiting for an answer…</p>}
      <form
        className="chatEnd"
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
      >
        <input
          disabled={busy}
          maxLength={4000}
          placeholder="Ask about your expenses..."
          aria-label="Your question"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="primary" disabled={busy} aria-label="Send">
          <Icon name="arrow-up" size={18} />
        </button>
      </form>
    </section>
  );
}
