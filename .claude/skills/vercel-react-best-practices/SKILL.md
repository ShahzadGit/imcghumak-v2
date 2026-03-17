---
name: vercel-react-best-practices
description: React and Next.js performance optimization guidelines from Vercel Engineering. This skill should be used when writing, reviewing, or refactoring React/Next.js code to ensure optimal performance patterns. Triggers on tasks involving React components, Next.js pages, data fetching, bundle optimization, or performance improvements.
license: MIT
metadata:
  author: vercel
  version: "1.0.0"
---

# Vercel React Best Practices

Comprehensive performance optimization guide for React and Next.js applications, maintained by Vercel. Contains 45 rules across 8 categories, prioritized by impact to guide automated refactoring and code generation.

## When to Apply

Reference these guidelines when:
- Writing new React components or Next.js pages
- Implementing data fetching (client or server-side)
- Reviewing code for performance issues
- Refactoring existing React/Next.js code
- Optimizing bundle size or load times

## Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Eliminating Waterfalls | CRITICAL | `async-` |
| 2 | Bundle Size Optimization | CRITICAL | `bundle-` |
| 3 | Server-Side Performance | HIGH | `server-` |
| 4 | Client-Side Data Fetching | MEDIUM-HIGH | `client-` |
| 5 | Re-render Optimization | MEDIUM | `rerender-` |
| 6 | Rendering Performance | MEDIUM | `rendering-` |
| 7 | JavaScript Performance | LOW-MEDIUM | `js-` |
| 8 | Advanced Patterns | LOW | `advanced-` |

## Quick Reference

### 1. Eliminating Waterfalls (CRITICAL)

- `async-defer-await` - Move await into branches where actually used
- `async-parallel` - Use Promise.all() for independent operations
- `async-dependencies` - Use better-all for partial dependencies
- `async-api-routes` - Start promises early, await late in API routes
- `async-suspense-boundaries` - Use Suspense to stream content

### 2. Bundle Size Optimization (CRITICAL)

- `bundle-barrel-imports` - Import directly, avoid barrel files
- `bundle-dynamic-imports` - Use next/dynamic for heavy components
- `bundle-defer-third-party` - Load analytics/logging after hydration
- `bundle-conditional` - Load modules only when feature is activated
- `bundle-preload` - Preload on hover/focus for perceived speed

### 3. Server-Side Performance (HIGH)

- `server-cache-react` - Use React.cache() for per-request deduplication
- `server-cache-lru` - Use LRU cache for cross-request caching
- `server-serialization` - Minimize data passed to client components
- `server-parallel-fetching` - Restructure components to parallelize fetches
- `server-after-nonblocking` - Use after() for non-blocking operations

### 4. Client-Side Data Fetching (MEDIUM-HIGH)

- `client-swr-dedup` - Use SWR for automatic request deduplication
- `client-event-listeners` - Deduplicate global event listeners

### 5. Re-render Optimization (MEDIUM)

- `rerender-defer-reads` - Don&apos;t subscribe to state only used in callbacks
- `rerender-memo` - Extract expensive work into memoized components
- `rerender-dependencies` - Use primitive dependencies in effects
- `rerender-derived-state` - Subscribe to derived booleans, not raw values
- `rerender-functional-setstate` - Use functional setState for stable callbacks
- `rerender-lazy-state-init` - Pass function to useState for expensive values
- `rerender-transitions` - Use startTransition for non-urgent updates

### 6. Rendering Performance (MEDIUM)

- `rendering-animate-svg-wrapper` - Animate div wrapper, not SVG element
- `rendering-content-visibility` - Use content-visibility for long lists
- `rendering-hoist-jsx` - Extract static JSX outside components
- `rendering-svg-precision` - Reduce SVG coordinate precision
- `rendering-hydration-no-flicker` - Use inline script for client-only data
- `rendering-activity` - Use Activity component for show/hide
- `rendering-conditional-render` - Use ternary, not && for conditionals

