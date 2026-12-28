package com.scryhat.vitals;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.resources.Identifier;

final class Sprites {
    static void draw(GuiGraphicsExtractor g, Identifier sprite, int x, int y, int width, int height) {
        g.blitSprite(GuiPipeline.TEXTURED, sprite, x, y, width, height);
    }
}
