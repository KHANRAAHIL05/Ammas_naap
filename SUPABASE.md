# Amma’s Naap

Run from the project root with Node 24. Keep the existing Gemini configuration. Set SUPABASE_URL and SUPABASE_SECRET_KEY in the server .env. Use the Supabase server secret key, never a VITE_ variable. Keep all secrets on the server. The web client uses the public project URL and publishable key in src/authConfig.ts.

Run npm install and npm run dev, then open http://localhost:3000. Development serves only the local computer. Only verified emails explicitly allowed by the server can open the shared ledger. Never expose the development server through a tunnel or public proxy.

The existing customer_records table and db/restore.sql function are already installed in Amma’s Naap. Do not rerun the migration. The server uses the Supabase REST API directly. Use the Records screen to copy missing local serials from the same browser and origin. Existing serials in Supabase win. The original local data stays on that device. Use Refresh records to see other devices’ changes. Saving requires network access. Settings exports the database records. Merge overwrites matching serials. Replace and Clear affect all devices. Save a JSON backup first.

## Family access

Set LEDGER_ALLOWED_EMAILS in the server .env to the exact email addresses separated by commas. Restart the server after changing it. For example:

```env
LEDGER_ALLOWED_EMAILS=owner@example.com,family@example.com
```

All approved users share the same ledger with full access, including export and delete. Other users may register with Supabase but cannot access records or scanning. Sessions persist on this browser. Use Settings → Sign out on shared devices. Local backups and old localStorage records are separate and are not erased by sign-out.

In Supabase Authentication → URL Configuration add http://localhost:3000/ to Redirect URLs. Keep email confirmation enabled. In Google Cloud create a Web application OAuth client. Put this exact address in Authorized redirect URIs:

```
https://eouwpxjxxpnypdzpgvcq.supabase.co/auth/v1/callback
```

Enable Google in Supabase Authentication → Providers and save the Google OAuth client ID and secret there. Add family members as Google test users if the consent screen is in testing. Use the same approved address for Google and password login. For deployment run npm run build, set NODE_ENV=production and set APP_URL to the exact HTTPS origin. Set Supabase Site URL and Redirect URLs for that origin. Start with npm start behind HTTPS.

Only reviewed fields go to Supabase. Scanning still sends photos to Gemini. Use manual entry for private details that must stay away from Gemini.

Run npm run lint and node --import tsx --test database.test.ts src/utils/*.test.ts to check the implementation.
