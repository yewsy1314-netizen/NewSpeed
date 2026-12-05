const env = process.env;
export const config = {
  port: Number(env.PORT || 3000),
  dataDir: env.DATA_DIR || 'data',
  previewUrl: env.PREVIEW_URL ? new URL(env.PREVIEW_URL).origin : '',
  siteUrl: env.SITE_URL ? new URL(env.SITE_URL).origin : '',
  live: env.PUBLIC_SITE === 'true' && Boolean(env.SITE_URL),
  phone: (env.WHATSAPP_NUMBER || '60108272837').replace(/\D/g,''),
  phoneVerified: env.WHATSAPP_VERIFIED === 'true' && /^[1-9]\d{7,14}$/.test(env.WHATSAPP_NUMBER || ''),
  adminUser: env.ADMIN_USER || 'admin',
  adminPassword: env.ADMIN_PASSWORD || '',
  secret: env.SESSION_SECRET || '',
  secureCookies: env.INSECURE_LOCAL_COOKIES !== 'true',
  analyticsAllowed: env.PUBLIC_SITE === 'true' && Boolean(env.SITE_URL) && env.TRACKING_APPROVED === 'true',
  gaId: /^G-[A-Z0-9]+$/.test(env.GA4_ID || '') ? env.GA4_ID : '',
  pixelId: /^\d{5,25}$/.test(env.META_PIXEL_ID || '') ? env.META_PIXEL_ID : '',
  gsc: /^[\w-]+$/.test(env.GSC_VERIFICATION || '') ? env.GSC_VERIFICATION : ''
};
export const adminEnabled = config.adminPassword.length >= 14 && config.secret.length >= 32;
