import { LinearMipmapLinearFilter, LinearFilter, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from "three";

const loader = new TextureLoader();
const cache = new Map<string, Texture>();

export function swatchTexture(url: string, repeat = 1.75) {
  const key = `${url}@${repeat}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = loader.load(url);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 16;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  cache.set(key, texture);
  return texture;
}
