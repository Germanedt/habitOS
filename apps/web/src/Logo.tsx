import { Box, Stack, Typography } from '@mui/material';

export const BRAND_DARK = '#363C18'; // verde oscuro del logotipo
export const BRAND_OLIVE = '#969C48'; // verde del logotipo (la «OS»)
export const TAGLINE = 'Hábitos & Bienestar';

export const LogoMark = ({ size = 28 }: { size?: number }) => (
  <Box component="img" src="/logo-mark.png" alt="" width={size} height={size} sx={{ display: 'block', flex: 'none' }} />
);
export const Wordmark = ({ size = 18 }: { size?: number }) => (
  <Typography component="span" sx={{ fontSize: size, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.02em', color: BRAND_DARK }}>
    Habit<Box component="span" sx={{ color: BRAND_OLIVE }}>OS</Box>
  </Typography>
);
/** Versión horizontal (cabecera y barra lateral). */
export const Logo = ({ tagline = false }: { tagline?: boolean }) => (
  <Stack direction="row" alignItems="center" gap={1.25}>
    <LogoMark size={tagline ? 40 : 32} />
    <Stack>
      <Wordmark size={tagline ? 20 : 18} />
      {tagline && <Typography sx={{ fontSize: 12, lineHeight: '16px', color: BRAND_DARK }}>{TAGLINE}</Typography>}
    </Stack>
  </Stack>
);
/** Versión vertical (acceso). */
export const LogoStacked = () => (
  <Stack alignItems="center" gap={1.5} textAlign="center">
    <LogoMark size={120} />
    <Wordmark size={40} />
    <Typography sx={{ fontSize: 15, color: BRAND_DARK, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{TAGLINE}</Typography>
  </Stack>
);
