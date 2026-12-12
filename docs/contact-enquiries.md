# Contact enquiries

Public enquiries are saved in PostgreSQL. The contact table is created automatically on first use. Staff with admin, superadmin, or secretary access can read the latest 100 enquiries at `/contact/inbox` and mark them handled. To enable email notifications through Resend, set `RESEND_API_KEY`, `CONTACT_NOTIFY_EMAIL` (clinic recipient), and `CONTACT_FROM_EMAIL` (a sender on your verified Resend domain). Notifications include the enquiry and set Reply-To to the sender. Enquiries remain saved if notification delivery fails; failures are logged by enquiry ID without message contents. Staff can also check this inbox and reply from their clinic email account.

Set server environment variables `CLINIC_PHONE`, `CLINIC_EMAIL`, `CLINIC_ADDRESS`, and `CLINIC_MAPS_URL` to verified details. Use an HTTPS Google Maps destination for the map URL. Unconfigured details are replaced by enquiry/directions prompts. Opening hours come from the existing clinic settings.

The enquiry endpoint validates and limits input, uses parameterized queries, and applies a honeypot and per-process IP request limit. Multi-instance deployments should use a shared rate-limit store. Message contents must not be added to analytics or request logs.
