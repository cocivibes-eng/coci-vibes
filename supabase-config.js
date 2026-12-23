
// COCI VIBES - Supabase Configuration

window.COCI_SUPABASE_URL =
  "https://gmctwttzaehfhfvejlzw.supabase.co";

window.COCI_SUPABASE_KEY =
  "sb_publishable_ADbHtQQoHX1ioUPpMPVZAg_TkGaZ1F5";

window.cociSupabase = window.supabase.createClient(
  window.COCI_SUPABASE_URL,
  window.COCI_SUPABASE_KEY
);
