// Kept out of the client-only controls module so server components get the real strings
/** Shared button looks, so every page uses the same three kinds of button. */
export const btn = {
  primary:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--accent-color)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-color-hover)] disabled:cursor-not-allowed disabled:opacity-50',
  ghost:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--border-color)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary)] disabled:cursor-not-allowed disabled:opacity-50',
  icon:
    'inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-color)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary)] disabled:cursor-not-allowed disabled:opacity-50',
  danger:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--danger-color)] px-4 text-sm font-medium text-[var(--danger-color)] transition-colors hover:bg-[var(--danger-color)] hover:text-white disabled:cursor-not-allowed disabled:opacity-50',
}
