import type { CSSProperties } from 'react';

type BrandProps = {
  className?: string;
  size?: 'default' | 'large' | 'compact';
  tone?: 'light' | 'inverse';
};

export default function Brand({ className = '', size = 'default', tone = 'inverse' }: BrandProps) {
  return (
    <span className={`brand brand--${size} brand--${tone} ${className}`.trim()} role="img" aria-label="AURA">
      <svg className="brand-symbol" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 82 48 14 84 82" stroke="currentColor" strokeWidth="6.5" />
          <path d="M29 59h38" stroke="currentColor" strokeWidth="5.5" />
          <path d="m31 70 15-15 10 7 17-19" stroke="#5BC0BE" strokeWidth="5.5" />
          <path d="M62 43h11v11" stroke="#6FFFE9" strokeWidth="4.5" />
        </g>
      </svg>
      <span className="brand-wordmark" aria-hidden="true">AURA</span>
    </span>
  );
}
