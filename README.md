# STOPER Dental 🦷

Arabic RTL dental clinic management + online booking system (mobile-first).

- **Public booking:** https://kareememad01.github.io/stoper-dental/
- **Admin:** https://kareememad01.github.io/stoper-dental/#/admin (Google sign-in, clinic admin account only)
- **Privacy:** https://kareememad01.github.io/stoper-dental/#/privacy
- **Firebase project:** `stoper-dental` (Spark free plan, Firestore eur3)

## Features
- Public booking without patient sign-in: choose service, doctor, date and an available time slot; double-booking the same doctor/date/time is blocked by a unique Firestore slot document created in the same transaction as the booking.
- Booking opens WhatsApp to the clinic number with a formatted Arabic message.
- Admin dashboard: stats, appointments with date/doctor/status filters, confirm/cancel/complete, call + manual WhatsApp reminder links (no automatic sending), patient files with search, allergies/medical notes, treatment history, payments and balance.
- Services/doctors/settings (clinic name, WhatsApp, working hours, days off, slot duration, cover/logo) editable from the admin with image upload (auto-compressed) or image/Drive link — changes sync live to the public page.

## Security
Firestore rules (`firestore.rules`): public can read only services/doctors/settings and taken-slot times (no patient data), and can create only a validated pending booking. All booking/patient reads and writes require the verified admin Google account.

## First use
Sign in to the admin, add the sample data if prompted, then replace the sample clinic name, WhatsApp number, address, services and doctors with real data from the settings/services/doctors tabs — no code needed.
