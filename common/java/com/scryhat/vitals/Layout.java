package com.scryhat.vitals;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.util.List;
import java.util.Set;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;

record Layout(int range, boolean friendly, boolean hostile, boolean damagedOnly,
              List<Layer> focus, List<Layer> mob, List<Layer> player) {
    private static final Set<String> KINDS = Set.of("label", "bar", "effects", "texture");

    record Layer(String kind, String anchor, String pivot, int x, int y, int width, int height,
                 String texture, boolean clip) {
        void validate() {
            if (kind == null || !KINDS.contains(kind) || anchor == null || !anchor.matches("[tcb][lcr]")
                || pivot == null || !pivot.matches("[tcb][lcr]") || x < -2048 || x > 2048 || y < -2048 || y > 2048
                || width < 1 || width > 1024 || height < 1 || height > 1024
                || (kind.equals("bar") && (height > 31 || width < height))
                || (kind.equals("effects") && (height < 10 || height > 64 || width < height))
                || (kind.equals("texture") && (texture == null || !texture.matches("vitals:textures/[a-z0-9_/-]+\\.png"))))
                throw new JsonParseException("Invalid layer: " + this);
        }

        private static int offset(char edge, int size) {
            return switch (edge) { case 'c' -> size / 2; case 'b', 'r' -> size; default -> 0; };
        }
        int left(int w) { return x + offset(anchor.charAt(1), w) - offset(pivot.charAt(1), width); }
        int top(int h) { return y + offset(anchor.charAt(0), h) - offset(pivot.charAt(0), height); }
    }

    static Layout load(ResourceManager manager) {
        var stack = manager.getResourceStack(Identifier.parse("vitals:layout.json"));
        for (var source : stack.reversed()) {
            try (var reader = source.openAsReader()) {
                Layout layout = new Gson().fromJson(reader, Layout.class);
                if (layout == null || layout.range < 1 || layout.range > Snapshot.RANGE ||
                    layout.focus == null || layout.mob == null || layout.player == null)
                    throw new JsonParseException("Expected range 1–32 and three layer lists");
                for (var layers : List.of(layout.focus, layout.mob, layout.player)) {
                    if (layers.size() > 64 || layers.contains(null)) throw new JsonParseException("Invalid layer list");
                    layers.forEach(Layer::validate);
                }
                return layout;
            } catch (IOException | JsonParseException ex) {
                LogUtils.getLogger().error("Skipping Vitals layout from {}", source.sourcePackId(), ex);
            }
        }
        LogUtils.getLogger().error("No usable Vitals layout; leaving the vanilla HUD active");
        return null;
    }
}
