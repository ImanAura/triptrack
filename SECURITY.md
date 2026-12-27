# Security

## Report a problem privately

Please use [**Report a vulnerability**](https://github.com/ImanAura/triptrack/security/advisories/new) here on GitHub,
or [write to us](https://imanaura.com/contact/). Do not open a public issue for it. The newest version is the one that gets fixes.

## How the app protects a trip

- **It cannot go online.** The app does not ask for Android's internet permission, or for any other permission, so Android itself keeps it offline. Every change is checked for this automatically.
- **Nothing comes from outside.** The page inside the app may only load the app's own files. Everything else is refused, by the app and by a content security policy.
- **Text stays text.** Names and events are never run as code.
- **The trip is private to the app.** It lies in the app's own storage, which other apps cannot read, and it is left out of cloud backups.
- **No libraries for ads, statistics or crash reports.** The app has no libraries besides Kotlin's own.

## Is this download the real one?

Every release is signed with the same key. Android refuses an update that is signed with another one. To check a file yourself:

```bash
apksigner verify --print-certs TripTrack-2.1.0.apk
```

The SHA-256 of the certificate must be:

```
1367e0a712203016ae7817831d3069b81edc0fa10ce5611cb8b1ad57f4aba101
```

Each release also lists the SHA-256 of its file. Download TripTrack only from [this repository's releases](https://github.com/ImanAura/triptrack/releases).
