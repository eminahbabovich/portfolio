"""Build src/assets/fonts/tempered-sans.woff2 from Mona Sans.

The Fontsource files cover far more than the site uses, and the name needs latin-ext for
"ć", so every page fetched two files (about 131 KB). This keeps the characters the site
writes with and the weights it uses (400 to 800), with the full width axis for the name
animation. Result: one file of about 60 KB.

Mona Sans is under the SIL OFL with the reserved font name "Mona", so the modified font
carries another name. Its copyright and license stay in the file and in OFL.txt.

Needs fonttools and brotli (pip install fonttools brotli). Run: npm run font
"""

import hashlib
import io
import pathlib
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = (
    "https://raw.githubusercontent.com/google/fonts/"
    "d671c359531ea8e3b6977c71709f278da2558705/ofl/monasans/MonaSans%5Bwdth,wght%5D.ttf"
)
SOURCE_SHA256 = "fd6e79634b5ae804a45aac7e2e3c2a325b41291fba59034f4732b0135b8475b3"
OUT = pathlib.Path(__file__).resolve().parent.parent / "src/assets/fonts/tempered-sans.woff2"

# ASCII, a few Latin-1 characters, č ć đ š ž, and typographic punctuation.
# A character outside this list still shows, in the fallback font.
UNICODES = ",".join(
    [
        "U+0020-007E",
        "U+00A0",  # no-break space
        "U+00A9",  # ©
        "U+00B7",  # ·
        "U+00D7",  # ×
        "U+00E9",  # é
        "U+00F6",  # ö
        "U+00FC",  # ü
        "U+0106-0107",  # Ć ć
        "U+010C-010D",  # Č č
        "U+0110-0111",  # Đ đ
        "U+0160-0161",  # Š š
        "U+017D-017E",  # Ž ž
        "U+2013-2014",  # – —
        "U+2018-201A",  # ‘ ’ ‚
        "U+201C-201E",  # “ ” „
        "U+2022",  # •
        "U+2026",  # …
        "U+20AC",  # €
        "U+2122",  # ™
        "U+2212",  # −
    ]
)
WEIGHTS = (400, 800)
OLD_NAMES = {"Mona Sans": "Tempered Sans", "MonaSans": "TemperedSans"}
# Family, full, PostScript and unique names. Copyright (0) and license (13, 14) stay as they are.
RENAMED_IDS = {1, 3, 4, 6, 16, 17, 18, 21, 22, 25}


def main() -> None:
    data = urllib.request.urlopen(SOURCE).read()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise SystemExit("The downloaded Mona Sans does not match the pinned checksum.")

    font = TTFont(io.BytesIO(data))
    font = instancer.instantiateVariableFont(
        font, {"wght": WEIGHTS}, updateFontNames=True
    )

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk"]
    options.hinting = False
    options.desubroutinize = True
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(UNICODES))
    subsetter.subset(font)

    for record in font["name"].names:
        if record.nameID not in RENAMED_IDS:
            continue
        text = record.toUnicode()
        for old, new in OLD_NAMES.items():
            text = text.replace(old, new)
        record.string = text

    font.flavor = "woff2"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(OUT)
    print(f"{OUT.name}: {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
