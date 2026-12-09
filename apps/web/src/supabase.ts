import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
/** Solo se usa para la sesión. Los datos pasan siempre por la API de HabitOS. */
export const supabase = url && key ? createClient(url, key) : null;
export const signOut = async () => { await supabase?.auth.signOut({ scope: 'local' }); window.history.replaceState(null, '', '/'); };
