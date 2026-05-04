# Next.js 16.2.4 Best Practices for This Frontend

This project currently uses `next@16.2.4`, `react@19.2.4`, the App Router, NextAuth, and Microsoft Graph. Treat this file as the project-specific update to the older `NEXTJS15_BEST_PRACTICES.md`.

## 1. Prefer Server Components and Protected Server Layouts

- Keep route `page.tsx` and `layout.tsx` files as Server Components by default.
- Put protected-route auth checks in the route-group layout, such as `src/app/(dashboard)/layout.tsx`.
- Use `redirect("/login")` for missing, expired, or refresh-failed sessions instead of rendering `null`.
- Pass serializable session data into client UI, such as `Sidebar user={session.user}`, instead of wrapping the entire app in `SessionProvider`.
- Add client providers only where a client subtree truly needs them.

## 2. Use `proxy.ts` for Request-Gate Logic

Next.js 16 renamed Middleware to Proxy. Keep `src/proxy.ts` for optimistic request-gate behavior such as redirecting unauthenticated users away from protected pages.

Use Proxy for lightweight checks only. Do not use it for slow data fetching, full authorization workflows, or expensive session hydration.

Reference: https://nextjs.org/docs/app/getting-started/proxy

## 3. Understand `cacheComponents`

`cacheComponents: true` is the Next.js 16 umbrella for the earlier PPR/use-cache/dynamic I/O direction. With it enabled:

- Runtime data is dynamic by default unless you explicitly cache it.
- Use `"use cache"` only for data that is safe to reuse across requests.
- Use `cacheLife` and `cacheTag` for cacheable, non-private data.
- Avoid old route segment exports like `experimental_ppr` and unnecessary `dynamic = "force-dynamic"` unless the current docs specifically require them.

Reference: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents

## 4. Keep User-Private Data Out of the Persistent Data Cache

Microsoft Graph calendar, meeting, transcript, and token-bound data should use `fetch(..., { cache: "no-store" })`.

Do not tag/revalidate user-private bearer-token responses unless you have a deliberate per-user cache strategy. Next's Data Cache can persist across requests, which is great for public or shared data but risky for private calendar data.

Reference: https://nextjs.org/docs/app/api-reference/functions/fetch

## 5. Validate Server Environment Variables Once

Centralize required server env validation in `src/lib/env.ts`.

- Use Zod to fail fast when required variables are missing.
- Avoid `process.env.X!` scattered across auth and server actions.
- Do not import server env modules into Client Components.

## 6. Keep Server Actions for Mutations and Explicit User Actions

Use Server Actions for transcript generation and other user-triggered mutations or expensive server workflows.

- Validate all inputs with Zod at the action boundary.
- Return typed success/error unions for predictable client handling.
- Keep secrets and OpenAI/Microsoft Graph calls server-side.
- Avoid using Server Actions as the primary read path for page data.

## 7. Route-Level Loading and Error Boundaries

Use colocated `loading.tsx` and `error.tsx` around slow route segments. For this app, calendar data depends on Microsoft Graph and should have a route-specific loading skeleton.

## 8. Component Organization

- Keep route-only UI under route private folders like `(dashboard)/_components`.
- Move pure logic, formatting, and date calculations into `src/lib/*`.
- Keep client components focused on browser state, user interaction, and rendering.
- Keep shared UI primitives in `src/components/ui`.

## 9. Practical Checklist for This Repo

- Protected dashboard layout redirects unauthenticated users.
- Sidebar receives user props instead of reading the full session client-side.
- Microsoft Graph fetches use `cache: "no-store"`.
- Server env values are validated in `src/lib/env.ts`.
- Calendar route has its own loading skeleton.
- Meeting time/date calculations live in `src/lib/meeting-time.ts`.
- Hardcoded placeholder stats are intentionally unchanged for now.
