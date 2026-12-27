type BrandProps = {
  className?: string;
  size?: 'default' | 'large' | 'compact';
  tone?: 'light' | 'inverse';
};

export default function Brand({ className = '', size = 'default', tone = 'inverse' }: BrandProps) {
  const outer = tone === 'light' ? '#0B132B' : '#FFFFFF';
  return (
    <span className={`brand brand--${size} brand--${tone} ${className}`.trim()} role="img" aria-label="AURA">
      <svg className="brand-symbol" viewBox="0 0 220 220" aria-hidden="true" focusable="false">
        <polygon points="40,86 78,52 78,162 40,196" fill={outer} />
        <polygon points="180,86 142,52 142,162 180,196" fill={outer} />
        <polygon points="110,18 92,166 64,196 110,196" fill={tone === 'light' ? '#5BC0BE' : '#6FFFE9'} />
        <polygon points="110,18 128,166 156,196 110,196" fill={tone === 'light' ? '#3A8C96' : '#5BC0BE'} />
      </svg>
      <span className="brand-wordmark" aria-hidden="true">AURA</span>
    </span>
  );
}
