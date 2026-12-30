#!/usr/bin/env python3
"""Build the single-file offline HTML game (Omar Parking, 3D) from the source parts.

Usage:
    python3 build3d.py [--out OmarParking.html] [--three vendor/three.min.js] [--fonts assets]

The output is one self-contained HTML file: three.js, the game code and the Cairo
fonts are all inlined, so it runs from the filesystem with no network.

If vendor/three.min.js is missing, the build falls back to loading three.js r149
from unpkg with a <script> tag; the page then needs internet on first load.
If the Cairo .woff2 files are missing, the Arabic UI falls back to a system font.
"""
import argparse
import base64
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = [
    'part1_core.js',     # levels, save, sound, math
    'part2_3d.js',       # three.js scene, car model, ground, camera
    'part3a_state.js',   # game state
    'part3b_particles.js',
    'part3c_physics.js', # driving, collisions, park check
    'part3d_ui.js',      # HUD, overlays, level select, input, boot
    'part3e_loop.js',    # main loop, sparks, compass, debug hooks
]
CDN_THREE = 'https://unpkg.com/three@0.149.0/build/three.min.js'


def read(path, mode='r', encoding=None):
    if 'b' in mode:
        with open(path, mode) as f:
            return f.read()
    with open(path, mode, encoding=encoding) as f:
        return f.read()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(HERE, 'OmarParking.html'))
    ap.add_argument('--three', default=os.path.join(HERE, 'vendor', 'three.min.js'))
    ap.add_argument('--fonts', default=os.path.join(HERE, 'assets'))
    args = ap.parse_args()

    game = "(function(){\n'use strict';\n"
    for p in PARTS:
        path = os.path.join(HERE, p)
        if not os.path.exists(path):
            sys.exit('missing source part: ' + path)
        game += "\n/* ---- %s ---- */\n" % p + read(path, encoding='utf-8') + "\n"
    game += "\n})();\n"

    if os.path.exists(args.three):
        three = read(args.three, encoding='utf-8')
        print('three.js: inlined (%d bytes)' % len(three))
    else:
        three = '</script><script src="%s"></script><script>' % CDN_THREE
        print('WARNING: %s not found, falling back to %s (needs internet)' % (args.three, CDN_THREE))

    css = ''
    ar = os.path.join(args.fonts, 'cairo-arabic.woff2')
    la = os.path.join(args.fonts, 'cairo-latin.woff2')
    if os.path.exists(ar) and os.path.exists(la):
        b_ar = base64.b64encode(read(ar, 'rb')).decode()
        b_la = base64.b64encode(read(la, 'rb')).decode()
        css = ("@font-face{font-family:'Cairo';font-style:normal;font-weight:400 900;font-display:block;"
               "src:url(data:font/woff2;base64,%s) format('woff2');"
               "unicode-range:U+0600-06FF,U+0750-077F,U+0870-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}\n"
               "@font-face{font-family:'Cairo';font-style:normal;font-weight:400 900;font-display:block;"
               "src:url(data:font/woff2;base64,%s) format('woff2');"
               "unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}") % (b_ar, b_la)
        print('fonts: inlined')
    else:
        print('WARNING: Cairo woff2 files not found in %s, using system font' % args.fonts)

    shell = read(os.path.join(HERE, 'shell.html'), encoding='utf-8')
    errtrap = ("<script>window.onerror=function(m,s,l,c,e){var d=document.getElementById('diag');"
               "if(d){d.hidden=false;d.textContent='ERR: '+m+' @'+l+':'+c+' '+((e&&e.stack)||'');}return false;};</script>")
    shell = shell.replace('<body>', '<body>' + errtrap, 1)
    out = shell.replace('__FONT_CSS__', css).replace('__THREE__', three).replace('__GAME__', game)
    out = out.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- omar-parking v2 3d build -->', 1)

    with open(args.out, 'w', encoding='utf-8') as f:
        f.write(out)
    print('wrote %s (%d bytes)' % (args.out, len(out)))


if __name__ == '__main__':
    main()
