interface MarvelIconProps {
  className?: string;
}

/**
 * Compact comic-book Marvel-style red badge emblem for section headings and genre pills.
 */
export function MarvelIcon({ className = 'w-5 h-5' }: MarvelIconProps) {
  return (
    <svg
      viewBox="0 0 36 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="24" rx="4" fill="#ED1D24" />
      <rect
        x="1"
        y="1"
        width="34"
        height="22"
        rx="3"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <path
        d="M5.5 19V5h4.3l2.6 7.9L15 5h4.3v14h-3.4v-8.4L13.5 19h-2.2L8.9 10.6V19H5.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M21.2 19L24.5 5h3.2L31 19h-3.5l-.55-2.6h-2.1L24.3 19h-3.1Zm4.15-5.3h1.3l-.65-3.4-.65 3.4Z"
        fill="#FFFFFF"
        fillOpacity="0.96"
      />
    </svg>
  );
}
