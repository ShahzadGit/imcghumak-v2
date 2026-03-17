---
name: prisma-expert
description: Prisma ORM expertise for schema design, migrations, query optimization, and database operations. Use when working with Prisma schema, writing queries, managing migrations, or optimizing database performance. Triggers on tasks involving database models, relations, queries, or Prisma configuration.
license: MIT
metadata:
  author: sickn33/antigravity-awesome-skills
  version: "1.0.0"
  source: https://skills.sh/sickn33/antigravity-awesome-skills/prisma-expert
---

# Prisma Expert

Comprehensive Prisma ORM guide covering schema design, migrations, query optimization, relations modeling, and database operations across PostgreSQL, MySQL, and SQLite.

## When to Apply

Reference these guidelines when:
- Designing or modifying Prisma schema
- Writing or optimizing Prisma queries
- Managing database migrations
- Setting up relations between models
- Configuring connection pooling
- Handling transactions
- Debugging Prisma-related issues

## Initial Triage

Before diving into Prisma-specific work, identify when to defer:
- Raw SQL optimization → Use database-specific tools
- Database server configuration → DevOps concern
- Infrastructure-level connection pooling → Platform configuration

## Schema Design

### Model Best Practices

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String?
  role      Role     @default(USER)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  // Relations
  posts     Post[]
  profile   Profile?

  @@map("users") // Table name in database
}

model Post {
  id          String   @id @default(cuid())
  title       String
  content     String?
  published   Boolean  @default(false)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations with explicit naming
  author      User     @relation(fields: [authorId], references: [id], onDelete: Cascade)
  authorId    String   @map("author_id")
  categories  Category[]

  // Indexes for common queries
  @@index([authorId])
  @@index([published, createdAt])
  @@map("posts")
}

model Category {
  id    String @id @default(cuid())
  name  String @unique
  posts Post[]

  @@map("categories")
}

model Profile {
  id     String @id @default(cuid())
  bio    String?
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId String @unique @map("user_id")

  @@map("profiles")
}

enum Role {
  USER
  ADMIN
  MODERATOR
}
```

### Schema Rules

| Rule | Description |
|------|-------------|
| Use `@map` | Map fields to snake_case in database |
| Use `@@map` | Map models to plural table names |
| Explicit relations | Always use `@relation` with `fields` and `references` |
| Cascade behavior | Define `onDelete` and `onUpdate` explicitly |
| Index foreign keys | Add `@@index` for all foreign key columns |
| Use enums | For fixed value sets |

### Relation Types

```prisma
// One-to-One
model User {
  id      String   @id
  profile Profile?
}
model Profile {
  id     String @id
  user   User   @relation(fields: [userId], references: [id])
  userId String @unique // @unique makes it one-to-one
}

// One-to-Many
model User {
  id    String @id
  posts Post[]
}
model Post {
  id       String @id
  author   User   @relation(fields: [authorId], references: [id])
  authorId String
  @@index([authorId])
}

// Many-to-Many (explicit join table - RECOMMENDED)
model Post {
  id         String @id
  categories CategoriesOnPosts[]
}
model Category {
  id    String @id
  posts CategoriesOnPosts[]
}
model CategoriesOnPosts {
  post       Post     @relation(fields: [postId], references: [id])
  postId     String
  category   Category @relation(fields: [categoryId], references: [id])
  categoryId String
  assignedAt DateTime @default(now())

  @@id([postId, categoryId])
}
```

## Query Optimization

### Avoiding N+1 Queries

```typescript
// BAD - N+1 queries
const users = await prisma.user.findMany();
for (const user of users) {
  const posts = await prisma.post.findMany({
    where: { authorId: user.id }
  });
}

// GOOD - Single query with include
const users = await prisma.user.findMany({
  include: {
    posts: true
  }
});

// BETTER - Select only needed fields
const users = await prisma.user.findMany({
  select: {
    id: true,
    name: true,
    posts: {
      select: {
        id: true,
        title: true
      }
    }
  }
});
```

### Efficient Queries

```typescript
// Pagination
const posts = await prisma.post.findMany({
  skip: 10,
  take: 10,
  orderBy: { createdAt: 'desc' }
});

// Cursor-based pagination (more efficient for large datasets)
const posts = await prisma.post.findMany({
  take: 10,
  cursor: { id: lastPostId },
  skip: 1, // Skip the cursor
  orderBy: { createdAt: 'desc' }
});

// Count with filter
const count = await prisma.post.count({
  where: { published: true }
});

// Aggregations
const stats = await prisma.post.aggregate({
  _count: { id: true },
  _avg: { views: true },
  where: { published: true }
});

// Group by
const postsByAuthor = await prisma.post.groupBy({
  by: ['authorId'],
  _count: { id: true },
  orderBy: { _count: { id: 'desc' } }
});
```

### Query Logging (Development)

```typescript
const prisma = new PrismaClient({
  log: [
    { level: 'query', emit: 'event' },
    { level: 'error', emit: 'stdout' },
  ],
});

prisma.$on('query', (e) => {
  console.log('Query: ' + e.query);
  console.log('Duration: ' + e.duration + 'ms');
});
```

## Migrations

### Safe Migration Workflow

```bash
# Development - creates and applies migration
npx prisma migrate dev --name add_user_role

# Check migration status
npx prisma migrate status

# Production - apply pending migrations
npx prisma migrate deploy

