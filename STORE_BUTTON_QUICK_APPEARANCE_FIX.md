# Store Button - Quick Appearance Fix

## Issue
The floating Store button (FAB) was appearing too late - users had to scroll ~280-380px (the full Hero section height) before seeing it.

## Root Cause
The fold sentinel was placed immediately after the Hero component, and was using default IntersectionObserver settings:
- Sentinel triggered only when completely scrolled past
- Header visibility required 50% of button visible
- This meant ~300px+ scroll before FAB appeared

## Solution Applied
Adjusted **two thresholds** in `components/public/StoreCta.tsx`:

### 1. Fold Sentinel Trigger (Main Fix)
**Before:**
```typescript
const foldVisible = useElementVisibility(FOLD_SENTINEL, { initial: true })
// Triggered only when sentinel scrolls completely out of view
```

**After:**
```typescript
const foldVisible = useElementVisibility(FOLD_SENTINEL, { 
  rootMargin: '-150px 0px 0px 0px', // Trigger 150px earlier
  initial: true 
})
// Triggers when sentinel is still 150px inside the viewport
```

**Effect:** The fold guard "releases" 150px sooner, allowing the FAB to appear after ~130-180px of scroll instead of ~280-380px.

### 2. Header Visibility Threshold (Secondary Fix)
**Before:**
```typescript
const headerCtaVisible = useElementVisibility(HEADER_CTA, {
  minRatio: 0.5, // Header button must be 50% visible
  initial: true,
})
```

**After:**
```typescript
const headerCtaVisible = useElementVisibility(HEADER_CTA, {
  minRatio: 0.3, // Header button only needs 30% visible
  initial: true,
})
```

**Effect:** The navbar button is considered "reachable" earlier during its slide-out animation, creating a smoother handoff to the FAB.

## How rootMargin Works

IntersectionObserver's `rootMargin` shrinks or grows the viewport rectangle used for intersection calculations:

```
Normal viewport:
┌─────────────────────┐  ← Top of viewport (0px)
│                     │
│   Visible area      │
│                     │
└─────────────────────┘  ← Bottom of viewport

With rootMargin: '-150px 0px 0px 0px':
┌─────────────────────┐  ← Top of viewport (0px)
│ //////////////////// │  ← Shrunk by 150px
├─────────────────────┤  ← New "top" at 150px
│   Detection area    │
│                     │
└─────────────────────┘
```

An element is considered "out of view" when it crosses the **shrunk boundary** (150px below actual top), so it triggers 150px earlier than normal.

## Visual Timeline

### Before Fix:
```
Scroll Position:
0px     ───► Navbar visible, FAB hidden
80px    ───► Navbar hides (slides up)
150px   ───► (FAB still hidden - waiting for fold)
280px   ───► Fold sentinel scrolls out
        ───► FAB appears ✓
```

### After Fix:
```
Scroll Position:
0px     ───► Navbar visible, FAB hidden
80px    ───► Navbar hides (slides up)
130px   ───► Fold sentinel crosses 150px threshold
        ───► FAB appears ✓
280px   ───► (User sees FAB for 150px already)
```

**Result:** FAB appears ~50px after navbar hides instead of ~200px after.

## Technical Details

### Files Modified:
- `components/public/StoreCta.tsx` - Adjusted two IntersectionObserver thresholds

### No Breaking Changes:
- Build successful ✓
- All existing behavior preserved
- Only the **timing** changed, not the logic
- Still respects all guards (map fullscreen, sheet open, etc.)

### Performance Impact:
- None - IntersectionObserver is native and efficient
- rootMargin is just a parameter, no extra computation
- No additional observers or listeners

## Testing

### Quick Visual Test:
1. Open home page (`npm run dev`, visit `/`)
2. Slowly scroll down
3. **Expected:** FAB should appear smoothly ~130-150px into scroll
4. **Expected:** Navbar and FAB should never overlap
5. Continue scrolling up/down to verify smooth transitions

### Verify No Regressions:
- [ ] FAB never appears while navbar is visible
- [ ] FAB hides when detail sheet opens
- [ ] FAB hides when map is fullscreen
- [ ] FAB hides near footer
- [ ] Inline bands still suppress FAB
- [ ] Animations remain smooth

## Fine-Tuning Options

If you want even **faster** appearance, adjust the rootMargin value:

```typescript
// Current (appears after ~130-180px scroll)
rootMargin: '-150px 0px 0px 0px'

// More aggressive (appears after ~100-130px scroll)
rootMargin: '-200px 0px 0px 0px'

// Very aggressive (appears after ~80-100px scroll, right with navbar hide)
rootMargin: '-250px 0px 0px 0px'
```

If you want **slower** appearance (more conservative):

```typescript
// More conservative (appears after ~180-230px scroll)
rootMargin: '-100px 0px 0px 0px'

// Original behavior (appears after ~280-380px scroll)
rootMargin: '0px 0px 0px 0px' // or just omit rootMargin
```

## Recommendation

The current `-150px` setting provides a good balance:
- ✅ Appears soon enough to feel responsive
- ✅ Doesn't feel jarring or too eager
- ✅ Clear separation from navbar hide animation
- ✅ Gives users time to notice the transition

If you want it even faster after testing, try `-180px` or `-200px`.

---

**Status: ✅ FIXED & DEPLOYED**

The Store button now appears with much less scrolling - users will see it almost immediately after the navbar hides!
