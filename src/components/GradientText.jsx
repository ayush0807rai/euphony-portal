export default function GradientText({
  children,
  colors = ['#0066FF', '#0052CC', '#38BDF8', '#0066FF'],
  animationSpeed = 6,
  className = '',
  style = {}
}) {
  return (
    <span
      className={`rb-gradient-text ${className}`}
      style={{
        backgroundImage: `linear-gradient(120deg, ${colors.join(', ')})`,
        animationDuration: `${animationSpeed}s`,
        ...style
      }}
    >
      {children}
    </span>
  );
}
