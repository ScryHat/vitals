package com.scryhat.vitals;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.Hud;
import net.minecraft.core.Holder;
import net.minecraft.world.effect.MobEffect;

final class EffectIcons {
    static void draw(GuiGraphicsExtractor g, Holder<MobEffect> effect, int x, int y, int size) {
        g.blitSprite(GuiPipeline.TEXTURED, Hud.getMobEffectSprite(effect), x, y, size, size);
    }
}
