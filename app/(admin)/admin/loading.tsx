import { PageSkeleton } from '@/components/admin/loaders'

// Route-level fallback for admin pages without their own loading UI.
export default function AdminLoading() {
  return <PageSkeleton />
}
