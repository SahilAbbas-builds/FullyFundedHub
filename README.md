# FullyFundedHub

[Student planner architecture and testing](docs/planner.md) · [Scholarship evidence review](docs/publication-review.md)

[Live website](https://fullyfundedhub.com) · [Browse opportunities](https://fullyfundedhub.com/opportunities) · [Operations guide](docs/operations.md)

FullyFundedHub helps students find scholarships and internships, check deadlines and reach official application pages. The public catalog works without an account. Signed-in students can keep a shortlist in their dashboard.

<img width="942" alt="FullyFundedHub website preview" src="https://github.com/user-attachments/assets/ebb45198-5ec1-4581-8716-30b9bc72a4c4" />

## Product highlights

- **Discovery** — Search by keyword, country, field, degree or funding. Copy a filtered URL to share a shortlist.
- **Planning** — Filter by deadline, export an all-day calendar event and see the application provider’s domain before leaving the site.
- **Publishing** — Editors review opportunities and blog posts. Public queries select published records and keep expired listings separate.
- **Reliability** — Failed requests offer a retry. A read-only check compares the public catalog with an individual scholarship detail request.

## Review evidence

[Verification record](docs/verification.md) · [Provider and deadline checks](docs/application-review.md) · [Access review](docs/access-review.md) · [Release plan](docs/release-plan.md)

## Architecture

| Area | Implementation |
| --- | --- |
| Interface | React, React Router, Tailwind CSS and Framer Motion |
| Data | Supabase, PostgreSQL, TanStack Query |
| Build | Vite, route-level code splitting and a generated sitemap |
| Verification | Node test runner, production bundle check and an optional live catalog check |

## Local development

Use Node.js 24 and npm.

```sh
git clone https://github.com/SahilAbbas-builds/FullyFundedHub.git
cd FullyFundedHub
npm ci
npm test
```

To run the app, create an ignored `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for an authorized project. Vite exposes these values to browsers. Never use a database password, secret key or service role here.

```sh
npm run dev
```

## Project map

| Path | Responsibility |
| --- | --- |
| [src/pages](src/pages) | Student, editorial and account screens |
| [src/hooks/useCatalog.js](src/hooks/useCatalog.js) | Published catalog, related listings and detail queries |
| [src/lib](src/lib) | Matching, calendar export, auth and date handling |
| [scripts](scripts) | Read-only diagnostics and sitemap generation |
| [tests](tests) | Regression tests that run without database access |

This is the development repository. Its review branches are independent of the original production deployment. A pull request does not authorize a release.
