export const modeLabels = {
  ground: '地面移動', motorcycle: '騎機車', bike: '騎單車', rail: '搭乘列車', plane: '搭乘飛機', duck: '搭乘黃色小鴨船',
  shuttle: '搭乘潮港接駁車', wheel: '搭乘摩天輪', 'fire-truck': '搭乘消防車'
};

export function surfaceMode({ distance, usesWheelchair, wet, rainGear }) {
  return distance >= 22 && !usesWheelchair && !(wet && rainGear !== 'coat') ? 'bike' : 'ground';
}
