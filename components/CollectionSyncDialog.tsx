'use client'

import { useI18n } from '@/lib/i18n/client'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface CollectionSyncDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isCustomized: boolean
  onConfirm: (preserveCustomizations: boolean) => void
  loading: boolean
}

export default function CollectionSyncDialog({
  open,
  onOpenChange,
  isCustomized,
  onConfirm,
  loading,
}: CollectionSyncDialogProps) {
  const Tx = useI18n().messages.dlg2
  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-[var(--info-color)]" />
            {Tx.updateTitle}
          </CardTitle>
          <CardDescription className="text-[var(--text-secondary)]">
            {isCustomized
              ? Tx.customized
              : Tx.available}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isCustomized && (
            <div className="bg-[#FFA94D]/10 border border-[#FFA94D]/30 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-[var(--warning-color)] flex-shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[var(--warning-color)]">
                    {Tx.customTitle}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    You've made changes to this collection (name, description, items, etc.). 
                    {Tx.customBody}
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="space-y-2">
            <p className="text-sm text-[var(--text-primary)]">
              {isCustomized
                ? Tx.how
                : Tx.confirm}
            </p>
            {isCustomized && (
              <div className="space-y-2 text-sm text-[var(--text-secondary)]">
                <p>• <strong className="text-[var(--text-primary)]">{Tx.fullLabel}</strong> {Tx.fullHint}</p>
                <p>• <strong className="text-[var(--text-primary)]">{Tx.keepLabel}</strong> {Tx.keepHint}</p>
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
          >
            {Tx.cancel}
          </Button>
          {isCustomized ? (
            <>
              <Button
                type="button"
                onClick={() => onConfirm(false)}
                disabled={loading}
                className="bg-[var(--danger-color)] hover:bg-[var(--danger-color)] text-white smooth-transition"
              >
                {loading ? Tx.updating : Tx.full}
              </Button>
              <Button
                type="button"
                onClick={() => onConfirm(true)}
                disabled={loading}
                className="accent-button text-white smooth-transition"
              >
                {loading ? Tx.updating : Tx.keep}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              onClick={() => onConfirm(false)}
              disabled={loading}
              className="accent-button text-white smooth-transition"
            >
              {loading ? Tx.updating : Tx.updateTitle}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}



