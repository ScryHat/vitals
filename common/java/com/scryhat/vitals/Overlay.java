package com.scryhat.vitals;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.tags.TagKey;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectCategory;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.phys.EntityHitResult;

public final class Overlay {
    private static Map<String, Layout.Style> styles = Map.of();
    private static final int[] FRIEND = {0xffd6f68a, 0xffa4d64a, 0xff71aa39, 0xff487631};
    private static final int[] FOE = {0xffffad82, 0xfffa574a, 0xffce353b, 0xff942739};
    private static final TagKey<MobEffect> POSITIVE = group("positive"), NEGATIVE = group("negative"), HIDDEN = group("hidden");
    private static final Map<UUID, Snapshot.Entry> entries = new HashMap<>();
    private static Layout layout;
    private static ClientLevel level;
    private static long received;

    private static TagKey<MobEffect> group(String name) {
        return TagKey.create(Registries.MOB_EFFECT, Identifier.parse("vitals:" + name));
    }

    public static void reload() {
        var manager = Minecraft.getInstance().getResourceManager();
        layout = Layout.load(manager);
        styles = Layout.styles(manager);
    }

    public static void receive(Snapshot snapshot) {
        level = Minecraft.getInstance().level;
        received = level == null ? 0 : level.getGameTime();
        entries.clear();
        for (var entry : snapshot.entries()) entries.put(entry.id(), entry);
    }

    static Snapshot.Entry state(LivingEntity entity) { return entries.get(entity.getUUID()); }

    private static boolean hostile(LivingEntity e) {
        return e instanceof Enemy || e.getType().getCategory() == MobCategory.MONSTER;
    }

    private static boolean visible(Minecraft mc, LivingEntity e) {
        return e != mc.player && e.isAlive() && !e.isSpectator() && !e.isInvisibleTo(mc.player)
            && (hostile(e) ? layout.hostile() : layout.friendly())
            && (!layout.damagedOnly() || e.getHealth() < e.getMaxHealth())
            && e.distanceToSqr(mc.player) <= layout.range() * layout.range() && mc.player.hasLineOfSight(e);
    }

    public static void draw(GuiGraphicsExtractor g, DeltaTracker delta) {
        var mc = Minecraft.getInstance();
        if (layout == null || mc.player == null || mc.level == null) return;
        if (mc.level != level || mc.level.getGameTime() - received > 40) {
            entries.clear();
            level = null;
        }
        if (!layout.mob().isEmpty()) {
            float partial = delta.getGameTimeDeltaPartialTick(false);
            for (var e : mc.level.getEntitiesOfClass(LivingEntity.class, mc.player.getBoundingBox().inflate(layout.range()))) {
                var point = mc.gameRenderer.projectPointToScreen(e.getPosition(partial).add(0, e.getBbHeight() + .35, 0));
                if (!(Math.abs(point.z) <= 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1) || !visible(mc, e)) continue;
                int x = (int)((1 + point.x) * g.guiWidth() / 2);
                int y = (int)((1 - point.y) * g.guiHeight() / 2);
                panel(g, e, layout.mob(), x - 40, y - 48, 80, 48, true);
            }
        }
        if (mc.hitResult instanceof EntityHitResult hit && hit.getEntity() instanceof LivingEntity e && visible(mc, e))
            panel(g, e, layout.focus(), 0, 0, 160, 72, false);
    }

    public static boolean playerEffects(GuiGraphicsExtractor g) {
        var player = Minecraft.getInstance().player;
        if (player == null || layout == null || layout.player().isEmpty()) return false;
        panel(g, player, layout.player(), g.guiWidth() - 160, 0, 160, 72, false);
        return true;
    }

    private static void panel(GuiGraphicsExtractor g, LivingEntity e, List<Layout.Layer> layers,
                              int left, int top, int w, int h, boolean mirror) {
        var entry = state(e);
        var style = entry == null ? Layout.Style.NONE : styles.getOrDefault(entry.label(), Layout.Style.NONE);
        boolean caption = mirror && style.overhead() && layers.stream().noneMatch(l -> l.kind().equals("label"))
            && layers.stream().anyMatch(l -> l.kind().equals("bar"));
        if (caption) top -= 10;
        float fraction = Math.clamp(e.getHealth() / Math.max(1, e.getMaxHealth()), 0, 1);
        for (var layer : layers) {
            int x = left + layer.left(w), y = top + layer.top(h);
            int width = layer.width(), height = layer.height();
            switch (layer.kind()) {
                case "bar" -> {
                    bar(g, x, y, width, height, fraction, hostile(e), style.border(), mirror);
                    if (style.border() != null) {
                        var frame = mirror ? style.border().mobFrame() : style.border().focusFrame();
                        if (frame != null) texture(g, frame, x + frame.left(width), y + frame.top(height), 1);
                    }
                    if (caption) {
                        g.centeredText(Minecraft.getInstance().font, style.text(), x + width / 2, y + height + 4, style.color());
                        caption = false;
                    }
                }
                case "texture" -> texture(g, layer, x, y, fraction);
                case "label" -> {
                    var font = Minecraft.getInstance().font;
                    String hp = (int)Math.ceil(e.getHealth()) + "/" + (int)Math.ceil(e.getMaxHealth());
                    int split = x + width - font.width(hp);
                    g.enableScissor(x, y, x + width, y + height);
                    String name = (style.text().isEmpty() ? "" : style.text() + " · ") + e.getDisplayName().getString();
                    g.text(font, font.plainSubstrByWidth(name, Math.max(0, split - x - 4)), x, y, style.color());
                    g.text(font, hp, split, y, -1);
                    g.disableScissor();
                }
                case "effects" -> effects(g, entry == null ? e.getActiveEffects() : entry.effects(),
                    x, y, width, height, e == Minecraft.getInstance().player, mirror);
            }
        }
    }

