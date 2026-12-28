package com.scryhat.vitals;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;

public final class FabricClient implements ClientModInitializer {
    @Override public void onInitializeClient() {
        ClientCommandRegistrationCallback.EVENT.register((dispatcher, context) -> EffectGroups.register(dispatcher));
        ClientPlayNetworking.registerGlobalReceiver(Snapshot.TYPE, (state, context) -> Overlay.receive(state));
    }
}
