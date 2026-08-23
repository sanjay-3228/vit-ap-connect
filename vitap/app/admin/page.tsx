import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/admin'
import { AdminLogin } from '@/components/admin/admin-login'

export const metadata = {
  title: 'Admin | VIT-AP Connect',
  robots: { index: false, follow: false },
}

export default async function AdminPage() {
  if (await isAdmin()) {
    redirect('/admin/dashboard')
  }
  return <AdminLogin />
}
