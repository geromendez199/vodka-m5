import {translateCFG} from './dxil-wgsl.mjs';
export function lowerHistogram(rows){return translateCFG(rows).code}
