# lokin on iPhone

The app code and config are iOS-ready: bundle id `app.lokin`, permission texts for camera, photos, microphone, location (only while in use), contacts and Face ID, the pouring water sound bundled, and Android-only parts (Health Connect, screen time, Botim launcher, exact alarms, battery settings) hidden on iPhone.

## Check it builds (no Apple account)

Push a commit whose message contains `ios-sim`. CI builds an unsigned iPhone simulator app on a Mac runner and attaches `lokin-ios-sim-<sha>.zip` to a GitHub release. Unzip it and drag `lokin.app` onto a running simulator in Xcode on any Mac.

## Put it on a real iPhone

Apple only installs signed apps. Pick one:

1. **Your own iPhone, free, with a Mac.** Install Xcode, run `npx expo prebuild -p ios`, then `npx expo run:ios --device`. Sign in with your Apple ID in Xcode (Settings, Accounts) and pick it as the team. The app runs for 7 days, then needs a rebuild.
2. **TestFlight or the App Store ($99 a year).** Join the Apple Developer Program. Then either:
   - **EAS Build** (easiest): `npm i -g eas-cli`, `eas login`, `eas build -p ios`. EAS makes and stores the certificates and can send the build to TestFlight with `eas submit -p ios`.
   - **GitHub Actions**: export a distribution certificate (.p12) and a provisioning profile for `app.lokin`, add them as repository secrets, and extend the `ios` job to archive with signing and upload with an App Store Connect API key.

## Google sign-in on iPhone

In Google Cloud Console, create an OAuth client ID of type **iOS** with bundle id `app.lokin`. Add it as the repository variable `GOOGLE_IOS_CLIENT_ID` (and in EAS or your local env as `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`), and add it to the server's `GOOGLE_CLIENT_IDS` on Render. Without it, iPhone users sign in with email and password.

## Not on iPhone yet

- Steps and sleep: iPhone uses Apple Health (HealthKit), not Health Connect. Recharge keeps hand-logged sleep until a HealthKit reader is added.
- Screen time: Apple does not let apps read other apps' usage without the Family Controls entitlement, so this stays Android only.
