import type { ReactNode } from 'react';

// Single owner of the site's icons: self-made, monochrome line icons that follow the text colour
// (currentColor). They replace emoji, which render differently on every device and look loud.
// Icons are decorative: the text beside them (or the button's aria-label) carries the meaning.
const PATHS = {
  warning: <path d="M12 4 3 20h18L12 4Zm0 6v5m0 3v.01" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  edit: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17l-1 3Zm9-13 3 3" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pin: <path d="M12 21s-6-5.6-6-10a6 6 0 1 1 12 0c0 4.4-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />,
  comment: <path d="M4 5h16v11H9l-5 4V5Z" />,
  book: <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h10" />,
  sun: <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />,
  monitor: <path d="M4 5h16v11H4V5Zm5 15h6m-3-4v4" />,
  heart: <path d="M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20Z" />,
  flag: <path d="M5 21V4m0 1h12l-2 4 2 4H5" />,
  home: <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />,
  clock: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2" />,
  file: <path d="M7 3h7l4 4v14H7V3Zm7 0v4h4M9.5 12h5m-5 4h5" />,
  calendar: <path d="M4 6h16v14H4V6Zm0 5h16M8 3v4m8-4v4" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4" />,
  target: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  bulb: <path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.900c.4.4.5.8.5 1.100h6c0-.3.1-.7.5-1.100A6 6 0 0 0 12 3Z" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9v.01" />,
  plus: <path d="M12 5v14M5 12h14" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = '', filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`inline-block shrink-0 align-[-0.125em] ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}

// Data files are plain strings, so they carry a leading marker instead of an emoji.
// IconText turns the marker into an icon; the sentence itself stays text.
const MARKERS: Record<string, IconName> = { '[!] ': 'warning', '[src] ': 'link' };

export function IconText({ children }: { children: string }) {
  for (const [marker, name] of Object.entries(MARKERS)) {
    if (children.startsWith(marker)) {
      return (
        <>
          <Icon name={name} className="mr-1" />
          {children.slice(marker.length)}
        </>
      );
    }
  }
  return <>{children}</>;
}

export const DATA_MARKERS = Object.keys(MARKERS);
