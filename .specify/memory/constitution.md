<!--
  ============================================================================
  SYNC IMPACT REPORT
  ============================================================================
  Version Change: 0.0.0 → 1.0.0 (MAJOR - Initial constitution ratification)

  Modified Principles: N/A (first version)

  Added Sections:
    - Article I: Specification-First Development (6 clauses)
    - Article II: Quality & Validation Standards (6 clauses)
    - Article III: Documentation & Traceability (5 clauses)
    - Article IV: Development Principles (7 clauses)
    - Article V: Tech Stack & Tooling (3 subsections)
    - Article VI: Security Standards (9 clauses)
    - Article VII: Accessibility Standards (8 clauses)
    - Article VIII: Performance Standards (7 clauses)
    - Article IX: Code Organization (3 subsections)
    - Article X: Collaboration & Workflow (6 clauses)
    - Article XI: Amendments (3 clauses)
    - Governance section

  Removed Sections: N/A (first version)

  Templates Requiring Updates:
    - .specify/templates/plan-template.md: ✅ Compatible (Constitution Check section exists)
    - .specify/templates/spec-template.md: ✅ Compatible (testable scenarios align with TDD)
    - .specify/templates/tasks-template.md: ✅ Compatible (test-first workflow supported)

  Follow-up TODOs: None
  ============================================================================
-->

# IMCG Humak Project Constitution

## Core Principles

### Article I — Specification-First Development

1.1. All meaningful requirements MUST be captured in specification artifacts before implementation begins.

1.2. Specifications MUST describe:

- User intent and personas
- Acceptance criteria (testable)
- Edge cases and error scenarios
- Expected behavior in clear, unambiguous terms

1.3. Specs are the SINGLE SOURCE OF TRUTH during planning and implementation phases.

1.4. Specs MUST be reviewed and approved prior to running `/sp.plan`.

1.5. No code shall be written for a feature without an approved specification.

1.6. Spec changes during implementation MUST trigger re-planning and stakeholder notification.

### Article II — Quality & Validation Standards

2.1. Tests are written BEFORE or ALONGSIDE implementation (TDD/BDD approach).

2.2. Every feature spec MUST include acceptance tests that can be automated.

2.3. ALL tests MUST pass before merging or releasing any code.

2.4. Maintain at least 80% code coverage across the codebase.

2.5. Test categories required:

- Unit tests for business logic
- Integration tests for API routes and database operations
- Component tests for UI elements
- E2E tests for critical user flows (auth, forms, navigation)

2.6. No PR shall be merged with failing tests or decreased coverage without explicit justification in an ADR.

### Article III — Documentation & Traceability

3.1. All architectural decisions MUST be captured via ADRs with:

- Context and problem statement
- Decision made
- Rationale and alternatives considered
- Consequences (positive and negative)

3.2. Specs, plans, tasks, and ADRs MUST be stored in version control and linked to implementation tasks.

3.3. Changes to specs MUST be documented with updated ADRs to prevent regression and drift.

3.4. PHRs (Prompt History Records) MUST be created for every significant interaction to maintain audit trail.

3.5. Code comments are reserved for "why" explanations, not "what" descriptions. Code should be self-documenting.

### Article IV — Development Principles

4.1. **Clarity over Cleverness**: Code MUST express intent clearly and be easily understood by others.

4.2. **Modularity**: Components, functions, and modules MUST have single responsibilities and clear boundaries.

4.3. **Maintainability**: Prefer simple, boring solutions over complex, novel ones.

4.4. **Smallest Viable Diff**: Changes MUST be minimal and focused. No unrelated refactoring in feature PRs.

4.5. **DRY with Judgment**: Avoid premature abstraction. Duplication is acceptable until patterns emerge (Rule of Three).

4.6. **Explicit over Implicit**: Dependencies, configurations, and behaviors MUST be explicit, not hidden.

4.7. **Fail Fast**: Validate inputs at boundaries. Surface errors early with clear messages.

### Article V — Tech Stack & Tooling

**5.1. Official Stack** (deviation requires ADR):

- Framework: Next.js 15.3.8 (App Router, Server Components)
- Language: TypeScript (strict mode)
- Database: PostgreSQL with Prisma ORM
- Styling: Tailwind CSS v4 + shadcn/ui (new-york style)
- Authentication: Auth.js v5 (NextAuth) with JWT sessions
- Validation: Zod for schemas, React Hook Form for forms
- Animation: Framer Motion (with prefers-reduced-motion support)
- Deployment: Vercel or self hosted

**5.2. Tooling Standards**:

- Linting: ESLint with strict configuration
- Formatting: Prettier (enforced via pre-commit hooks)
- Type Checking: TypeScript strict mode, no `any` without justification
- Git Hooks: Husky + lint-staged for pre-commit validation

