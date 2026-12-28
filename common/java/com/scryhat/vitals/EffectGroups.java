package com.scryhat.vitals;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.builder.RequiredArgumentBuilder;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Properties;
import java.util.UUID;
import java.util.stream.Collectors;
import net.minecraft.client.Minecraft;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.effect.MobEffect;

public final class EffectGroups {
    private static final String PREFIX = "groups/";
    private static final Properties settings = new Properties();
    private static UUID profile;
    private static Path file;

    private enum Mode {
        ALWAYS("Always"), TARGET("Target only"), HIDDEN("Hidden");

        final String title;
        Mode(String title) { this.title = title; }
        String key() { return name().toLowerCase(Locale.ROOT); }
    }

    private static boolean category(Identifier id) {
        return id.getNamespace().equals("vitals") && id.getPath().startsWith(PREFIX);
    }

    private static List<String> groups() {
        return BuiltInRegistries.MOB_EFFECT.getTags().map(tag -> tag.key().location())
            .filter(EffectGroups::category).map(id -> id.getPath().substring(PREFIX.length()))
            .filter(name -> name.matches("[a-z0-9_-]+")).sorted().toList();
    }

    private static String title(String group) {
        return Arrays.stream(group.split("[_-]+")).filter(part -> !part.isEmpty())
            .map(part -> Character.toUpperCase(part.charAt(0)) + part.substring(1)).collect(Collectors.joining(" "));
    }

    static void loadProfile() {
        var mc = Minecraft.getInstance();
        UUID current = mc.getUser().getProfileId();
        if (current.equals(profile)) return;
        profile = current;
        settings.clear();
        file = mc.gameDirectory.toPath().resolve("config/vitals").resolve(current + ".properties");
        if (Files.notExists(file)) return;
        try (var reader = Files.newBufferedReader(file)) {
            settings.load(reader);
        } catch (IOException | IllegalArgumentException ex) {
            settings.clear();
            LogUtils.getLogger().error("Cannot load Vitals effect preferences; using Always", ex);
        }
    }

    private static Mode mode(String group) {
        return switch (settings.getProperty(group, "always")) {
            case "hidden" -> Mode.HIDDEN;
            case "target" -> Mode.TARGET;
            default -> Mode.ALWAYS;
        };
    }

    static boolean visible(Holder<MobEffect> effect, boolean targeted) {
        if (settings.isEmpty()) return true;
        return effect.tags().map(tag -> tag.location()).filter(EffectGroups::category).allMatch(id -> {
            var mode = mode(id.getPath().substring(PREFIX.length()));
            return mode == Mode.ALWAYS || (targeted && mode == Mode.TARGET);
        });
    }

    private static void message(String text) {
        Minecraft.getInstance().player.sendSystemMessage(Component.literal(text));
    }

    private static int list() {
        loadProfile();
        var names = groups();
        if (names.isEmpty()) message("Vitals: this world has no mob effect groups.");
        else for (var group : names) message(title(group) + ": " + mode(group).title + "  /vitals effects " + group + " <always|target|hidden>");
        return names.size();
    }

    private static int set(String group, Mode mode) {
        loadProfile();
        if (!groups().contains(group)) {
            message("Unknown effect group. Use /vitals effects to list this world's groups.");
            return 0;
        }
        var updated = new Properties();
        updated.putAll(settings);
        if (mode == Mode.ALWAYS) updated.remove(group);
        else updated.setProperty(group, mode.key());
        try {
            Files.createDirectories(file.getParent());
            try (var writer = Files.newBufferedWriter(file)) {
                updated.store(writer, "Vitals mob effect visibility");
            }
        } catch (IOException ex) {
            LogUtils.getLogger().error("Cannot save Vitals effect preferences", ex);
            message("Vitals could not save preferences. The setting was not changed.");
            return 0;
        }
        settings.clear();
        settings.putAll(updated);
        message(title(group) + ": " + mode.title);
        return 1;
    }

    public static <S> void register(CommandDispatcher<S> dispatcher) {
        var group = RequiredArgumentBuilder.<S, String>argument("group", StringArgumentType.word())
            .suggests((context, builder) -> {
                for (var name : groups()) if (name.startsWith(builder.getRemaining())) builder.suggest(name);
                return builder.buildFuture();
            });
        for (var mode : Mode.values()) group.then(LiteralArgumentBuilder.<S>literal(mode.key())
            .executes(context -> set(StringArgumentType.getString(context, "group"), mode)));
        dispatcher.register(LiteralArgumentBuilder.<S>literal("vitals")
            .then(LiteralArgumentBuilder.<S>literal("effects").executes(context -> list()).then(group)));
    }
}
