# EventDZ Mobile Feature Map

The mobile apps are native shells around the existing EventDZ web product. This keeps every current function available on iOS and Android without rebuilding the product twice.

## Included web features

- Home and featured events: `/`
- Explore, search, filters, category and wilaya discovery: `/explore`
- Event details, join/payment flow, organizer info and similar events: `/events/[id]`
- Event creation wizard: `/events/create`
- Login, registration, reset password and profile setup: `/login`, `/register`, `/reset-password`, `/setup-profile`
- User profile and public organizer/user profiles: `/profile`, `/profile/[username]`
- Messages and announcements: `/messages`
- Notifications: `/notifications`
- Organizer/user dashboard: `/dashboard`
- Admin review surface: `/admin`
- Safety, privacy, terms and contact pages: `/safety`, `/privacy`, `/terms`, `/contact`

## Native bridge capabilities

- Persistent WebView sessions for Supabase auth cookies/local storage.
- Back, forward, home and reload controls using native platform UI.
- Geolocation prompts for event discovery and maps features.
- File upload support for event/profile images.
- `mailto:`, `tel:`, `geo:` and map links open in the host OS.
- Deep links support `eventdz://explore`, `eventdz://events/<id-or-slug>` and HTTPS links for `eventdz.amplify.app`.
- Platform-specific user agents: `EventDZMobile/1.0 iOS` and `EventDZMobile/1.0 Android`.

## Future native-only upgrades

- Push notifications through APNs and Firebase Cloud Messaging.
- Offline event cache and saved-event sync.
- Native QR check-in scanner.
- Native maps and location-based recommendations.
- App Store and Play Store production signing assets.
