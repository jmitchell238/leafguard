using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Text;

/// <summary>Packs the painted pictures into Phaser JSON-hash atlases. No rotation, 2 px padding, pages at most 2048.</summary>
public static class PackAtlases
{
    const int Pad = 2;
    const int Max = 2048;

    public static void PackAll(string repo, string[] only = null)
    {
        string src = Path.Combine(repo, "art", "paint");
        string dst = Path.Combine(repo, "public", "assets");
        Directory.CreateDirectory(dst);
        PackIf(only, src, dst, "friends", new[]
        {
            Item("friend/acorn_squirrel/base/idle_00", "squirrel.png"),
            Item("friend/porcupine_pal/base/idle_00", "porcupine.png"),
            Item("friend/thunderclap_bear/base/idle_00", "bear.png"),
            Item("friend/snowball_penguin/base/idle_00", "penguin.png"),
            Item("friend/honey_bee/base/idle_00", "bee.png"),
        });
        PackIf(only, src, dst, "gloops", new[]
        {
            Item("gloop/berry/idle_00", "gloop_berry_0.png"),
            Item("gloop/berry/idle_01", "gloop_berry_1.png"),
            Item("gloop/berry/idle_02", "gloop_berry_2.png"),
            Item("gloop/berry/idle_03", "gloop_berry_3.png"),
            Item("gloop/blueberry/idle_00", "gloop_blueberry_0.png"),
            Item("gloop/blueberry/idle_01", "gloop_blueberry_1.png"),
            Item("gloop/blueberry/idle_02", "gloop_blueberry_2.png"),
            Item("gloop/blueberry/idle_03", "gloop_blueberry_3.png"),
            Item("gloop/lime/idle_00", "gloop_lime_0.png"),
            Item("gloop/lime/idle_01", "gloop_lime_1.png"),
            Item("gloop/lime/idle_02", "gloop_lime_2.png"),
            Item("gloop/lime/idle_03", "gloop_lime_3.png"),
            Item("gloop/lemon/idle_00", "gloop_lemon_0.png"),
            Item("gloop/lemon/idle_01", "gloop_lemon_1.png"),
            Item("gloop/lemon/idle_02", "gloop_lemon_2.png"),
            Item("gloop/lemon/idle_03", "gloop_lemon_3.png"),
            Item("gloop/bubblegum/idle_00", "gloop_bubblegum_0.png"),
            Item("gloop/bubblegum/idle_01", "gloop_bubblegum_1.png"),
            Item("gloop/bubblegum/idle_02", "gloop_bubblegum_2.png"),
            Item("gloop/bubblegum/idle_03", "gloop_bubblegum_3.png"),
            Item("gloop/shadow/idle_00", "gloop_shadow_0.png"),
            Item("gloop/shadow/idle_01", "gloop_shadow_1.png"),
            Item("gloop/shadow/idle_02", "gloop_shadow_2.png"),
            Item("gloop/shadow/idle_03", "gloop_shadow_3.png"),
            Item("gloop/clay/idle_00", "gloop_clay_0.png"),
            Item("gloop/clay/idle_01", "gloop_clay_1.png"),
            Item("gloop/clay/idle_02", "gloop_clay_2.png"),
            Item("gloop/clay/idle_03", "gloop_clay_3.png"),
            Item("gloop/jelly_blimp/idle_00", "gloop_jelly_blimp_0.png"),
            Item("gloop/jelly_blimp/idle_01", "gloop_jelly_blimp_1.png"),
            Item("gloop/jelly_blimp/idle_02", "gloop_jelly_blimp_2.png"),
            Item("gloop/jelly_blimp/idle_03", "gloop_jelly_blimp_3.png"),
            Item("boss/big_berry", "boss_big_berry.png"),
            Item("boss/pumpkin_pudding", "boss_pumpkin_pudding.png"),
            Item("boss/grape_gulper", "boss_grape_gulper.png"),
            Item("boss/king_jelly", "boss_king_jelly.png"),
            Item("boss/shell_shock", "boss_shell_shock.png"),
            Item("boss/spore_splat", "boss_spore_splat.png"),
            Item("boss/petal_puff", "boss_petal_puff.png"),
            Item("boss/rocky_roll", "boss_rocky_roll.png"),
            Item("boss/storm_squish", "boss_storm_squish.png"),
        });
        PackIf(only, src, dst, "fx", new[]
        {
            Item("fx/proj_acorn_00", "acorn.png"),
            Item("fx/proj_quill_00", "quill.png"),
            Item("fx/proj_honey_00", "honey.png"),
            Item("fx/proj_chill_ring_00", "snow.png"),
            Item("fx/proj_clap_00", "clap.png"),
            Item("fx/confetti_00", "confetti.png"),
            Item("fx/confetti_01", "confetti.png"),
            Item("fx/confetti_02", "confetti.png"),
            Item("fx/confetti_03", "confetti.png"),
            Item("fx/confetti_04", "confetti.png"),
            Item("fx/confetti_05", "confetti.png"),
        });
        PackIf(only, src, dst, "scenery", new[]
        {
            Item("scenery/grass", "grass.png"),
            Item("scenery/dirt", "dirt.png"),
            Item("scenery/road", "road.png"),
            Item("scenery/tree", "tree.png"),
            Item("scenery/pond", "pond.png"),
            Item("scenery/rock", "rock.png"),
            Item("scenery/treehouse", "treehouse.png"),
            Item("scenery/bush", "bush.png"),
            Item("scenery/pebble_a", "pebble_a.png"),
            Item("scenery/pebble_b", "pebble_b.png"),
            Item("scenery/patch", "patch.png"),
        });
        PackIf(only, src, dst, "kit", new[]
        {
            Item("kit/bush_round", "kit_bush_round.png"),
            Item("kit/bush_flower", "kit_bush_flower.png"),
            Item("kit/grass_tuft", "kit_grass_tuft.png"),
            Item("kit/mushrooms", "kit_mushrooms.png"),
            Item("kit/stump", "kit_stump.png"),
            Item("kit/log", "kit_log.png"),
            Item("kit/daisies", "kit_daisies.png"),
            Item("kit/wildflowers", "kit_wildflowers.png"),
            Item("kit/fence", "kit_fence.png"),
            Item("kit/stepping_stone", "kit_stepping_stone.png"),
            Item("kit/stones", "kit_stones.png"),
            Item("kit/clover", "kit_clover.png"),
            Item("kit/fern", "kit_fern.png"),
            Item("kit/sunflowers", "kit_sunflowers.png"),
            Item("kit/lilypad", "kit_lilypad.png"),
            Item("kit/signpost", "kit_signpost.png"),
            Item("kit/tree_oak", "kit_tree_oak.png"),
            Item("kit/tree_oak_small", "kit_tree_oak_small.png"),
            Item("kit/tree_poplar", "kit_tree_poplar.png"),
            Item("kit/tree_cherry", "kit_tree_cherry.png"),
            Item("kit/tree_fir", "kit_tree_fir.png"),
            Item("kit/tree_birch", "kit_tree_birch.png"),
            Item("kit/tree_apple", "kit_tree_apple.png"),
            Item("kit/tree_maple", "kit_tree_maple.png"),
            Item("kit/sapling", "kit_sapling.png"),
            Item("kit/grass", "kit_grass.png"),
            Item("kit/road", "kit_road.png"),
        });
        PackIf(only, src, dst, "kit_autumn", new[]
        {
            Item("kit/tree_autumn_maple", "kit_tree_autumn_maple.png"),
            Item("kit/tree_autumn_oak", "kit_tree_autumn_oak.png"),
            Item("kit/tree_autumn_birch", "kit_tree_autumn_birch.png"),
            Item("kit/tree_autumn_pine", "kit_tree_autumn_pine.png"),
            Item("kit/tree_autumn_sapling", "kit_tree_autumn_sapling.png"),
            Item("kit/autumn_bush", "kit_autumn_bush.png"),
            Item("kit/autumn_leaves", "kit_autumn_leaves.png"),
            Item("kit/autumn_mushrooms", "kit_autumn_mushrooms.png"),
            Item("kit/autumn_log", "kit_autumn_log.png"),
            Item("kit/autumn_stump", "kit_autumn_stump.png"),
            Item("kit/autumn_pumpkins", "kit_autumn_pumpkins.png"),
            Item("kit/autumn_basket", "kit_autumn_basket.png"),
            Item("kit/autumn_fence", "kit_autumn_fence.png"),
            Item("kit/autumn_stones", "kit_autumn_stones.png"),
            Item("kit/autumn_grass", "kit_autumn_grass.png"),
            Item("kit/autumn_fern", "kit_autumn_fern.png"),
            Item("kit/autumn_ground", "kit_autumn_ground.png"),
            Item("kit/autumn_road", "kit_autumn_road.png"),
        });
        PackIf(only, src, dst, "kit_pond", new[]
        {
            Item("kit/pond_big", "kit_pond_big.png"),
            Item("kit/pond_small", "kit_pond_small.png"),
            Item("kit/tree_pond_willow", "kit_tree_pond_willow.png"),
            Item("kit/tree_pond_round", "kit_tree_pond_round.png"),
            Item("kit/pond_cattails", "kit_pond_cattails.png"),
            Item("kit/pond_lily_flower", "kit_pond_lily_flower.png"),
            Item("kit/pond_lilies", "kit_pond_lilies.png"),
            Item("kit/pond_jetty", "kit_pond_jetty.png"),
            Item("kit/pond_bridge", "kit_pond_bridge.png"),
            Item("kit/pond_rock", "kit_pond_rock.png"),
            Item("kit/pond_stones", "kit_pond_stones.png"),
            Item("kit/pond_irises", "kit_pond_irises.png"),
            Item("kit/pond_daisies", "kit_pond_daisies.png"),
            Item("kit/pond_bush", "kit_pond_bush.png"),
            Item("kit/pond_log", "kit_pond_log.png"),
            Item("kit/pond_grass", "kit_pond_grass.png"),
        });
        PackIf(only, src, dst, "kit_snow", new[]
        {
            Item("kit/tree_snow_fir", "kit_tree_snow_fir.png"),
            Item("kit/tree_snow_fir_small", "kit_tree_snow_fir_small.png"),
            Item("kit/tree_snow_birch", "kit_tree_snow_birch.png"),
            Item("kit/snow_bush", "kit_snow_bush.png"),
            Item("kit/snow_snowman", "kit_snow_snowman.png"),
            Item("kit/snow_rock", "kit_snow_rock.png"),
            Item("kit/snow_balls", "kit_snow_balls.png"),
            Item("kit/snow_pond", "kit_snow_pond.png"),
            Item("kit/snow_stump", "kit_snow_stump.png"),
            Item("kit/snow_sled", "kit_snow_sled.png"),
            Item("kit/snow_fence", "kit_snow_fence.png"),
            Item("kit/snow_cabin", "kit_snow_cabin.png"),
            Item("kit/snow_holly", "kit_snow_holly.png"),
            Item("kit/snow_firewood", "kit_snow_firewood.png"),
            Item("kit/snow_cones", "kit_snow_cones.png"),
            Item("kit/snow_sign", "kit_snow_sign.png"),
            Item("kit/snow_ground", "kit_snow_ground.png"),
            Item("kit/snow_road", "kit_snow_road.png"),
        });
        PackIf(only, src, dst, "kit_twilight", new[]
        {
            Item("kit/twilight_pool", "kit_twilight_pool.png"),
            Item("kit/twilight_fountain", "kit_twilight_fountain.png"),
            Item("kit/tree_twilight_topiary", "kit_tree_twilight_topiary.png"),
            Item("kit/tree_twilight_glow", "kit_tree_twilight_glow.png"),
            Item("kit/twilight_lantern", "kit_twilight_lantern.png"),
            Item("kit/twilight_paperlantern", "kit_twilight_paperlantern.png"),
            Item("kit/twilight_hedge", "kit_twilight_hedge.png"),
            Item("kit/twilight_roses", "kit_twilight_roses.png"),
            Item("kit/twilight_bench", "kit_twilight_bench.png"),
            Item("kit/twilight_birdbath", "kit_twilight_birdbath.png"),
            Item("kit/twilight_moonflowers", "kit_twilight_moonflowers.png"),
            Item("kit/twilight_statue", "kit_twilight_statue.png"),
            Item("kit/twilight_stones", "kit_twilight_stones.png"),
            Item("kit/twilight_arch", "kit_twilight_arch.png"),
            Item("kit/twilight_lavender", "kit_twilight_lavender.png"),
            Item("kit/twilight_wheelbarrow", "kit_twilight_wheelbarrow.png"),
            Item("kit/twilight_ground", "kit_twilight_ground.png"),
            Item("kit/twilight_road", "kit_twilight_road.png"),
        });
        PackIf(only, src, dst, "kit_beach", new[]
        {
            Item("kit/beach_pool_big", "kit_beach_pool_big.png"),
            Item("kit/beach_pool_small", "kit_beach_pool_small.png"),
            Item("kit/tree_beach_palm", "kit_tree_beach_palm.png"),
            Item("kit/tree_beach_palm_short", "kit_tree_beach_palm_short.png"),
            Item("kit/beach_umbrella", "kit_beach_umbrella.png"),
            Item("kit/beach_sandcastle", "kit_beach_sandcastle.png"),
            Item("kit/beach_spiral", "kit_beach_spiral.png"),
            Item("kit/beach_scallop", "kit_beach_scallop.png"),
            Item("kit/beach_pebbles", "kit_beach_pebbles.png"),
            Item("kit/beach_rock", "kit_beach_rock.png"),
            Item("kit/beach_grass", "kit_beach_grass.png"),
            Item("kit/beach_driftwood", "kit_beach_driftwood.png"),
            Item("kit/beach_bucket", "kit_beach_bucket.png"),
            Item("kit/beach_ball", "kit_beach_ball.png"),
            Item("kit/beach_starfish", "kit_beach_starfish.png"),
            Item("kit/beach_rowboat", "kit_beach_rowboat.png"),
            Item("kit/beach_ground", "kit_beach_ground.png"),
            Item("kit/beach_road", "kit_beach_road.png"),
        });
        PackIf(only, src, dst, "kit_mushroom", new[]
        {
            Item("kit/mushroom_red", "kit_mushroom_red.png"),
            Item("kit/mushroom_blue", "kit_mushroom_blue.png"),
            Item("kit/mushroom_purple", "kit_mushroom_purple.png"),
            Item("kit/mushroom_orange", "kit_mushroom_orange.png"),
            Item("kit/tree_mushroom_fairy", "kit_tree_mushroom_fairy.png"),
            Item("kit/tree_mushroom_mossy", "kit_tree_mushroom_mossy.png"),
            Item("kit/mushroom_log", "kit_mushroom_log.png"),
            Item("kit/mushroom_boulder", "kit_mushroom_boulder.png"),
            Item("kit/mushroom_ring", "kit_mushroom_ring.png"),
            Item("kit/mushroom_glowflower", "kit_mushroom_glowflower.png"),
            Item("kit/mushroom_fern", "kit_mushroom_fern.png"),
            Item("kit/mushroom_house", "kit_mushroom_house.png"),
            Item("kit/mushroom_stump", "kit_mushroom_stump.png"),
            Item("kit/mushroom_acorns", "kit_mushroom_acorns.png"),
            Item("kit/mushroom_lantern", "kit_mushroom_lantern.png"),
            Item("kit/mushroom_grass", "kit_mushroom_grass.png"),
            Item("kit/mushroom_ground", "kit_mushroom_ground.png"),
            Item("kit/mushroom_road", "kit_mushroom_road.png"),
        });
        PackIf(only, src, dst, "kit_orchard", new[]
        {
            Item("kit/tree_orchard_cherry", "kit_tree_orchard_cherry.png"),
            Item("kit/tree_orchard_apple", "kit_tree_orchard_apple.png"),
            Item("kit/tree_orchard_white", "kit_tree_orchard_white.png"),
            Item("kit/orchard_strawberry", "kit_orchard_strawberry.png"),
            Item("kit/orchard_blueberry", "kit_orchard_blueberry.png"),
            Item("kit/orchard_raspberry", "kit_orchard_raspberry.png"),
            Item("kit/orchard_crate", "kit_orchard_crate.png"),
            Item("kit/orchard_basket", "kit_orchard_basket.png"),
            Item("kit/orchard_hive", "kit_orchard_hive.png"),
            Item("kit/orchard_pond", "kit_orchard_pond.png"),
            Item("kit/orchard_tulips", "kit_orchard_tulips.png"),
            Item("kit/orchard_sunflowers", "kit_orchard_sunflowers.png"),
            Item("kit/orchard_wheelbarrow", "kit_orchard_wheelbarrow.png"),
            Item("kit/orchard_windmill", "kit_orchard_windmill.png"),
            Item("kit/orchard_fence", "kit_orchard_fence.png"),
            Item("kit/orchard_bush", "kit_orchard_bush.png"),
            Item("kit/orchard_ground", "kit_orchard_ground.png"),
            Item("kit/orchard_road", "kit_orchard_road.png"),
        });
        PackIf(only, src, dst, "kit_canyon", new[]
        {
            Item("kit/canyon_mesa", "kit_canyon_mesa.png"),
            Item("kit/canyon_boulder", "kit_canyon_boulder.png"),
            Item("kit/canyon_balanced", "kit_canyon_balanced.png"),
            Item("kit/canyon_saguaro", "kit_canyon_saguaro.png"),
            Item("kit/canyon_cactus_round", "kit_canyon_cactus_round.png"),
            Item("kit/canyon_pricklypear", "kit_canyon_pricklypear.png"),
            Item("kit/canyon_sage", "kit_canyon_sage.png"),
            Item("kit/canyon_tumbleweed", "kit_canyon_tumbleweed.png"),
            Item("kit/canyon_oasis", "kit_canyon_oasis.png"),
            Item("kit/tree_canyon_palm", "kit_tree_canyon_palm.png"),
            Item("kit/canyon_arch", "kit_canyon_arch.png"),
            Item("kit/canyon_pebbles", "kit_canyon_pebbles.png"),
            Item("kit/canyon_minecart", "kit_canyon_minecart.png"),
            Item("kit/canyon_barrel", "kit_canyon_barrel.png"),
            Item("kit/canyon_flowers", "kit_canyon_flowers.png"),
            Item("kit/canyon_cave", "kit_canyon_cave.png"),
            Item("kit/canyon_ground", "kit_canyon_ground.png"),
            Item("kit/canyon_road", "kit_canyon_road.png"),
        });
        PackIf(only, src, dst, "kit_cloud", new[]
        {
            Item("kit/cloud_tower", "kit_cloud_tower.png"),
            Item("kit/cloud_bush", "kit_cloud_bush.png"),
            Item("kit/cloud_mound", "kit_cloud_mound.png"),
            Item("kit/cloud_rainbow", "kit_cloud_rainbow.png"),
            Item("kit/cloud_starflower", "kit_cloud_starflower.png"),
            Item("kit/cloud_balloon", "kit_cloud_balloon.png"),
            Item("kit/tree_cloud_candy", "kit_tree_cloud_candy.png"),
            Item("kit/tree_cloud_lavender", "kit_tree_cloud_lavender.png"),
            Item("kit/cloud_column", "kit_cloud_column.png"),
            Item("kit/cloud_gate", "kit_cloud_gate.png"),
            Item("kit/cloud_pool", "kit_cloud_pool.png"),
            Item("kit/cloud_crystals", "kit_cloud_crystals.png"),
            Item("kit/cloud_kite", "kit_cloud_kite.png"),
            Item("kit/cloud_gifts", "kit_cloud_gifts.png"),
            Item("kit/cloud_windmill", "kit_cloud_windmill.png"),
            Item("kit/cloud_flowers", "kit_cloud_flowers.png"),
            Item("kit/cloud_ground", "kit_cloud_ground.png"),
            Item("kit/cloud_road", "kit_cloud_road.png"),
        });
    }

