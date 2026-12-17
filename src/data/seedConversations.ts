import type { Conversation, UserSettings } from "../types/chat";

export const DEFAULT_SETTINGS: UserSettings = {
  name: "Alex Rivera",
  email: "alex.rivera@miai.app",
  plan: "Pro Plan",
  avatarInitials: "AR",
  theme: "dark",
  defaultModel: "MI-4o",
  language: "English (US)",
  voice: "Nova — Warm & Clear",
  autoReadResponses: true,
  improveModel: false,
};

const NOW = Date.now();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export const SEED_CONVERSATIONS: Conversation[] = [
  {
    id: "conv-go-ratelimiter",
    title: "API rate limiter in Go",
    updatedAt: NOW - 15 * 60 * 1000,
    updatedLabel: "Today at 10:43 AM",
    groupOverride: "Today",
    modelId: "MI-4o",
    messages: [
      {
        id: "msg-go-1",
        role: "user",
        content:
          "Compare Token Bucket vs. Sliding Window rate limiting for our Go API gateway, and provide a clean token bucket middleware example.",
        timestamp: "10:42 AM",
      },
      {
        id: "msg-go-2",
        role: "assistant",
        content: `For a high-throughput Go API gateway, **Token Bucket** is usually the strongest default when you want to absorb legitimate traffic bursts while enforcing a steady average rate.

### Key Architectural Trade-offs

- **Burst tolerance:** Token Bucket accumulates unused capacity up to a defined ceiling, preventing false-positive 429s during page loads.
- **Memory efficiency:** Stores only two values per key (token count and last refill timestamp) instead of a timestamp log.
- **Boundary fairness:** Sliding Window avoids the double-burst edge case at fixed-minute boundaries.

### Algorithm Comparison

| Dimension | Token Bucket | Sliding Window |
| --- | --- | --- |
| Burst handling | Controlled bursts | Strict rate smoothing |
| Memory footprint | O(1) per client key | O(N) timestamps or counters |
| Distributed Redis cost | 1 hash + atomic Lua script | Sorted set (\`ZREMRANGEBYSCORE\`) |

#### Recommended Implementation Steps

1. Use \`golang.org/x/time/rate\` for in-memory per-instance limits.
2. Back distributed limits with a Redis Lua script so refill and decrement execute atomically.

> **Tip:** Always return \`Retry-After\` headers on \`429 Too Many Requests\` so well-behaved SDKs back off cleanly.

\`\`\`go
// middleware/ratelimit.go
func RateLimit(limiter *rate.Limiter) func(http.Handler) http.Handler {
  return func(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
      if !limiter.Allow() {
        w.Header().Set("Retry-After", "1")
        http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
        return
      }
      next.ServeHTTP(w, r)
    })
  }
}
\`\`\``,
        timestamp: "10:42 AM",
        modelId: "MI-4o",
        durationMs: 1200,
        tokenCount: 412,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-dashboard-review",
    title: "Dashboard UI review",
    updatedAt: NOW - 2 * HOUR,
    updatedLabel: "Today at 9:15 AM",
    groupOverride: "Today",
    modelId: "MI-4o",
    messages: [
      {
        id: "msg-dash-1",
        role: "user",
        content:
          "Audit the contrast and chart card spacing in this dashboard screenshot.",
        timestamp: "9:14 AM",
        attachments: [
          {
            id: "att-dash-preview",
            kind: "image",
            name: "analytics-dashboard-v2.jpg",
            sizeBytes: 1887436,
            mimeType: "image/jpeg",
            previewUrl: "/src/assets/images/ui_dashboard_preview_1797493583567.jpg",
            uploadProgress: 100,
            status: "ready",
          },
        ],
      },
      {
        id: "msg-dash-2",
        role: "assistant",
        content: `Here is a focused visual hierarchy and contrast audit of your analytics dashboard:

### Spacing & Grid Alignment

- **KPI summary row:** The 4-column card padding looks well balanced on a 16px grid with crisp numeric alignment.
- **Chart card headers:** Increase the gap between the chart title and sub-caption by \`4px\` for clearer visual breathing room.

### Contrast & Legibility

- **Primary metrics:** Strong luminance contrast on the charcoal surface keeps numbers scannable at a glance.
- **Axis labels:** Consider raising muted axis tick labels slightly from zinc-500 to zinc-400 so date markers maintain WCAG AA contrast.`,
        timestamp: "9:15 AM",
        modelId: "MI-4o",
        durationMs: 980,
        tokenCount: 164,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-q4-roadmap",
    title: "Q4 product roadmap review",
    updatedAt: NOW - 4 * HOUR,
    updatedLabel: "Today at 8:05 AM",
    groupOverride: "Today",
    modelId: "MI-4o",
    messages: [
      {
        id: "msg-q4-1",
        role: "user",
        content:
          "Outline the top three execution risks for a Q4 enterprise SSO & PDF ingestion launch.",
        timestamp: "8:04 AM",
      },
      {
        id: "msg-q4-2",
        role: "assistant",
        content: `### Top 3 Execution Risks for Q4

1. **IdP SAML edge cases:** Enterprise customers often run custom Okta/Azure AD claim mappings that delay onboarding unless tested against fixture metadata early.
2. **Large PDF latency spikes:** Multi-hundred-page financial filings require streaming chunked progress feedback so the composer never feels stalled.
3. **Audit log retention SLAs:** Ensure workspace exports and deletion requests propagate across search indexes within your compliance window.`,
        timestamp: "8:05 AM",
        modelId: "MI-4o",
        durationMs: 1120,
        tokenCount: 138,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-sql-opt",
    title: "SQL query optimization",
    updatedAt: NOW - 1 * DAY - 2 * HOUR,
    updatedLabel: "Yesterday",
    groupOverride: "Yesterday",
    modelId: "MI-4 Reasoning",
    messages: [
      {
        id: "msg-sql-1",
        role: "user",
        content:
          "Why would a PostgreSQL composite index on (tenant_id, created_at) still trigger a sequential scan?",
        timestamp: "Yesterday",
      },
      {
        id: "msg-sql-2",
        role: "assistant",
        content: `A PostgreSQL planner will skip a composite index on \`(tenant_id, created_at)\` in three common scenarios:

- **Leading column omitted:** Filtering only by \`created_at\` cannot use the B-tree efficiently without \`tenant_id\`.
- **Low selectivity:** If a single \`tenant_id\` represents >15–20% of the table rows, a sequential scan is cheaper than random heap fetches.
- **Non-sargable predicate:** Wrapping \`created_at\` in \`DATE_TRUNC()\` or timezone casts prevents index range scans unless you create an expression index.`,
        timestamp: "Yesterday",
        modelId: "MI-4 Reasoning",
        durationMs: 1450,
        tokenCount: 152,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-design-tokens",
    title: "Design system token audit",
    updatedAt: NOW - 1 * DAY - 5 * HOUR,
    updatedLabel: "Yesterday",
    groupOverride: "Yesterday",
    modelId: "MI-4o",
    messages: [
      {
        id: "msg-tok-1",
        role: "user",
        content: "Suggest a concise semantic token naming convention for dark/light surface elevations.",
        timestamp: "Yesterday",
      },
      {
        id: "msg-tok-2",
        role: "assistant",
        content: `Use role-based semantic names rather than raw palette numbers:

- \`surface\` / \`background\` for the primary canvas
- \`surface-elevated\` for floating cards and composers
- \`surface-hover\` for interactive pointer states
- \`border-subtle\` vs \`border\` for structural separation without visual heaviness`,
        timestamp: "Yesterday",
        modelId: "MI-4o",
        durationMs: 840,
        tokenCount: 95,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-rsc",
    title: "React server components",
    updatedAt: NOW - 4 * DAY,
    updatedLabel: "4 days ago",
    groupOverride: "Previous 7 days",
    modelId: "MI-4o",
    messages: [
      {
        id: "msg-rsc-1",
        role: "user",
        content: "When should I keep a component on the client vs moving it to a server boundary?",
        timestamp: "4 days ago",
      },
      {
        id: "msg-rsc-2",
        role: "assistant",
        content: `Keep interactive state, browser APIs (Web Audio, MediaRecorder, localStorage), and event handlers in client components, while keeping heavy data fetching and secret-bearing API clients on the server.`,
        timestamp: "4 days ago",
        modelId: "MI-4o",
        durationMs: 790,
        tokenCount: 78,
        feedback: null,
      },
    ],
  },
  {
    id: "conv-k8s",
    title: "Kubernetes autoscaling",
    updatedAt: NOW - 14 * DAY,
    updatedLabel: "14 days ago",
    groupOverride: "Previous 30 days",
    modelId: "MI-4 Mini",
    messages: [
      {
        id: "msg-k8s-1",
        role: "user",
        content: "What stabilizationWindowSeconds setting prevents HPA thrashing on bursty queues?",
        timestamp: "14 days ago",
      },
      {
        id: "msg-k8s-2",
        role: "assistant",
        content: `Set \`behavior.scaleDown.stabilizationWindowSeconds: 300\` so replicas scale up rapidly on queue spikes while cooling down gradually over a 5-minute window.`,
        timestamp: "14 days ago",
        modelId: "MI-4 Mini",
        durationMs: 620,
        tokenCount: 54,
        feedback: null,
      },
    ],
  },
];
