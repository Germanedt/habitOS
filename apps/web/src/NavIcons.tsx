import { ReactNode } from 'react';

/** Iconos de la barra inferior, idénticos a los del diseño (trazo de 2 px, 22 px). */
const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const HoyIcon = () => <Icon><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Icon>;
export const HabitosIcon = () => <Icon><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 9.5" /></Icon>;
export const EnfoqueIcon = () => <Icon><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></Icon>;
export const DiarioIcon = () => <Icon><path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M9 8h6M9 12h6" /></Icon>;
export const EvolucionIcon = () => <Icon><path d="M4 4v16h16" /><path d="m8 15 4-4 3 3 5-6" /></Icon>;
