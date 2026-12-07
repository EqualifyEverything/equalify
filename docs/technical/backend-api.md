# Backend API Reference

The Equalify backend is a single AWS Lambda function that acts as a router, directing requests to appropriate handlers based on the URL path and authentication status.

## Entry Point

The main handler (`apps/backend/index.ts`) routes requests based on path prefixes:

| Path Prefix | Router | Authentication |
|-------------|--------|----------------|
| `/public` | `publicRouter` | None |
| `/auth` | `authRouter` | JWT required |
| `/internal` | `internalRouter` | Internal only |
| `/scheduled` | `scheduledRouter` | EventBridge |
| `/hasura` | `hasuraRouter` | Webhook secret |
| Cognito triggers | `cognitoRouter` | Cognito events |

## Route Organization

### Public Routes (`/public`)
Endpoints that don't require authentication:

| Endpoint | Description |
|----------|-------------|
| `createUser` | Sign up a new user |
| `authenticate` | Log in and issue tokens |
| `checkIfUserExists` | Check if an email is already registered |
| `scanWebhook` | Receives scan results from scanner Lambdas |
| `getAuditChart` | Get chart data for a shared/public audit |
| `getAuditTable` | Get paginated blocker table for a shared/public audit |
| `exportAuditTable` | Export blocker table for a shared/public audit |
| `getAuditSummary` | Get summary stats for a shared/public audit |
| `getAuditSummaryFast` | Get cached/fast summary stats for a shared/public audit |
| `getMostCommonUrls` | Paginated "URLs with most blockers" list for a shared/public audit |
| `getMostCommonBlockers` | Paginated "most common blockers" list for a shared/public audit |
| `getAuditRecommendations` | Blockers grouped by content hash, ranked by occurrences, for a shared/public audit |
| `getBlockerUrls` | Paginated list of every occurrence (URL) of one grouped blocker for a shared/public audit |
| `putMetrics` | Record frontend telemetry metrics |
| `getBlockerSummary` | Get AI-generated blocker summary |
| `flagBlockerSummary` | Flag an AI-generated blocker summary |
| `requestAccess` | Request access under SSO (admin review required) |

Note: the router matches on path only (`apps/backend/utils/router.ts`) — it does not check HTTP method, so the Method column below reflects convention, not enforcement.

