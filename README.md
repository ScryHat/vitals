# Vitals

[Open the HUD editor](https://scryhat.github.io/vitals/) · [Download Vitals](https://mcmods.scryhat.com/)

Minecraft 26.2 combat HUD with green friendly and red hostile health bars, a top-left target panel, and timed effect tiles. No Core dependency. Without label packs, entities get plain bars.

**Install:** Use Java 25. Put one matching jar in `mods/` on the client and server: Fabric Loader 0.19.3+ with Fabric API 0.156.0+26.2, or NeoForge 26.2.0.41-beta or later for 26.2. Extract the `both` ZIP first; never install both jars. The default layout is built in.

**Customize:** In the editor choose Focus, On mob or Player effects. Drag layers, add PNGs, adjust anchors and pivots, or clip a texture to current health. Export the ZIP, put it in `resourcepacks/` and enable it above other Vitals packs. For hand edits see [layout.json](resourcepack/assets/vitals/layout.json). Layers draw back to front in array order. X goes right, Y down, in GUI pixels. Effects use height as tile size and width as row capacity. Teal means permanent; timer strips drain over the last 30 seconds.

**Entity Labels:** Use matching Vitals 0.2.0 jars on server and clients. Put the datapack ZIP in `<world>/datapacks/` and run `/reload`. Enable the matching resource pack on each client. The [default rules](datapack/data/vitals/vitals/labels.json) and [styles](resourcepack/assets/vitals/labels.json) define Veteran, Elite, Champion and Boss. Edit or remove any of them. A missing rule or style means no label or decorative border.

**NPC example:** In Studio choose **Add label**. Set identifier `npc`, display text `NPC`, individual tag `wr.npc`, border **None**, and enable the overhead caption. Export **Datapack** and **Resource pack** and install both above the defaults. Run `/tag @e[type=villager,limit=1,sort=nearest] add wr.npc`. The focus name and overhead caption show NPC without changing friendliness. To match all villagers instead, enter `minecraft:villager` under entity types. Use `#namespace:group` for a type tag.

Individual tags beat type matches. Higher priority wins within each group; ties use the first rule. **Name & HP** is a text layer, not an entity label; on mobs it replaces the automatic caption. Re-export both ZIPs after changing IDs. The standalone layout JSON contains geometry only. [Effect groups](datapack/data/vitals/tags/mob_effect) remain independent.

**Reusable borders:** Select an entity label, then **+ New border** beside **Border**, or **Duplicate** to start from an existing style. Set a unique name and ID, light/dark colors and optional accents. **+ Frame PNG** adds a transparent overlay to this border, not a global layer. Switch between **Focus** and **On mob** to adjust offsets and size separately. **Save & assign** applies it to the selected label. Choose the same border on another label to reuse it. Shared borders are locked; duplicate before editing one label. Only assigned borders and their images ship in the resource pack. Border-only edits do not require a new datapack.

**Upgrading:** The 0.2.0 network protocol is not compatible with 0.1.0. Stack old packs above the new default pair to retain old layouts, type tags and positional `tiers.json` mappings via `legacyIndex`. Studio exports use explicit IDs instead. Run `node scripts/studio.mjs` and open `build/studio/index.html` for a local editor built from both default packs.

**Build:** `./gradlew release && python3 scripts/verify.py` produces `build/release/`. `./gradlew :fabric:runClientGameTest` checks label and effect sync in a disposable world. Main publishes the editor to Pages and builds downloadable Actions artifacts. With `SCRYHAT_MODS_TOKEN` scoped to write the catalog, Actions also validates and pushes releases. Without it, run `scripts/publish.sh /path/to/scryhat-mc-mods` with Node 22+ and review the three `vitals/` directories before committing there.
