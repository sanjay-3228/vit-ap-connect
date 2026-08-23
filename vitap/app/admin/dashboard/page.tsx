import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/admin'
import { AdminDashboard } from '@/components/admin/admin-dashboard'

export const metadata = {
  title: 'Dashboard | VIT-AP Connect Admin',
  robots: { index: false, follow: false },
}

export default async function DashboardPage() {
  if (!(await isAdmin())) {
    redirect('/admin')
  }
  return <AdminDashboard />
}
