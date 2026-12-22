'use client'

import { useI18n } from '@/lib/i18n/client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn, signOut, useSession } from 'next-auth/react'
import { AlertTriangle, Check, Download, Eye, EyeOff, Mail, Moon, RotateCcw, Sparkles, Sun, Trash2, UserRound } from 'lucide-react'
import AppShell from '@/components/AppShell'
import AlertDialog from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { Segmented, SettingRow, SettingsSection, Switch, btn } from '@/components/ui/controls'
import { useTheme } from '@/components/ThemeProvider'
import { useToast } from '@/components/Toaster'
import { useAlert } from '@/hooks/useAlert'
import { hexToHsl } from '@/lib/color-utils'
import { ACCENT_COLORS, DEFAULT_ACCENT, accentHover, normalizeAccent } from '@/lib/accent'
import { cn } from '@/lib/utils'
import BackLink from '@/components/ui/BackLink'

const SECTIONS = [
  { id: 'appearance', label: 'secAppearance' as const },
  { id: 'collections', label: 'secCollections' as const },
  { id: 'notifications', label: 'secNotifications' as const },
  { id: 'account', label: 'secAccount' as const },
  { id: 'data', label: 'secData' as const },
  { id: 'danger', label: 'secDanger' as const },
] as const

const fieldClass =
  'h-11 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-hover)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-color)_45%,transparent)]'

function applyAccent(color: string) {
  const root = document.documentElement.style
  root.setProperty('--accent-color', color)
  root.setProperty('--accent-color-hover', accentHover(color))
  root.setProperty('--ring', hexToHsl(color))
  try {
    localStorage.setItem('accentColor', color)
  } catch {
    // Private mode: the colour still applies for this visit
  }
  window.dispatchEvent(new CustomEvent('accent-color-changed', { detail: { color } }))
}

interface Prefs {
  accentColor: string
  enableGoldenAccents: boolean
  autoRemoveFromWishlist: boolean
  spotlightCollectionId: string | null
  notifyNewVolumes: boolean
  emailNewVolumes: boolean
}

