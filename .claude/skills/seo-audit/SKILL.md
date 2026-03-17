---
name: seo-audit
description: Comprehensive SEO auditing for identifying optimization issues and improving organic search performance. Use when analyzing site structure, meta tags, content quality, or technical SEO. Triggers on tasks involving page metadata, sitemap, robots.txt, Core Web Vitals, or search visibility.
license: MIT
metadata:
  author: coreyhaines31/marketingskills
  version: "1.0.0"
  source: https://skills.sh/coreyhaines31/marketingskills/seo-audit
---

# SEO Audit

Comprehensive SEO auditing skill for identifying search engine optimization issues and providing actionable recommendations to improve organic search performance.

## When to Apply

Reference these guidelines when:
- Auditing a website for SEO issues
- Optimizing page metadata (titles, descriptions)
- Improving site structure and internal linking
- Analyzing Core Web Vitals and performance
- Setting up sitemaps and robots.txt
- Reviewing content for search intent alignment
- Implementing technical SEO best practices

## 5-Tier Priority Framework

| Priority | Category | Focus |
|----------|----------|-------|
| 1 | Crawlability & Indexation | Can search engines find and index the site? |
| 2 | Technical Foundations | Is the site fast and functional? |
| 3 | On-Page Optimization | Is content properly optimized? |
| 4 | Content Quality | Does content merit high rankings? |
| 5 | Authority & Links | Does the site have credibility? |

## Technical SEO

### Crawlability

```txt
# robots.txt example for Next.js
User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /_next/

Sitemap: https://example.com/sitemap.xml
```

**Checklist:**
- [ ] robots.txt exists and is valid
- [ ] XML sitemap exists and is submitted to Search Console
- [ ] Site architecture is crawlable (max 3 clicks to any page)
- [ ] No orphan pages (pages without internal links)
- [ ] Crawl budget optimized (no infinite scroll traps)

### Indexation

```tsx
// Next.js metadata for indexation control
export const metadata: Metadata = {
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

// For pages that shouldn't be indexed
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};
```

**Checklist:**
- [ ] Important pages are indexed (check Search Console)
- [ ] Canonical URLs properly set
- [ ] No redirect chains (max 1 redirect)
- [ ] No duplicate content issues
- [ ] Proper use of noindex where needed

### Performance (Core Web Vitals)

| Metric | Good | Needs Improvement | Poor |
|--------|------|-------------------|------|
| LCP (Largest Contentful Paint) | < 2.5s | 2.5s - 4s | > 4s |
| INP (Interaction to Next Paint) | < 200ms | 200ms - 500ms | > 500ms |
| CLS (Cumulative Layout Shift) | < 0.1 | 0.1 - 0.25 | > 0.25 |

```tsx
// Next.js Image optimization
import Image from 'next/image';

<Image
  src="/hero.jpg"
  alt="Descriptive alt text"
  width={1200}
  height={630}
  priority // for LCP images
  placeholder="blur"
  blurDataURL="data:image/jpeg;base64,..."
/>
```

**Checklist:**
- [ ] LCP < 2.5 seconds
- [ ] INP < 200ms
- [ ] CLS < 0.1
- [ ] TTFB < 800ms
- [ ] Images optimized (WebP/AVIF, lazy loading)
- [ ] Fonts optimized (preload, font-display: swap)

### Mobile-Friendliness

- [ ] Responsive design works on all viewports
- [ ] Tap targets minimum 48x48px with 8px spacing
- [ ] Viewport meta tag configured correctly
- [ ] No horizontal scrolling
- [ ] Text readable without zooming (16px minimum)

### Security

- [ ] HTTPS implemented (SSL certificate valid)
- [ ] No mixed content (HTTP resources on HTTPS pages)
- [ ] Security headers configured (CSP, HSTS)

## On-Page SEO

### Title Tags

```tsx
// Next.js page metadata
export const metadata: Metadata = {
  title: 'Primary Keyword - Secondary Keyword | Brand Name',
  // 50-60 characters, unique per page, keyword-focused
};

// With template
export const metadata: Metadata = {
  title: {
    template: '%s | IMCG Humak',
    default: 'IMCG Humak - Excellence in Education',
  },
};
```

**Rules:**
- 50-60 characters (display limit)
- Unique per page
- Primary keyword near the beginning
- Brand name at the end
- Compelling for click-through

### Meta Descriptions

```tsx
export const metadata: Metadata = {
  description: 'Learn about IMCG Humak\'s admission process, fee structure, and academic programs. Apply now for the 2024-25 session. Contact us for more information.',
  // 150-160 characters, includes CTA, matches search intent
};
```

