# Vitals

[Open the HUD editor](https://scryhat.github.io/vitals/) · [Download Vitals](https://mcmods.scryhat.com/)

Minecraft 26.2 combat HUD with green friendly and red hostile health bars, a top-left target panel, and timed effect tiles. Iron marks veterans, gold elites, diamond champions, and gold-trimmed netherite bosses. No Core dependency.

**Install:** Use Java 25. Put one matching jar in `mods/` on the client and server: Fabric Loader 0.19.3+ with Fabric API 0.156.0+26.2, or NeoForge 26.2.0.41-beta or later for 26.2. Extract the `both` ZIP first; never install both jars. The default layout is built in.

**Customize:** In the editor choose Focus, On mob or Player effects. Drag layers, add PNGs, adjust anchors and pivots, or clip a texture to current health. Export the ZIP, put it in `resourcepacks/` and enable it above other Vitals packs. For hand edits see [layout.json](resourcepack/assets/vitals/layout.json). Layers draw back to front in array order. X goes right, Y down, in GUI pixels. Effects use height as tile size and width as row capacity. Teal means permanent; timer strips drain over the last 30 seconds.

**Map authors:** Put the optional datapack ZIP in `<world>/datapacks/` and run `/reload`. [Entity type tags](datapack/data/vitals/tags/entity_type) set defaults. Individual tags override them, highest rank wins: `wr.veteran`, `wr.elite`, `wr.champion`, `wr.boss`. Try `/tag @e[type=vindicator,limit=1,sort=nearest] add wr.boss`. Edit [tier names](datapack/data/vitals/vitals/tiers.json) or [positive, negative and hidden effect tags](datapack/data/vitals/tags/mob_effect) to adapt your pack.

**Build:** `./gradlew release && python3 scripts/verify.py` produces `build/release/`. `./gradlew :fabric:runClientGameTest` checks tier and effect sync in a disposable world. Main publishes the editor to Pages and builds downloadable Actions artifacts. With `SCRYHAT_MODS_TOKEN` scoped to write the catalog, Actions also validates and pushes releases. Without it, run `scripts/publish.sh /path/to/scryhat-mc-mods` with Node 22+ and review the three `vitals/` directories before committing there.
