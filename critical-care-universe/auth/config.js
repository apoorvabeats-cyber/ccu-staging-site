/* Critical Care Universe: STAGING login configuration (project ccu-staging).
   NOT the production configuration. The anon key below is public by design (Row Level Security limits it).
   NEVER put a service_role key, Razorpay secret or webhook secret here. */
window.CCU_AUTH_CONFIG = {
  supabaseUrl: "https://thxwbxibircmllyowvzl.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRoeHdieGliaXJjbWxseW93dnpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1Nzc0NTQsImV4cCI6MjExMjE1MzQ1NH0.wqE9dSDFNfVD1qz3Hw_D9-p2N2R9k0ux3_TvaQHLugw",
  adminFunction: "admin-beta",
  accessAdminFunction: "admin-access",
  environment: "staging"
};
