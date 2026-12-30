# Vitals

[Open the HUD editor](https://scryhat.github.io/vitals/) · [Download Vitals](https://mcmods.scryhat.com/)

Combat HUD for Minecraft 26.1 to 26.4, patches included, with green friendly and red hostile health bars, a top-left target panel, and timed effect tiles. No Core dependency. Without label packs, entities get plain bars.

**Install:** Use Java 25. Put the jar for your Minecraft version and loader in `mods/` on the client and server: Fabric with Fabric API, or NeoForge. The loader versions each needs are in [versions](versions). Extract the `both` ZIP first; never install both jars. The default layout is built in.

**Customize:** In the editor choose Focus, On mob or Player effects. Drag layers, add PNGs, adjust anchors and pivots, or clip a texture to current health. Export the ZIP, put it in `resourcepacks/` and enable it above other Vitals packs. For hand edits see [layout.json](resourcepack/assets/vitals/layout.json). Layers draw back to front in array order. X goes right, Y down, in GUI pixels. Effects use height as tile size and width as row capacity. Teal means permanent; timer strips drain over the last 30 seconds.

**Entity Labels:** Use matching Vitals jars on server and clients. Put the datapack ZIP in `<world>/datapacks/` and run `/reload`. Enable the matching resource pack on each client. The [default rules](datapack/data/vitals/vitals/labels.json) and [styles](resourcepack/assets/vitals/labels.json) pair Veteran with copper, Elite with iron, Champion with diamond and Boss with gold-trimmed netherite. Gold is available in Studio for specialty labels outside that progression. Edit or remove any label. A missing rule or style means no label or decorative border.

**Mob effect visibility (0.3.0):** `/vitals effects` lists the current world's groups. Use `/vitals effects <group> always`, `target` or `hidden`. Always is the default. Target only shows icons for the mob under the crosshair, in the focus panel or overhead if the panel has no room. The command saves preferences locally per player profile in `config/vitals/`. It never changes actual effects or your own HUD.

Pack authors: add a standard effect tag such as `data/vitals/tags/mob_effect/groups/fire.json` containing `{"values":["minecraft:fire_resistance"]}` and run `/reload`. Use lowercase snake_case names (`mob_modifiers` displays as **Mob Modifiers**), and `{"id":"namespace:effect","required":false}` entries for optional mods. Overlapping groups use the most restrictive setting. `vitals:hidden` and effects with disabled icons stay hidden. Infinite effects use their actual icons with teal frames and no countdown.

**Strength badges:** Add tiered effects to `data/vitals/tags/mob_effect/show_strength.json` using the same tag format. On mobs, native amplifiers 0, 1 and 2 show **1**, **2** and **3** at the bottom right. Timed badges sit above the countdown strip. Untagged effects and the player's own HUD receive no badge.

**NPC example:** In Studio choose **Add label**. Set identifier `npc`, display text `NPC`, individual tag `wr.npc`, border **None**, and enable the overhead caption. Export **Datapack** and **Resource pack** and install both above the defaults. Run `/tag @e[type=villager,limit=1,sort=nearest] add wr.npc`. The focus name and overhead caption show NPC without changing friendliness. To match all villagers instead, enter `minecraft:villager` under entity types. Use `#namespace:group` for a type tag.

Individual tags beat type matches. Higher priority wins within each group; ties use the first rule. **Name & HP** is a text layer, not an entity label; on mobs it replaces the automatic caption. Re-export both ZIPs after changing IDs. The standalone layout JSON contains geometry only. [Effect groups](datapack/data/vitals/tags/mob_effect) remain independent.

**Reusable borders:** Select an entity label, then **+ New border** beside **Border**, or **Duplicate** to start from an existing style. Set a unique name and ID, light/dark colors and optional accents. **+ Frame PNG** adds a transparent overlay to this border, not a global layer. Switch between **Focus** and **On mob** to adjust offsets and size separately. **Save & assign** applies it to the selected label. Choose the same border on another label to reuse it. Shared borders are locked; duplicate before editing one label. Only assigned borders and their images ship in the resource pack. Border-only edits do not require a new datapack.

**Upgrading:** The 0.2.0 network protocol is not compatible with 0.1.0. Stack old packs above the new default pair to retain old layouts, type tags and positional `tiers.json` mappings via `legacyIndex`. Studio exports use explicit IDs instead. Run `node scripts/studio.mjs` and open `build/studio/index.html` for a local editor built from both default packs.

**Build:** `for mc in 26.1 26.2 26.3 26.4; do ./gradlew -Pmc=$mc release || exit 1; done && python3 scripts/verify.py` produces and verifies both loader jars, the combined ZIP and the two default packs in each `build/<minecraft>/release/`. Use Java 25 and Python 3.11+. `./gradlew :fabric:runClientGameTest` checks label and effect sync in a disposable world.

**Publishing:** Vitals publishes stable releases only. To request a release, add or update `release.json` at the repository root with exactly three fields: `version` matching `modVersion` in `gradle.properties`, `channel` set to `stable`, and `changelog` containing one plain-text paragraph of up to 1,000 characters. Use a new version. A version bump or a `CHANGELOG.md` edit alone does not publish.

On a push to `main`, the shared ScryHat publisher runs after the Fabric client tests, NeoForge server checks, archive verification and artifact upload succeed. Pull requests and manual CI runs are read-only. The separate HUD Studio Pages workflow does not require a mod release.

**Minecraft versions:** `common/` is shared. `versions/<minecraft>.properties` holds each major version's Minecraft, loader and API versions, and `versions/<sources>/java/` the two classes that differ; 26.3 uses 26.2's. `-Pmc=26.2` picks one; 26.4 is the default. Each jar is built for the first release of its major version and runs on the patches (26.1.1, 26.1.2 and 26.4.1). Add `-PnewestPatch` to run against the newest patch; CI tests both. When a patch comes out, update `patches` and the `newest*` versions. Only if it breaks the mod does it need jars of its own. The two packs are the same for every version, so a new major version also needs their `max_format` raised, here and in `editor/studio.js`.
