package com.scryhat.vitals;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.ResourceManager;

record Layout(int range, boolean friendly, boolean hostile, boolean damagedOnly,
              List<Layer> focus, List<Layer> mob, List<Layer> player) {
    private static final Set<String> KINDS = Set.of("label", "bar", "effects", "texture");
    record Border(int light, int dark, int accent, int highlight, Layer focusFrame, Layer mobFrame) {}
    record Style(String text, int color, Border border, boolean overhead) {
        static final Style NONE = new Style("", -1, null, false);
    }
    private record Palette(String light, String dark, String accent, String highlight, Layer focusFrame, Layer mobFrame) {}
    private record Label(String text, String color, String border, boolean overhead) {}
    private record Appearance(Map<String, Palette> borders, Map<String, Label> labels) {}

    private static int color(String hex) {
        if (hex == null || !hex.matches("#[0-9a-fA-F]{6}")) throw new JsonParseException("Invalid color: " + hex);
        return 0xff000000 | Integer.parseInt(hex.substring(1), 16);
    }

    private static Layer frame(Layer layer) {
        if (layer == null) return null;
        layer.validate();
        if (!layer.kind.equals("texture") || layer.clip) throw new JsonParseException("Expected an unclipped frame PNG");
        return layer;
    }

    static Map<String, Style> styles(ResourceManager manager) {
        var source = manager.getResource(Identifier.parse("vitals:labels.json"));
        if (source.isEmpty()) return Map.of();
        try (var reader = source.get().openAsReader()) {
            var data = new Gson().fromJson(reader, Appearance.class);
            if (data == null || data.labels == null || data.labels.size() > 64)
                throw new JsonParseException("Expected up to 64 label styles");
            var styles = new java.util.HashMap<String, Style>();
            data.labels.forEach((id, label) -> {
                if (!Snapshot.validId(id) || label == null || label.text == null || label.text.isBlank()
                    || label.text.length() > 32 || label.text.chars().anyMatch(Character::isISOControl))
                    throw new JsonParseException("Invalid label: " + id);
                Border border = null;
                if (label.border != null && !label.border.equals("none")) {
                    var p = data.borders == null ? null : data.borders.get(label.border);
                    if (p == null) throw new JsonParseException("Unknown border: " + label.border);
                    int accent = p.accent == null ? 0 : color(p.accent);
                    border = new Border(color(p.light), color(p.dark), accent, p.highlight == null ? accent : color(p.highlight),
                        frame(p.focusFrame), frame(p.mobFrame));
                }
                styles.put(id, new Style(label.text, label.color == null ? -1 : color(label.color), border, label.overhead));
            });
            return styles;
        } catch (IOException | JsonParseException ex) {
            LogUtils.getLogger().error("Invalid Vitals appearance; displaying entities without labels", ex);
            return Map.of();
        }
    }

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
        var stack = new ArrayList<>(manager.getResourceStack(Identifier.parse("vitals:fallback.json")));
        stack.addAll(manager.getResourceStack(Identifier.parse("vitals:layout.json")));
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
