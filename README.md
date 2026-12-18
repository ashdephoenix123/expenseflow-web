# ExpenseFlow web

The Next.js app uses the sibling FastAPI service. Run both servers in separate PowerShell windows from the web project directory.

```powershell
Set-Location ..\expenseflow-fastapi-backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

```powershell
npm ci
npm run dev
```

Open [ExpenseFlow](http://localhost:3000). Sign in or create an account. Add the first payment account from Accounts or directly in the expense form. FastAPI marks that account as primary.

The backend needs its own Python dependencies, environment variables and database migrations. Check [API health](http://127.0.0.1:8000/health) and [database connectivity](http://127.0.0.1:8000/health/db) if loading fails.

## Configuration

The browser calls the same-origin Next.js handler under `/api`. Its server-side `EXPENSEFLOW_API_URL` defaults to `http://127.0.0.1:8000`. For a different backend, set this variable in `.env.local` or the hosting environment and restart Next.js. Use the API base URL without an added `/api` suffix. For example, the backend Procfile listens on port 8080.

```dotenv
EXPENSEFLOW_API_URL=http://127.0.0.1:8080
```

Keep database and JWT secrets in FastAPI. The web handler keeps access and refresh tokens in HTTP-only cookies. Use HTTPS in production. If the backend issues mobile reset links, choose **Forgot password? → I have a reset link** and paste the link. To open the web form directly from email, set the backend's `PASSWORD_RESET_URL` to the HTTPS web root without a query or fragment. FastAPI appends `?token=...`. That setting also changes the destination for mobile users.

## API coverage

| FastAPI routes | Web behavior |
| --- | --- |
| POST `/auth/signup`, `/auth/login`, `/auth/logout` | Registration, sign-in, and sign-out under Settings |
| POST `/auth/refresh` | Automatic session renewal after an expired access token |
| POST `/auth/forgot-password`, `/auth/reset-password` | Request a reset email and set a new password |
| GET `/me` | Profile name and email in the sidebar and Settings |
| GET and POST `/accounts` | Account list, primary indicator, filters and account creation |
| GET and POST `/expenses` | Activity, expense details, creation, reminders, Overview and Analytics |
| POST `/ai/chat` | Each question is independent. The optional summary includes the month, budget, spending totals, account and category names. It excludes expense notes and individual entries. |
| DELETE `/me` | No web action for permanent user deletion |
| GET `/health`, `/health/db` | Operational checks without a web screen |

## Web features without matching endpoints

- Existing expenses and payment accounts are read-only. Editing or deleting expenses, changing a saved reminder flag, renaming or deleting accounts and changing the primary account require additional backend operations.
- Category names and reminder flags are stored with each expense. There is no separate category catalog, bulk rename, reminder scheduling or notification API. Categories used by saved expenses cannot be changed.
- Monthly budgets, unused category choices and appearance preferences are local to this browser and signed-in user.
- The app reads all expenses on sign-in and reload so it can show reminders across months. Search, filtering, comparisons, projections, charts and CSV export run locally. FastAPI also supports optional date, month and reminder filters on GET `/expenses`.
- **Explore local demo** opens the original browser-only ledger. Its edits, reset action and simulated chat stay separate from signed-in data. No demo records are uploaded.

## Checks

Run `npm run lint`, `npx tsc --noEmit` and `npm run build` from the web project.
