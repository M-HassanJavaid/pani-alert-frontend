/** A Lucide icon in the brand size and stroke. Decorative unless `label` is given. */
export function Icon({ as: Shape, size = 20, label, className }) {
  return (
    <Shape
      size={size}
      strokeWidth={1.75}
      className={`shrink-0 ${className ?? ''}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
