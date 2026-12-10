import { createTheme } from '@mui/material';

/** Tokens del diseño (lienzo «HabitOS Diseño de pantallas»). */
export const OLIVE = '#99A149';
export const OLIVE_TEXT = '#4A5220'; // texto oliva sobre fondo claro (contraste), entre el oliva y el verde oscuro del logo
export const OLIVE_BORDER = '#7B8333';
export const TINT = '#EEF0DC';
export const TINT_BORDER = '#C9CE97';
export const CONTROL_BORDER = '#8E927A';
export const DANGER = '#9B2C1F';

export const theme = createTheme({
  palette: {
    // El oliva con texto blanco no alcanza contraste suficiente: se usa texto oscuro encima.
    primary: { main: OLIVE, dark: OLIVE_BORDER, light: TINT, contrastText: '#1C1F0E' },
    error: { main: DANGER },
    background: { default: '#FAFAF6', paper: '#FFFFFF' },
    text: { primary: '#272C12', secondary: '#5F6352' },
    divider: '#E7E8DC',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Inter Variable", Inter, system-ui, sans-serif',
    h4: { fontWeight: 700, fontSize: '1.625rem', lineHeight: 1.23, letterSpacing: '-0.02em' },
    h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { 'main a:not([class])': { color: OLIVE_TEXT } } },
    MuiCard: { defaultProps: { variant: 'outlined' }, styleOverrides: { root: { borderRadius: 16, borderColor: '#E7E8DC' } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, borderRadius: 12 },
        sizeLarge: { minHeight: 52, fontSize: '1rem' },
        textPrimary: { color: OLIVE_TEXT },
        outlinedPrimary: { color: OLIVE_TEXT, borderColor: OLIVE_BORDER, borderWidth: 1.5, '&:hover': { borderWidth: 1.5, borderColor: OLIVE_BORDER } },
        outlinedError: { borderWidth: 1.5 },
      },
    },
    MuiIconButton: { styleOverrides: { root: { width: 44, height: 44 } } },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          minHeight: 44, borderRadius: 12, border: '1.5px solid #D4D6C2', color: '#5F6352', fontWeight: 600,
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: TINT, color: '#272C12', borderColor: OLIVE_BORDER, fontWeight: 700 },
        },
      },
    },
    MuiToggleButtonGroup: { styleOverrides: { root: { gap: 8 }, grouped: { borderRadius: 12, '&:not(:first-of-type)': { borderRadius: 12, marginLeft: 0, borderLeft: '1.5px solid #D4D6C2' }, '&:not(:last-of-type)': { borderRadius: 12 } } } },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: '#fff', '& fieldset': { borderColor: CONTROL_BORDER } } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 }, outlined: { borderColor: CONTROL_BORDER } } },
    MuiAccordion: { styleOverrides: { root: { borderRadius: 16, border: '1px solid #E7E8DC', '&:before': { display: 'none' }, '&:not(:last-of-type)': { marginBottom: 8 }, '&:first-of-type, &:last-of-type': { borderRadius: 16 } } } },
    MuiAccordionSummary: { styleOverrides: { root: { minHeight: 52, fontWeight: 600 } } },
  },
});
