# Membuat dua PNG kecil untuk uji unggah (dijalankan sekali sebelum E2E).
import zlib, struct, os
os.makedirs("/tmp/e2e", exist_ok=True)
def png(path, rgb):
    raw = b"".join(b"\x00" + bytes(rgb) * 8 for _ in range(8))
    def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 8, 8, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)
png("/tmp/e2e/img1.png", (40, 91, 255)); png("/tmp/e2e/img2.png", (255, 120, 60))
print("images ready in /tmp/e2e")
