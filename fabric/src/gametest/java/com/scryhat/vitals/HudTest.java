package com.scryhat.vitals;

import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.phys.EntityHitResult;

public final class HudTest implements FabricClientGameTest {
    @Override public void runTest(ClientGameTestContext context) {
        try (var world = context.worldBuilder().create()) {
            var server = world.getServer();
            // Fabric's own chunk waits have another name on 26.1.
            context.waitFor(client -> client.level != null && client.level.hasChunksAt(-16, -16, 16, 16));
            server.runCommand("gamerule minecraft:send_command_feedback false");
            server.runCommand("fill -5 149 -5 5 149 5 minecraft:stone");
            server.runCommand("tp @a 0 150 2.5 180 0");
            server.runCommand("summon minecraft:vindicator 0 150 0 {NoAI:1b,Silent:1b}");
            server.runCommand("summon minecraft:cow 2 150 -1 {NoAI:1b}");
            server.runCommand("effect give @a minecraft:speed 45");
            server.runCommand("effect give @e[type=minecraft:vindicator] minecraft:weakness 25");
            context.waitFor(client -> client.levelRenderer.hasRenderedAllSections());
            waitForLabel(context, "veteran");
            server.runCommand("tag @e[type=minecraft:vindicator] add wr.elite");
            waitForLabel(context, "elite");
            server.runCommand("tag @e[type=minecraft:vindicator] add wr.boss");
            waitForLabel(context, "boss");
            context.waitTicks(6);
            context.takeScreenshot("vitals-boss");
            server.runCommand("tag @e[type=minecraft:vindicator] remove wr.boss");
            waitForLabel(context, "elite");
            server.runCommand("tag @e[type=minecraft:vindicator] remove wr.elite");
            waitForLabel(context, "veteran");
        }
    }

    private static void waitForLabel(ClientGameTestContext context, String id) {
        context.waitFor(client -> {
            if (!(client.hitResult instanceof EntityHitResult hit && hit.getEntity() instanceof LivingEntity mob)) return false;
            var entry = Overlay.state(mob);
            return entry != null && entry.label().equals(id) && !entry.effects().isEmpty();
        });
    }
}