    private static void texture(GuiGraphicsExtractor g, Layout.Layer layer, int x, int y, float fraction) {
        int shown = layer.clip() ? Math.round(layer.width() * fraction) : layer.width();
        if (shown > 0) g.blit(Identifier.parse(layer.texture()), x, y, x + shown, y + layer.height(),
            0, (float)shown / layer.width(), 0, 1);
    }

    private static void bar(GuiGraphicsExtractor g, int x, int y, int w, int h, float f, boolean enemy, Layout.Border border, boolean mirror) {
        int mid = (h - 1) / 2, fill = Math.max(f > 0 ? 1 : 0, Math.round(f * w));
        int[] shades = enemy ? FOE : FRIEND;
        int rim = border == null ? 1 : 3;
        for (int row = -rim; row < h + rim; row++) {
            int d = Math.abs(row - mid), tip = Math.max(0, mid + rim - d), yy = y + row;
            int l = x - (mirror ? tip : 0), r = x + w + tip;
            g.fill(l - rim, yy, r + rim, yy + 1, 0xff181420);
            if (border != null && tip > 0) {
                g.fill(l - 2, yy, r + 2, yy + 1, row < mid ? border.light() : border.dark());
                if (tip > 1) g.fill(l + (mirror ? 1 : -1), yy, r - 1, yy + 1, 0xff181420);
                if (border.accent() != 0 && d <= 1) {
                    g.fill(l - 2, yy, l - 1, yy + 1, border.accent());
                    g.fill(r + 1, yy, r + 2, yy + 1, border.accent());
                }
            }
            if (row < 0 || row >= h) continue;
            int start = mirror ? d : 0, end = w - d;
            int stop = Math.min(end, fill - d);
            if (end > start) g.fill(x + start, yy, x + end, yy + 1, row == h - 1 ? 0xff39354e : 0xff47415f);
            if (stop <= start) continue;
            g.fill(x + start, yy, x + stop, yy + 1, shades[row < mid ? 1 : row == mid ? 2 : 3]);
            if (row < mid) g.fill(x + Math.max(start, stop - 2), yy, x + stop, yy + 1, shades[0]);
            if (row == mid) g.fill(x + start, yy, x + Math.max(1, fill * 3 / 5), yy + 1, shades[1]);
        }
        if (border != null && border.accent() != 0) for (int xx : new int[]{x + 2, x + w - 3}) for (int yy : new int[]{y - 2, y + h + 1}) {
            g.fill(xx - 2, yy, xx + 3, yy + 1, border.accent());
            g.fill(xx, yy - 1, xx + 1, yy + 2, border.highlight());
        }
    }

    private static boolean negative(Holder<MobEffect> effect) {
        return effect.is(NEGATIVE) || (!effect.is(POSITIVE) && effect.value().getCategory() == MobEffectCategory.HARMFUL);
    }

    private static void effects(GuiGraphicsExtractor g, Collection<MobEffectInstance> active, int x, int y,
                                int width, int size, boolean player, boolean mirror) {
        int[] count = new int[2];
        for (var effect : active) {
            var type = effect.getEffect();
            if (!effect.showIcon() || type.is(HIDDEN)) continue;
            int row = negative(type) ? 1 : 0;
            int offset = count[row]++ * (size + 1);
            if (offset + size > width) continue;
            int left = player ? x + width - size - offset : x + offset;
            int top = y + (mirror ? -1 : 1) * row * (size + 1);
            boolean infinite = effect.isInfiniteDuration();
            for (int i = 0; i < 3; i++) {
                int color = switch (i) {
                    case 0 -> infinite ? 0xff005759 : 0xff0b0b0d;
                    case 1 -> infinite ? 0xff009c9c : 0xff545454;
                    default -> infinite ? 0xff122b2c : 0xff222222;
                };
                int a = left + i, b = top + i, s = size - 2 * i;
                g.fill(a + 1, b, a + s - 1, b + s, color);
                g.fill(a, b + 1, a + s, b + s - 1, color);
            }
            g.blitSprite(RenderPipelines.GUI_TEXTURED, Hud.getMobEffectSprite(type), left + 3, top + 3, size - 6, size - 6);
            if (!infinite) {
                int seconds = Math.max(0, (effect.getDuration() + 19) / 20);
                int pixels = (int)Math.ceil((size - 4) * Math.min(1, effect.getDuration() / 600.0));
                g.fill(left + 2, top + size - 3, left + 2 + pixels, top + size - 2, row == 1 ? 0xffff7766 : 0xffa4d64a);
                if (size >= 18) {
                    String time = seconds < 60 ? seconds + "s" : seconds / 60 + "m";
                    var font = Minecraft.getInstance().font;
                    g.text(font, time, left + size - font.width(time) - 1, top + size - 11, -1);
                }
            }
        }
    }
}
