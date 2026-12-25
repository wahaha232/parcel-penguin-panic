"""python tools/pack.py crazygames | gamedistribution <gameId>  -> dist/<platform>.zip, ready to upload."""
import re, sys, zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
platform = sys.argv[1] if len(sys.argv) > 1 else ''
game_id = sys.argv[2] if len(sys.argv) > 2 else ''
if platform not in ('crazygames', 'gamedistribution'):
    sys.exit(__doc__)
if platform == 'gamedistribution' and not re.fullmatch(r'[0-9a-fA-F]{32}', game_id):
    sys.exit('gamedistribution needs the 32-character gameId from your developer dashboard')
out = root / 'dist' / f'{platform}.zip'
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.write(root / 'index.html', 'index.html')
    z.writestr('config.js', f"window.PPP_CONFIG = {{ platform: '{platform}', gdGameId: '{game_id}' }};\n")
    for f in sorted((root / 'js').glob('*.js')):
        z.write(f, f'js/{f.name}')
print(out, out.stat().st_size, 'bytes')
