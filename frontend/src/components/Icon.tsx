import type { ReactNode } from 'react';

type IconName =
  | 'care'
  | 'evidence'
  | 'advanced'
  | 'patient'
  | 'calendar'
  | 'phone'
  | 'mail'
  | 'whatsapp'
  | 'clock'
  | 'marker'
  | 'arrow-right'
  | 'arrow-left'
  | 'plus'
  | 'quote'
  | 'grid'
  | 'flower'
  | 'compare'
  | 'instagram'
  | 'facebook'
  | 'youtube';

const paths: Record<IconName, ReactNode> = {
  care: <path d="M12 2.7c-2.6 2.9-5.1 5.4-5.1 8.2a5.1 5.1 0 0 0 10.2 0c0-2.8-2.5-5.3-5.1-8.2Z" />,
  evidence: <path d="M9.5 21h5M12 3v0M12 3a9 9 0 0 1 9 9v3l-2 2H5l-2-2v-3a9 9 0 0 1 9-9Z" />,
  advanced: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />,
  patient: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5.5 21c.7-3.4 3.3-5 6.5-5s5.8 1.6 6.5 5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M3.5 10h17M8 2.5V7M16 2.5V7" />
    </>
  ),
  phone: <path d="M5 3.5h3l1.6 4-2.1 1.6a13 13 0 0 0 6.4 6.4l1.6-2.1 4 1.6v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 3 5.7 2 2 0 0 1 5 3.5Z" />,
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m4 8 8 5.5L20 8" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z" />
      <path d="M8.7 9.3c.3 2.4 2 4.2 4.4 4.6l1.4-1.1 2 1.4" />
      <path d="M8.7 9.3c.2 1.9 1.4 3.4 3.2 4.1" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  marker: (
    <>
      <path d="M12 21c4.5-4.2 7-7.6 7-11a7 7 0 1 0-14 0c0 3.4 2.5 6.8 7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  'arrow-right': <path d="M4 12h15M13 6l6 6-6 6" />,
  'arrow-left': <path d="M20 12H5M11 6l-6 6 6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  quote: (
    <>
      <path d="M9 7H5.5C4.7 7 4 7.7 4 8.5V12h5V8.5C9 7.7 8.3 7 9 7Z" />
      <path d="M4 12v3c0 1.1 2.5 2 5 2" />
      <path d="M19.5 7H16c-.8 0-1.5.7-1.5 1.5V12h5V8.5c0-.8-.7-1.5-1.5-1.5Z" />
      <path d="M14.5 12v3c0 1.1 2.5 2 5 2" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  flower: (
    <>
      <circle cx="12" cy="12" r="2.8" />
      <path d="M12 6.5a3.2 3.2 0 0 1 6.2 1 3.2 3.2 0 0 1-1.8 3.2A3.2 3.2 0 0 1 19 15.5a3.2 3.2 0 0 1-5.9-1.2 3.2 3.2 0 0 1-2.2 0A3.2 3.2 0 0 1 5 14.3a3.2 3.2 0 0 1 1.8-4.6A3.2 3.2 0 0 1 8.6 6.5 3.2 3.2 0 0 1 12 6.5Z" />
    </>
  ),
  compare: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 4.5 21 19M12 5v14M12 21l-2.5-2M12 20l1-.8" />
    </>
  ),
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  facebook: <path d="M14 8h3V4h-3c-2.2 0-4 1.8-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8c0-.6.4-1 1-1Z" />,
  youtube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9 5 3-5 3V9Z" />
    </>
  ),
};

interface IconProps {
  name: IconName | string;
  size?: number;
  className?: string;
}

export default function Icon({ name, size = 22, className }: IconProps) {
  const content = paths[name as IconName] ?? paths.plus;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {content}
    </svg>
  );
}
