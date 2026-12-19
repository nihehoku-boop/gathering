'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AlertCircle, CheckCircle, Info, AlertTriangle } from 'lucide-react'

interface AlertDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message: string
  type?: 'info' | 'success' | 'warning' | 'error'
  confirmText?: string
  cancelText?: string
  onConfirm?: () => void
  onCancel?: () => void
  showCancel?: boolean
}

export default function AlertDialog({
  open,
  onOpenChange,
  title,
  message,
  type = 'info',
  confirmText = 'OK',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  showCancel = false,
}: AlertDialogProps) {
  if (!open) return null

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm()
    }
    onOpenChange(false)
  }

  const handleCancel = () => {
    if (onCancel) {
      onCancel()
    }
    onOpenChange(false)
  }

  const icons = {
    info: <Info className="h-5 w-5 text-[var(--info-color)]" />,
    success: <CheckCircle className="h-5 w-5 text-[var(--accent-text)]" />,
    warning: <AlertTriangle className="h-5 w-5 text-[var(--warning-color)]" />,
    error: <AlertCircle className="h-5 w-5 text-[var(--danger-color)]" />,
  }

  const iconColors = {
    info: 'bg-[#7C93FF]/10',
    success: 'bg-[#FFD45C]/10',
    warning: 'bg-[#FFA94D]/10',
    error: 'bg-[#E5484D]/10',
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fade-in">
      <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)] animate-scale-in">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-full ${iconColors[type]}`}>
              {icons[type]}
            </div>
            <CardTitle className="text-[var(--text-primary)]">{title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-[var(--text-secondary)]">{message}</p>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          {showCancel && (
            <Button
              variant="outline"
              onClick={handleCancel}
              className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition rounded-full"
            >
              {cancelText}
            </Button>
          )}
          <Button
            onClick={handleConfirm}
            className={`smooth-transition rounded-full ${
              type === 'error'
                ? 'bg-[var(--danger-color)] hover:bg-[var(--danger-color)] text-[var(--accent-ink)]'
                : type === 'warning'
                ? 'bg-[var(--warning-color)] hover:bg-[#E68900] text-[var(--accent-ink)]'
                : type === 'success'
                ? 'bg-[var(--accent-color)] hover:bg-[var(--accent-color)] text-[var(--accent-ink)]'
                : 'accent-button text-[var(--accent-ink)]'
            }`}
          >
            {confirmText}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}



