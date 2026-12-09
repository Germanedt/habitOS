import { Stack, Typography } from '@mui/material';

export const LogoMark = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#99A149" /><path d="m8 14.5 4 4 8-9" stroke="#1C1F0E" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Logo = () => (
  <Stack direction="row" alignItems="center" gap={1}><LogoMark /><Typography component="span" sx={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em', color: '#565C20' }}>HabitOS</Typography></Stack>
);
