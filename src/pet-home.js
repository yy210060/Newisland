// The game location belongs to the scene, independently of adoption records.
export const gardenCat='pet-7';
export const gardenDistrict='soochow';
export const petHome=animal=>animal.id===gardenCat?gardenDistrict:animal.island;
