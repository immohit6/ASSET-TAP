// Links into the existing AssetTap app. Leave a value empty to hide that link.
// These journeys (sign-in, subscriptions, checkout) live in the app, not on this site.
window.ASSETTAP_CONFIG = {
  staffSignInUrl: '',      // e.g. 'https://app.example.com.au/staff'
  managerSignInUrl: '',    // e.g. 'https://app.example.com.au/manager'
  subscribeUrl: '',        // checkout entry point, used only when the catalogue says purchase is available
  privacyUrl: '',
  termsUrl: '',
  // Live pricing: read-only view of published plans in the AssetTap staging database.
  // The publishable key is designed to be public; it can only read that view.
  catalogueUrl: 'https://nzpdleornpwpovtthebb.supabase.co',
  cataloguePublicKey: 'sb_publishable_g2A9Vug_KF3dlHuNv2GMlQ_mqTH-2rH'
};
