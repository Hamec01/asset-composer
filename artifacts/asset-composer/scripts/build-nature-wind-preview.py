"""Assemble renderer outputs for viewing; source PNG assets are never modified."""
import sys
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1])
frames=[Image.open(file).convert('RGB') for file in sorted((root/'wind-frames').glob('*.png'))]
assert len(frames)==36
frames[0].save(root/'nature-wind-preview.gif',save_all=True,append_images=frames[1:],duration=100,loop=0)
print(root/'nature-wind-preview.gif')
