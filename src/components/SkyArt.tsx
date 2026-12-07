/**
 * メインビジュアルの背景図柄（写真の代わり）。大圏航路の弧と、ウェイポイントの記号。
 * クリームの地に、ロゴと同じこげ茶の細い線で描く。装飾なので支援技術からは隠す。
 */
export const SkyArt = ({ className = '' }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 1200 600"
    preserveAspectRatio="xMidYMid slice"
    className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
  >
    <g fill="none" stroke="#6b4426" strokeOpacity="0.22" strokeWidth="1.5">
      <path d="M-40 520 Q 420 120 1240 260" />
      <path d="M-40 600 Q 600 260 1240 420" strokeDasharray="2 10" strokeLinecap="round" />
      <path d="M160 640 Q 640 40 1240 120" />
    </g>
    <g fill="none" stroke="#a0612a" strokeOpacity="0.8" strokeWidth="2" className="max-sm:hidden">
      <path d="M760 262 l10 -17 l10 17 z" />
      <path d="M1040 225 l10 -17 l10 17 z" />
      <circle cx="905" cy="300" r="7" />
    </g>
  </svg>
)
