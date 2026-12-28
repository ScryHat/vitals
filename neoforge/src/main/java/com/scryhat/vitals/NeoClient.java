package com.scryhat.vitals;

import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.RegisterClientCommandsEvent;

@EventBusSubscriber(modid = "vitals", value = Dist.CLIENT)
public final class NeoClient {
    @SubscribeEvent
    public static void commands(RegisterClientCommandsEvent event) {
        EffectGroups.register(event.getDispatcher());
    }
}