**5.3. Dependency Policy**:

- Prefer well-maintained, widely-adopted packages
- New dependencies require justification
- Regular dependency audits for security vulnerabilities
- Pin major versions, allow minor/patch updates

### Article VI — Security Standards

6.1. NEVER hardcode secrets, tokens, API keys, or credentials. Use environment variables.

6.2. All user inputs MUST be validated on both client AND server.

6.3. Authentication and authorization checks MUST occur on the server, never client-only.

6.4. Passwords MUST be hashed with bcrypt (minimum 12 rounds).

6.5. Implement CSRF protection for all state-changing operations.

6.6. Database queries MUST use parameterized statements (Prisma handles this).

6.7. Sensitive data MUST NOT be logged or exposed in error messages.

6.8. Role-based access control (RBAC) MUST be enforced at middleware AND component levels.

6.9. Regular security audits using `npm audit` and dependency scanning.

## Additional Standards

### Article VII — Accessibility Standards

7.1. All public-facing pages MUST meet WCAG 2.2 Level AA compliance.

7.2. Keyboard navigation MUST be fully supported for all interactive elements.

7.3. All images MUST have meaningful alt text (decorative images use empty alt="").

7.4. Color contrast MUST meet minimum ratios (4.5:1 for normal text, 3:1 for large text).

7.5. Focus states MUST be clearly visible on all interactive elements.

7.6. Animations MUST respect `prefers-reduced-motion` user preference.

7.7. Forms MUST have proper labels, error messages, and ARIA attributes.

7.8. Screen reader testing MUST be performed for critical user flows.

### Article VIII — Performance Standards

**8.1. Core Web Vitals Targets**:

- LCP (Largest Contentful Paint): < 2.5s
- FID (First Input Delay): < 100ms
- CLS (Cumulative Layout Shift): < 0.1

8.2. Images MUST use Next.js Image component with proper sizing and lazy loading.

8.3. Heavy components MUST be dynamically imported where appropriate.

8.4. Bundle size MUST be monitored. No single page JS bundle > 200KB gzipped.

8.5. Database queries MUST be optimized with proper indexes and avoid N+1 patterns.

8.6. API responses MUST be cached appropriately (ISR, SWR, or static generation).

8.7. Third-party scripts MUST be loaded asynchronously and justified.

## Code Organization

### Article IX — Structure & Naming

**9.1. Directory Structure**:

```
app/           → Routes and pages (App Router)
components/    → Reusable UI components
lib/           → Utilities, helpers, configurations
prisma/        → Database schema and migrations
public/        → Static assets
specs/         → Feature specifications (SDD)
history/       → PHRs and ADRs
```

**9.2. Naming Conventions**:

- Files: kebab-case for routes, PascalCase for components
- Variables/Functions: camelCase
- Constants: UPPER_SNAKE_CASE
- Types/Interfaces: PascalCase
- Database tables: snake_case (via Prisma @@map)

**9.3. Component Structure**:

- One component per file (except tightly coupled sub-components)
- Collocate component-specific styles, tests, and types
- Export from index files for clean imports

## Workflow & Collaboration

### Article X — Development Workflow

10.1. All work MUST be tracked through the SDD workflow: spec → plan → tasks → implement.

10.2. PRs MUST reference the originating spec and task.

10.3. Code reviews are REQUIRED for all changes to main branch.

10.4. Commits MUST follow conventional commit format: `type(scope): description`

10.5. Breaking changes MUST be documented and communicated to stakeholders.

10.6. **Human as Tool**: When facing ambiguity, architectural uncertainty, or decisions with significant tradeoffs, INVOKE the user for clarification before proceeding.

### Article XI — Amendments

11.1. This constitution may be amended through ADR process with explicit stakeholder approval.

11.2. Amendments MUST include rationale, impact assessment, and transition plan.

11.3. All amendments are versioned and tracked in version control.

## Governance

This constitution supersedes all other practices and conventions. All development work on the IMCG Humak project MUST comply with these articles.

**Compliance Requirements**:

- All PRs and code reviews MUST verify adherence to these principles
- Violations MUST be documented and justified via ADR if accepted
- Constitution Check gates in plan.md MUST pass before implementation
- Use CLAUDE.md for runtime development guidance specific to AI-assisted workflows

**Amendment Process**:

- Propose changes via ADR with rationale and alternatives
- Obtain stakeholder approval before ratification
- Update version number following semantic versioning
- Propagate changes to dependent templates

**Version**: 1.0.0 | **Ratified**: 2026-01-25 | **Last Amended**: 2026-01-25