export default function SettingsPage() {
  const router = useRouter()
  const { data: session, status, update } = useSession()
  const { theme, setTheme } = useTheme()
  const toast = useToast()
  const { alertDialog, showConfirm, closeAlert } = useAlert()
  const S = useI18n().messages.settings

  const [prefs, setPrefs] = useState<Prefs | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [collections, setCollections] = useState<Array<{ id: string; name: string }>>([])
  const [showProgressInSidebar, setShowProgressInSidebar] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState<string>('appearance')

  // Password form
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  // Verification mail
  const [verifySent, setVerifySent] = useState(false)
  const [verifySending, setVerifySending] = useState(false)

  // Account deletion
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteEmail, setDeleteEmail] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [profileRes, collectionsRes] = await Promise.all([fetch('/api/user/profile'), fetch('/api/collections')])
      if (!profileRes.ok) throw new Error()
      const data = await profileRes.json()
      setPrefs({
        accentColor: normalizeAccent(data.accentColor),
        enableGoldenAccents: data.enableGoldenAccents !== false,
        autoRemoveFromWishlist: data.autoRemoveFromWishlist !== false,
        spotlightCollectionId: data.spotlightCollectionId || null,
        notifyNewVolumes: data.notifyNewVolumes !== false,
        emailNewVolumes: data.emailNewVolumes === true,
      })
      if (collectionsRes.ok) {
        const list = await collectionsRes.json()
        if (Array.isArray(list)) {
          setCollections(
            list.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name))
          )
        }
      }
    } catch {
      setLoadError(true)
    }
  }, [])

  // Load once per signed-in user; session refreshes after saving must not reset the form
  const userId = session?.user?.id
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/signin?callbackUrl=/settings')
  }, [status, router])
  useEffect(() => {
    if (userId) load()
  }, [userId, load])

  useEffect(() => {
    setShowProgressInSidebar(localStorage.getItem('showProgressInSidebar') !== 'false')
  }, [])

  // Highlight the section in view
  useEffect(() => {
    if (!prefs) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActiveSection(visible[0].target.id)
      },
      { rootMargin: '-120px 0px -55% 0px' }
    )
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [prefs])

  /** Save one preference at once; roll back and say so if the server refuses. */
  const savePref = async <K extends keyof Prefs>(key: K, value: Prefs[K], message: string) => {
    if (!prefs) return
    const previous = prefs[key]
    setPrefs({ ...prefs, [key]: value })
    if (key === 'accentColor') applyAccent(value as string)
    setPending(key)
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error)
      window.dispatchEvent(new CustomEvent('settings-updated', { detail: { [key]: value } }))
      if (key === 'accentColor') update()
      toast.success(message)
    } catch (error) {
      setPrefs((p) => (p ? { ...p, [key]: previous } : p))
      if (key === 'accentColor') applyAccent(previous as string)
      toast.error(error instanceof Error && error.message ? error.message : 'Not saved. Please try again.')
    } finally {
      setPending(null)
    }
  }

  const setSidebarProgress = (enabled: boolean) => {
    setShowProgressInSidebar(enabled)
    localStorage.setItem('showProgressInSidebar', String(enabled))
    window.dispatchEvent(new CustomEvent('settings-updated', { detail: { showProgressInSidebar: enabled } }))
    toast.success(enabled ? S.progressOn : S.progressOff)
  }

  const restartTour = () => {
    if (!session?.user?.id) return
    const id = session.user.id
    localStorage.removeItem(`onboarding_completed_${id}`)
    ;['create-collection', 'browse-recommended', 'explore-community'].forEach((step) => localStorage.removeItem(`onboarding_step_${step}_${id}`))
    window.dispatchEvent(new CustomEvent('onboarding:restart'))
    router.push('/')
  }

  const resetPreferences = async () => {
    const ok = await showConfirm({
      title: S.resetTitle,
      message: S.resetBody,
      type: 'warning',
      confirmText: S.resetPrefs,
      cancelText: S.keep,
    })
    if (!ok) return
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accentColor: DEFAULT_ACCENT,
          themeMode: 'dark',
          enableGoldenAccents: true,
          autoRemoveFromWishlist: true,
          spotlightCollectionId: null,
          notifyNewVolumes: true,
          emailNewVolumes: false,
        }),
      })
      if (!res.ok) throw new Error()
      localStorage.removeItem('showProgressInSidebar')
      setShowProgressInSidebar(true)
      setTheme('dark')
      applyAccent(DEFAULT_ACCENT)
      setPrefs({ accentColor: DEFAULT_ACCENT, enableGoldenAccents: true, autoRemoveFromWishlist: true, spotlightCollectionId: null, notifyNewVolumes: true, emailNewVolumes: false })
      window.dispatchEvent(new CustomEvent('settings-updated', { detail: {} }))
      update()
      toast.success(S.resetDone)
    } catch {
      toast.error(S.resetFailed)
    }
  }

  const pwProblem = useMemo(() => {
    if (!pw.next) return ''
    if (pw.next.length < 10) return S.pwShort
    if (pw.confirm && pw.confirm !== pw.next) return S.pwDiffer
    return ''
  }, [pw])

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pwProblem || pw.next !== pw.confirm) {
      setPwError(pwProblem || S.pwTwice)
      return
    }
    setPwSaving(true)
    setPwError('')
    try {
      const res = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.next }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || data.message || S.pwFailed)
      // The new password ends every other session; sign this one in again so it stays
      if (session?.user?.email) await signIn('credentials', { email: session.user.email, password: pw.next, redirect: false })
      setPw({ current: '', next: '', confirm: '' })
      toast.success(S.pwChanged)
    } catch (error) {
      setPwError(error instanceof Error ? error.message : S.pwFailed)
    } finally {
      setPwSaving(false)
    }
  }

  const sendVerification = async () => {
    if (!session?.user?.email) return
    setVerifySending(true)
    try {
      const res = await fetch('/api/auth/verify-email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: session.user.email }),
      })
      if (!res.ok) throw new Error()
      setVerifySent(true)
    } catch {
      toast.error(S.mailFailed)
    } finally {
      setVerifySending(false)
    }
  }

  const closeDelete = () => {
    setDeleteOpen(false)
    setDeleteEmail('')
    setDeletePassword('')
    setDeleteError('')
  }

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    const email = session?.user?.email
    if (!email) return
    if (deleteEmail.trim().toLowerCase() !== email.toLowerCase()) {
      setDeleteError(S.wrongEmail)
      return
    }
    setDeleting(true)
    setDeleteError('')
    try {
      const res = await fetch('/api/user/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmEmail: deleteEmail.trim(), password: deletePassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || S.deleteFailed)
      await signOut({ callbackUrl: '/' })
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : S.deleteFailed)
      setDeleting(false)
    }
  }

  const email = session?.user?.email || ''
  const verified = Boolean(session?.user?.emailVerified)
  const spotlightMissing = Boolean(prefs?.spotlightCollectionId && collections.length > 0 && !collections.some((c) => c.id === prefs.spotlightCollectionId))

  return (
    <AppShell>
      <BackLink />
      <PageHeader title={S.title} description={S.lead} />

      <div className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)] xl:gap-14">
        <nav aria-label={S.sectionsLabel} className="hidden lg:block">
          <ul className="sticky top-28 space-y-1">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={cn(
                    'block rounded-full px-4 py-2 text-sm font-medium transition-colors',
                    activeSection === s.id
                      ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    s.id === 'danger' && activeSection !== s.id && 'text-[var(--danger-color)]'
                  )}
                >
                  {S[s.label as 'secAppearance']}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 max-w-3xl space-y-10">
          {loadError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[var(--bg-secondary)] px-5 py-4">
              <p className="text-sm text-[var(--text-secondary)]">{S.loadFailed}</p>
              <button type="button" className={btn.ghost} onClick={load}>
                {S.retry}
              </button>
            </div>
          )}

          {!prefs && !loadError && (
            <div className="space-y-4" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-[22px] bg-[var(--bg-secondary)]" />
              ))}
            </div>
          )}

          {prefs && (
            <>
              <SettingsSection id="appearance" title={S.secAppearance} description={S.appearanceHint}>
                <SettingRow title={S.theme} help={S.themeHint}>
                  <Segmented
                    label={S.theme}
                    value={theme}
                    onChange={(value) => setTheme(value)}
                    options={[
                      { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="h-4 w-4" aria-hidden="true" /> {S.dark}</span> },
                      { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="h-4 w-4" aria-hidden="true" /> {S.light}</span> },
                    ]}
                  />
                </SettingRow>
                <SettingRow title={S.accent} help={S.accentHint} stack>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div role="radiogroup" aria-label={S.accent} className="flex flex-wrap gap-2.5">
                      {ACCENT_COLORS.map((c) => {
                        const selected = prefs.accentColor === c.value
                        return (
                          <button
                            key={c.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={c.name}
                            title={c.name}
                            disabled={pending === 'accentColor'}
                            onClick={() => !selected && savePref('accentColor', c.value, `Accent set to ${c.name}`)}
                            className={cn(
                              'flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-105 disabled:opacity-60',
                              selected && 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-secondary)]'
                            )}
                            style={{ backgroundColor: c.value }}
                          >
                            {selected && <Check className="h-5 w-5 text-[#1C1D22]" aria-hidden="true" />}
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-primary)] px-4 py-3" aria-hidden="true">
                      <span className="inline-flex h-8 items-center rounded-full bg-[var(--accent-color)] px-3 text-xs font-semibold text-[var(--accent-ink)]">{S.button}</span>
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-[var(--track-color)]">
                        <div className="h-full w-2/3 rounded-full bg-[var(--accent-color)]" />
                      </div>
                      <span className="text-sm font-extrabold text-[var(--text-primary)]">66%</span>
                    </div>
                  </div>
                </SettingRow>
              </SettingsSection>

              <SettingsSection id="collections" title={S.secCollections} description={S.collectionsHint}>
                <SettingRow title={S.gold} help={S.goldHint}>
                  <Switch
                    label={S.gold}
                    checked={prefs.enableGoldenAccents}
                    disabled={pending === 'enableGoldenAccents'}
                    onChange={(v) => savePref('enableGoldenAccents', v, v ? S.goldOn : S.goldOff)}
                  />
                </SettingRow>
                <SettingRow title={S.autoRemove} help={S.autoRemoveHint}>
                  <Switch
                    label={S.autoRemove}
                    checked={prefs.autoRemoveFromWishlist}
                    disabled={pending === 'autoRemoveFromWishlist'}
                    onChange={(v) => savePref('autoRemoveFromWishlist', v, v ? S.autoRemoveOn : S.autoRemoveOff)}
                  />
                </SettingRow>
                <SettingRow title={S.spotlight} help={S.spotlightHint}>
                  <select
                    aria-label={S.spotlightLabel}
                    value={prefs.spotlightCollectionId || ''}
                    disabled={pending === 'spotlightCollectionId'}
                    onChange={(e) => {
                      const id = e.target.value || null
                      const name = collections.find((c) => c.id === id)?.name
                      savePref('spotlightCollectionId', id, name ? S.spotlightSet.replace('{name}', name) : S.spotlightNone)
                    }}
                    className={cn(fieldClass, 'w-full cursor-pointer sm:w-64')}
                  >
                    <option value="">{S.spotlightNone}</option>
                    {spotlightMissing && <option value={prefs.spotlightCollectionId!}>{S.deletedCollection}</option>}
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </SettingRow>
                <SettingRow title={S.sidebarProgress} help={S.deviceOnly}>
                  <Switch label={S.sidebarProgress} checked={showProgressInSidebar} onChange={setSidebarProgress} />
                </SettingRow>
                <SettingRow title={S.tour} help={S.tourHint}>
                  <button type="button" className={btn.ghost} onClick={restartTour}>
                    <Sparkles className="h-4 w-4" aria-hidden="true" /> {S.tourStart}
                  </button>
                </SettingRow>
              </SettingsSection>

              <SettingsSection
                id="notifications"
                title={S.secNotifications}
                description={S.notifyHint}
              >
                <SettingRow title={S.bell} help={S.bellHint}>
                  <Switch
                    label={S.bell}
                    checked={prefs.notifyNewVolumes}
                    disabled={pending === 'notifyNewVolumes'}
                    onChange={(v) => savePref('notifyNewVolumes', v, v ? S.bellOn : S.bellOff)}
                  />
                </SettingRow>
                <SettingRow
                  title={S.emailToo}
                  help={verified ? S.emailTooHint.replace('{email}', session?.user?.email ?? '') : S.emailConfirmFirst}
                >
                  <Switch
                    label={S.emailToo}
                    checked={prefs.emailNewVolumes && verified}
                    disabled={!verified || pending === 'emailNewVolumes'}
                    onChange={(v) => savePref('emailNewVolumes', v, v ? S.emailOn : S.emailOff)}
                  />
                </SettingRow>
              </SettingsSection>

              <SettingsSection id="account" title={S.secAccount}>
                <SettingRow
                  title={S.email}
                  help={
                    verified ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" /> {S.emailConfirmed.replace('{email}', email ?? '')}
                      </span>
                    ) : verifySent ? (
                      S.emailSent.replace('{email}', email ?? '')
                    ) : (
                      S.emailUnconfirmed.replace('{email}', email ?? '')
                    )
                  }
                >
                  {!verified && !verifySent && (
                    <button type="button" className={btn.ghost} onClick={sendVerification} disabled={verifySending}>
                      <Mail className="h-4 w-4" aria-hidden="true" /> {verifySending ? S.sending : S.sendLink}
                    </button>
                  )}
                </SettingRow>
                <SettingRow title={S.publicProfile} help={S.publicProfileHint}>
                  <Link href="/profile" className={btn.ghost}>
                    <UserRound className="h-4 w-4" aria-hidden="true" /> {S.editProfile}
                  </Link>
                </SettingRow>
                <SettingRow title={S.password} help={S.passwordHint} stack>
                  <form onSubmit={changePassword} className="grid gap-3 sm:grid-cols-3" noValidate>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{S.pwCurrent}</span>
                      <input
                        type={showPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={pw.current}
                        onChange={(e) => setPw({ ...pw, current: e.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{S.pwNew}</span>
                      <input
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={pw.next}
                        onChange={(e) => setPw({ ...pw, next: e.target.value })}
                        aria-describedby="pw-hint"
                        className={fieldClass}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{S.pwNewAgain}</span>
                      <input
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={pw.confirm}
                        onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
                      <p id="pw-hint" className={cn('text-sm', pwError || pwProblem ? 'text-[var(--danger-color)]' : 'text-[var(--text-muted)]')} role={pwError ? 'alert' : undefined}>
                        {pwError || pwProblem || S.pwRule}
                      </p>
                      <div className="flex items-center gap-2">
                        <button type="button" className={btn.icon} onClick={() => setShowPw((v) => !v)} aria-label={showPw ? S.pwHide : S.pwShow}>
                          {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button type="submit" className={btn.primary} disabled={pwSaving || !pw.current || !pw.next || !pw.confirm}>
                          {pwSaving ? S.changing : S.pwChange}
                        </button>
                      </div>
                    </div>
                  </form>
                </SettingRow>
              </SettingsSection>

              <SettingsSection id="data" title={S.secData} description={S.dataHint}>
                <SettingRow title={S.download} help={S.downloadHint}>
                  <div className="flex gap-2">
                    <a href="/api/collections/export?format=json" className={btn.ghost} download>
                      <Download className="h-4 w-4" aria-hidden="true" /> JSON
                    </a>
                    <a href="/api/collections/export?format=csv" className={btn.ghost} download>
                      <Download className="h-4 w-4" aria-hidden="true" /> CSV
                    </a>
                  </div>
                </SettingRow>
                <SettingRow title={S.resetPrefs} help={S.resetHint}>
                  <button type="button" className={btn.ghost} onClick={resetPreferences}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" /> {S.reset}
                  </button>
                </SettingRow>
              </SettingsSection>

              <SettingsSection id="danger" title={S.secDanger} tone="danger">
                <SettingRow
                  title={S.deleteTitle}
                  help={S.deleteHint}
                >
                  <button type="button" className={btn.danger} onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> {S.secDanger}
                  </button>
                </SettingRow>
              </SettingsSection>
            </>
          )}
        </div>
      </div>

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title" onKeyDown={(e) => e.key === 'Escape' && !deleting && closeDelete()}>
          <form onSubmit={deleteAccount} className="w-full max-w-md rounded-[26px] bg-[var(--bg-secondary)] p-6 sm:p-7">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--danger-color)_16%,transparent)] text-[var(--danger-color)]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 id="delete-title" className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
              {S.deleteConfirmTitle}
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {S.deleteBody1} <span className="font-semibold text-[var(--text-primary)]">{email}</span> {S.deleteBody2}
            </p>
            <div className="mt-5 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{S.email}</span>
                <input type="email" autoComplete="off" autoFocus value={deleteEmail} onChange={(e) => setDeleteEmail(e.target.value)} className={fieldClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{S.password}</span>
                <input type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} className={fieldClass} />
              </label>
              {deleteError && (
                <p role="alert" className="text-sm text-[var(--danger-color)]">
                  {deleteError}
                </p>
              )}
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className={btn.ghost} onClick={closeDelete} disabled={deleting}>
                {S.keepAccount}
              </button>
              <button
                type="submit"
                disabled={deleting || !deleteEmail || !deletePassword}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--danger-color)] px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> {deleting ? S.deleting : S.deleteForGood}
              </button>
            </div>
          </form>
        </div>
      )}

      <AlertDialog
        open={alertDialog.open}
        onOpenChange={(open) => !open && closeAlert()}
        title={alertDialog.title}
        message={alertDialog.message}
        type={alertDialog.type}
        confirmText={alertDialog.confirmText}
        cancelText={alertDialog.cancelText}
        showCancel={alertDialog.showCancel}
        onConfirm={alertDialog.onConfirm}
        onCancel={alertDialog.onCancel}
      />
    </AppShell>
  )
}
