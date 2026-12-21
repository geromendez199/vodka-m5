#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for variant in ramp invert; do
  flag=
  if [ "$variant" = invert ]; then flag=-DINVERT; fi
  "${DXC:-dxc}" -T cs_6_0 -E main $flag -Fo "$tmp/$variant.dxil" -Fc "$tmp/$variant.ll" frame.hlsl
  "${DXC:-dxc}" -T cs_6_6 -E main $flag -Fo "$tmp/${variant}66.dxil" frame.hlsl
done
node --input-type=module - "$tmp" <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const output=['ramp','invert'].map(name=>{
 const ir=readFileSync(process.argv[2]+'/'+name+'.ll','utf8').replace(/\r/g,'');
 return 'export const '+name+'='+JSON.stringify(ir)+';\n';
});
writeFileSync('dxil-code.mjs',output.join(''));
JS
node --input-type=module - "$tmp" <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
writeFileSync('binary-code.mjs',['ramp','invert','ramp66','invert66'].map(name=>{
 const data=readFileSync(process.argv[2]+'/'+name+'.dxil').toString('base64');
 return 'export const '+name+'=Uint8Array.from(atob("'+data+'"),c=>c.charCodeAt(0));\n';
}).join(''));
JS
