#!/usr/bin/env python3
"""Generate a crisp macOS .iconset for Crystal Forest using pure Python PNG writing (zlib/struct)."""
import math
import os
import struct
import sys
import zlib


def encode_png(width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride:(y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")


def render_icon(size):
    buf = bytearray(size * size * 4)
    inv = 1.0 / size
    for y in range(size):
        ny = (y + 0.5) * inv
        for x in range(size):
            nx = (x + 0.5) * inv
            # Rounded squircle mask
            dx = abs(nx - 0.5) * 2.0
            dy = abs(ny - 0.5) * 2.0
            r_corner = 0.22
            cx = max(dx - (1.0 - r_corner), 0.0)
            cy = max(dy - (1.0 - r_corner), 0.0)
            dist_edge = math.hypot(cx, cy) - r_corner
            alpha = max(0.0, min(1.0, (-dist_edge) * size * 0.45 + 0.5))
            if alpha <= 0.001:
                continue

            # Rich forest twilight-to-emerald sky gradient
            r = 16 + 30 * (1.0 - ny) + 25 * max(0.0, 0.7 - ny)
            g = 38 + 90 * (1.0 - ny) + 45 * math.exp(-((nx - 0.5) ** 2 + (ny - 0.42) ** 2) * 8.0)
            b = 62 + 85 * (1.0 - ny) + 55 * math.exp(-((nx - 0.5) ** 2 + (ny - 0.42) ** 2) * 8.0)

            # Soft glowing aura behind crystal
            d_center = math.hypot(nx - 0.5, ny - 0.48)
            glow = math.exp(-d_center * d_center * 14.0)
            r += 70 * glow
            g += 195 * glow
            b += 210 * glow

            # Stylized pine hills at bottom
            hill = 0.74 + 0.06 * math.sin(nx * 10.0) - 0.08 * math.exp(-((nx - 0.2) ** 2) * 25.0) - 0.07 * math.exp(-((nx - 0.82) ** 2) * 25.0)
            if ny > hill:
                r = 14 + (ny - hill) * 25
                g = 62 + (1.0 - ny) * 50
                b = 58 + (1.0 - ny) * 35

            # Glowing crystal diamond in center
            px = (nx - 0.5) / 0.23
            py = (ny - 0.47) / 0.33
            crystal_dist = abs(px) + abs(py)
            if crystal_dist < 1.0:
                # Faceted shading
                if px < 0 and py < 0:
                    cr, cg, cb = 185, 255, 255
                elif px >= 0 and py < 0:
                    cr, cg, cb = 90, 238, 248
                elif px < 0 and py >= 0:
                    cr, cg, cb = 55, 200, 232
                else:
                    cr, cg, cb = 30, 145, 205
                # Inner bright facet
                if crystal_dist < 0.45:
                    cr = min(255, cr + 50)
                    cg = min(255, cg + 35)
                    cb = min(255, cb + 25)
                edge = max(0.0, min(1.0, (1.0 - crystal_dist) * size * 0.14))
                r = r * (1.0 - edge) + cr * edge
                g = g * (1.0 - edge) + cg * edge
                b = b * (1.0 - edge) + cb * edge

            # Tiny fireflies
            for fx, fy in ((0.24, 0.30), (0.76, 0.26), (0.78, 0.62), (0.22, 0.60)):
                fd = math.hypot(nx - fx, ny - fy)
                if fd < 0.045:
                    fg = math.exp(-(fd / 0.022) ** 2)
                    r += 255 * fg
                    g += 230 * fg
                    b += 120 * fg

            idx = (y * size + x) * 4
            buf[idx] = int(max(0, min(255, r)))
            buf[idx + 1] = int(max(0, min(255, g)))
            buf[idx + 2] = int(max(0, min(255, b)))
            buf[idx + 3] = int(max(0, min(255, alpha * 255)))
    return bytes(buf)


def main():
    out_icns = sys.argv[1]
    os.makedirs(os.path.dirname(os.path.abspath(out_icns)), exist_ok=True)
    # Standard macOS PNG-backed ICNS icon types
    specs = [
        (b"icp4", 16),
        (b"icp5", 32),
        (b"icp6", 64),
        (b"ic07", 128),
        (b"ic08", 256),
        (b"ic09", 512),
    ]
    body = bytearray()
    for tag, sz in specs:
        png_bytes = encode_png(sz, sz, render_icon(sz))
        body.extend(tag)
        body.extend(struct.pack(">I", 8 + len(png_bytes)))
        body.extend(png_bytes)
    icns = b"icns" + struct.pack(">I", 8 + len(body)) + bytes(body)
    with open(out_icns, "wb") as f:
        f.write(icns)


if __name__ == "__main__":
    main()