**Rules:**
- 150-160 characters
- Unique per page
- Include target keyword naturally
- Compelling CTA (Call to Action)
- Match search intent

### Heading Hierarchy

```tsx
// Correct heading structure
<h1>IMCG Humak - Excellence in Education</h1>  {/* One per page */}
  <h2>Academic Programs</h2>
    <h3>Science Stream</h3>
    <h3>Arts Stream</h3>
  <h2>Admissions</h2>
    <h3>Eligibility Criteria</h3>
    <h3>Fee Structure</h3>
  <h2>Faculty</h2>
```

**Rules:**
- One H1 per page (main topic)
- Logical hierarchy (no skipping levels)
- Include keywords naturally
- Descriptive, not generic

### Image Optimization

```tsx
// Optimized image with SEO attributes
<Image
  src="/faculty/principal.jpg"
  alt="Dr. Sarah Khan, Principal of IMCG Humak, in her office"
  title="Principal Dr. Sarah Khan"
  width={400}
  height={400}
  loading="lazy" // or priority for above-fold
/>
```

**Rules:**
- Descriptive alt text (not keyword stuffing)
- Descriptive file names (principal-sarah-khan.jpg, not IMG_1234.jpg)
- Appropriate file size (< 200KB for most images)
- Modern formats (WebP, AVIF)
- Width and height specified (prevents CLS)

### Internal Linking

```tsx
// Good internal linking
<Link href="/admissions">
  Learn about our admission process
</Link>

// With descriptive anchor text, not "click here"
```

**Rules:**
- Use descriptive anchor text
- Link to relevant pages contextually
- Ensure no orphan pages
- Reasonable number of links per page (< 100)
- Fix broken internal links

## Content Quality (E-E-A-T)

### Experience, Expertise, Authoritativeness, Trustworthiness

- [ ] Author information visible on content pages
- [ ] About page with credentials and history
- [ ] Contact information easily accessible
- [ ] Privacy policy and terms present
- [ ] Testimonials/reviews where appropriate
- [ ] Citations and sources for claims
- [ ] Regular content updates

### Content Depth

- [ ] Content fully answers search intent
- [ ] Comprehensive coverage of topic
- [ ] Original insights and value
- [ ] Proper formatting (lists, tables, headings)
- [ ] No thin or duplicate content

## Audit Output Format

### Executive Summary

```markdown
## SEO Health: [Score]/100

### Critical Issues (Fix Immediately)
1. [Issue] - [Impact] - [Page/URL]

### Top 3-5 Priorities
1. [Priority with expected impact]

### Quick Wins (Easy fixes, high impact)
1. [Quick win item]
```

### Finding Format

```markdown
### [Issue Title]

**Impact:** High | Medium | Low
**Category:** Technical | On-Page | Content
**URL(s):** [Affected pages]

**Issue:**
[Description of the problem]

**Evidence:**
[Screenshot, data, or code showing the issue]

**Recommendation:**
[Specific fix with code example if applicable]

**Priority:** [1-5 based on impact and effort]
```

## Application to IMCG Humak

### High Priority Audit Items

1. **Page Titles** - Ensure unique, keyword-rich titles for:
   - Home page
   - Admission page
   - Faculty page
   - Contact page

2. **Meta Descriptions** - Write compelling descriptions for all pages

3. **Image Alt Text** - Add descriptive alt text to:
   - Faculty photos
   - Facility images
   - Campus photos

4. **Heading Structure** - Verify proper H1-H6 hierarchy

5. **Core Web Vitals** - Monitor and optimize LCP, INP, CLS

### Schema Markup Opportunities

- `EducationalOrganization` for the institution
- `Event` for admission dates, events
- `FAQPage` for admission FAQs
- `BreadcrumbList` for navigation

### Content Recommendations

- Add FAQ sections to high-traffic pages
- Create detailed program pages
- Add faculty bios with credentials
- Regular news/events updates

## Tools

### Free
- Google Search Console
- Google PageSpeed Insights
- Mobile-Friendly Test
- Rich Results Test

### Paid
- Screaming Frog (crawling)
- Ahrefs/Semrush (comprehensive)
- Sitebulb (technical audits)

## Resources

- [Google Search Central Documentation](https://developers.google.com/search/docs)
- [Core Web Vitals](https://web.dev/vitals/)
- [Next.js SEO Guide](https://nextjs.org/learn/seo/introduction-to-seo)
