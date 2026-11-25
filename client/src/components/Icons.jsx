// Simple line icons used in the nav bar and buttons.
const base = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const SearchIcon = () => <svg {...base}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
export const UserIcon = () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M5 21c1.3-3.8 4-5.5 7-5.5s5.7 1.7 7 5.5" /></svg>;
export const CartIcon = () => <svg {...base}><circle cx="9" cy="20" r="1.3" /><circle cx="18" cy="20" r="1.3" /><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6" /></svg>;
export const PlusIcon = () => <svg {...base}><path d="M12 5v14M5 12h14" /></svg>;
export const ChevronLeft = () => <svg {...base}><path d="m15 18-6-6 6-6" /></svg>;
export const ChevronRight = () => <svg {...base}><path d="m9 18 6-6-6-6" /></svg>;
export const BackIcon = () => <svg {...base}><circle cx="12" cy="12" r="9" /><path d="m12 8-4 4 4 4M16 12H8" /></svg>;
export const EditIcon = () => <svg {...base}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
export const EyeIcon = () => <svg {...base}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
export const LockIcon = () => <svg {...base} style={{ width: 13, height: 13 }}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
