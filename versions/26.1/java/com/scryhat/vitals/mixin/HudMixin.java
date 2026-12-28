package com.scryhat.vitals.mixin;

import com.scryhat.vitals.Overlay;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Gui.class)
abstract class HudMixin {
    @Inject(method = "extractRenderState", at = @At("TAIL"))
    private void vitals$draw(GuiGraphicsExtractor g, DeltaTracker delta, CallbackInfo ci) {
        if (!Minecraft.getInstance().options.hideGui) Overlay.draw(g, delta);
    }

    @Inject(method = "extractEffects", at = @At("HEAD"), cancellable = true)
    private void vitals$effects(GuiGraphicsExtractor g, DeltaTracker delta, CallbackInfo ci) {
        if (Overlay.playerEffects(g)) ci.cancel();
    }
}
