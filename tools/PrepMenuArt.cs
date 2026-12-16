using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

/// Cuts the magenta field off the title buttons and clears any magenta specks on the meadow.
public static class PrepMenuArt {
  public static void Run(string repo, string sourceDir) {
    string art = Path.Combine(repo, "art", "ui");
    string pub = Path.Combine(repo, "public", "assets", "ui");
    Directory.CreateDirectory(art);
    Directory.CreateDirectory(pub);

    string meadow = Path.Combine(sourceDir, "title-meadow.jpg");
    Keep(meadow, Path.Combine(art, "title-meadow.jpg"));
    using (Bitmap painted = Load(meadow)) {
      int specks = HealMagenta(painted);
      using (Bitmap sized = Fit(painted, 1600)) {
        SaveJpeg(sized, Path.Combine(pub, "title_meadow.jpg"), 82);
        Console.WriteLine("meadow " + sized.Width + "x" + sized.Height + " healed " + specks);
      }
    }

    CutButton(sourceDir, art, pub, "btn-play.jpg", "btn_play.png", 442);
    CutButton(sourceDir, art, pub, "btn-continue.jpg", "btn_continue.png", 260);
    CutButton(sourceDir, art, pub, "btn-home.jpg", "btn_home.png", 234);
    CutButton(sourceDir, art, pub, "btn-settings.jpg", "btn_settings.png", 234);
    CutButton(sourceDir, art, pub, "btn-easy.jpg", "btn_easy.png", 494);
    CutButton(sourceDir, art, pub, "btn-normal.jpg", "btn_normal.png", 325);
    CutButton(sourceDir, art, pub, "btn-back.jpg", "btn_back.png", 234);
    CutButton(sourceDir, art, pub, "btn-meadow.jpg", "btn_meadow.png", 468);
    CutButton(sourceDir, art, pub, "star-on.jpg", "star_on.png", 144);
    CutButton(sourceDir, art, pub, "star-off.jpg", "star_off.png", 144);
  }

  /// maxHeight = 1.3 x the tallest height the game draws this picture at (1600x1200 world units); never upscaled.
  static void CutButton(string sourceDir, string art, string pub, string file, string shipped, int maxHeight) {
    string input = Path.Combine(sourceDir, file);
    Keep(input, Path.Combine(art, file));
    string temp = Path.Combine(pub, shipped + ".tmp.png");
    CutPaint.Cut(input, temp, 1024, true);
    using (Bitmap raw = Load(temp))
    using (Bitmap cropped = Crop(raw, 8)) {
      StripFringe(cropped);
      float scale = Math.Min(1f, (float)maxHeight / cropped.Height);
      using (Bitmap sized = scale < 1f ? Fit(cropped, (int)Math.Round(Math.Max(cropped.Width, cropped.Height) * scale)) : (Bitmap)cropped.Clone()) {
        if (scale < 1f) StripFringe(sized);
        sized.Save(Path.Combine(pub, shipped), ImageFormat.Png);
        Console.WriteLine(shipped + " " + sized.Width + "x" + sized.Height);
      }
    }
    File.Delete(temp);
  }

  static void Keep(string from, string to) {
    if (string.Equals(Path.GetFullPath(from), Path.GetFullPath(to), StringComparison.OrdinalIgnoreCase)) return;
    File.Copy(from, to, true);
  }

  static Bitmap Load(string path) {
    using (var stream = File.OpenRead(path))
    using (var raw = new Bitmap(stream)) {
      var copy = new Bitmap(raw.Width, raw.Height, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(copy)) {
        g.DrawImage(raw, 0, 0, raw.Width, raw.Height);
      }
      return copy;
    }
  }

  static Bitmap Fit(Bitmap raw, int maxSize) {
    float scale = Math.Min(1f, (float)maxSize / Math.Max(raw.Width, raw.Height));
    int nw = Math.Max(1, (int)Math.Round(raw.Width * scale));
    int nh = Math.Max(1, (int)Math.Round(raw.Height * scale));
    var bmp = new Bitmap(nw, nh, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(bmp)) {
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.DrawImage(raw, 0, 0, nw, nh);
    }
    return bmp;
  }

