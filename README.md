# Aetherglen Chronicles

A browser-based fantasy RPG with an Android wrapper powered by Capacitor.

## Web Development

Requires Node.js 24 or newer.

### Easiest launch

On Windows, double-click `start-game.bat` in the project folder. It starts the development server, opens the game in your default browser, and keeps a terminal window open for server messages.

Keep that terminal running while you play. The Vite development server supports hot reload: after you or Copilot edits and saves a source file, the open browser page updates automatically. Refresh only if the page appears out of sync.

To stop the game, close the terminal window or press `Ctrl+C` in it.

### Item command

Enter `~items` in chat to top up each current item type to at least 10,000 across your bag and bank. Legacy Bronze Ore is excluded. The command reports if the bank and bag cannot hold everything.

Equipment and tools stack in the bank, with handcrafted and ordinary items kept separate. They still take individual bag slots when withdrawn.

### Player houses and outfits

Visit the house sign in Haven Capital, Eastbridge Market, Southwatch Causeway, Duskwatch Outpost, Frostveil Hold, Reedhaven Camp, or Emberforge Bastion. A house costs 100,000 Crystal Coins from your bag and bank. You can own one at a time; buying another replaces it without a refund. Houses and unlocked outfits carry over to New Game+.

Enter your house to walk between the wardrobe, bank, Gambit Shop, waypoint, salon mirror, cooking hearth, Shrine of Devotion, and pet daycare. The house waypoint also appears as a destination in the waypoint network.

Every monster kill has an independent 1-in-1,000 chance of a cosmetic token, unaffected by drop luck. Sylvan Bloom can drop at any level, Royal Crest at level 20+, Starlight Sigil at 45+, and Crimson Sovereign at 75+. Eligible tokens are weighted 50:25:15:10 respectively. Redeem a token in your bag, then use the house wardrobe to wear or remove the outfit; it changes appearance, not combat gear or stats. Already redeemed tokens remain unlocked, and `~items` includes all four tokens.

### Mainland layout

Haven is in the bottom-left of the 512x512 mainland. Difficulty rises along three branches toward the corners, and the level at any tile is computed from its distance from Haven (`src/game/worldLayout.ts`).

- Left edge: Northwatch, Duskwatch and Reedhaven, ending at the Astral Rift (top-left, Lv.~95).
- Bottom edge: Eastbridge and Emberforge, ending at the Obsidian Caldera (bottom-right).
- Middle diagonal: Westwood, Southwatch and Frostveil, ending at the Celestial Peaks (top-right, the deepest corner).
- Mobs, resource nodes and boss sanctums are placed by local level, so low levels stay near Haven. Use `?spawn=wilds` to start just outside Haven.
- Gates to the Aether Zone are at the north-east, east-middle and south-east edges. Saves from the old layout keep their old coordinates, so start a new game.

### Aether Zone

The world is 1536x1536. The mainland sits in the top-left; everything east and south of it is the Aether Zone, a dark violet wasteland entered through four gates in the mainland walls.

- Depth bands: Gloamreach (thugs Lv.1-35), Dreadmoor (Lv.36-62) and Voidmaw (Lv.63-127). Thug level and carried gear climb with depth.
- Raider groups of 1-6 appear near you; at most 3 groups exist at once. A group leaves when wiped out or after 20 minutes, and both are announced in chat.
- Every thug drops the gear it carries plus some Crystal Coins.
- Dying in the zone drops your equipment and bag in a tombstone where you fell, lootable by anyone until it despawns. Your bank and Crystal Coins are safe. A small glowing tombstone banner shows at the top while you are inside.
- Each mainland biome and each Aether band has a landmark, and each gate has a portal arch.

### Trapping and taming

Trapping nodes now run from level 1 to 90 (Swift, Salamander, Stalker, Hound, Crystal Drake at 70, Ancient Treant at 80, Astral Wyrm at 90). Each shows a pulsing ring and cage badge, and hovering one lists the trap needed, the Trapping level and the charm it drops. Taming pouches run from level 1 to 80, adding the Crystal Drake (50), Ancient Treant (65) and Astral Wyrm (80) pets.

### Manual launch

```powershell
npm install
npm.cmd run dev:open
```

## Android Setup

Install Android Studio and the Android SDK Platform 37. The generated project compiles and targets API 37; Google Play currently requires API 36 or newer for new apps. Use the JDK bundled with Android Studio or another JDK supported by the installed Android Gradle Plugin. The current repository workspace does not include Android SDK tools.

```powershell
npm install
npm run android:add
npm run android:sync
npm run android:assets
npm run android:open
```

`android:add` is a one-time platform setup. Run `android:sync` after web changes; it builds `dist` and copies the files into the native project. Use Android Studio's **Build > Generate Signed Bundle / APK** and choose **Android App Bundle** for a Play Store release.

The provisional application ID is `com.aetherglen.chronicles` in `capacitor.config.ts`. Confirm it before the first release; changing it after publishing creates a different Play Store app. Set the release version code/name and verify the generated `targetSdk` is 36 or newer before submission.

## Play Store Release Checklist

- Configure Play App Signing and keep the upload key and its passwords backed up securely; do not commit signing files or credentials.
- Complete the store listing, including the 512 x 512 app icon, feature graphic, screenshots, short and full descriptions, and contact details.
- Provide a public privacy policy and complete the Data safety, content rating, target audience, and app access declarations based on the final app behavior.
- Test the signed bundle on physical Android devices, including touch controls, audio, WebGL rendering, save/load, suspend/resume, and edge-to-edge system bars.
- Complete any closed-testing requirement shown by Play Console for the developer account before requesting production access.

The SVG icon source is `assets/icon.svg`; `npm run android:assets` generates Android launcher and splash resources from it. The opaque 512 x 512 Play listing icon is `assets/play-store-icon.png`. Other listing assets and release signing must be completed in Play Console / Android Studio.

## Privacy Policy

The policy page is `public/privacy-policy.html` and is also linked from the title screen. Replace its support-email placeholder before release, deploy the site over HTTPS, and enter the deployed policy URL in Play Console. The Play Console URL must be publicly accessible without a login.
