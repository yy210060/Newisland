// Match the authored coat to the existing resident-facing animal ID.
const catCoats = {
  'pet-1': { model: 'cat-seasalt', coat: '#87715b', pale: '#e4dbca' },
  'pet-3': { model: 'cat-riceball', coat: '#757d88' },
  'pet-5': { model: 'cat-jujube', coat: '#ca854b' },
  'pet-7': { model: 'cat-nori', coat: '#363436', pale: '#f1eee7' },
  'pet-9': { model: 'cat-southwind', coat: '#c9b393', extremities: '#595053' },
  'pet-11': { model: 'cat-frost', coat: '#ece9dd' }
};

export function petAppearance(pet) {
  return catCoats[pet.id] ?? { model: 'dog-natural', coat: pet.color };
}
