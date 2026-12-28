import { useEffect, useRef, useState } from 'react';

export default function AnimatedContent({
  children,
  distance = 40,
  direction = 'vertical',
  reverse = false,
  duration = 0.65,
  initialOpacity = 0,
  animateOpacity = true,
  scale = 0.96,
  blur = 4,
  threshold = 0.08,
  delay = 0,
  disappearAfter = 0,
  className = '',
  style = {}
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let disappearTimer = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
          if (disappearAfter > 0) {
            disappearTimer = window.setTimeout(() => setVisible(false), delay + disappearAfter * 1000);
          }
        }
      },
      { threshold, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (disappearTimer) window.clearTimeout(disappearTimer);
    };
  }, [threshold, delay, disappearAfter]);

  const offset = reverse ? -distance : distance;
  const tx = direction === 'horizontal' ? `${offset}px` : '0px';
  const ty = direction === 'vertical' ? `${offset}px` : '0px';

  return (
    <div
      ref={ref}
      className={`rb-animated-content ${visible ? 'is-visible' : ''} ${className}`}
      style={{
        '--rb-tx': tx,
        '--rb-ty': ty,
        '--rb-scale': scale,
        '--rb-blur': `${blur}px`,
        '--rb-initial-opacity': animateOpacity ? initialOpacity : 1,
        '--rb-duration': `${duration}s`,
        '--rb-delay': `${delay}ms`,
        ...style
      }}
    >
      {children}
    </div>
  );
}
