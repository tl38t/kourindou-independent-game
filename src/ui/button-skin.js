export function createButtonSkin(scene, x, y, width, height, depth = 0) {
  const graphic = scene.add.graphics().setDepth(depth);
  let tint = 0xffffff;

  const redraw = () => {
    const disabled = tint === 0x7f817c || tint === 0x85847d || tint === 0x8b8980;
    const highlighted = tint !== 0xffffff && !disabled;
    const colors = disabled
      ? { rim: 0x51463a, edge: 0x74634c, face: 0x26211c, shine: 0x807158, shade: 0x171310 }
      : highlighted
        ? { rim: 0x986a3d, edge: 0xd0a458, face: 0x38251a, shine: 0xf0ca77, shade: 0x513722 }
        : { rim: 0x654831, edge: 0x987247, face: 0x241913, shine: 0xb58a51, shade: 0x3b2a20 };
    const left = Math.round(x - width / 2);
    const top = Math.round(y - height / 2);

    graphic.clear();
    graphic.fillStyle(0x100b0a, 0.92).fillRect(left, top + 2, width, height - 2);
    graphic.fillStyle(colors.rim, 1).fillRect(left, top, width, height);
    graphic.fillStyle(colors.edge, 1).fillRect(left + 2, top + 2, width - 4, height - 4);
    graphic.fillStyle(colors.face, 1).fillRect(left + 4, top + 4, width - 8, height - 8);
    graphic.fillStyle(colors.shine, 1).fillRect(left + 6, top + 5, width - 12, 1);
    graphic.fillStyle(colors.shade, 1).fillRect(left + 6, top + height - 6, width - 12, 1);

    const pixel = Math.max(2, Math.min(4, Math.floor(height / 14)));
    graphic.fillStyle(colors.shine, 1);
    graphic.fillRect(left + 3, top + 3, pixel, pixel);
    graphic.fillRect(left + width - pixel - 3, top + 3, pixel, pixel);
    graphic.fillStyle(colors.shade, 1);
    graphic.fillRect(left + 3, top + height - pixel - 3, pixel, pixel);
    graphic.fillRect(left + width - pixel - 3, top + height - pixel - 3, pixel, pixel);
  };

  graphic.setTint = function setTint(value) {
    tint = value;
    redraw();
    return this;
  };
  redraw();
  return graphic;
}
