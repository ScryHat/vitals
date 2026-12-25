package com.scryhat.vitals;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.function.BiConsumer;
import net.minecraft.core.UUIDUtil;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.Identifier;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.tags.TagKey;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;

public record Snapshot(List<Entry> entries) implements CustomPacketPayload {
    public static final Type<Snapshot> TYPE = new Type<>(Identifier.parse("vitals:snapshot_v2"));
    public static final int RANGE = 32;
    private static ResourceManager loaded;
    private static List<Rule> rules = List.of();

    public record Entry(UUID id, String label, List<MobEffectInstance> effects) {
        static final StreamCodec<RegistryFriendlyByteBuf, Entry> CODEC = StreamCodec.composite(
            UUIDUtil.STREAM_CODEC, Entry::id, ByteBufCodecs.stringUtf8(32), Entry::label,
            MobEffectInstance.STREAM_CODEC.apply(ByteBufCodecs.list(16)), Entry::effects, Entry::new);
    }
    public static final StreamCodec<RegistryFriendlyByteBuf, Snapshot> CODEC =
        Entry.CODEC.apply(ByteBufCodecs.list(128)).map(Snapshot::new, Snapshot::entries);

    @Override public Type<Snapshot> type() { return TYPE; }

    static boolean validId(String id) { return id != null && id.matches("[a-z][a-z0-9_-]{0,31}"); }

    private record Legacy(List<String> tags) {}
    private record Definition(String id, String tag, List<String> types, int priority, Integer legacyIndex) {}
    private record Rule(String id, String tag, int priority, List<Identifier> types, List<TagKey<EntityType<?>>> groups) {
        boolean matches(LivingEntity entity) {
            var holder = entity.typeHolder();
            for (var type : types) if (holder.is(type)) return true;
            for (var group : groups) if (holder.is(group)) return true;
            return false;
        }
    }

    private static List<String> legacyTags(ResourceManager manager) {
        var resource = manager.getResource(Identifier.parse("vitals:vitals/tiers.json"));
        if (resource.isEmpty()) return List.of();
        try (var reader = resource.get().openAsReader()) {
            var legacy = new Gson().fromJson(reader, Legacy.class);
            if (legacy == null || legacy.tags == null || legacy.tags.stream().anyMatch(s -> s == null || s.isBlank()))
                throw new JsonParseException("Expected a list of tags");
            return legacy.tags;
        } catch (IOException | JsonParseException e) {
            LogUtils.getLogger().warn("Ignoring invalid legacy Vitals tags", e);
            return List.of();
        }
    }

    private static List<Rule> readRules(ResourceManager manager) {
        var resource = manager.getResource(Identifier.parse("vitals:vitals/labels.json"));
        if (resource.isEmpty()) return List.of();
        try (var reader = resource.get().openAsReader()) {
            var definitions = new Gson().fromJson(reader, Definition[].class);
            if (definitions == null || definitions.length > 64) throw new JsonParseException("Expected up to 64 labels");
            var legacy = legacyTags(manager);
            var ids = new HashSet<String>();
            var result = new ArrayList<Rule>();
            for (var d : definitions) {
                if (d == null || !validId(d.id) || !ids.add(d.id))
                    throw new JsonParseException("Missing, invalid or duplicate label ID: " + d);
                String tag = d.tag == null ? "" : d.tag;
                if (d.legacyIndex != null && d.legacyIndex >= 0 && d.legacyIndex < legacy.size())
                    tag = legacy.get(d.legacyIndex);
                if (!tag.matches("[A-Za-z0-9_.+-]{0,64}") || (tag.isEmpty() && (d.types == null || d.types.isEmpty())))
                    throw new JsonParseException("Missing matcher or invalid entity tag for " + d.id);
                var types = new ArrayList<Identifier>();
                var groups = new ArrayList<TagKey<EntityType<?>>>();
                if (d.types != null) for (var selector : d.types) {
                    if (selector == null || !selector.matches("#?[a-z0-9_.-]+:[a-z0-9_./-]+"))
                        throw new JsonParseException("Invalid entity type selector: " + selector);
                    if (selector.startsWith("#"))
                        groups.add(TagKey.create(Registries.ENTITY_TYPE, Identifier.parse(selector.substring(1))));
                    else types.add(Identifier.parse(selector));
                }
                result.add(new Rule(d.id, tag, d.priority, types, groups));
            }
            result.sort(Comparator.comparingInt(Rule::priority).reversed());
            return result;
        } catch (IOException | JsonParseException e) {
            LogUtils.getLogger().error("Invalid Vitals rules; displaying entities without labels", e);
            return List.of();
        }
    }

    private static String label(LivingEntity entity) {
        for (var rule : rules)
            if (!rule.tag.isEmpty() && entity.entityTags().contains(rule.tag)) return rule.id;
        for (var rule : rules) if (rule.matches(entity)) return rule.id;
        return "";
    }

    public static void tick(MinecraftServer server, BiConsumer<ServerPlayer, Snapshot> send) {
        if (server.getTickCount() % 10 != 0) return;
        if (loaded != server.getResourceManager()) {
            loaded = server.getResourceManager();
            rules = readRules(loaded);
        }
        for (var player : server.getPlayerList().getPlayers()) {
            var entries = player.level().getEntitiesOfClass(LivingEntity.class,
                player.getBoundingBox().inflate(RANGE), e -> e != player && e.isAlive() && !e.isInvisibleTo(player))
                .stream().map(e -> new Entry(e.getUUID(), label(e), e.getActiveEffects().stream()
                    .filter(MobEffectInstance::showIcon).limit(16).map(MobEffectInstance::new).toList()))
                .filter(e -> !e.label.isEmpty() || !e.effects.isEmpty()).limit(128).toList();
            send.accept(player, new Snapshot(entries));
        }
    }
}
