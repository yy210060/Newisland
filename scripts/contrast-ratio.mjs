function luminance(rgb) {
  const weights = [0.2126, 0.7152, 0.0722];
  return rgb.slice(0, 3).reduce((total, value, i) => {
    const channel = value / 255;
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return total + linear * weights[i];
  }, 0);
}

export function contrastRatio(foreground, background) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
