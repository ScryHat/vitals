package com.scryhat.vitals.mixin;

import com.scryhat.vitals.Overlay;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Minecraft.class)
abstract class ReloadMixin {
    @Inject(method = "onResourceLoadFinished", at = @At("TAIL"))
    private void vitals$reload(CallbackInfo ci) { Overlay.reload(); }
}
