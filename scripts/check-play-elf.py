"""Check PT_LOAD segments in packaged Android 64-bit native libraries."""
import struct
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as bundle:
    libraries = [name for name in bundle.namelist() if name.endswith(".so")
                 and ("/lib/arm64-v8a/" in name or "/lib/x86_64/" in name)]
    if not libraries:
        raise SystemExit("No 64-bit native libraries found in bundle")
    for name in libraries:
        data = bundle.read(name)
        if data[:4] != b"\x7fELF" or data[4:6] != b"\x02\x01":
            raise SystemExit(f"Unexpected ELF class/encoding: {name}")
        phoff = struct.unpack_from("<Q", data, 32)[0]
        entsize, count = struct.unpack_from("<HH", data, 54)
        for i in range(count):
            kind, _, offset, address, _, _, _, align = struct.unpack_from("<IIQQQQQQ", data, phoff + i * entsize)
            if kind == 1 and (align < 16384 or (offset - address) % 16384):
                raise SystemExit(f"Unaligned LOAD segment: {name}")
    print(f"Checked {len(libraries)} packaged 64-bit ELF libraries")
