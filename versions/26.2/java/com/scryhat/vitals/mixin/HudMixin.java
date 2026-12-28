package com.scryhat.vitals.mixin;

import com.scryhat.vitals.Overlay;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Hud.class)
abstract class HudMixin {
    @Inject(method = "extractRenderState", at = @At("TAIL"))
    private void vitals$draw(GuiGraphicsExtractor g, DeltaTracker delta, CallbackInfo ci) {
        if (!((Hud)(Object)this).isHidden()) Overlay.draw(g, delta);
    }

    @Inject(method = "extractEffects", at = @At("HEAD"), cancellable = true)
    private void vitals$effects(GuiGraphicsExtractor g, DeltaTracker delta, CallbackInfo ci) {
        if (Overlay.playerEffects(g)) ci.cancel();
    }
}
