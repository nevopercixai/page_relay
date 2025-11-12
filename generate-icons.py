#!/usr/bin/env python3
"""
Simple script to generate placeholder PNG icons for the PageRelay extension.
Requires: pip install Pillow
"""

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Please install Pillow: pip install Pillow")
    exit(1)

def create_icon(size, filename):
    """Create a simple icon with PageRelay branding"""
    # Create image with blue background
    img = Image.new('RGBA', (size, size), (66, 133, 244, 255))
    draw = ImageDraw.Draw(img)

    # Calculate proportions based on size
    margin = size // 8

    # Draw white document rectangle
    doc_left = margin
    doc_top = margin
    doc_right = size // 2
    doc_bottom = size - margin
    doc_radius = size // 16

    draw.rounded_rectangle(
        [doc_left, doc_top, doc_right, doc_bottom],
        radius=doc_radius,
        fill=(255, 255, 255, 255)
    )

    # Draw lines on document (simplified for small icons)
    if size >= 48:
        line_margin = margin + size // 16
        line_width = (doc_right - doc_left) // 2
        line_thickness = max(1, size // 32)

        for i in range(3):
            y = doc_top + margin + i * (size // 12)
            draw.rectangle(
                [line_margin, y, line_margin + line_width, y + line_thickness],
                fill=(66, 133, 244, 255)
            )

    # Draw arrow (relay symbol)
    arrow_start_x = doc_right + size // 16
    arrow_y = size // 2
    arrow_size = size // 8

    if size >= 48:
        # Arrow head
        arrow_points = [
            (arrow_start_x, arrow_y - arrow_size),
            (arrow_start_x + arrow_size, arrow_y),
            (arrow_start_x, arrow_y + arrow_size)
        ]
        draw.polygon(arrow_points, fill=(255, 255, 255, 255))

        # Arrow line
        draw.rectangle(
            [arrow_start_x + arrow_size // 2, arrow_y - 2, size - margin - arrow_size, arrow_y + 2],
            fill=(255, 255, 255, 255)
        )

    # Draw target circle
    if size >= 48:
        target_x = size - margin - arrow_size // 2
        target_y = size - margin - arrow_size
        target_radius = arrow_size

        draw.ellipse(
            [target_x - target_radius, target_y - target_radius,
             target_x + target_radius, target_y + target_radius],
            fill=(255, 255, 255, 255)
        )

        inner_radius = target_radius // 2
        draw.ellipse(
            [target_x - inner_radius, target_y - inner_radius,
             target_x + inner_radius, target_y + inner_radius],
            fill=(66, 133, 244, 255)
        )

    # Save
    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

if __name__ == '__main__':
    import os

    # Create icons directory if it doesn't exist
    os.makedirs('icons', exist_ok=True)

    # Generate icons at different sizes
    create_icon(16, 'icons/icon16.png')
    create_icon(48, 'icons/icon48.png')
    create_icon(128, 'icons/icon128.png')

    print("\nIcons generated successfully!")
    print("If you want to create custom icons, you can edit these PNG files or replace them.")