    static void PackIf(string[] only, string src, string dst, string name, string[][] items)
    {
        if (only != null && only.Length > 0 && Array.IndexOf(only, name) < 0) return;
        Pack(src, dst, name, items);
    }

    static string[] Item(string frame, string file)
    {
        return new[] { frame, file };
    }

    static void Pack(string src, string dst, string name, string[][] items)
    {
        var bitmaps = new Dictionary<string, Bitmap>();
        foreach (string[] item in items)
        {
            if (bitmaps.ContainsKey(item[1])) continue;
            bitmaps[item[1]] = new Bitmap(Path.Combine(src, item[1]));
        }

        var placed = new Dictionary<string, Rectangle>();
        var order = new List<string>();
        int x = Pad;
        int y = Pad;
        int rowH = 0;
        foreach (string[] item in items)
        {
            if (placed.ContainsKey(item[1])) continue;
            Bitmap bmp = bitmaps[item[1]];
            if (x + bmp.Width + Pad > Max)
            {
                x = Pad;
                y += rowH + Pad;
                rowH = 0;
            }
            if (bmp.Width + Pad * 2 > Max || y + bmp.Height + Pad > Max)
            {
                throw new InvalidOperationException(name + " does not fit in 2048: " + item[1]);
            }
            placed[item[1]] = new Rectangle(x, y, bmp.Width, bmp.Height);
            order.Add(item[1]);
            x += bmp.Width + Pad;
            if (bmp.Height > rowH) rowH = bmp.Height;
        }

        int width = 0;
        int height = 0;
        foreach (Rectangle rect in placed.Values)
        {
            if (rect.Right + Pad > width) width = rect.Right + Pad;
            if (rect.Bottom + Pad > height) height = rect.Bottom + Pad;
        }

        string pngPath = Path.Combine(dst, name + ".png");
        using (var sheet = new Bitmap(width, height, PixelFormat.Format32bppArgb))
        using (var pen = Graphics.FromImage(sheet))
        {
            pen.CompositingMode = CompositingMode.SourceCopy;
            pen.Clear(Color.Transparent);
            foreach (string file in order)
            {
                Rectangle rect = placed[file];
                pen.DrawImage(bitmaps[file], rect);
            }
            sheet.Save(pngPath, ImageFormat.Png);
        }

        var json = new StringBuilder();
        json.Append("{\n  \"frames\": {\n");
        for (int n = 0; n < items.Length; n++)
        {
            Rectangle rect = placed[items[n][1]];
            if (n > 0) json.Append(",\n");
            json.Append("    \"").Append(items[n][0]).Append("\": {\n");
            json.Append("      \"frame\": { \"x\": ").Append(rect.X).Append(", \"y\": ").Append(rect.Y);
            json.Append(", \"w\": ").Append(rect.Width).Append(", \"h\": ").Append(rect.Height).Append(" },\n");
            json.Append("      \"rotated\": false,\n");
            json.Append("      \"trimmed\": false,\n");
            json.Append("      \"spriteSourceSize\": { \"x\": 0, \"y\": 0, \"w\": ").Append(rect.Width);
            json.Append(", \"h\": ").Append(rect.Height).Append(" },\n");
            json.Append("      \"sourceSize\": { \"w\": ").Append(rect.Width).Append(", \"h\": ").Append(rect.Height).Append(" }\n");
            json.Append("    }");
        }
        json.Append("\n  },\n  \"meta\": {\n");
        json.Append("    \"app\": \"leafguard\",\n");
        json.Append("    \"image\": \"").Append(name).Append(".png\",\n");
        json.Append("    \"format\": \"RGBA8888\",\n");
        json.Append("    \"size\": { \"w\": ").Append(width).Append(", \"h\": ").Append(height).Append(" },\n");
        json.Append("    \"scale\": \"1\"\n");
        json.Append("  }\n}\n");
        File.WriteAllText(Path.Combine(dst, name + ".json"), json.ToString());
        foreach (Bitmap bmp in bitmaps.Values) bmp.Dispose();
        Console.WriteLine(name + " " + width + "x" + height);
    }
}
