import { flattenFrame } from '../../src/engine/composite';
import { DEFAULT_DURATION, frameCount } from '../../src/engine/frames';
import { renderGeometry, toSvg } from '../../src/engine/export/svg';
import { fileFromJson } from '../../src/storage/fileFormat';
import frogFile from './art/frog.baipix?raw';

/** The frog's jump on its lily pad: one board, 14 frames, rendered at build time. */
export const [frog] = fileFromJson(frogFile);

export const frogFrames = Array.from({ length: frameCount(frog) }, (_, f) => ({
  svg: toSvg(flattenFrame(frog, f), frog.width, frog.height, renderGeometry(frog.width, frog.height, 1, 0)),
  duration: frog.frames?.[f].duration ?? DEFAULT_DURATION,
}));
