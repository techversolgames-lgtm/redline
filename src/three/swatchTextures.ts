import { LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from "three";
import { getQuality } from "./quality";

const loader = new TextureLoader();
const cache = new Map<string, Texture>();

function downscaleImage(source: HTMLImageElement | ImageBitmap, maxEdge: number): HTMLCanvasElement | HTMLImageElement | ImageBitmap {
  const width = "width" in source ? source.width : 0;
  const height = "height" in source ? source.height : 0;
  if (!width || !height || Math.max(width, height) <= maxEdge) return source;
  const scale = maxEdge / Math.max(width, height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h);
  return canvas;
}

export function swatchTexture(url: string, repeat = 1.75) {
  const quality = getQuality();
  const key = `${url}@${repeat}@${quality.textureMax}@${quality.anisotropy}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const texture = loader.load(url, (ready) => {
    const image = ready.image as HTMLImageElement | ImageBitmap | undefined;
    if (image && typeof document !== "undefined") {
      (ready as Texture & { image: unknown }).image = downscaleImage(image, quality.textureMax);
      ready.needsUpdate = true;
    }
  });
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = quality.anisotropy;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  cache.set(key, texture);
  return texture;
}
