type IconProps = { className?: string };

export function PersonIcon(props: IconProps) {
  return (
    <svg className={props.className ?? "icon"} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="6.5" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4.8 16.2c1.1-2.5 2.9-3.6 5.2-3.6s4.1 1.1 5.2 3.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <svg className={props.className ?? "icon"} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 9.2v4.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="6.6" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <svg className={props.className ?? "icon"} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M10 3.5a4.2 4.2 0 0 0-4.2 4.2c0 2.4-.7 3.4-1.3 4.1h11c-.6-.7-1.3-1.7-1.3-4.1A4.2 4.2 0 0 0 10 3.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8.2 14.8a1.8 1.8 0 0 0 3.6 0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
