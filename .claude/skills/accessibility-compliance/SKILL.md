---
name: accessibility-compliance
description: Ensures digital products meet WCAG 2.2 accessibility standards. Use when implementing UI components, forms, modals, navigation, or reviewing code for inclusive design. Triggers on tasks involving user interactions, form inputs, keyboard navigation, or screen reader compatibility.
license: MIT
metadata:
  author: wshobson/agents
  version: "1.0.0"
  source: https://skills.sh/wshobson/agents/accessibility-compliance
---

# Accessibility Compliance

Comprehensive guide for implementing inclusive digital experiences that serve users with disabilities. Focuses on WCAG 2.2 standards, ARIA patterns, keyboard navigation, screen reader support, and mobile accessibility.

## When to Apply

Reference these guidelines when:
- Implementing WCAG 2.2 Level AA or AAA compliance
- Building screen reader accessible interfaces
- Adding keyboard navigation to interactive components
- Implementing focus management and focus trapping
- Creating accessible forms with proper labeling
- Supporting reduced motion and high contrast preferences
- Building mobile accessibility features (iOS VoiceOver, Android TalkBack)
- Conducting accessibility audits and fixing violations

## WCAG 2.2 Principles

### Four Foundational Principles

1. **Perceivable** - Content presentable in different ways
2. **Operable** - Navigable with keyboard and assistive technology
3. **Understandable** - Clear content and operation
4. **Robust** - Compatible with current and future assistive technologies

## Key Success Criteria

| Level | Criterion | Requirement |
|-------|-----------|-------------|
| A | 1.1.1 | Non-text content requires text alternatives |
| A | 1.3.1 | Information relationships programmatically determinable |
| A | 2.1.1 | All functionality keyboard accessible |
| A | 2.4.1 | Skip to main content mechanism |
| AA | 1.4.3 | Contrast ratio 4.5:1 (normal text), 3:1 (large text) |
| AA | 1.4.11 | Non-text contrast 3:1 |
| AA | 2.4.7 | Focus visible |
| AA | 2.5.8 | Target size minimum 24x24px |
| AAA | 1.4.6 | Enhanced contrast 7:1 |
| AAA | 2.5.5 | Target size minimum 44x44px |

## ARIA Patterns

- **Roles** - Define element purpose
- **States** - Indicate current conditions
- **Properties** - Describe relationships
- **Live Regions** - Announce dynamic content changes

## Code Patterns

### Accessible Button Component

```tsx
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  variant?: 'primary' | 'secondary' | 'destructive';
}

function AccessibleButton({
  children,
  isLoading,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className="min-h-[44px] min-w-[44px] px-4 py-2
                 focus:outline-none focus:ring-2 focus:ring-offset-2
                 focus:ring-blue-500 disabled:opacity-50"
    >
      {isLoading ? (
        <>
          <span className="sr-only">Loading</span>
          <Spinner aria-hidden="true" />
        </>
      ) : (
        children
      )}
    </button>
  );
}
```

### Accessible Modal Dialog

```tsx
function AccessibleModal({ isOpen, onClose, title, children }) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      // Trap focus inside modal
      modalRef.current?.focus();
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      ref={modalRef}
      tabIndex={-1}
    >
      <h2 id="modal-title">{title}</h2>
      {children}
      <button onClick={onClose}>Close</button>
    </div>
  );
}
```

### Accessible Form with Error Handling

```tsx
function AccessibleForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <form>
      {Object.keys(errors).length > 0 && (
        <div role="alert" aria-live="assertive" className="error-summary">
          <h2>Please fix the following errors:</h2>
          <ul>
            {Object.entries(errors).map(([field, message]) => (
              <li key={field}>
                <a href={`#${field}`}>{message}</a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label htmlFor="email">Email (required)</label>
        <input
          id="email"
          name="email"
          type="email"
          aria-required="true"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'email-error' : 'email-hint'}
        />
        <span id="email-hint">We'll never share your email</span>
        {errors.email && (
          <span id="email-error" role="alert">{errors.email}</span>
        )}
      </div>
    </form>
  );
}
```

### Skip Navigation Link

```tsx
function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute
                 focus:top-4 focus:left-4 focus:z-50
                 focus:bg-white focus:px-4 focus:py-2"
    >
      Skip to main content
    </a>
  );
}
```

### Live Region Announcements

```tsx
function LiveAnnouncer({ message, priority = 'polite' }) {
  return (
    <div
      role="status"
      aria-live={priority}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}
```

### Reduced Motion Support

```tsx
// In your animation components (Framer Motion)
import { useReducedMotion } from 'framer-motion';

function AnimatedComponent() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.3
      }}
    >
      Content
    </motion.div>
  );
}
```

```css
/* CSS fallback */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

## Best Practices

1. **Prefer semantic HTML over ARIA** when possible
2. **Include people with disabilities** in user testing
3. **Design interactions keyboard-first**
4. **Style focus indicators** rather than removing them
5. **Provide text alternatives** for all non-text content
6. **Support 200% zoom** without loss of functionality
7. **Announce dynamic content changes** via live regions
8. **Honor user preferences** (`prefers-reduced-motion`, `prefers-contrast`)

## Common Issues to Avoid

| Issue | Fix |
|-------|-----|
| Missing alt text | Add descriptive alt or `alt=""` for decorative images |
| Insufficient contrast | Use 4.5:1 for normal text, 3:1 for large text |
| Keyboard trap | Ensure focus can exit all components |
| Missing labels | Associate all inputs with labels |
| Auto-playing media | Require user action to play |
| Custom controls without ARIA | Add proper roles, states, properties |
| Missing skip links | Add skip to main content link |
| Tab order mismatch | Ensure DOM order matches visual order |

## Testing Tools

### Automated
- axe DevTools (browser extension)
- WAVE (browser extension)
- Lighthouse (Chrome DevTools)

### Manual Testing
- **macOS/iOS**: VoiceOver
- **Windows**: NVDA (free), JAWS
- **Android**: TalkBack

### Simulators
- NoCoffee (vision impairment)
- Silktide (multiple disabilities)

## Application to IMCG Humak

### High Priority
1. **Skip navigation** - Add to layout for keyboard users
2. **Form accessibility** - Contact forms, admission forms
3. **Image alt text** - All faculty photos, facility images
4. **Color contrast** - Verify brand colors meet AA standards
5. **Focus indicators** - Ensure visible on all interactive elements

### Medium Priority
1. **Reduced motion** - Framer Motion animations should respect preference
2. **Touch targets** - 44x44px minimum for mobile
3. **Heading hierarchy** - Proper H1-H6 structure on all pages
4. **Live announcements** - For dynamic content (counters, carousels)

## Resources

- [WCAG 2.2 Quick Reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [A11y Project Checklist](https://www.a11yproject.com/checklist/)
- [Inclusive Components](https://inclusive-components.design/)
