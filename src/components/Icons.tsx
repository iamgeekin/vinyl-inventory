import type { ReactNode } from 'react';

/** Drawn to sit with iPhone symbols: rounded, even strokes, solid when selected. */
const icon = (children: ReactNode, strokeWidth = 1.8) =>
  function Icon() {
    return (
      <svg
        aria-hidden="true"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    );
  };

const books = (
  <>
    <rect x="3.5" y="4" width="4" height="16" rx="1.2" />
    <rect x="9.5" y="4" width="4" height="16" rx="1.2" />
    <path d="M15.4 6.3l3-.8a.9.9 0 0 1 1.1.6l3 12.1a.9.9 0 0 1-.7 1.1l-2.5.6a.9.9 0 0 1-1.1-.6l-3.2-12a.9.9 0 0 1 .4-1z" />
  </>
);
const bars = (
  <>
    <rect x="3.5" y="12" width="4.2" height="8" rx="1.1" />
    <rect x="9.9" y="4" width="4.2" height="16" rx="1.1" />
    <rect x="16.3" y="9" width="4.2" height="11" rx="1.1" />
  </>
);
const glass = <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5l5 5" /></>;
const heart = <path d="M12 20.300C7 16.900 3.200 13.500 3.200 9.300A4.600 4.600 0 0 1 12 7.200a4.600 4.600 0 0 1 8.800 2.100c0 4.200-3.800 7.600-8.800 11z" />;

export const HeartIcon = icon(heart);
export const HeartFillIcon = icon(<g fill="currentColor">{heart}</g>);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />, 2.4);
/** An open box with an arrow out of it, as on iPhone. */
export const ShareIcon = icon(<path d="M8.500 9.500H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.500a2 2 0 0 0-2-2h-1.500M12 14.500V3M8.500 6.500L12 3l3.500 3.500" />);

export const ShelfIcon = icon(books);
export const ShelfFillIcon = icon(<g fill="currentColor">{books}</g>);
export const AddIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>);
export const AddFillIcon = icon(
  <path
    d="M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6zM11 7.5a1 1 0 0 1 2 0V11h3.500a1 1 0 0 1 0 2H13v3.500a1 1 0 0 1-2 0V13H7.500a1 1 0 0 1 0-2H11z"
    fill="currentColor"
    fillRule="evenodd"
    stroke="none"
  />,
);
export const StatsIcon = icon(bars);
export const StatsFillIcon = icon(<g fill="currentColor">{bars}</g>);
export const SearchIcon = icon(glass);
export const SearchBoldIcon = icon(glass, 2.7);
export const GearIcon = icon(
  <>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M10.300 2.800h3.400l.5 2.500 1.600.9 2.400-.8 1.700 3-1.900 1.700v1.800l1.900 1.700-1.700 3-2.400-.8-1.600.9-.5 2.500h-3.400l-.5-2.500-1.600-.9-2.400.8-1.700-3 1.900-1.700v-1.8L4.100 8.400l1.7-3 2.400.8 1.600-.9z" />
  </>,
);
export const BackIcon = icon(<path d="M14.500 5l-7 7 7 7" />, 2.4);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />, 2.4);
/** Two arrows crossing, as on a shuffle button. */
export const ShuffleIcon = icon(<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />, 2);
export const SunIcon = icon(
  <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19" /></>,
);
export const MoonIcon = icon(<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />);
export const NightIcon = icon(
  <><path d="M18 15.500A8 8 0 0 1 8.500 6a8 8 0 1 0 9.500 9.500z" fill="currentColor" /><path d="M17 3v5M14.500 5.500h5" /></>,
);
/** A record on a turntable, with the arm over it. */
export const TurntableIcon = icon(
  <>
    <rect x="3" y="3.5" width="18" height="17" rx="3" />
    <circle cx="10.500" cy="12" r="4.500" />
    <circle cx="10.500" cy="12" r="0.900" fill="currentColor" />
    <path d="M18 6.500v6.500l-1.500 2.500" />
  </>,
);
/** Turning a record over. */
export const FlipIcon = icon(
  <>
    <path d="M4 11a8 8 0 0 1 14-4.500M20 13a8 8 0 0 1-14 4.500" />
    <path d="M18.500 3v4h-4M5.500 21v-4h4" />
  </>,
);
export const PlayIcon = icon(<path d="M8 5.500v13l11-6.500z" fill="currentColor" />);
const speaker = <path d="M4 9.500v5h3.500l5 4v-13l-5 4z" />;
export const SpeakerIcon = icon(<>{speaker}<path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" /></>);
export const SpeakerOffIcon = icon(<>{speaker}<path d="M16.500 9.500l5 5M21.500 9.500l-5 5" /></>);
export const PauseIcon = icon(<path d="M8.500 5.500v13M15.500 5.500v13" />, 3);
export const PreviousIcon = icon(<path d="M14 6l-6 6 6 6" />);
export const NextIcon = icon(<path d="M10 6l6 6-6 6" />);

const people = (
  <>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19.500c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500" />
    <circle cx="17.200" cy="9.200" r="2.600" />
    <path d="M17 14c2.600.1 4 1.900 4 4.400" />
  </>
);
export const PeopleIcon = icon(people);
export const PersonAddIcon = icon(
  <>
    <circle cx="10" cy="8" r="3.400" />
    <path d="M3.500 19.500c0-3.400 2.800-5.500 6.500-5.500 1.400 0 2.600.3 3.600 1" />
    <path d="M18 11v6M15 14h6" />
  </>,
);
export const RefreshIcon = icon(<><path d="M20 12a8 8 0 1 1-2.500-5.800" /><path d="M20 4v5h-5" /></>);
export const LockIcon = icon(<><rect x="5" y="11" width="14" height="9.500" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
/** Four corners round a line, as for pointing the camera at a code. */
export const ScanIcon = icon(
  <>
    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
    <path d="M8 12h8" />
  </>,
);
export const PasteIcon = icon(<><rect x="6" y="5" width="12" height="15.500" rx="2" /><path d="M9.500 5V4h5v1" /></>);
export const MoreIcon = icon(
  <>
    <circle cx="6" cy="12" r="1.200" fill="currentColor" />
    <circle cx="12" cy="12" r="1.200" fill="currentColor" />
    <circle cx="18" cy="12" r="1.200" fill="currentColor" />
  </>,
  2,
);
export const CheckIcon = icon(<path d="M5 12.500l4.500 4.500L19 7.500" />, 2.4);
export const OfflineIcon = icon(
  <>
    <path d="M3 3l18 18" />
    <path d="M8.500 15.500a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.500M19 12a10 10 0 0 0-3.500-2.300" />
  </>,
);
