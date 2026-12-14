import logoFull from '../assets/logo buildwise.svg';
import logoMark from '../assets/w-logo builwise.svg';

export function BrandMark({ alt = '', className = '' }) {
  const decorative = !alt;
  return (
    <span
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : alt}
      aria-hidden={decorative || undefined}
      className={`inline-block h-8 w-auto bg-current ${className}`}
      style={{
        aspectRatio: '128 / 90',
        maskImage: `url("${logoMark}")`,
        WebkitMaskImage: `url("${logoMark}")`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  );
}

export function BrandLogo({ variant = 'mark', alt = 'BuildWise', className = '', ...rest }) {
  if (variant === 'full') {
    return <img src={logoFull} alt={alt} className={className} {...rest} />;
  }
  return <BrandMark alt={alt} className={className} {...rest} />;
}

export function BrandLockup({ className = '', markClassName = 'h-8 w-auto text-primary', textClassName = 'text-ink' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark className={markClassName} />
      <span className={`text-[1.05rem] font-black tracking-[0.06em] ${textClassName}`}>BUILDWISE</span>
    </span>
  );
}
