import { NextRequest, NextResponse } from "next/server";

const allowed = new Set([
  "POST auth/signup",
  "POST auth/login",
  "POST auth/logout",
  "POST auth/refresh",
  "POST auth/forgot-password",
  "POST auth/reset-password",
  "GET me",
  "PUT me/avatar",
  "GET accounts",
  "POST accounts",
  "GET categories",
  "POST categories",
  "GET budgets",
  "GET expenses",
  "POST expenses",
  "POST ai/chat",
]);

const id = "[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}";
const resourceRoutes = [
  new RegExp(`^(PATCH|DELETE) (accounts|expenses)/${id}$`),
  new RegExp(`^PUT accounts/${id}/primary$`),
  new RegExp(`^DELETE categories/${id}$`),
  /^PUT budgets\/\d{4}-(?:0[1-9]|1[0-2])$/,
];

const accessKey = "ef_access";
const refreshKey = "ef_refresh";
const sessionKey = "ef_session";
const cookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};
const headers = { "Cache-Control": "private, no-store" };

function failure(status: number, detail: string) {
  return NextResponse.json({ detail }, { status, headers });
}

function clearSession(response: NextResponse) {
  for (const name of [accessKey, refreshKey, sessionKey]) {
    response.cookies.set(name, "", { ...cookie, maxAge: 0 });
  }
  return response;
}

async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  const method = req.method;
  const route = method + " " + path;
  if (
    !allowed.has(route) &&
    !resourceRoutes.some((pattern) => pattern.test(route))
  )
    return failure(404, "Unknown endpoint.");
  // Require a same-origin script. Cross-origin HTML forms cannot set this header.
  if (
    req.headers.get("x-expenseflow") !== "web" ||
    (req.headers.has("sec-fetch-site") &&
      req.headers.get("sec-fetch-site") !== "same-origin")
  ) {
    return failure(403, "Invalid request origin.");
  }

  const access = req.cookies.get(accessKey)?.value;
  const refresh = req.cookies.get(refreshKey)?.value;
  const session = req.cookies.get(sessionKey)?.value;
  const rotating = path === "auth/refresh";
  const logout = path === "auth/logout";
  const protectedRoute = !path.startsWith("auth/");
  const expected = req.headers.get("x-session");
  if (protectedRoute && !access && !refresh) {
    const error = failure(401, "Please sign in.");
    error.headers.set("x-signed-out", "1");
    return error;
  }
  if (expected && expected !== session)
    return failure(409, "Session changed. Reload to continue.");
  if (protectedRoute && !access) return failure(401, "Please sign in.");
  if ((rotating || logout) && !refresh) {
    return clearSession(
      logout
        ? new NextResponse(null, { status: 204, headers })
        : failure(401, "Please sign in."),
    );
  }

  const base = (
    process.env.EXPENSEFLOW_API_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");
  const avatar = path === "me/avatar";
  const contentType = avatar
    ? req.headers.get("content-type") || ""
    : "application/json";
  if (
    avatar &&
    !["image/jpeg", "image/png", "image/webp"].includes(contentType)
  )
    return failure(415, "Choose a JPEG, PNG or WebP image.");
  try {
    const body =
      rotating || logout
        ? JSON.stringify({ refresh_token: refresh })
        : req.body;
    const upstream = await fetch(base + "/" + path, {
      method,
      body,
      ...(body instanceof ReadableStream && { duplex: "half" }),
      headers: {
        "Content-Type": contentType,
        ...(protectedRoute && { Authorization: "Bearer " + access }),
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(path === "ai/chat" ? 100000 : 20000),
    });
    if (logout && upstream.status === 401)
      return clearSession(new NextResponse(null, { status: 204, headers }));
    if (!upstream.ok) {
      const data = await upstream.json().catch(() => null);
      // Validation errors may include the submitted password or reset token.
      const detail =
        typeof data?.detail === "string"
          ? data.detail
          : data?.detail?.[0]?.msg ||
            "ExpenseFlow could not complete this request.";
      const error = failure(upstream.status, detail);
      return rotating && upstream.status === 401 ? clearSession(error) : error;
    }
    if (upstream.status === 204) {
      const response = new NextResponse(null, { status: 204, headers });
      return logout || path === "auth/reset-password"
        ? clearSession(response)
        : response;
    }
    const data = await upstream.json();
    if (rotating || path === "auth/login") {
      if (!data.access_token || !data.refresh_token)
        return failure(502, "Invalid login response.");
      const response = new NextResponse(null, { status: 204, headers });
      const persistent = { ...cookie, maxAge: 30 * 86400 };
      response.cookies.set(accessKey, data.access_token, {
        ...cookie,
        maxAge: 900,
      });
      response.cookies.set(refreshKey, data.refresh_token, persistent);
      if (!rotating)
        response.cookies.set(sessionKey, crypto.randomUUID(), persistent);
      return response;
    }
    const response = NextResponse.json(data, {
      status: upstream.status,
      headers,
    });
    if (path === "me" && session) response.headers.set("x-session", session);
    return response;
  } catch {
    return failure(502, "Cannot reach the ExpenseFlow API. Try again later.");
  }
}

export {
  handle as GET,
  handle as POST,
  handle as PATCH,
  handle as PUT,
  handle as DELETE,
};
