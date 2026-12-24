package com.scryhat.vitals;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.mojang.logging.LogUtils;
import java.io.IOException;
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
    public static final Type<Snapshot> TYPE = new Type<>(Identifier.parse("vitals:snapshot"));
    public static final int RANGE = 32;
    private static final List<String> TIERS = List.of("veteran", "elite", "champion", "boss");
    private static final List<TagKey<EntityType<?>>> DEFAULTS = TIERS.stream()
        .map(name -> TagKey.create(Registries.ENTITY_TYPE, Identifier.parse("vitals:" + name))).toList();
    private static final Rules FALLBACK = new Rules(TIERS.stream().map(name -> "wr." + name).toList());
    private static ResourceManager loaded;
    private static Rules rules = FALLBACK;

    record Rules(List<String> tags) {
        Rules {
            if (tags == null || tags.size() != 4 || tags.stream().anyMatch(s -> s == null || s.isBlank()))
                throw new IllegalArgumentException("Expected four Vitals tier tags");
        }
    }

    public record Entry(UUID id, int tier, List<MobEffectInstance> effects) {
        static final StreamCodec<RegistryFriendlyByteBuf, Entry> CODEC = StreamCodec.composite(
            UUIDUtil.STREAM_CODEC, Entry::id, ByteBufCodecs.VAR_INT, Entry::tier,
            MobEffectInstance.STREAM_CODEC.apply(ByteBufCodecs.list(16)), Entry::effects, Entry::new);
    }
    public static final StreamCodec<RegistryFriendlyByteBuf, Snapshot> CODEC =
        Entry.CODEC.apply(ByteBufCodecs.list(128)).map(Snapshot::new, Snapshot::entries);

    @Override public Type<Snapshot> type() { return TYPE; }

    private static Rules readRules(ResourceManager manager) {
        var resource = manager.getResource(Identifier.parse("vitals:vitals/tiers.json"));
        if (resource.isEmpty()) return FALLBACK;
        try (var reader = resource.get().openAsReader()) {
            var result = new Gson().fromJson(reader, Rules.class);
            if (result == null) throw new JsonParseException("Empty Vitals tier rules");
            return result;
        } catch (IOException | JsonParseException | IllegalArgumentException e) {
            LogUtils.getLogger().error("Invalid Vitals tiers; using wr.* tags", e);
            return FALLBACK;
        }
    }

    private static int tier(LivingEntity entity) {
        for (int i = 3; i >= 0; i--)
            if (entity.entityTags().contains(rules.tags.get(i))) return i + 1;
        for (int i = 3; i >= 0; i--)
            if (entity.typeHolder().is(DEFAULTS.get(i))) return i + 1;
        return 0;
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
                .stream().map(e -> new Entry(e.getUUID(), tier(e), e.getActiveEffects().stream()
                    .filter(MobEffectInstance::showIcon).limit(16).map(MobEffectInstance::new).toList()))
                .filter(e -> e.tier != 0 || !e.effects.isEmpty()).limit(128).toList();
            send.accept(player, new Snapshot(entries));
        }
    }
}
