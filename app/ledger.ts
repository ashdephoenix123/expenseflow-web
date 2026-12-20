export type Expense = {
  id: string;
  amount: number;
  note: string;
  category: string;
  account: string;
  date: string;
  reminder: boolean;
};

export type Ledger = {
  expenses: Expense[];
  budgets: Record<string, number>;
  accounts: string[];
  categories: string[];
  theme: "Light" | "Dark" | "System";
};

export const pad = (value: number) => String(value).padStart(2, "0");
export const dateKey = (date: Date) =>
  [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
export const asDate = (month: string) => new Date(month + "-01T12:00:00");
export const monthName = (month: string) =>
  asDate(month).toLocaleString("en-US", { month: "long", year: "numeric" });
export const daysIn = (month: string) => {
  const d = asDate(month);
  d.setMonth(d.getMonth() + 1, 0);
  return d.getDate();
};
export function shiftMonth(month: string, offset: number) {
  const d = asDate(month);
  d.setMonth(d.getMonth() + offset);
  return dateKey(d).slice(0, 7);
}
export function monthlyBudget(budgets: Record<string, number>, month: string) {
  const months = Object.keys(budgets).sort();
  const saved = months.filter((key) => key <= month).pop() ?? months[0];
  return saved ? budgets[saved] : 20000;
}
export const money = (amount: number) =>
  "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const total = (items: { amount: number }[]) =>
  Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
export function breakdown(
  items: Expense[],
  field: "category" | "account" = "category",
) {
  return Array.from(new Set(items.map((item) => item[field])))
    .map((name) => ({
      name: name || "Unassigned",
      amount: total(items.filter((item) => item[field] === name)),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export const defaultCategories = [
  "Food & Dining",
  "Shopping",
  "Transport",
  "Groceries",
  "Bills & Utilities",
  "Entertainment",
  "Health",
  "Other",
];
const accounts = ["HDFC Bank", "Cash", "ICICI Bank"];
const samples: [string, number, number][] = [
  ["Dinner at Barbeque Nation", 0, 0],
  ["Amazon order", 1, 2],
  ["Fuel refill", 2, 0],
  ["BigBasket", 3, 0],
  ["Electricity bill", 4, 2],
  ["Weekend brunch", 0, 0],
  ["Myntra", 1, 2],
  ["DMart groceries", 3, 0],
  ["Train tickets", 2, 2],
  ["Dinner with friends", 0, 0],
  ["Uniqlo", 1, 2],
  ["Mobile recharge", 4, 0],
  ["Lunch at Social", 0, 0],
  ["Grocery run", 3, 1],
  ["Zara", 1, 0],
  ["Airport taxi", 2, 0],
  ["JioFiber bill", 4, 2],
  ["Pizza night", 0, 0],
];
const amounts = [
  550, 1420, 970, 1890, 1280, 760, 2120, 1540, 3270, 2010, 1560, 900, 1670,
  1180, 2750, 1780, 1190, 2230, 1450, 800, 1750, 1920, 940, 2280, 1590, 1260,
  2380, 1640, 1020, 1630, 1290,
];
export function demoLedger(today: string): Ledger {
  const expenses: Expense[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const month = shiftMonth(today.slice(0, 7), -offset);
    const end = offset === 0 ? Number(today.slice(-2)) : daysIn(month);
    function add(
      day: number,
      note: string,
      amount: number,
      category: number,
      account: number,
      reminder = false,
    ) {
      expenses.push({
        id: String(expenses.length),
        note,
        amount,
        category: defaultCategories[category],
        account: accounts[account],
        date: month + "-" + pad(day),
        reminder,
      });
    }
    add(end, "Lunch at Café Delhi Heights", 685, 0, 0);
    add(end, "Uber ride", 240, 2, 1);
    add(end, "Amazon shopping", 1299, 1, 2);
    add(Math.max(1, end - 1), "Weekly groceries", 842, 3, 0);
    add(Math.max(1, end - 1), "Airtel recharge", 349, 4, 2, offset === 0);
    if (end > 2) add(end - 2, "Dinner with friends", 1780, 0, 0);
    if (end > 3) add(end - 3, "Myntra order", 2750, 1, 2);
    for (let d = end - 4; d >= 1; d--) {
      const idx = (d - 1 + offset * 4) % samples.length;
      const [note, cat, acct] = samples[idx];
      const amount = amounts[(d - 1 + offset * 3) % amounts.length];
      add(
        d,
        note,
        amount,
        cat,
        acct,
        offset === 0 && note === "Electricity bill",
      );
    }
  }
  return {
    expenses,
    budgets: {},
    accounts,
    categories: defaultCategories,
    theme: "System",
  };
}

export function exportCsv(expenses: Expense[], month: string) {
  const quote = (s: string) =>
    '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  const csv = [
    "Date,Description,Category,Account,Amount (INR),Reminder",
    ...expenses.map((e) =>
      [
        e.date,
        quote(e.note),
        quote(e.category),
        quote(e.account || "Unassigned"),
        e.amount,
        e.reminder,
      ].join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "ExpenseFlow-" + month + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
