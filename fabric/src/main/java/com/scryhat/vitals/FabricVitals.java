package com.scryhat.vitals;

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;

public final class FabricVitals implements ModInitializer {
    @Override public void onInitialize() {
        PayloadTypeRegistry.clientboundPlay().register(Snapshot.TYPE, Snapshot.CODEC);
        ServerTickEvents.END_SERVER_TICK.register(server -> Snapshot.tick(server, (player, state) -> {
            if (ServerPlayNetworking.canSend(player, Snapshot.TYPE)) ServerPlayNetworking.send(player, state);
        }));
    }
}
