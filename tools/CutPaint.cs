using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

/// Cuts the flat magenta background off a painted picture and saves a PNG.
public static class CutPaint {
  public static void Cut(string input, string output, int maxSize, bool knock) {
    using (var raw = new Bitmap(input)) {
      int w = raw.Width;
      int h = raw.Height;
      float scale = Math.Min(1f, (float)maxSize / Math.Max(w, h));
      int nw = Math.Max(1, (int)Math.Round(w * scale));
      int nh = Math.Max(1, (int)Math.Round(h * scale));
      using (var bmp = new Bitmap(nw, nh, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(bmp)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.PixelOffsetMode = PixelOffsetMode.HighQuality;
          g.Clear(Color.Transparent);
          g.DrawImage(raw, 0, 0, nw, nh);
        }
        if (knock) Knock(bmp);
        bmp.Save(output, ImageFormat.Png);
      }
    }
  }

  static byte keyR;
  static byte keyG;
  static byte keyB;

  static bool NearKey(byte r, byte g, byte b, int limit) {
    int dr = r - keyR;
    int dg = g - keyG;
    int db = b - keyB;
    return dr * dr + dg * dg + db * db < limit * limit;
  }

  static void Knock(Bitmap bmp) {
    int w = bmp.Width;
    int h = bmp.Height;
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int stride = data.Stride;
    byte[] buf = new byte[stride * h];
    Marshal.Copy(data.Scan0, buf, 0, buf.Length);
    keyB = buf[0];
    keyG = buf[1];
    keyR = buf[2];
    byte[] seen = new byte[w * h];
    int[] queue = new int[w * h];
    int head = 0;
    int tail = 0;

    for (int x = 0; x < w; x++) {
      Try(buf, seen, queue, ref tail, stride, w, h, x, 0);
      Try(buf, seen, queue, ref tail, stride, w, h, x, h - 1);
    }
    for (int y = 0; y < h; y++) {
      Try(buf, seen, queue, ref tail, stride, w, h, 0, y);
      Try(buf, seen, queue, ref tail, stride, w, h, w - 1, y);
    }
    while (head < tail) {
      int p = queue[head++];
      int x = p % w;
      int y = p / w;
      Try(buf, seen, queue, ref tail, stride, w, h, x + 1, y);
      Try(buf, seen, queue, ref tail, stride, w, h, x - 1, y);
      Try(buf, seen, queue, ref tail, stride, w, h, x, y + 1);
      Try(buf, seen, queue, ref tail, stride, w, h, x, y - 1);
    }

    for (int y = 1; y < h - 1; y++) {
      for (int x = 1; x < w - 1; x++) {
        int i = y * stride + x * 4;
        if (buf[i + 3] == 0) continue;
        int open = 0;
        if (buf[(y - 1) * stride + x * 4 + 3] == 0) open++;
        if (buf[(y + 1) * stride + x * 4 + 3] == 0) open++;
        if (buf[y * stride + (x - 1) * 4 + 3] == 0) open++;
        if (buf[y * stride + (x + 1) * 4 + 3] == 0) open++;
        if (open == 0) continue;
        if (!NearKey(buf[i + 2], buf[i + 1], buf[i], 160)) continue;
        int dr = buf[i + 2] - keyR;
        int dg = buf[i + 1] - keyG;
        int db = buf[i] - keyB;
        int dist = (int)Math.Sqrt(dr * dr + dg * dg + db * db);
        buf[i + 3] = (byte)Math.Min(255, dist * 255 / 160);
      }
    }

    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        int i = y * stride + x * 4;
        byte a = buf[i + 3];
        if (a == 255) continue;
        buf[i] = (byte)(buf[i] * a / 255);
        buf[i + 1] = (byte)(buf[i + 1] * a / 255);
        buf[i + 2] = (byte)(buf[i + 2] * a / 255);
      }
    }

    Marshal.Copy(buf, 0, data.Scan0, buf.Length);
    bmp.UnlockBits(data);
  }

  static void Try(byte[] buf, byte[] seen, int[] queue, ref int tail, int stride, int w, int h, int x, int y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    int p = y * w + x;
    if (seen[p] != 0) return;
    int i = y * stride + x * 4;
    if (!NearKey(buf[i + 2], buf[i + 1], buf[i], 110)) return;
    seen[p] = 1;
    buf[i + 3] = 0;
    queue[tail++] = p;
  }
}