# Generate client after schema changes
npx prisma generate
```

### Migration Best Practices

| Do | Don't |
|----|-------|
| Use `migrate dev` in development | Run `migrate dev` in production |
| Review generated SQL before applying | Auto-apply without review |
| Test migrations on staging first | Push directly to production |
| Use `migrate deploy` in CI/CD | Use `migrate reset` in production |
| Keep migrations backward compatible | Drop columns without data migration |

### Handling Breaking Changes

```typescript
// For renaming a column, create a multi-step migration:

// Step 1: Add new column
// ALTER TABLE "users" ADD COLUMN "full_name" TEXT;

// Step 2: Copy data (in a script or migration)
// UPDATE "users" SET "full_name" = "name";

// Step 3: Remove old column (after deployment verified)
// ALTER TABLE "users" DROP COLUMN "name";
```

## Connection Management

### Serverless Configuration (Vercel/AWS Lambda)

```typescript
// lib/prisma.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query'] : [],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

### Connection URL with Pooling

```env
# For serverless (Vercel), use connection pooling
DATABASE_URL="postgresql://user:password@host:5432/db?pgbouncer=true&connection_limit=1"

# Direct connection for migrations
DIRECT_URL="postgresql://user:password@host:5432/db"
```

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

## Transactions

### Sequential Operations

```typescript
// Implicit transaction - all or nothing
const [user, post] = await prisma.$transaction([
  prisma.user.create({ data: { email: 'test@example.com' } }),
  prisma.post.create({ data: { title: 'Hello', authorId: 'user-id' } }),
]);
```

### Interactive Transactions

```typescript
// For complex logic with conditional operations
const result = await prisma.$transaction(async (tx) => {
  const user = await tx.user.findUnique({
    where: { id: userId }
  });

  if (!user) {
    throw new Error('User not found');
  }

  if (user.balance < amount) {
    throw new Error('Insufficient balance');
  }

  const updated = await tx.user.update({
    where: { id: userId },
    data: { balance: { decrement: amount } }
  });

  await tx.transaction.create({
    data: { userId, amount, type: 'DEBIT' }
  });

  return updated;
});
```

### Optimistic Concurrency

```prisma
model Post {
  id      String @id
  title   String
  version Int    @default(1)
}
```

```typescript
const updated = await prisma.post.update({
  where: {
    id: postId,
    version: currentVersion // Only update if version matches
  },
  data: {
    title: newTitle,
    version: { increment: 1 }
  }
});
```

## Anti-Patterns to Avoid

| Anti-Pattern | Problem | Solution |
|--------------|---------|----------|
| Implicit many-to-many | No control over join table | Use explicit join table |
| Over-including relations | Fetches unnecessary data | Use `select` for specific fields |
| Ignoring connection limits | Pool exhaustion | Configure pool size per environment |
| Raw query overuse | Loses type safety | Use Prisma queries; raw SQL only when necessary |
| `migrate dev` in production | Can cause data loss | Use `migrate deploy` |
| Missing indexes on FKs | Slow joins and lookups | Add `@@index` for foreign keys |

## Code Review Checklist

### Schema Quality
- [ ] All models have `@id`
- [ ] Relations use explicit `@relation` with `fields` and `references`
- [ ] Cascade behaviors defined (`onDelete`, `onUpdate`)
- [ ] Indexes exist for foreign keys and commonly queried fields
- [ ] Enums used for fixed value sets
- [ ] `@@map` follows naming conventions

### Query Patterns
- [ ] No N+1 queries (use `include` or `select`)
- [ ] `select` limits fetched fields
- [ ] Pagination implemented for lists
- [ ] Error handling present

### Performance
- [ ] Connection pooling configured for serverless
- [ ] Indexes cover WHERE and ORDER BY clauses
- [ ] Query logging active in development

### Migration Safety
- [ ] Migrations tested before deployment
- [ ] Changes are backward-compatible
- [ ] Rollback strategy documented

## Application to IMCG Humak

### Likely Models

```prisma
model Faculty {
  id          String   @id @default(cuid())
  name        String
  designation String
  department  String
  email       String?
  phone       String?
  imageUrl    String?  @map("image_url")
  bio         String?
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@index([department])
  @@map("faculty")
}

model Event {
  id          String   @id @default(cuid())
  title       String
  description String?
  date        DateTime
  location    String?
  imageUrl    String?  @map("image_url")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@index([date])
  @@map("events")
}

model Announcement {
  id        String   @id @default(cuid())
  title     String
  content   String
  priority  Priority @default(NORMAL)
  published Boolean  @default(false)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@index([published, createdAt])
  @@map("announcements")
}

enum Priority {
  LOW
  NORMAL
  HIGH
  URGENT
}
```

### Connection Setup for Vercel

Since IMCG Humak deploys to Vercel:
1. Use Prisma Accelerate or connection pooling
2. Configure singleton pattern for client
3. Set appropriate connection limits

## Resources

- [Prisma Schema Documentation](https://www.prisma.io/docs/concepts/components/prisma-schema)
- [Relations Guide](https://www.prisma.io/docs/concepts/components/prisma-schema/relations)
- [Performance & Optimization](https://www.prisma.io/docs/guides/performance-and-optimization)
- [Connection Management](https://www.prisma.io/docs/guides/performance-and-optimization/connection-management)
- [Prisma with Next.js](https://www.prisma.io/docs/guides/nextjs)
