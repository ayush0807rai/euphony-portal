import { useEffect, useMemo, useState } from 'react';

import './GradualBlur.css';

function getDirection(position) {
  switch (position) {
    case 'top':
      return 'to top';
    case 'left':
      return 'to left';
    case 'right':
      return 'to right';
    case 'bottom':
    default:
      return 'to bottom';
  }
}

export default function GradualBlur({
  position = 'bottom',
  target = 'parent',
  strength = 2,
  height = '5.5rem',
  divCount = 6,
  exponential = true,
  opacity = 1,
  color = 'transparent',
  zIndex = 40,
  hideNearPageEnd = true,
  className = '',
  style = {}
}) {
  const [hiddenAtEnd, setHiddenAtEnd] = useState(false);

  useEffect(() => {
    if (target !== 'page' || position !== 'bottom' || !hideNearPageEnd) return undefined;

    const handleScroll = () => {
      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      setHiddenAtEnd(docHeight - scrollBottom < 140);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [target, position, hideNearPageEnd]);

  const gradientDir = getDirection(position);

  const layers = useMemo(() => {
    const count = Math.max(2, Math.min(8, Math.round(divCount)));
    return Array.from({ length: count }, (_, i) => {
      const progress = (i + 1) / count;
      const rawBlur = exponential
        ? Math.pow(2, progress * 2.8) * 0.42 * strength
        : progress * strength * 3.6;
      const blurPx = Math.min(12, rawBlur).toFixed(2);
      const startPct = Math.max(0, (i / count) * 100 - 8).toFixed(1);
      const midPct = Math.min(100, ((i + 0.65) / count) * 100).toFixed(1);

      return {
        key: i,
        blurPx,
        mask: `linear-gradient(${gradientDir}, rgba(0,0,0,0) ${startPct}%, rgba(0,0,0,1) ${midPct}%, rgba(0,0,0,1) 100%)`
      };
    });
  }, [divCount, exponential, strength, gradientDir]);

  const effectiveOpacity = target === 'page' && hiddenAtEnd ? 0 : opacity;

  return (
    <div
      aria-hidden="true"
      className={`gradual-blur gradual-blur--${position}${target === 'page' ? ' gradual-blur--page' : ''}${className ? ` ${className}` : ''}`}
      style={{
        '--gb-size': height,
        '--gb-z': zIndex,
        opacity: effectiveOpacity,
        ...style
      }}
    >
      {layers.map((layer) => (
        <div
          key={layer.key}
          className="gradual-blur__layer"
          style={{
            backdropFilter: `blur(${layer.blurPx}px)`,
            WebkitBackdropFilter: `blur(${layer.blurPx}px)`,
            maskImage: layer.mask,
            WebkitMaskImage: layer.mask,
            zIndex: layer.key + 1
          }}
        />
      ))}
      {color !== 'transparent' && (
        <div
          className="gradual-blur__tint"
          style={{
            background: `linear-gradient(${gradientDir}, transparent 0%, ${color} 100%)`,
            zIndex: layers.length + 1
          }}
        />
      )}
    </div>
  );
}