### Auth Routes (`/auth`)
Endpoints requiring a valid JWT token:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `getAccount` | GET | Retrieve user account details |
| `updateUser` | POST | Update user profile |
| `saveAudit` | POST | Create a new audit |
| `updateAudit` | POST | Modify an existing audit |
| `deleteAudit` | POST | Delete an audit |
| `rescanAudit` | POST | Trigger a new scan for an audit |
| `getAudits` | GET | The Audits screen's list, one page at a time (quick scans excluded): `page`, `pageSize` (up to 100), `search` (in the audit name, from three characters), `createdBy` (`user` for the caller's own, otherwise everyone's), `tagIds` (comma-separated; audits with any of them), `sortBy` (`name`, `user`, `tags`, `interval`, `created_at`, `lastScan`, `status`, `urls`, `blockers`; default newest first) and `sortOrder`. Returns `audits` plus `pagination` (`page`, `pageSize`, `totalCount`, `totalPages`); a `page` past the end returns the last page |
| `getAuditDetails` | GET | Get audit configuration |
| `getAuditResults` | GET | Get scan results with blockers |
| `getAuditChart` | GET | Get chart data for blockers over time |
| `getAuditTable` | GET | Get paginated blocker table data |
| `getAuditProgress` | GET | Get current scan progress |
| `getAuditSummary` | GET | Get summary stats for an audit |
| `getAuditSummaryFast` | GET | Get cached/fast summary stats for an audit |
| `getMostCommonUrls` | GET | Paginated "URLs with most blockers" list (backs the Summary View card) |
| `getMostCommonBlockers` | GET | Paginated "most common blockers" list (backs the Summary View card) |
| `getAuditRecommendations` | GET | Recommendations view: one row per unique blocker (`content_hash_id`) in the latest scan, ranked by occurrences; web pages only (blockers on PDF URLs are left out and counted in `stats.pdfBlockersExcluded`); `status` (active / ignored / all), `repeat` (all / repeated / single), `page`, `pageSize`; each item carries `ignoredStatus` (the optional `ignored_blockers.status`, null when none) |
| `getBlockerUrls` | GET | Every occurrence of one grouped blocker in the latest scan, one row per occurrence; `content_hash_id`, `page`, `pageSize` (backs the "View all occurrences" drawer and its CSV copy) |
| `exportAuditTable` | GET | Export blocker table as CSV. Columns are only ever appended: `Ignore Status` is the label of the ignored blocker's status (empty when none), and the last, `Permanent ID`, stays the same for the same blocker across scans (a hash of URL, `content_hash_id` and rule ids; repeats on one page get `-2`, `-3`; see `utils/permanentBlockerId.ts`), whereas `ID` (`short_id`) is new in every scan |
| `exportAuditTablePdfSourceLinks` | GET | Export PDF source links for blockers |
| `getLogs` | GET | Get activity logs, one page at a time: `page`, `pageSize` (up to 100), `sortBy` (`created_at` default, `user`, `message`, `audit`) and `sortOrder` (`desc` default); logs with no user or audit sort last either way |
| `inviteUser` | POST | Invite a new user |
| `trackUser` | POST | Track user analytics events |
| `trackSession` | POST | Record an authenticated app load or login (optionally with SSO org fields from Microsoft Graph) for monthly KPIs |
| `saveQuickScan` | POST | Run and save a one-off quick scan |
| `getQuickScans` | GET | List quick scans |
| `fetchRemoteCsv` | POST | Fetch a remote CSV of URLs |
| `syncFromRemoteCsv` | POST | Sync audit URLs from a remote CSV |
| `crawlUrl` | POST | Crawl a URL to discover pages |
| `getBedrockModels` | GET | List available Bedrock models for AI features |
| `getSystemStats` | GET | Get system-wide usage stats plus a month-over-month KPI series (admin) |
| `getAccessRequests` | GET | List pending SSO access requests (admin) |
| `reviewAccessRequest` | POST | Approve or deny an SSO access request (admin) |

#### Scan history (`scanId`)

