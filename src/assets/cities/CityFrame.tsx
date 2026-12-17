import type { ReactNode } from 'react';

// Shared wrapper for every city illustration: the same 400x300 canvas, the
// accessible label, and (by default) the flat ground line. Berlin and
// Düsseldorf draw their own ground, so they pass ground={false}.
export default function CityFrame({
  className,
  label,
  ground = true,
  children,
}: {
  className?: string;
  label: string;
  ground?: boolean;
  children: ReactNode;
}) {
  return (
    <svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"
         className={className} role="img" aria-label={label}>
      {ground && <rect x="20" y="248" width="360" height="4" fill="currentColor" />}
      {children}
    </svg>
  );
}
