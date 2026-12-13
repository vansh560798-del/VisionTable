interface VisionStackLogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'forest' | 'cream';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 26, text: 'text-[16px]' },
  md: { box: 32, text: 'text-[19px]' },
  lg: { box: 38, text: 'text-[22px]' },
} as const;

export function VisionStackLogo({
  variant = 'full',
  size = 'md',
  tone = 'auto',
  className = '',
}: VisionStackLogoProps) {
  const { box, text } = SIZE_MAP[size];

  const markBgClass =
    tone === 'cream'
      ? 'bg-[#F4F0E6]'
      : tone === 'forest'
      ? 'bg-[#142B24]'
      : 'bg-accent';

  const primaryStroke =
    tone === 'cream'
      ? '#142B24'
      : tone === 'forest'
      ? '#F4F0E6'
      : 'var(--primary-text)';

  const secondaryAccent =
    tone === 'cream'
      ? '#244638'
      : tone === 'forest'
      ? '#B6C99B'
      : 'var(--color-sage)';

  const wordmarkColor =
    tone === 'cream'
      ? 'text-[#F4F0E6]'
      : tone === 'forest'
      ? 'text-[#142B24]'
      : 'text-ink';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <span
        style={{ width: box, height: box }}
        className={`inline-flex items-center justify-center rounded-[10px] shrink-0 transition-colors ${markBgClass}`}
        aria-hidden="true"
      >
        <svg
          width={Math.round(box * 0.62)}
          height={Math.round(box * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Upper stacked bridge plane */}
          <path
            d="M5.5 5.25H18.5"
            stroke={tone === 'auto' ? 'var(--primary-text)' : secondaryAccent}
            strokeOpacity={tone === 'auto' ? 0.55 : 0.9}
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Geometric interconnected V stack */}
          <path
            d="M4.75 8.5L12 19.25L19.25 8.5"
            stroke={primaryStroke}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Inner interlocking node */}
          <path
            d="M9.25 10L12 14.1L14.75 10"
            stroke={tone === 'auto' ? 'var(--primary-text)' : secondaryAccent}
            strokeOpacity={tone === 'auto' ? 0.72 : 0.95}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {variant === 'full' && (
        <span
          className={`font-heading font-bold tracking-[-0.03em] leading-none lowercase ${text} ${wordmarkColor}`}
        >
          visionstack
        </span>
      )}
    </span>
  );
}
