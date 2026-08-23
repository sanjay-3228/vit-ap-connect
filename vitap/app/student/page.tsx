import type { Metadata } from 'next'
import { Flow } from '@/components/flow'

export const metadata: Metadata = {
  title: 'VIT-AP Connect · Student',
  description: 'Campus-only student connection for VIT-AP, available within 4 km of campus.',
}

export default function StudentPage() {
  return <Flow />
}
