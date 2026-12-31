# University Management System

Alder University is a role-based academic portal for B7A7, student L2B7-0729. It connects registration, teaching, grade publication and student billing. The frontend and its isolated B7A6-derived API share this repository and deploy as separate projects.

[Portal](https://campus-0729.vercel.app) · [Demo sign-in](https://campus-0729.vercel.app/login) · [API](https://campus-api-0729.vercel.app) · [Health](https://campus-api-0729.vercel.app/api/v1/health) · [OpenAPI](https://campus-api-0729.vercel.app/openapi.json)

## How to explore

A student needs a single place to see which classes are open, what they owe and which grades are final. Instructors need a roster that matches enrollment, and registrars need to prevent conflicts and double payments. The portal uses the same academic records for all three workflows.

Choose a role on the sign-in page. Each button authenticates a shared sandbox account. Use test data only. Never enter personal academic, financial or identity information.

| Role | Workflow |
| --- | --- |
| Admin | Review headcounts and fee totals. Add departments and programs, assign a student, create courses and prerequisites, schedule terms and sections, issue fees and review audit events. |
| Instructor | View assigned sections, record attendance, create an exam, enter marks, publish complete results and inspect a section report. |
| Student | Register, enroll during an open window, inspect classes and attendance, read a transcript, pay a fee and check payment history. |

There are 32 pages excluding framework utilities. These comprise five public information pages, login and registration, ten admin pages, seven student pages, six instructor pages and two Stripe return pages. Public registration creates a student. A registrar must assign a program before enrollment. Account changes may require a fresh login.

## Design and architecture

- Next.js App Router, strict TypeScript and React. Public content, metadata, layouts and page wrappers are Server Components. Client components own interactive forms, dialogs, queries, navigation and feedback.
- Tailwind CSS, Radix Dialog, Lucide and locally bundled fonts provide consistent controls. The campus illustration uses Next Image. Tables become labeled cards on narrow screens. Skeletons, empty states, retry boundaries and Sonner notifications cover request states.
- TanStack Query caches responses and invalidates affected data after writes. Profile edits use an optimistic cache update with rollback. Context controls mobile navigation. Search, sorting, filters, page number and selected teaching section use URL parameters.
- React Hook Form and Zod validate inputs. The same-origin route handler forwards requests to Express and stores the access token and role in an encrypted HttpOnly cookie. Next proxy guards page routes. Express verifies JWTs, account status, role and resource ownership independently. Sessions expire after 15 minutes. Sign in again if the session expires. Logout revokes the account's sessions on all devices.
- Express routes call domain services in backend/src/modules. Prisma and PostgreSQL enforce identity, relational integrity and transactional changes. Redis is optional. Without Redis the API uses PostgreSQL counters for throttling. Google sign-in is outside this build.

## Academic model and business rules

[Prisma schema](backend/prisma/schema.prisma) · [Migration history](backend/prisma/migrations)

A department contains programs. Programs contain courses with an acyclic prerequisite graph. A semester and a course identify a teaching offering with one or more sections. Sections have an instructor, UTC weekly meeting, capacity and enrollment roster. Enrollment links each student to attendance and exam results. A fee belongs to a student and semester and can have several payment attempts.

1. Configure prerequisites before scheduling. Course archival preserves history. Enrollment checks the program, registration window, duplicates, available seats, prerequisites and timetable inside a serializable transaction.
2. Weekdays run from Monday (1) to Sunday (7). The schedule uses minutes after midnight UTC. Attendance must match the class day. Exams must fall inside the teaching period. A score cannot exceed the maximum.
3. Publication requires complete marks and locks further assessment changes. Grade thresholds at 90, 80, 70, 60 and 50 percent award 4, 3.5, 3, 2.5 and 2 points respectively. Lower scores earn zero. GPA weights published attempts by course credits.
4. Only the student who owes a fee can initiate Stripe Checkout. The API derives the USD amount from the fee in cents, checks Stripe metadata and settles a verified payment transactionally.

## Installation

Use Node.js 24, Bun, a dedicated PostgreSQL database and Stripe test credentials. Run the following once in a fresh checkout.

```powershell
Copy-Item .env.example .env.local -NoClobber
Copy-Item backend/.env.example backend/.env -NoClobber
```

Fill in both files before installation. Use unique random secrets, never real account passwords. If Bun is unavailable globally, substitute `npx --yes bun@1.5.0` for `bun` or use npm run for package scripts after installing with Bun.

| Location | Variables |
| --- | --- |
| Frontend | API_BASE is the versioned backend URL. SESSION_SECRET must contain at least 32 random characters. |
| Both during setup | Match ADMIN_EMAIL and the three role passwords across the backend seed and frontend server. Use unique passwords of at least 16 characters. The student and instructor addresses are defined in backend/prisma/seed.ts. |
| Backend | DATABASE_URL, JWT_SECRET (32+ characters), PORT, API_URL and FRONTEND_URL. Use no trailing slash. API_URL includes /api/v1. FRONTEND_URL is the portal origin. |
| Integrations | STRIPE_SECRET_KEY must be a test key. STRIPE_WEBHOOK_SECRET belongs to the receiving endpoint. CORS_ORIGIN and REDIS_URL are optional. |

In the first terminal run the API.

```powershell
Set-Location backend
bun install --frozen-lockfile
bun run generate
bun run migrate
bun run seed
bun run dev
```

The seed preserves existing passwords, creates two terms relative to the date of first execution, and assigns example sections and fees. Create new terms after the registration window closes. Never reset a shared database.

In the second terminal run the portal from the repository root.

```powershell
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:7077 and check http://localhost:7078/api/v1/health. For production builds run `bun run typecheck` and `bun run build` in each directory. Stop the dev processes before running `bun run start` in each directory. The backend uses TSUP CommonJS output. The frontend uses the standard Next.js build.

## API and testing

Import the [Postman collection](backend/postman/University.postman_collection.json) with the [local environment](backend/postman/Local.postman_environment.json) or [production environment](backend/postman/Production.postman_environment.json). Set email and password privately. Run Start a session and use real resource IDs from list responses. Regenerate the collection with `bun run docs` inside backend. The live OpenAPI document describes the 45 operations.

Run `node tests/portal.mjs` against both running local services. This integration suite creates persistent test records, archives its test course and publishes the seeded CS101 results on first execution. Use only a dedicated evaluation database. The explicit --live flag targets the deployed sandbox. Repeat runs skip locked publication tests. CS102 remains available for manual grading. Verify page layouts at desktop, tablet and phone widths. Exercise invalid inputs, protected URLs and all three demo sign-ins.

### Stripe test flow

From Student → Fees select an unpaid item and confirm checkout. In Stripe sandbox use 4242 4242 4242 4242 for success or 4000 0000 0000 0002 for a decline with any future expiry and test CVC. A declined card can be retried. The back arrow cancels the session and leaves the fee unpaid. Verify the return page, fee and payment history. If a session expires, sign back in and use Verify pending.

Configure the Stripe endpoint at API_URL/payments/webhook for checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and payment_intent.payment_failed. The server validates the raw body signature. For local webhooks use a test listener with its own signing secret. Browser returns use independent server verification.

## Deployment

Use two Vercel projects. Deploy backend/ with the Express preset and the root with the Next.js preset. Configure server variables in their respective projects. Use a direct Neon connection for migrations and initial seeding, then the pooled URL for runtime. Keep seed credentials off the backend deployment. Configure Stripe return URLs through FRONTEND_URL. Verify both public domains, login, protected views and Stripe returns after release. Environment files, generated builds, local databases and test screenshots must stay private.