`getAuditTable` and `exportAuditTable` accept an optional `scanId`. Without it they read the live `blockers` table, i.e. the audit's latest scan. With it they return that past scan's blockers through `getHistoricalBlockers`, which unions `blockers` and `stale_blockers` for the scan (plain SQL, since the stale tables aren't in Hasura) and resolves ignore status against the audit's current `ignored_blockers`. Past scans are read-only: no detail pages and no ignore toggling. The frontend only offers scans created from June 2026 onward (see *Database Schema → stale_blockers*).

#### Platform statistics

`GET /public/getPublicStats` (no auth) and `GET /auth/getSystemStats` (admins) both read `utils/kpis.ts`, so the public hubs, the admin Statistics panel and the monthly reports always agree. The public endpoint returns totals only, cached for five minutes per container: `live` (current figures), `monthly` (one row per UTC month, last row partial), `snapshot` (the daily Title II figures, null until the first daily run) and `redSitesTotal`. Definitions: *Platform KPIs* (kpis.md).

### Scheduled Routes (`/scheduled`)
Endpoints triggered by AWS EventBridge:

- **`runEveryMinute`** - Processes scheduled audits and triggers scans; also closes out stuck scans (no webhook activity for `STUCK_SCAN_INACTIVITY_MINUTES`, default 60) - see *Scanning Services → Stuck Scans and Timeouts*
- **`runEveryDay`** - Daily maintenance: moves blockers (and their `blocker_messages`) from every scan that is no longer its audit's latest into `stale_blockers` / `stale_blocker_messages`, in batches under a soft deadline, so the live tables stay small - see *Database Schema → stale_blockers*. Then, with whatever time is left in the Lambda's budget, recomputes the daily KPI snapshot (Red adoption, conformance, remediation) - see *Platform KPIs*

### Hasura Routes (`/hasura`)
Webhook endpoints for Hasura event triggers (protected by webhook secret).

## Authentication Flow

### JWT Verification

```typescript
// For Cognito tokens
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.USER_POOL_ID,
  tokenUse: "id",
  clientId: process.env.WEB_CLIENT_ID
});
const claims = await verifier.verify(token);

// For SSO tokens
const rawClaims = await verifySsoToken(token);
const { normalizedClaims, hasuraClaims } = await ensureSsoUser(rawClaims);
```

### Token Structure

Tokens include Hasura claims for GraphQL authorization:
```json
{
  "sub": "user-uuid",
  "email": "user@example.com",
  "https://hasura.io/jwt/claims": {
    "x-hasura-allowed-roles": ["user"],
    "x-hasura-default-role": "user",
    "x-hasura-user-id": "user-uuid",
    "x-hasura-org-id": "org-uuid"
  }
}
```

Note: Hasura only defines `anonymous` and `user` roles — there is no `admin` Hasura role. Admin-only endpoints (e.g. `getSystemStats`, `reviewAccessRequest`) are enforced at the Lambda layer, not via Hasura permissions.

## Database Access

### Direct PostgreSQL
Using `serverless-postgres` for connection pooling:

```typescript
import { db } from '#src/utils';

await db.connect();
const result = await db.query({
  text: `SELECT * FROM "audits" WHERE "id" = $1`,
  values: [auditId],
});
await db.clean();
```

### GraphQL via Hasura
For complex queries with relationships:

```typescript
import { graphqlQuery } from '#src/utils';

const response = await graphqlQuery({
  query: `query ($audit_id: uuid!) {
    audits_by_pk(id: $audit_id) {
      scans(order_by: {created_at: desc}, limit: 1) {
        blockers { ... }
      }
    }
  }`,
  variables: { audit_id: auditId },
});
```

## Creating an Audit

When a user creates an audit (`saveAudit`):

1. Insert audit record with configuration
2. Insert all URLs associated with the audit
3. If `saveAndRun` is true:
   - Create a new scan record
   - Hand the URLs to the scan router Lambda via `queueScanJobs`

```typescript
// apps/backend/utils/queueScanJobs.ts - shared by saveAudit, saveQuickScan,
// rescanAudit and the scheduled runEveryMinute job
await queueScanJobs({ auditId, scanId, urls });
```

`queueScanJobs` builds `{ auditId, scanId, urlId, url, type, isStaging }` jobs and invokes `aws-lambda-scan-sqs-router` asynchronously, splitting the list into invokes of at most 512 KB because async Lambda invokes reject payloads over 1 MB (about 3,500 URLs). If an invoke fails the error propagates to the caller, and pages that never reached the queue are closed out later by the stuck-scan sweep.

## Webhook Processing

The `scanWebhook` endpoint processes results from scanners:

1. Validate required fields (`auditId`, `urlId`)
2. Handle failed scans (log error, update progress)
3. For successful scans:
   - Store blockers with content hashing for deduplication
   - Link blockers to messages (accessibility rules) and tags
   - Update scan progress atomically
   - Mark scan complete when all URLs processed, denormalizing `blocker_count`/`equalified_count` onto the `scans` row

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DB_USER` | PostgreSQL username |
| `DB_HOST` | PostgreSQL host |
| `DB_NAME` | Database name |
| `DB_PASSWORD` | Database password / Hasura admin secret |
| `USER_POOL_ID` | Cognito User Pool ID |
| `WEB_CLIENT_ID` | Cognito Web Client ID |
| `SSO_ENABLED` | Enable SSO authentication |
| `SSO_CLIENT_ID` | Azure AD SSO client ID |
| `SSO_TENANT` | Azure AD tenant ID |
| `SSO_JWKS` | Azure AD JWKS endpoint for SSO token verification |
| `WEBHOOKSECRET` | Secret for Hasura webhooks |
| `GRAPHQL_URL` | Hasura GraphQL endpoint used by `graphqlQuery` |
| `SQS_ROUTER_FUNCTION_NAME` | Function name of the SQS Router Lambda invoked by `queueScanJobs` (from `saveAudit`, `saveQuickScan`, `rescanAudit`, `runEveryMinute`) |
| `STUCK_SCAN_INACTIVITY_MINUTES` | Minutes without a webhook result before `runEveryMinute` closes a scan out as timed out (default `60`) |
| `CRAWLER_FUNCTION_NAME` | Function name of the crawler Lambda invoked from `crawlUrl` |

---
*For frontend integration details, see the Frontend Guide.*
