import AdminMain from '@/components/admin/AdminMain'
import Sidebar from '@/components/admin/Sidebar'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="admin-root flex min-h-screen flex-col md:h-screen md:flex-row md:overflow-hidden bg-[var(--color-background)]">
      <Sidebar />
      <AdminMain>{children}</AdminMain>
    </div>
  )
}
