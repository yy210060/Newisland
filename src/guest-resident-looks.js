const guests = {
  'resident-49': { model: 'resident-alphonse', height: 1.22, accent: 'tabard' },
  'resident-09': { model: 'resident-edward', height: 1.02, accent: 'coat' },
  'resident-19': { model: 'resident-levi', height: 1.085, accent: 'cloak' }
};

export function guestResident(person) {
  return Object.hasOwn(guests, person.id) ? guests[person.id] : undefined;
}
