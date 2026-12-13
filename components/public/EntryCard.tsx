'use client'

import { toWhatsAppLink, isCallablePhone, type POSEntry } from '@/lib/points'
import { PointBadges, PointTypeTile } from './PointBadges'

interface Props {
  entry: POSEntry
  isSelected?: boolean
  onSelect?: (id: string) => void
}

/*
 * EntryCard — one point inside an expanded region: type tile (VIP star on its
 * corner), name, type/VIP badges and location, then the action icons.
 * The main area is a button (show the point on the map); the action icons are
 * separate links and render only when their data exists.
 */
export default function EntryCard({ entry, isSelected, onSelect }: Props) {
  const phone = (entry.phone ?? '').trim()
  const whatsapp = (entry.whatsapp ?? '').trim()
  const email = (entry.email ?? '').trim()

  const showCall = isCallablePhone(phone) || isCallablePhone(whatsapp)
  const callTarget = isCallablePhone(phone) ? phone : whatsapp
  const showWhatsApp = whatsapp.length > 0
  const showEmail = email.length > 0

  const location = entry.neighborhoodName ? `حي ${entry.neighborhoodName}` : entry.extraLabel

  return (
    <div
      className={[
        'cv-entry flex items-center gap-2 rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-2.5 transition-[border-color,background-color,box-shadow] duration-[var(--dur-fast)] sm:p-3',
        isSelected
          ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
          : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-sm)]',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={() => onSelect?.(entry._id)}
        disabled={!onSelect}
        aria-label={`عرض ${entry.displayName} على الخريطة`}
        className="press flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-sm)] p-0.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <PointTypeTile type={entry.type} vip={entry.vip} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-[var(--color-text)]">{entry.displayName}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <PointBadges type={entry.type} vip={entry.vip} />
            <span className="truncate text-xs text-[var(--color-text-secondary)]">
              {entry.cityName}
              {location ? ` • ${location}` : ''}
            </span>
          </span>
        </span>
      </button>

      {/* Actions */}
      <div className="flex shrink-0 items-center">
        <ActionIcon
          label="الاتجاهات"
          href={entry.googleMapUrl}
          external
          className="hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
        >
          <path d="M9 20 3 17V4l6 3M9 7l6 3 6-3v13l-6 3-6-3Zm0 0v13m6-10v13" />
        </ActionIcon>

        {showCall && (
          <ActionIcon
            label="اتصال"
            href={`tel:${callTarget.replace(/\s+/g, '')}`}
            className="hover:bg-[var(--color-success-soft)] hover:text-[var(--color-success)]"
          >
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />
          </ActionIcon>
        )}

        {showWhatsApp && (
          <ActionIcon
            label="واتساب"
            href={toWhatsAppLink(whatsapp)}
            external
            className="hover:bg-[var(--color-success-soft)] hover:text-[var(--color-success)]"
          >
            <path d="M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.5A10 10 0 1 0 12 2Z" />
            <path d="M8.5 8.2c.2-.5.4-.5.6-.5h.5c.2 0 .4 0 .6.5l.7 1.6c.1.2 0 .4 0 .5l-.4.5c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 1.8 1 .6 1.3.5 1.5.4l.5-.6c.2-.2.4-.2.6-.1l1.5.8c.2.1.4.2.4.4 0 .2 0 .9-.3 1.3-.3.4-1 .8-1.5.8s-1.6.1-3.3-.7c-2-1-3.3-3-3.4-3.2-.1-.2-.8-1.1-.8-2 0-.9.5-1.4.7-1.6Z" />
          </ActionIcon>
        )}

        {showEmail && (
          <ActionIcon
            label="بريد"
            href={`mailto:${email}`}
            className="hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)]"
          >
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m2 6 10 7L22 6" />
          </ActionIcon>
        )}
      </div>
    </div>
  )
}

function ActionIcon({
  href,
  label,
  external,
  className = '',
  children,
}: {
  href: string
  label: string
  external?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={[
        'press flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-secondary)]',
        className,
      ].join(' ')}
    >
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {children}
      </svg>
    </a>
  )
}
