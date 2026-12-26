export const randomInt = (max: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % max;
