import { DataTexture, FloatType, NearestFilter, RGBAFormat } from "three";
import type { Cloud } from "./sample";

/*
  Packs emblem clouds into one floating-point texture. Particle i of emblem e
  has two texels: (i % width, e * rowsPerEmblem + i / width) holds x, y, z and
  accent (with tone), and the one normalRows further down holds the normal and breath.
  The shader picks an emblem by its row offset, so switching emblems is one
  uniform, with no upload.
*/
/** The atlas's measures, known before the clouds are. */
export function atlasLayout(count: number) {
  // Wider than square: emblems stack downwards, and twenty of them still fit
  // a GPU with a 4096 px texture limit.
  const width = Math.ceil(Math.sqrt(count * 4));
  const normalRows = Math.ceil(count / width);
  return { width, normalRows, rowsPerEmblem: normalRows * 2 };
}

export function packTargets(clouds: Cloud[], count: number): DataTexture {
  const { width, normalRows, rowsPerEmblem } = atlasLayout(count);
  const height = rowsPerEmblem * clouds.length;
  const data = new Float32Array(width * height * 4);

  clouds.forEach(({ points, normals }, e) => {
    if (points.length < count * 4) throw new Error(`Emblem ${e} has fewer than ${count} points`);
    const start = e * rowsPerEmblem * width * 4;
    data.set(points.subarray(0, count * 4), start);
    if (normals) data.set(normals.subarray(0, count * 4), start + normalRows * width * 4);
  });

  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
