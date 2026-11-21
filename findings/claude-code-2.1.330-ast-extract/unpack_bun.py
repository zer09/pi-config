#!/usr/bin/env python3
"""Unpack all JS modules from a Bun-compiled ELF64 executable's .bun module graph.

Usage:
    python3 unpack_bun.py <path-to-bun-binary> <output-dir>

Example:
    python3 unpack_bun.py ~/.local/share/claude/versions/2.1.330 ./unpacked

To AST-format any unpacked minified chunk into readable JS afterwards:
    bun -e 'const t = new Bun.Transpiler({loader:"js"}); console.log(t.transformSync(await Bun.file("unpacked/chunk-prgccxyq.js").text()))'
"""
import json
import os
import struct
import sys


def parse_elf64_bun_section(f):
    f.seek(0)
    ehdr = f.read(64)
    assert ehdr[:4] == b"\x7fELF" and ehdr[4] == 2, "Not an ELF64 binary"
    e_shoff = struct.unpack_from("<Q", ehdr, 40)[0]
    e_shentsize, e_shnum, e_shstrndx = struct.unpack_from("<HHH", ehdr, 58)
    f.seek(e_shoff)
    raw = f.read(e_shentsize * e_shnum)
    shdrs = [
        struct.unpack_from("<IIQQQQ", raw, i * e_shentsize) for i in range(e_shnum)
    ]
    str_off, str_size = shdrs[e_shstrndx][4], shdrs[e_shstrndx][5]
    f.seek(str_off)
    strtab = f.read(str_size)
    for sh_name, _, _, _, sh_offset, sh_size in shdrs:
        end = strtab.find(b"\x00", sh_name)
        if strtab[sh_name:end] == b".bun":
            return sh_offset, sh_size
    raise RuntimeError("No .bun ELF section found")


def main():
    if len(sys.argv) != 3:
        print(f"Usage: {sys.argv[0]} <bun-elf-binary> <out-dir>", file=sys.stderr)
        sys.exit(1)

    bin_path, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)

    with open(bin_path, "rb") as f:
        off, sz = parse_elf64_bun_section(f)
        f.seek(off)
        first_u64 = struct.unpack("<Q", f.read(8))[0]
        if abs(first_u64 - (sz - 8)) < 4096:
            blob = f.read(first_u64)
        else:
            f.seek(off)
            blob = f.read(sz)

    trailer = b"\n---- Bun! ----\n"
    tpos = blob.rfind(trailer)
    assert tpos != -1, "No Bun trailer found in .bun section"

    # 32-byte Offsets struct immediately preceding trailer
    byte_count, mod_off, mod_len, entry_id, argv_off, argv_len, flags = (
        struct.unpack_from("<QIIIIII", blob, tpos - 32)
    )
    assert byte_count == tpos - 32, f"byte_count mismatch: {byte_count} vs {tpos - 32}"

    # Detect module entry stride by validating /$bunfs/ name pointers
    stride = None
    for cand in range(24, 128, 4):
        if mod_len % cand != 0:
            continue
        ok = True
        for idx in range(min(5, mod_len // cand)):
            noff, nlen = struct.unpack_from("<II", blob, mod_off + idx * cand)
            if not (
                0 <= noff < tpos
                and 4 < nlen < 512
                and blob[noff : noff + nlen].startswith(b"/$bunfs/")
            ):
                ok = False
                break
        if ok:
            stride = cand
            break

    assert stride is not None, "Could not detect module table stride"
    count = mod_len // stride
    print(f"Module table: count={count}, stride={stride}, entry_point_id={entry_id}")

    manifest = []
    js_count = 0
    js_bytes = 0
    for idx in range(count):
        base = mod_off + idx * stride
        noff, nlen, coff, clen = struct.unpack_from("<IIII", blob, base)
        name = blob[noff : noff + nlen].decode("utf-8", "replace")
        content = blob[coff : coff + clen]
        is_js = (
            name.endswith((".js", ".mjs", ".cjs"))
            or idx == entry_id
            or content.startswith(b"// @bun")
        )
        rel = name.removeprefix("/$bunfs/root/").lstrip("/")
        manifest.append({"id": idx, "name": name, "size": clen, "is_js": is_js})
        if is_js:
            if not rel.endswith((".js", ".mjs", ".cjs")):
                rel = rel + ".js"
            out_path = os.path.join(out_dir, rel)
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            with open(out_path, "wb") as wf:
                wf.write(content)
            js_count += 1
            js_bytes += clen

    with open(os.path.join(out_dir, "_manifest.json"), "w") as mf:
        json.dump(manifest, mf, indent=2)

    print(f"Extracted {js_count} JS modules ({js_bytes:,} bytes) into {out_dir}")


if __name__ == "__main__":
    main()
