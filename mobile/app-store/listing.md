# Event DZ — fiche App Store (version 1.0, build 5, iPhone only)

Submitted to App Review on 2026-12-31 (build 5). App Store Connect holds the live text: name "Event DZ", subtitle "Sorties et voyages en Algérie", and its own description and keywords, which differ from the drafts below.

Copy each block into App Store Connect → EventDZ → version 1.0, French (France) localization.
Every sentence describes something the app actually does. No figures, partners or prices are invented.

## Name (30 characters max)

Event DZ — Sorties en Algérie

## Subtitle (30 characters max)

Randonnées, voyages et plage

## Promotional text (170 characters max)

Randonnées, voyages et sorties plage partout en Algérie. Inscrivez-vous, payez et retrouvez votre billet au même endroit.

## Description (4,000 characters max)

Event DZ réunit les sorties proposées par des organisateurs approuvés partout en Algérie : randonnées, voyages, sorties plage, activités en famille, culture, sport et bien plus.

POUR LES PARTICIPANTS
• Trouvez une sortie par wilaya, par catégorie ou par date
• Inscrivez-vous en quelques secondes, seul ou avec vos proches
• Payez selon les moyens proposés par l’organisateur (BaridiMob, CCP, virement ou espèces) et envoyez votre justificatif depuis l’application
• Retrouvez votre billet QR, à présenter au départ
• Échangez avec l’organisateur dans la messagerie
• Recevez une alerte quand une sortie est publiée dans votre wilaya ou par un organisateur que vous suivez
• Préparez votre sac grâce à la liste des affaires à apporter
• Donnez votre avis après la sortie

POUR LES ORGANISATEURS
• Créez une sortie avec son programme, son point de départ, son prix ou son acompte et le nombre de places
• Acceptez les inscriptions et gérez la liste d’attente
• Enregistrez les paiements, corrigez-les, ajoutez un supplément et relancez les impayés
• Scannez les billets au départ
• Le jour J : répartissez les participants dans les bus, faites l’appel et suivez vos listes, même sans connexion
• Prévenez vos participants en cas de changement de dernière minute

VOTRE COMPTE
Signalez une sortie ou un message, bloquez un membre et supprimez votre compte à tout moment depuis votre profil.

## Keywords (100 characters max, commas without spaces)

sortie,randonnée,voyage,excursion,plage,bivouac,camping,famille,algérie,alger,oran,billet,activité

## Links and category

- Privacy policy URL: https://eventdz.amplify.app/privacy
- Support URL: https://eventdz.amplify.app/contact
- Primary category: Travel. Secondary category: Lifestyle.
- Price: free. No in-app purchases.

## Age rating (questionnaire)

- User-generated content and messaging between members: yes. Reporting and blocking exist (see review notes).
- Advertising: yes, because paid featured outings ("À la une") are shown in the app.
- Unrestricted web access, social media feed, shared location, parental controls, age assurance: no. The app only shows eventdz.amplify.app; outside links open in the browser.
- Everything else (violence, gambling, alcohol and so on): none.
- Calculated rating 4+, raised to 16+ because the terms require members to be 16 or older (Apple asks the rating to match).

## Availability and rights (set 2026-12-31)

- Free, in 147 countries: all except China mainland (needs Chinese filings) and the 27 EU countries (needs the Digital Services Act trader status in App Compliance; add the EU once it is declared).
- Content rights: the app shows third-party content (what members publish) and has the rights to it.
- Copyright: 2026 Event DZ.
- Screenshots: App Store Connect's required slot is the 6.3" iPhone (1206×2622). `screenshots.mjs` renders that size by default.

## App Privacy ("App Privacy" section)

No tracking. Everything listed below is linked to the user's account and used only to run the app ("App Functionality"):

| Data type (Apple's wording) | Why |
|---|---|
| Contact Info: Name, Email Address, Phone Number | account, contact sheet shared with the outing's organizer |
| Contact Info: Other Contact Info | Instagram and Facebook links members can add to their profile |
| User Content: Photos, Other User Content (messages, reviews) | outing photos, payment receipts, messaging, reviews |
| Identifiers: User ID, Device ID | sign-in, push notifications |
| Purchases: Purchase History | outing payments recorded by the organizer (paid outside the app) |

Location: not collected. The site never reads the phone's position (the wilaya is chosen by hand), so don't declare it. The same list is in the app's privacy manifest (mobile/ios/EventDZ/Resources/PrivacyInfo.xcprivacy).

## App Review notes (English, for Apple's reviewer)

Event DZ lists real-world group outings in Algeria (hikes, trips, beach days) run by approved organisers. Members pay the organiser directly for these physical services (BaridiMob, CCP or bank transfer, or cash). No digital goods are sold in the app, and organiser subscriptions are not offered in the iOS app.

The app is iPhone only and members sign in with email and password (no third-party sign-in).

Native features beyond the website: a camera ticket scanner for organisers, push notifications, trip-day checklists (bus assignment, roll call) that keep working offline, and system share and maps links.

Demo accounts:
- Organiser: email demo.organisateur@example.com / password: see review-accounts.local.md
- Participant: email demo.participant@example.com / password: see review-accounts.local.md

Safety: report an outing with the flag icon on its page; report a message or block a member from the message itself in Messages; delete the account in Profil → "Supprimer mon compte".

## Google Play (Android)

- Target API 36 (Android 16), the level Google Play asks of new apps. Release bundle: `gradle :app:bundleRelease`, signed with the upload key named in `mobile/android/keystore.properties` (git-ignored, never committed).
- Permissions: internet and camera only. The camera is for the organizer's ticket scanner, and devices without one can still install the app.
- Delete account URL (Data safety): https://eventdz.amplify.app/supprimer-mon-compte
- Privacy policy URL: https://eventdz.amplify.app/privacy
- Data safety: the same data as the App Privacy table above. None is shared with third parties or used for ads, it is encrypted in transit, and people can delete their account.
- The session is never copied to Android backups or to a new phone, so people sign in again there.
