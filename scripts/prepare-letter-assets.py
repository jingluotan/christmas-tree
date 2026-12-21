"""Create the redistributable stroke median asset from Make Me a Hanzi graphics.

python scripts/prepare-letter-assets.py GRAPHICS.txt
"""

import argparse
import gzip
import json
from pathlib import Path

NOTICE = ('Make Me a Hanzi graphics medians, derived from Arphic fonts (Arphic Technology Co., Ltd.). '
          'Everlight extracted only the character and median fields in December 2026. '
          'Redistributed under the Arphic Public License. See licenses/arphic.txt.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('graphics', type=Path)
    args = parser.parse_args()
    public = Path(__file__).resolve().parents[1] / 'public'
    with args.graphics.open(encoding='utf-8') as source:
        medians = {item['character']: item['medians'] for item in map(json.loads, source)}
    packed = json.dumps({'notice': NOTICE, 'medians': medians}, separators=(',', ':'), ensure_ascii=False).encode()
    (public / 'fonts' / 'hanzi-medians.bin').write_bytes(gzip.compress(packed, mtime=0))


if __name__ == '__main__':
    main()
