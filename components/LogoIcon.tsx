/**
 * Colletro mark: three spines on a shelf, the last one leaning.
 * Drawn as SVG so it stays sharp and follows the theme.
 */

interface LogoIconProps {
  className?: string
  width?: number
  height?: number
}

export default function LogoIcon({ className = '', width = 24, height = 24 }: LogoIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={width}
      height={height}
      className={className}
      role="img"
      aria-label="Colletro"
    >
      <rect width="32" height="32" rx="9" fill="#FFD45C" />
      <rect x="7.5" y="8" width="4.2" height="16" rx="1.4" fill="#1C1D22" />
      <rect x="13.4" y="11" width="4.2" height="13" rx="1.4" fill="#1C1D22" />
      <rect x="19.6" y="9.2" width="4.2" height="15" rx="1.4" fill="#1C1D22" transform="rotate(14 21.7 24)" />
      <rect x="6" y="24.4" width="20" height="1.8" rx="0.9" fill="#1C1D22" />
    </svg>
  )
}