### 7. JavaScript Performance (LOW-MEDIUM)

- `js-batch-dom-css` - Group CSS changes via classes or cssText
- `js-index-maps` - Build Map for repeated lookups
- `js-cache-property-access` - Cache object properties in loops
- `js-cache-function-results` - Cache function results in module-level Map
- `js-cache-storage` - Cache localStorage/sessionStorage reads
- `js-combine-iterations` - Combine multiple filter/map into one loop
- `js-length-check-first` - Check array length before expensive comparison
- `js-early-exit` - Return early from functions
- `js-hoist-regexp` - Hoist RegExp creation outside loops
- `js-min-max-loop` - Use loop for min/max instead of sort
- `js-set-map-lookups` - Use Set/Map for O(1) lookups
- `js-tosorted-immutable` - Use toSorted() for immutability

### 8. Advanced Patterns (LOW)

- `advanced-event-handler-refs` - Store event handlers in refs
- `advanced-use-latest` - useLatest for stable callback refs

## Rule Details

### async-parallel
Use `Promise.all()` for independent async operations instead of sequential awaits:

```tsx
// Bad - sequential (waterfall)
const user = await getUser(id);
const posts = await getPosts(id);

// Good - parallel
const [user, posts] = await Promise.all([
  getUser(id),
  getPosts(id)
]);
```

### bundle-barrel-imports
Import directly from the source file, not barrel files:

```tsx
// Bad - imports entire library
import { Button } from "@/components/ui";

// Good - imports only what&apos;s needed
import { Button } from "@/components/ui/button";
```

### bundle-dynamic-imports
Use `next/dynamic` for heavy components not needed on initial load:

```tsx
import dynamic from "next/dynamic";

const HeavyChart = dynamic(() => import("@/components/Chart"), {
  loading: () => <ChartSkeleton />,
  ssr: false // if client-only
});
```

### rerender-memo
Extract expensive computations into memoized child components:

```tsx
// Bad - re-renders on every parent update
function Parent({ items, filter }) {
  const filtered = items.filter(expensiveFilter);
  return <List items={filtered} />;
}

// Good - only re-renders when items/filter change
const MemoizedList = memo(function List({ items, filter }) {
  const filtered = useMemo(
    () => items.filter(expensiveFilter),
    [items, filter]
  );
  return filtered.map(item => <Item key={item.id} {...item} />);
});
```

### rerender-transitions
Use `startTransition` for non-urgent updates:

```tsx
import { startTransition } from "react";

function SearchInput() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  const handleChange = (e) => {
    setQuery(e.target.value); // Urgent - update input immediately
    startTransition(() => {
      setResults(search(e.target.value)); // Non-urgent - can be deferred
    });
  };
}
```

### rendering-content-visibility
Use CSS `content-visibility` for long lists:

```css
.list-item {
  content-visibility: auto;
  contain-intrinsic-size: 0 100px; /* estimated height */
}
```

### rendering-conditional-render
Use ternary operators instead of `&&` for conditional rendering:

```tsx
// Bad - can render "0" or "false" as text
{count && <Component />}

// Good - explicit conditional
{count > 0 ? <Component /> : null}
```

### server-cache-react
Use `React.cache()` for per-request deduplication in Server Components:

```tsx
import { cache } from "react";

const getUser = cache(async (id: string) => {
  const user = await db.user.findUnique({ where: { id } });
  return user;
});

// Called multiple times in different components, but only one DB query
```

## Application to This Project

### High Priority for IMCG Humak

1. **bundle-barrel-imports** - Review lucide-react imports
2. **bundle-dynamic-imports** - Consider for carousels, heavy sections
3. **rerender-memo** - FacultyCard, StatisticsSection counters
4. **rendering-content-visibility** - Faculty lists, facilities grid

### Medium Priority

1. **rerender-transitions** - Count-up animations
2. **async-parallel** - When Prisma data fetching is added
3. **server-cache-react** - For future database queries

### Source

Original skill from: https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices
