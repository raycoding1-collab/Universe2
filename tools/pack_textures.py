"""Pack planet imagery into assets/maps.js as data URIs.

Data URIs (instead of plain image files) keep WebGL able to read the pixels
when index.html is opened straight from disk or inside a sandboxed frame.

Sources, all NASA public-domain imagery, taken from the npm packages
three-globe (Blue Marble, Black Marble, clouds) and globe.gl (LRO Moon):
  python3 tools/pack_textures.py <three-globe/package> <globe.gl/package>
"""
import base64, io, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
tg, gg = sys.argv[1:3]

def webp(im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()

W = (4096, 2048)
maps = {}
maps['day'] = webp(Image.open(f'{tg}/example/img/earth-blue-marble.jpg').convert('RGB').resize(W), 86)
maps['night'] = webp(Image.open(f'{tg}/example/img/earth-night.jpg').convert('RGB').resize(W), 88)
c = Image.open(f'{tg}/example/clouds/clouds.png').convert('RGBA').getchannel('A')
maps['clouds'] = webp(c.resize(W).convert('RGB'), 74)
m = Image.open(f'{gg}/example/moon-landing-sites/lunar_surface.jpg').convert('L').resize(W, Image.LANCZOS)
maps['moon'] = webp(m.convert('RGB'), 80)
out = 'window.UNIVERSE_MAPS={\n' + ',\n'.join(
    f'{k}:"data:image/webp;base64,{base64.b64encode(v).decode()}"' for k, v in maps.items()) + '\n};\n'
open('assets/maps.js', 'w').write(out)
print({k: len(v)//1024 for k, v in maps.items()}, len(out)//1024, 'KB')
