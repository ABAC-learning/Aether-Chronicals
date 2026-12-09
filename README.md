# Masters of Kolgarth

A browser-based fantasy RPG with an Android wrapper powered by Capacitor.
The game's world is called Aetherglen. Existing save keys and the Android app ID
retain their original names for compatibility.

## Play and preserve progress

Play at https://abac-learning.github.io/Aether-Chronicals/. Each person plays
their own single-player adventure; multiplayer and player-to-player trading are
not yet available. The website needs an internet connection to load the game.

Saves stay in the browser on that device, not in GitHub or an online account.
Use **Save > Download Backup** regularly, and **Save > Restore from File** to
recover or move a save. Keep each person's backup separate. Using another
browser, device, or website address opens a separate save; clearing browser
data can delete it. Updating the existing website does not intentionally reset
its saves.

The Marketplace unlocks at Combat Lv.50. Existing market orders continue to
process, but their proceeds and escrow can only be collected or cancelled after
the Marketplace is unlocked.

The local server prototype and the unfinished Inquisition work remain in this
repository for future development. Do not expose the prototype to the internet.

## Web Development

Requires Node.js 24 or newer.

The game currently runs offline. Multiplayer and Google sign-in are not available in
the game yet. The local-only server under `server` is a development prototype,
not a playable server; do not expose or port-forward it to the internet.

For account-service development, run `npm run test:server`. After setting
`GOOGLE_CLIENT_ID` to a Google OAuth client ID, `npm run server:local` starts the
service on `127.0.0.1:8787` (override the port with `AETHER_ACCOUNT_PORT`).
Browser access is intentionally disabled until the client integration is ready.
`npm run server:invite -- 24` creates a one-time invite that expires in 24 hours;
the number of hours is required. Treat the printed invite like a password.

Accounts are stored separately from offline saves in `server-data/accounts.sqlite`
(or the path in `AETHER_ACCOUNT_DB`); use the same path for the service and invite
command. Keep the database private and backed up, and stop the service before copying
it. Neither the database nor invite codes belong in the repository.
The prototype creates a separate starting character, inventory and bank for each
account. Its local test API supports server-controlled walking, nearby-player
snapshots, transactional deposits and withdrawals while near a bank,
server-timed gathering of shared resource nodes, and mutually confirmed direct
trades between nearby players. The local API exposes `/skills`, `/resources`,
`/gather`, `/gather/start` and `/gather/stop` for prototype testing. Gathering
requires the correct level, tool, inventory space and proximity; it continues
until stopped, interrupted or depleted. It currently uses the default Human
bonuses. `/enemies` exposes nearby shared mainland enemy state for local testing.
The combat storage foundation records hit XP and one loot roll for the highest
damage contributor (ties go to the first contributor). The local `/combat/rewards`
and `/combat/collect` endpoints reserve item drops for that player, who must be
near the drop to collect them. Uncollected items remain saved, including when a
bag is full; pet drops remain reserved until online pet collection is implemented.
Trade offers expire
after 10 minutes of inactivity; a server restart cancels pending offers without
moving any items.
It saves changed positions at least once per second while moving and on disconnect
or normal shutdown; a crash can lose recent movement. Inventory and bank transfers
are saved transactionally. Gathering rewards, skill XP and shared resource depletion
are also saved atomically. Active gathering actions stop on disconnect or server
restart; already saved rewards and depletion persist. The prototype does not yet
connect to the game client or support actual combat: attack validation, enemy AI,
player health, and online pet collection are still needed. The stored enemy
state is currently stationary and does not include Aether raider groups. It does
not coordinate multiple servers. Run
only one prototype instance against a database. Future Inquisition item definitions
must set `tradable: false`; Crystal Coins remain transferable between players.
Its movement updates do not change the game's 0.45-second gameplay tick.

Inquisition has an early offline starter slice at the Haven Bounty Guild, northeast
of Haven Square. Speak to Broker Vesper for an introduction, Inquisition contracts,
or the original bounty board. The Starter Guide includes an optional introduction:
meet Vesper, complete any Inquisition contract, and claim its reward. Choose one
of six contracts, defeat its targets, and return to claim Broker Marks and
Inquisition XP. Infected creatures roam east of Haven; their matching contract
binds your equipped weapon, and the broker can rebind a replacement. They drop
Crystal Coins and Black Tar. The original bounty board remains accessible from
the broker. A reroll is restored by completing a contract; skips cost 50 Marks
and blocks cost 200, subject to a six-task minimum. Vesper's Broker Shop sells
base gear at Inquisition levels 25, 50, 75 and 100. Smelt one Black Tar into one
Black Titanium at a furnace, then use an anvil and three Titanium to trim a piece
at the corresponding Smithing level. Each trimmed helm, chest, legs or weapon
adds 2% to equipment accuracy, power and armor; all four give 10%. Trimming also
uses the game's existing handcrafted gear bonuses. The equipment panel shows set
progress, and forging can reuse an inventory slot freed by its ingredients.
The shop also offers seven milestone uniques with passive bonuses, including
Lv.100 boots that restore 1% maximum HP every five game ticks. Unique helmets
and weapons count toward the Black Titanium set. Prices, crafting costs and
other passive bonuses are provisional. Permanent shop upgrades add block slots,
Mark gain and streak rewards; skipping or blocking an active contract breaks
the streak. The Inquisition skill guide lists the level for each available item
and upgrade. Inquisition gear requires that Inquisition level to equip, in
addition to the existing combat or companion-class requirements. Broker Marks,
Black Tar, Black Titanium and Inquisition gear are
untradable. Higher brokers, bosses, expanded bags and teleport upgrades are not
yet implemented. Inquisition does not yet count
toward New Game+ mastery requirements while the skill is incomplete.

### Easiest launch

On Windows, double-click `start-game.bat` in the project folder. It starts the development server, opens the game in your default browser, and keeps a terminal window open for server messages.

Keep that terminal running while you play. The Vite development server supports hot reload: after you or Copilot edits and saves a source file, the open browser page updates automatically. Refresh only if the page appears out of sync.

To stop the game, close the terminal window or press `Ctrl+C` in it.


### Player houses and outfits

Visit the house sign in Haven Capital, Eastbridge Market, Southwatch Causeway, Duskwatch Outpost, Frostveil Hold, Reedhaven Camp, or Emberforge Bastion. A house costs 100,000 Crystal Coins from your bag and bank. You can own one at a time; buying another replaces it without a refund. Houses and unlocked outfits carry over to New Game+.

The character customizer offers Corsair and Moonlit clothing styles. Their open necklines and bare shoulders appear on female characters without chest armor; equipped leg armor covers the lower outfit. These styles are cosmetic and do not change equipment stats.

The customizer also offers Classic, Round, Heart, and Square face shapes for the hero and companions.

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
- Raider groups of 1-6 spawn anywhere in the zone, whether or not you are nearby. Four groups exist at once, staggered so that every 5 minutes one leaves and a new one appears. A group also leaves when wiped out or after 20 minutes, and both are announced in chat.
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