  static bool Magenta(byte r, byte g, byte b) {
    return r > 180 && g < 90 && b > 90 && b > g + 40 && r > g + 80;
  }

  static int HealMagenta(Bitmap bmp) {
    int w = bmp.Width;
    int h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int stride = data.Stride;
    byte[] buf = new byte[stride * h];
    Marshal.Copy(data.Scan0, buf, 0, buf.Length);
    bool[] mark = new bool[w * h];
    int count = 0;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int i = y * stride + x * 4;
        if (!Magenta(buf[i + 2], buf[i + 1], buf[i])) continue;
        mark[y * w + x] = true;
        count++;
      }
    }
    for (int pass = 0; pass < 8; pass++) {
      for (int y = 1; y < h - 1; y++) {
        for (int x = 1; x < w - 1; x++) {
          int p = y * w + x;
          if (!mark[p]) continue;
          int rs = 0;
          int gs = 0;
          int bs = 0;
          int n = 0;
          for (int oy = -2; oy <= 2; oy++) {
            for (int ox = -2; ox <= 2; ox++) {
              int nx = x + ox;
              int ny = y + oy;
              if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
              if (mark[ny * w + nx]) continue;
              int i = ny * stride + nx * 4;
              bs += buf[i];
              gs += buf[i + 1];
              rs += buf[i + 2];
              n++;
            }
          }
          if (n == 0) continue;
          int i0 = y * stride + x * 4;
          buf[i0] = (byte)(bs / n);
          buf[i0 + 1] = (byte)(gs / n);
          buf[i0 + 2] = (byte)(rs / n);
          buf[i0 + 3] = 255;
          mark[p] = false;
        }
      }
    }
    Marshal.Copy(buf, 0, data.Scan0, buf.Length);
    bmp.UnlockBits(data);
    return count;
  }

  static Bitmap Crop(Bitmap bmp, int pad) {
    int w = bmp.Width;
    int h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    int stride = data.Stride;
    byte[] buf = new byte[stride * h];
    Marshal.Copy(data.Scan0, buf, 0, buf.Length);
    bmp.UnlockBits(data);
    int minX = w;
    int minY = h;
    int maxX = 0;
    int maxY = 0;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        if (buf[y * stride + x * 4 + 3] < 16) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX) return (Bitmap)bmp.Clone();
    minX = Math.Max(0, minX - pad);
    minY = Math.Max(0, minY - pad);
    maxX = Math.Min(w - 1, maxX + pad);
    maxY = Math.Min(h - 1, maxY + pad);
    int nw = maxX - minX + 1;
    int nh = maxY - minY + 1;
    var dest = new Bitmap(nw, nh, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(dest)) {
      g.DrawImage(bmp, new Rectangle(0, 0, nw, nh), new Rectangle(minX, minY, nw, nh), GraphicsUnit.Pixel);
    }
    return dest;
  }

  static void StripFringe(Bitmap bmp) {
    int w = bmp.Width;
    int h = bmp.Height;
    var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int stride = data.Stride;
    byte[] buf = new byte[stride * h];
    Marshal.Copy(data.Scan0, buf, 0, buf.Length);
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int i = y * stride + x * 4;
        int a = buf[i + 3];
        if (a < 8) continue;
        int ur = buf[i + 2] * 255 / a;
        int ug = buf[i + 1] * 255 / a;
        int ub = buf[i] * 255 / a;
        if (ur > 180 && ug < 110 && ub > 100) {
          buf[i] = 0;
          buf[i + 1] = 0;
          buf[i + 2] = 0;
          buf[i + 3] = 0;
        }
      }
    }
    Marshal.Copy(buf, 0, data.Scan0, buf.Length);
    bmp.UnlockBits(data);
  }

  static void SaveJpeg(Bitmap bmp, string path, long quality) {
    ImageCodecInfo codec = null;
    foreach (ImageCodecInfo item in ImageCodecInfo.GetImageEncoders()) {
      if (item.MimeType == "image/jpeg") codec = item;
    }
    if (codec == null) {
      bmp.Save(path, ImageFormat.Jpeg);
      return;
    }
    using (var ep = new EncoderParameters(1)) {
      ep.Param[0] = new EncoderParameter(Encoder.Quality, quality);
      bmp.Save(path, codec, ep);
    }
  }
}
