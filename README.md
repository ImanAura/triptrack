<div align="center">

<img src="docs/images/banner.png" alt="TripTrack: Split the trip. Keep the friends. A free, offline trip expense splitter for Android." width="100%">

# TripTrack

**The free, offline group trip expense splitter for Android.**<br>
Who paid, who owes, and what is fair. Worked out on your phone, and it never leaves it.

[![Check](https://github.com/ImanAura/triptrack/actions/workflows/check.yml/badge.svg)](https://github.com/ImanAura/triptrack/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3f5c00)](LICENSE)
![Android 8 and newer](https://img.shields.io/badge/Android-8%20and%20newer-121310)
![Works offline](https://img.shields.io/badge/internet-never-4b3fb8)

### [⬇ Download TripTrack for Android](https://github.com/ImanAura/triptrack/releases/latest/download/TripTrack.apk)

[Install](#install) ·
[Screenshots](#screenshots) ·
[How it works](#how-it-works) ·
[Privacy](#privacy-and-security) ·
[Questions](#questions)

</div>

---

Every group trip has one person who collects the money, pays for everything, and does the sums at midnight.
**TripTrack does the sums.** Add your friends, what each one gave, and what things cost. It shows each person's fair
share and exactly who gets how much back.

|   |   |
|---|---|
| ✈️ **No internet, ever** | Works on a mountain, on a plane, and without roaming. The app does not even have the permission to go online. |
| ⚖️ **Fair, not just equal** | Split a cost equally, or set what single people pay. The others share the rest. |
| 👛 **One shared purse** | See what was collected, and what came out of the manager's own pocket. |
| ✅ **A clear ending** | "Sam will get $53 back. Jonas will give $37 more." Nothing to argue about. |
| 📄 **A PDF for the group** | The whole trip on a page, to save or share. |
| 🎁 **Free** | No account, no ads, no tracking, no paid version. |

Nine currencies: ৳ BDT, $ USD, € EUR, £ GBP, ₹ INR, ₨ PKR, د.إ AED, ﷼ SAR and ¥ JPY.

## Screenshots

<table>
  <tr>
    <td width="25%"><img src="docs/images/people.png" alt="TripTrack on Android: the people of a trip, who manages it, and the money collected from each"></td>
    <td width="25%"><img src="docs/images/events.png" alt="A dinner of 96 dollars split between four people, one of them with an amount of their own"></td>
    <td width="25%"><img src="docs/images/overall.png" alt="The overall split: total spent, average per head, who put in money, and the final settlement"></td>
    <td width="25%"><img src="docs/images/report.png" alt="The trip budget report as a PDF, with balances, settlement and events"></td>
  </tr>
  <tr>
    <td align="center">Who came, who gave</td>
    <td align="center">What it cost</td>
    <td align="center">Who owes whom</td>
    <td align="center">The PDF</td>
  </tr>
</table>

## Install

1. On your Android phone, tap [**Download TripTrack**](https://github.com/ImanAura/triptrack/releases/latest/download/TripTrack.apk).
2. Open the downloaded file. Android asks once whether your browser may install apps: allow it.
3. Tap **Install**. Done. You can switch the airplane mode on now.

It needs Android 8 or newer and takes less than 1 MB. To update, install the newer file over the old one: your trip stays.

**iPhone or computer?** There is no iPhone app. The website version,
[triptrack.imanaura.com](https://triptrack.imanaura.com/), does the same in any browser, and Safari's *Share → Add to Home
Screen* puts it next to your apps.

## How it works

1. **Add everyone**, and choose the manager: the one who collects the money and pays.
2. **Add what each person gave** the manager, whenever they give something.
3. **Add each event** (hotel, bus, dinner) with its total. Somebody only had soup? Set their amount, and the others share the rest.
4. **Look at Overall.** It says who gets money back, and who gives more. Tap **PDF** to share it.

## Privacy and security

- **Nothing is collected**, because nothing can be sent: no internet permission, no account, no ads, no statistics. See [Privacy](PRIVACY.md).
- **Your trip lies only on your phone**, in the app's own storage, and stays out of cloud backups.
- **Open source.** You can read every line, and check that the file you downloaded is the real one: see [Security](SECURITY.md).

## Questions

**Does TripTrack work without internet?**
Yes, always. It cannot use the internet at all.

**Is it really free?**
Yes. There is no paid version, no trial and no advertising.

**Can several people edit the same trip?**
No. The trip lives on one phone, usually the manager's. The others get the PDF.

**Is TripTrack on Google Play?**
Not yet. Download it here.

**What happens if I lose the phone?**
The trip is lost with it, since there is no copy anywhere else. Save a PDF of anything important.

## Build it yourself

The app is one page in [`www/`](www), without any framework, inside a small Android shell in [`android/`](android).

```bash
node --test                                 # the sums
cd android && ./gradlew assembleRelease     # the app, unsigned
```

It needs JDK 21 and the Android SDK. To try the page in a browser, serve the folder: `npx serve www`.

Found a mistake, or have an idea? [Open an issue](https://github.com/ImanAura/triptrack/issues), or [write to us](https://imanaura.com/contact/).

---

<div align="center">

Made with purpose by [**ImanAura Studio**](https://imanaura.com) · [MIT License](LICENSE) · Fonts: Bricolage Grotesque and Outfit ([OFL](www/fonts/OFL.txt))

</div>
