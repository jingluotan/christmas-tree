"""Build the offline launcher archive used by the gift studio.

Requires Go 1.24+ and Pillow on the build machine.
"""

import os
import plistlib
import shutil
import struct
import subprocess
import tempfile
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
GO = os.environ.get('EVERLIGHT_GO', 'go')


def make_icon():
    image = Image.new('RGBA', (1024, 1024))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((35, 35, 989, 989), radius=224, fill='#261325', outline='#eac295', width=25)
    draw.rounded_rectangle((85, 85, 939, 939), radius=180, outline='#805068', width=8)
    draw.polygon([(512, 230), (654, 462), (599, 455), (730, 640), (652, 626),
                  (784, 766), (239, 766), (369, 626), (294, 640), (425, 455), (369, 462)],
                 fill='#a54765', outline='#ffcfac', width=13)
    draw.line([(333, 690), (514, 651), (658, 602), (424, 547), (549, 496), (593, 462), (467, 414)],
              fill='#ffb589', width=18, joint='curve')
    draw.polygon([(512, 151), (534, 201), (587, 221), (534, 243), (512, 294),
                  (490, 243), (437, 221), (490, 201)], fill='#ffdd9f')
    for x, y, radius in [(373, 598, 13), (526, 717, 15), (610, 571, 13), (482, 491, 12), (700, 715, 12)]:
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill='#ffdebb')
    return image


def include(archive, name, content, mode=0o644):
    entry = zipfile.ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = (0o100000 | mode) << 16
    entry.compress_type = zipfile.ZIP_DEFLATED
    archive.writestr(entry, content)


def build(source, output, system, arch, *flags):
    env = dict(os.environ, GOOS=system, GOARCH=arch, CGO_ENABLED='0')
    subprocess.run([GO, 'build', '-trimpath', '-buildvcs=false', '-ldflags',
                    ' '.join(['-s', '-w', '-buildid=', *flags]), '-o', str(output), '.'],
                   cwd=source, env=env, check=True)


def universal_binary(*paths):
    alignment = 14
    page = 1 << alignment
    data = bytearray(page)
    struct.pack_into('>II', data, 0, 0xcafebabe, len(paths))
    for index, path in enumerate(paths):
        binary = path.read_bytes()
        magic, cpu, subtype = struct.unpack_from('<III', binary)
        if magic != 0xfeedfacf:
            raise ValueError(f'Expected a 64-bit Mach-O: {path}')
        offset = (len(data) + page - 1) & ~(page - 1)
        struct.pack_into('>IIIII', data, 8 + 20 * index, cpu, subtype, offset, len(binary), alignment)
        data.extend(bytes(offset - len(data)))
        data.extend(binary)
    return data


def main():
    with tempfile.TemporaryDirectory(prefix='everlight-launchers-') as directory:
        temp = Path(directory)
        source = temp / 'src'
        shutil.copytree(ROOT / 'scripts/launcher', source)
        image = make_icon()
        ico = temp / 'Everlight.ico'
        icns = temp / 'Everlight.icns'
        launcher = temp / 'Everlight.exe'
        image.save(ico, sizes=[(n, n) for n in [16, 24, 32, 48, 64, 128, 256]])
        image.save(icns)
        subprocess.run([GO, 'run', 'github.com/akavel/rsrc@v0.10.2', '-arch', 'amd64',
                        '-ico', str(ico), '-o', 'icon_windows_amd64.syso'], cwd=source, check=True)
        build(source, launcher, 'windows', 'amd64', '-H=windowsgui')
        intel, apple = temp / 'intel' / 'Everlight', temp / 'apple' / 'Everlight'
        build(source, intel, 'darwin', 'amd64')
        build(source, apple, 'darwin', 'arm64')
        with zipfile.ZipFile(ROOT / 'public/launchers.zip', 'w') as archive:
            include(archive, 'Everlight.exe', launcher.read_bytes(), 0o755)
            include(archive, 'Everlight.app/Contents/MacOS/Everlight', universal_binary(intel, apple), 0o755)
            include(archive, 'Everlight.app/Contents/Resources/Everlight.icns', icns.read_bytes())
            plist = {
                'CFBundleExecutable': 'Everlight',
                'CFBundleIconFile': 'Everlight.icns',
                'CFBundleIdentifier': 'com.jingluoyun.everlight.gift',
                'CFBundleName': 'Everlight',
                'CFBundlePackageType': 'APPL',
                'CFBundleShortVersionString': '2.0',
                'CFBundleVersion': '2',
                'LSMinimumSystemVersion': '12.0',
                'LSUIElement': True,
            }
            include(archive, 'Everlight.app/Contents/Info.plist', plistlib.dumps(plist))


if __name__ == '__main__':
    main()
