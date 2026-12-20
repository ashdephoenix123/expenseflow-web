import type { Expense } from "./ledger";

export type Profile = {
  id: string;
  name: string | null;
  email: string;
  avatar_url: string | null;
};
export type Account = { id: string; name: string; is_primary: boolean };
export type Category = { id: string; name: string; is_default: boolean };
export type Budget = { month_key: string; amount: number };
type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type ExpenseRow = {
  id: string;
  account_id: string | null;
  amount: number;
  category: string;
  spent_on: string;
  note: string | null;
  is_reminder: boolean;
};

export function expenseFromRow(row: ExpenseRow, accounts: Account[]): Expense {
  return {
    id: row.id,
    amount: Number(row.amount),
    category: row.category,
    account: accounts.find((a) => a.id === row.account_id)?.name ?? "",
    note: row.note ?? "",
    date: row.spent_on,
    reminder: row.is_reminder,
  };
}

export function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

let session = "";
function request(
  path: string,
  body?: object,
  method: Method = body ? "POST" : "GET",
) {
  const image = body instanceof Blob;
  return fetch("/api/" + path, {
    method,
    headers: {
      "x-expenseflow": "web",
      ...(session &&
        (!path.startsWith("auth/") ||
          path === "auth/refresh" ||
          path === "auth/logout") && { "x-session": session }),
      ...(body && { "Content-Type": image ? body.type : "application/json" }),
    },
    body: image ? body : JSON.stringify(body),
    cache: "no-store",
  });
}

// FastAPI invalidates the whole session on refresh token reuse. After obtaining
// the lock, check whether another tab has already refreshed the cookies.
let renewal: Promise<Response> | undefined;
function refresh() {
  async function renew() {
    const check = await request("me");
    return check.status === 401 ? request("auth/refresh", {}) : check;
  }
  async function locked(): Promise<Response> {
    if (navigator.locks)
      return await navigator.locks.request("expenseflow-refresh", renew);
    return renew();
  }
  renewal ??= locked().finally(() => {
    renewal = undefined;
  });
  return renewal;
}

export class SignedOut extends Error {}

export async function api<T>(
  path: string,
  body?: object,
  method?: Method,
): Promise<T> {
  let response = await request(path, body, method);
  if (response.status === 401 && !path.startsWith("auth/")) {
    if (!response.headers.has("x-signed-out")) {
      const renewed = await refresh();
      response = renewed.ok
        ? await request(path, body, method)
        : renewed.clone();
    }
    if (response.status === 401) {
      session = "";
      window.dispatchEvent(new Event("expenseflow-expired"));
      throw new SignedOut("Please sign in again.");
    }
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail || "Request failed. Please try again.");
  }
  if (path === "me") session = response.headers.get("x-session") ?? "";
  if (
    path === "auth/logout" ||
    path === "auth/login" ||
    path === "auth/reset-password"
  )
    session = "";
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function loadData() {
  const profile = await api<Profile>("me");
  const [accounts, rows, categories, budgets] = await Promise.all([
    api<Account[]>("accounts"),
    api<ExpenseRow[]>("expenses"),
    api<Category[]>("categories"),
    api<Budget[]>("budgets"),
  ]);
  return {
    profile,
    accounts,
    categories,
    budgets: Object.fromEntries<number>(
      budgets.map((b) => [b.month_key, b.amount]),
    ),
    expenses: rows.map((row) => expenseFromRow(row, accounts)),
  };
}

export type LiveData = Awaited<ReturnType<typeof loadData>>;

export async function saveExpense(item: Expense, account?: Account) {
  const path = item.id ? "expenses/" + item.id : "expenses";
  const row = await api<ExpenseRow>(
    path,
    {
      account_id: account?.id,
      amount: item.amount.toFixed(2),
      category: item.category,
      spent_on: item.date,
      note: item.note || null,
      is_reminder: item.reminder,
    },
    item.id ? "PATCH" : "POST",
  );
  return expenseFromRow(row, account ? [account] : []);
}
