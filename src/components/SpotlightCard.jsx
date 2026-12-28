import { useEffect, useRef } from 'react';

export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(0, 102, 255, 0.12)',
  style = {},
  ...rest
}) {
  const cardRef = useRef(null);
  const rafRef = useRef(0);
  const canHoverRef = useRef(
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)')?.matches !== false
  );

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = (e) => {
    if (!canHoverRef.current) return;
    const el = cardRef.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mouse-x', `${clientX - rect.left}px`);
      el.style.setProperty('--mouse-y', `${clientY - rect.top}px`);
      el.style.setProperty('--spotlight-color', spotlightColor);
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`spotlight-card ${className}`}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}
