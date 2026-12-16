# Public deployment

Status: production API `https://insula-api.insula-worker.workers.dev` and the
frontend `https://yzarra.github.io/insula/` are deployed. An isolated test API
is also deployed. Authentication is a prototype, not a production-ready security
design.

## Free plans and caveats

- Cloudflare Workers Free includes 100,000 requests per day and 10 ms CPU per
  request. The browser derives a verifier using PBKDF2-HMAC-SHA256 with 310,000
  iterations and a random 16-byte account salt. The Worker stores an HMAC of
  the verifier under `SERVER_PEPPER`. Three deployed samples used 9, 15, and
  3 ms CPU for signup and 3, 12, and 2 ms for login. After key caching,
  production checks recorded 11 and 6 ms for signup and 2 ms for login. Some
  exceeded the Free limit even though all succeeded. These samples do not
  establish sustained Free-tier compatibility. Limits and pricing can change.
- The verifier is a reusable password-equivalent, so TLS, frontend integrity,
  and safe handling are essential. A stolen verifier can be replayed. The
  pepper must be backed up securely; losing or rotating it invalidates every
  account's verifier. The browser work factor is below OWASP's current 600,000
  PBKDF2-HMAC-SHA256 iteration recommendation. Dummy salts do not guarantee
  enumeration resistance: for example, a known username and email for one
  account return the same salt. New identifiers are limited to ASCII.
- Turso's published Free plan is $0/month, no credit card required, with 5 GB
  storage, 500 million monthly rows read and 10 million monthly rows written.
  Keep overages disabled and verify current limits and signup terms in your
  dashboard. Limits and offerings can change; quota exhaustion can interrupt
  service. Maintain independent backups.
- GitHub Free supports Pages for public repositories. Pages has a 1 GB site
  limit and a soft 100 GB/month bandwidth limit. GitHub says Pages sites
  shouldn't be used for sensitive transactions such as sending passwords. Here
  the browser submits directly to the Worker over HTTPS, not to GitHub; review
  GitHub's guidance and terms for your intended use. The Pages origin still
  serves the login JavaScript and therefore must be trusted and protected.
- The API uses an approximate per-IP Cloudflare rate limit for salt lookup,
  login and signup.
  It is per location, can be exceeded, and can affect users sharing an IP. A
  test produced 429 responses, but additional abuse protection and verification
  are needed before public launch. Permissive CORS is not an authentication or
  abuse-control mechanism. Secure your accounts with two-factor authentication.

Sources: [Cloudflare pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/),
[Turso pricing](https://turso.tech/pricing),
[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## 1. Create Turso database

Sign up for the ongoing Free plan at [Turso](https://turso.tech/pricing).
Install the CLI on macOS and authenticate in the browser:

```sh
brew install tursodatabase/tap/turso
turso auth login
```

The deployed test database is `insula-hash-test`. To create a separate test
database from the repository root, choose an unused name and initialize it:

```sh
turso db create insula-new-test
turso db shell insula-new-test < worker/schema.sql
```

Production already uses the `insula` database. For a new production environment,
choose a separate unused name and initialize it:

```sh
turso db create insula-new-production
turso db shell insula-new-production < worker/schema.sql
```

The public database starts empty: local accounts, characters, and saves are not
copied. The existing local database remains untouched. Players will create new
accounts on the public site.

## 2. Configure and test Cloudflare

Create a Cloudflare account and select Workers Free, not Workers Paid. Check
current signup requirements before accepting any billing terms. Choose a free
`workers.dev` subdomain in Workers & Pages. In a terminal:

```sh
cd worker
npm ci
npm test
npm run build
npx wrangler login
```

For a first isolated test deployment, create `worker/.dev.vars` locally in your
editor with `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET`, and
`SERVER_PEPPER`. Use the test database, independent random JWT and pepper
secrets, and a database-scoped read/write token.
Find the database URL with `turso db show insula-hash-test --url`; generate a token
with `turso db tokens create insula-hash-test`. Treat both as secrets. Enter them
directly in the ignored local file, not in chat or source control. For local
Worker development use `npx wrangler dev`; it connects to the configured Turso
database, so use only a test database.

To deploy that isolated test Worker with secrets together, after reviewing the
free plan and the public endpoint implications:

```sh
npx wrangler deploy --name insula-api-test --secrets-file .dev.vars
```

This command deploys a public test Worker. Without `--name insula-api-test`,
the configuration targets the production Worker. The configuration's rate-limit
namespace is currently the production namespace; use a different namespace for
the test Worker to keep their counters separate. The four values become Cloudflare
Worker secrets; they are not frontend settings. Alternatively use the
Cloudflare dashboard's Worker > Settings > Variables and Secrets, choosing
**Secret** for each. `wrangler secret put` also deploys a new Worker version;
never paste a secret into a command argument or into chat. Rotate a leaked token.

Test signup, wrong-password rejection, login, creating and updating saves,
character, outfit and profile data, logout, login again, and account isolation.
Check Cloudflare invocation CPU/error metrics under repeated login and signup.
Do not claim Free-tier compatibility from `wrangler dev` or the dry run alone.
After the checks pass, use the production database URL and token as Worker
secrets, and use a strong production JWT secret. Production accounts and browser
sessions are separate from local development.

The deployed production credentials are also stored in the ignored,
owner-readable `worker/.dev.vars.production` file. Back it up securely without
sharing or committing it. Losing `SERVER_PEPPER` invalidates existing accounts.

## 3. GitHub Pages

The manual workflow publishes only `client/` and generates a public API setting;
it never publishes the Worker directory or secrets. In the `yzarra/insula`
repository, enable Settings > Pages > Build and deployment > **GitHub Actions**.
In Settings > Secrets and variables > Actions > Variables, add
`PUBLIC_API_ORIGIN` as your Worker's HTTPS origin, for example
`https://insula-api.your-subdomain.workers.dev` (no path). This URL is public,
not a secret. Do not put database credentials or JWT secrets there.

After committing and pushing your reviewed changes, run **Actions > Publish
Pages > Run workflow** manually. The workflow does not auto-deploy on push.
The expected entry point is `https://yzarra.github.io/insula/`. Verify HTTPS,
the actual API origin, and the complete sign-in and save flows in a browser.
For the ordinary local Express server, `client/js/config.js` stays blank and API
requests remain same-origin.

The production Worker passed signup, salt lookup, login, save operations and
cross-account isolation checks. The published frontend passed browser signup,
email login, save creation and restoration, and episode loading. The old test
database remains untouched. Existing local bcrypt-only accounts cannot log in
with the new flow.