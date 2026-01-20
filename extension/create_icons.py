# extension/create_icons.py
from PIL import Image, ImageDraw
import os

def create_icon(size, color, filename):
    """Create a simple shield icon"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Draw shield shape
    margin = size // 8
    draw.rectangle([margin, margin, size-margin, size-margin], 
                   fill=color, outline=(255, 255, 255), width=2)
    
    # Draw checkmark for 128px icon
    if size == 128:
        draw.line([size//3, size//2, size//2, 2*size//3], 
                  fill=(255, 255, 255), width=size//20)
        draw.line([size//2, 2*size//3, 2*size//3, size//3], 
                  fill=(255, 255, 255), width=size//20)
    
    img.save(filename)
    print(f"Created {filename}")

# Create icons directory if it doesn't exist
os.makedirs('icons', exist_ok=True)

# Create icons
create_icon(16, (52, 152, 219), 'icons/icon16.png')    # Blue
create_icon(48, (41, 128, 185), 'icons/icon48.png')    # Darker blue
create_icon(128, (39, 174, 96), 'icons/icon128.png')   # Green

print("✅ Icons created successfully!")
