import { residentAppearance } from './resident-appearance.js';
import { guestResident } from './guest-resident-looks.js';

export function residentPortrait(person, outfit, full = false) {
  const guest = guestResident(person);
  if (guest) {
    const portrait = guest.model + (full ? '-full' : '-portrait');
    return `<span class="resident-art${full ? ' resident-full' : ''}" aria-hidden="true"><img src="/art/${portrait}.webp"
      alt="" style="display:block;width:100%;height:100%;object-fit:cover" decoding="async"></span>`;
  }
  const { skin, hair, style, shirt, glasses, part, wheelchair } = residentAppearance(person, outfit);
  return `<span class="resident-art ${full ? 'resident-full' : ''}${glasses ? ' resident-glasses' : ''}${part ? ' resident-parted' : ''}${wheelchair ? ' resident-wheelchair' : ''}"
    style="--skin:${skin};--hair:${hair};--hair-shape:${style};--shirt:${shirt}" aria-hidden="true">
    <i class="resident-feet"></i><i class="resident-shirt"></i><i class="resident-face"></i><i class="resident-hair"></i><i class="resident-part"></i></span>`;
}
