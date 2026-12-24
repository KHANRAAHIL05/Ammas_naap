# Daily WhatsApp reminders

The production job runs once each morning (04:00 UTC, 9:30 AM India time, timing may vary). It stays off until configured. Only the designated recipient gets a summary. Obtain their consent first. The recipient must be different from the Cloud API sender.

1. In Meta Developers set up WhatsApp Cloud API for your business. Register a sender, configure billing as needed and obtain its phone number ID and a server-side system user token with whatsapp_business_messaging permission.
2. In WhatsApp Manager submit an English (US) template named naap_daily_deadlines with two positional body variables and no header or buttons. Wait for approval.

   Amma’s Naap delivery reminder. Orders due within three days or overdue — {{1}}. Schedule — {{2}}. Open Amma’s Naap for details.

   Examples for review are 2 and #3463 (today), #3465 (tomorrow).

3. In Vercel Production only, set CRON_SECRET to a new random secret (generate with openssl rand -hex 32), WA_PHONE_ID to the sender ID, WA_TOKEN to the access token, WA_TO to the consenting recipient’s international number using digits only, and WA_ENABLED to true. Redeploy. Never use a VITE_ prefix. Set WA_ENABLED to false and redeploy to stop.
4. Check Vercel cron logs and Supabase delivery_digest_log. A day with no due orders has no log row. Only the earliest 12 serials are listed with a count for the rest. Delivered orders are excluded. One attempt per India date prevents duplicate charges. A claimed or rejected row requires investigation. There is no automatic retry that day. Accepted means Meta acknowledged the request, not confirmed delivery.

For a new database run db/digest.sql after db/delivery.sql. Already installed on the original project.
