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

    public static void PackAll(string repo)
    {
        string src = Path.Combine(repo, "art", "paint");
        string dst = Path.Combine(repo, "public", "assets");
        Directory.CreateDirectory(dst);
        Pack(src, dst, "friends", new[]
        {
            Item("friend/acorn_squirrel/base/idle_00", "squirrel.png"),
            Item("friend/porcupine_pal/base/idle_00", "porcupine.png"),
            Item("friend/thunderclap_bear/base/idle_00", "bear.png"),
            Item("friend/snowball_penguin/base/idle_00", "penguin.png"),
            Item("friend/honey_bee/base/idle_00", "bee.png"),
        });
        Pack(src, dst, "gloops", new[]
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
        });
        Pack(src, dst, "fx", new[]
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
        Pack(src, dst, "scenery", new[]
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
        Pack(src, dst, "kit", new[]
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
