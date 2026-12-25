package com.scryhat.vitals;

import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

@Mod("vitals")
public final class NeoVitals {
    public NeoVitals(IEventBus bus) {
        bus.addListener((RegisterPayloadHandlersEvent event) ->
            event.registrar("2").playToClient(Snapshot.TYPE, Snapshot.CODEC, (state, context) ->
                context.enqueueWork(() -> Overlay.receive(state))));
        NeoForge.EVENT_BUS.addListener((ServerTickEvent.Post event) ->
            Snapshot.tick(event.getServer(), PacketDistributor::sendToPlayer));
    }
}
