type P = { size?: number; className?: string };
const S = ({ size = 22, className, children }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>{children}</svg>
);

export const IconCalendar = (p: P) => <S {...p}><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></S>;
export const IconArchive = (p: P) => <S {...p}><rect x="3.5" y="4" width="17" height="16" rx="3" /><path d="M3.5 10h17M10 14h4" /></S>;
export const IconCrew = (p: P) => <S {...p}><circle cx="12" cy="8" r="3" /><circle cx="5.5" cy="10" r="2.3" /><circle cx="18.5" cy="10" r="2.3" /><path d="M7 19c0-3 2.2-5 5-5s5 2 5 5M1.8 18c.3-2.2 1.7-3.6 3.7-3.6M22.2 18c-.3-2.2-1.7-3.6-3.7-3.6" /></S>;
export const IconStats = (p: P) => <S {...p}><path d="M5 20v-6M10 20V9M15 20v-9M20 20V4" /></S>;
export const IconBack = (p: P) => <S {...p}><path d="M15 5l-7 7 7 7" /></S>;
export const IconFlame = (p: P) => <S {...p}><path d="M12 21c-4 0-6.5-2.6-6.5-6 0-3.6 3-5.4 3.6-9 2 1.3 3 3 3.1 5 1-1 1.6-2.2 1.7-3.6 2.3 1.8 4.6 4.6 4.6 7.6 0 3.4-2.5 6-6.5 6z" /></S>;
export const IconEye = (p: P) => <S {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></S>;
export const IconCamera = (p: P) => <S {...p}><path d="M3 8l12 3-1.5 5L2 13zM13.5 16l1.5 3H20M18 10v6" /></S>;
export const IconVault = (p: P) => <S {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><circle cx="12" cy="12" r="4.5" /><path d="M12 7.5V9M12 15v1.5M7.5 12H9M15 12h1.5" /></S>;
export const IconBook = (p: P) => <S {...p}><path d="M5 4.5h11a2 2 0 012 2V20H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h11M9 8.5h5M9 11.5h4" /></S>;
export const IconGuard = (p: P) => <S {...p}><path d="M7 7.5h10l-1-3H8zM8 7.5v1a4 4 0 008 0v-1M5 20c.5-3.5 3.3-5.5 7-5.5s6.5 2 7 5.5" /></S>;
export const IconCrate = (p: P) => <S {...p}><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 4l16 16M20 4L4 20" /></S>;
export const IconCheck = (p: P) => <S {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></S>;
export const IconPlay = (p: P) => <S {...p}><path d="M8 5.5v13l10-6.5z" fill="currentColor" /></S>;
export const IconPause = (p: P) => <S {...p}><path d="M8 5v14M16 5v14" strokeWidth={3} /></S>;
export const IconPrev = (p: P) => <S {...p}><path d="M6 5v14M18 5l-9 7 9 7z" fill="currentColor" /></S>;
export const IconNext = (p: P) => <S {...p}><path d="M18 5v14M6 5l9 7-9 7z" fill="currentColor" /></S>;
export const IconShare = (p: P) => <S {...p}><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12v6.5a2 2 0 002 2h10a2 2 0 002-2V12" /></S>;
export const IconUndo = (p: P) => <S {...p}><path d="M8 7L4 11l4 4M4 11h10a5 5 0 010 10h-2" /></S>;
export const IconClock = (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></S>;
export const IconMoves = (p: P) => <S {...p}><path d="M4 18v-5a4 4 0 014-4h11M15 5l4 4-4 4" /></S>;
export const IconLoot = (p: P) => <S {...p}><path d="M3 9l9-4.5L21 9l-9 4.5zM3 13.5l9 4.5 9-4.5" /></S>;
export const IconBars = (p: P) => <S {...p}><path d="M5 19v-4M10 19v-8M15 19V7" /></S>;
export const IconWait = (p: P) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9v6M14.5 9v6" /></S>;
export const IconTrash = (p: P) => <S {...p}><path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></S>;
