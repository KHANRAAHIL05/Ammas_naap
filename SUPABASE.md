# Amma’s Naap

Run from the project root with Node 24. Keep the existing Gemini configuration. Set SUPABASE_URL and SUPABASE_SECRET_KEY in the server .env. Use the Supabase server secret key, never a VITE_ variable. No account or payment details are needed in the React app.

Run npm install and npm run dev, then open http://localhost:3000. Development serves only the local computer. Anyone with access to that computer can open the ledger. Never expose the development server through a tunnel or public proxy.

The existing customer_records table and db/restore.sql function are already installed in Amma’s Naap. Do not rerun the migration. The server uses the Supabase REST API directly. Use the Records screen to copy missing local serials from the same browser and origin. Existing serials in Supabase win. The original local data stays on that device. Use Refresh records to see other devices’ changes. Saving requires network access. Settings exports the database records. Merge overwrites matching serials. Replace and Clear affect all devices. Save a JSON backup first.

For a hosted deployment build with npm run build, set NODE_ENV=production, APP_URL to the exact HTTPS origin and LEDGER_DEVICE_KEY to a private random value generated with node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))". Start with npm start behind HTTPS. Enter that separate device key once on trusted browsers. Never use a Supabase or Gemini credential for this. The cookie lasts 90 days. Rotate the device key and restart to revoke all devices. Anyone with the key can manage all records.

Only reviewed fields go to Supabase. Scanning still sends photos to Gemini. Use manual entry for private details that must stay away from Gemini.

Run npm run lint and node --import tsx --test database.test.ts src/utils/*.test.ts to check the implementation.
