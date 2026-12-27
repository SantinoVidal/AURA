type BrandProps = {
  className?: string;
  size?: 'default' | 'large' | 'compact';
  tone?: 'light' | 'inverse';
};

export default function Brand({ className = '', size = 'default', tone = 'inverse' }: BrandProps) {
  const outer = tone === 'light' ? '#0B132B' : '#FFFFFF';
  return (
    <span className={`brand brand--${size} brand--${tone} ${className}`.trim()} role="img" aria-label="AURA">
      <svg className="brand-symbol" viewBox="0 0 190 180" aria-hidden="true" focusable="false">
        <polygon points="95,5 12,175 72,148 52,148 95,48 138,148 118,148 178,175" fill={outer} />
        <polygon points="95,38 72,118 95,103 95,172" fill="#6FFFE9" />
        <polygon points="95,38 118,118 95,103 95,172" fill="#5BC0BE" />
      </svg>
      <span className="brand-wordmark" aria-hidden="true">AURA</span>
    </span>
  );
}
