'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Building2,
  Car,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  MapPin,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import ConfirmModal from '@/components/admin/ConfirmModal'

const links: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/admin', label: 'لوحة التحكم', icon: LayoutDashboard },
  { href: '/admin/sales-points', label: 'نقاط البيع', icon: MapPin },
  { href: '/admin/cities', label: 'المدن والمناطق', icon: Building2 },
  { href: '/admin/neighborhoods', label: 'الأحياء', icon: House },
  { href: '/admin/settings', label: 'الإعدادات', icon: Settings },
]

/*
 * NavContent — the shared navigation list rendered inside both the desktop
 * sidebar and the mobile Sheet. `onNavigate` lets the mobile drawer close
 * itself after a link is tapped (event delegation on the <nav>).
 */
function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="flex-1 space-y-1" onClick={onNavigate}>
      {links.map((link) => {
        const isActive = pathname === link.href || (link.href !== '/admin' && pathname.startsWith(link.href))
        const Icon = link.icon
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-4 py-2 text-sm transition active:scale-[0.99] ${
              isActive
                ? 'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary)] before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-[var(--color-primary)]'
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-background)] hover:text-[var(--color-text)]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{link.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default function Sidebar() {
  const [open, setOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const router = useRouter()

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' })
    router.push('/admin/login')
  }

  // Close the mobile drawer first so only one dialog is open.
  function askLogout() {
    setOpen(false)
    setConfirmLogout(true)
  }

  const brand = (
    <Link href="/admin" className="mb-8 flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[var(--color-on-primary)]">
        <Car className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-base font-semibold text-[var(--color-text)]">Special Car</span>
        <span className="block text-xs text-[var(--color-text-secondary)]">لوحة التحكم</span>
      </span>
    </Link>
  )

  const logoutButton = (
    <button
      type="button"
      onClick={askLogout}
      className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-4 py-2 text-sm text-[var(--color-error)] transition hover:bg-[var(--color-error-soft)] active:scale-[0.99]"
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>تسجيل الخروج</span>
    </button>
  )

  return (
    <>
      {/* Mobile top bar — replaces the sidebar below the `md` breakpoint */}
      <div className="md:hidden sticky top-0 z-[var(--z-sticky)] flex items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
        <span className="flex items-center gap-2 text-lg font-semibold text-[var(--color-primary)]">
          <Car className="h-5 w-5" aria-hidden="true" />
          لوحة التحكم
        </span>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="فتح القائمة">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          {/*
            side="right" gives the physical slide-in-from-right animation, but its
            logical `end-0` anchor flips to the left edge under dir="rtl". Neutralize
            it (`end-auto`) and pin to the physical right edge so the drawer both
            anchors and slides from the right — matching the desktop sidebar.
          */}
          <SheetContent side="right" className="flex flex-col p-6 end-auto right-0">
            <SheetTitle className="sr-only">قائمة التنقل</SheetTitle>
            <div onClick={() => setOpen(false)}>{brand}</div>
            <NavContent onNavigate={() => setOpen(false)} />
            {logoutButton}
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop sidebar. Sticky so navigation stays visible on long lists. */}
      <aside className="hidden md:flex w-64 shrink-0 h-screen md:sticky md:top-0 bg-[var(--color-surface)] border-e border-[var(--color-border)] p-6 flex-col">
        {brand}
        <NavContent />
        {logoutButton}
      </aside>

      <ConfirmModal
        isOpen={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        title="تسجيل الخروج"
        message="هل تريد تسجيل الخروج من لوحة التحكم؟"
        confirmLabel="تسجيل الخروج"
        loadingLabel="جاري تسجيل الخروج…"
      />
    </>
  )
}
