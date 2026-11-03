# OTGWardrobe

Responsive wardrobe and outfit planning app built with Next.js, Better Auth, and MongoDB Atlas.

## Local setup

1. Copy `.env.example` to `.env.local` and add your Atlas connection URI and a random Better Auth secret (at least 32 characters). Optional Google OAuth credentials enable the Google button.
2. Confirm the Atlas database user has access to the cluster and your current IP is allowed in Atlas Network Access.
3. Install dependencies and start the app:

```sh
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Better Auth creates its MongoDB collections and indexes as needed; no SQL migrations are required.

## Authentication in this version

- Email and password sign-up and sign-in use Better Auth's MongoDB adapter.
- `/login` and `/signup` are separate, directly navigable pages; failed sign-in shows an inline message and keeps the entered email and password in place.
- Credentials are sent with POST requests, never placed in the page URL.
- Accounts, password hashes, and server sessions are stored in MongoDB; passwords are never sent to browser storage.
- The home app checks the signed-in server session and redirects logged-out visitors to `/login`.
- Google sign-in is wired to Better Auth and appears when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- The existing wardrobe and outfit records are still stored in browser storage, namespaced by the authenticated account. Moving those records and images to MongoDB/object storage is the next data integration step.

## Database

`MONGODB_URI` and `BETTER_AUTH_SECRET` are read from `.env.local`, which is excluded from Git. Never commit that file. The database name defaults to `otgwardrobe` and can be changed with `MONGODB_DB`.
