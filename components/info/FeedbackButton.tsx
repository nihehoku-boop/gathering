'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Bug } from 'lucide-react'
import BugReportDialog from '@/components/BugReportDialog'
import { btn } from '@/components/ui/controls'

/** Opens the feedback dialog; signed-out visitors are sent to sign in first */
export default function FeedbackButton({ label }: { label: string }) {
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)
  if (!session?.user) {
    return (
      <Link href="/auth/signin" className={btn.ghost}>
        <Bug className="h-4 w-4" />
        {label}
      </Link>
    )
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn.ghost}>
        <Bug className="h-4 w-4" />
        {label}
      </button>
      <BugReportDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
