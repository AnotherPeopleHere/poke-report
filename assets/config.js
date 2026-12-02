// Public configuration. The publishable (anon) key is meant to be shipped to browsers:
// what each visitor can read or write is enforced by the row-level security rules in supabase/schema.sql.
window.HUB_CONFIG = {
  supabaseUrl: 'https://jvcdgncsslaybcopshgd.supabase.co',
  supabaseAnonKey: 'sb_publishable_pZRSg112sixLMKlMleENLA_rBQUm-e6',
  // Web Push public key (VAPID): public by design; its private half is only in the Supabase secrets of the "push" function
  vapidPublicKey: 'BLLJe4mXUU6CCaPeqv-oaXXKIHL5KTARVEVuxMzzrNdJ5XOatf4aNGq7i1TohxPM-NHCx_n_6kAaw9cE31NuptY'
};
