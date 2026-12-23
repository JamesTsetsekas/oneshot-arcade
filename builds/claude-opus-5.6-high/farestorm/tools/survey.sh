#!/bin/sh
# Contact sheet of districts and screens. sh tools/survey.sh <outdir> <port>
O=$1; P=$2
D='const g=farestorm,s=g.sim;window.at=(id,back=26)=>{const d=g.city.destinations.find(q=>q.def.id===id),e=d.edge,dx=e.b.x-e.a.x,dz=e.b.z-e.a.z,l=Math.hypot(dx,dz),k=back/l;s.taxi.place({x:d.x-dx*k,y:d.y+1.2,z:d.z-dz*k},Math.atan2(dx,dz))};'
j() { echo "$1|mode=arcade&seed=3|2200|(()=>{$D at('$1',${2:-26})})()"; }
node tools/shot.mjs $O $P "$(j lighthouse)" "$(j opera)" "$(j stadium)" "$(j moon)"
node tools/shot.mjs $O $P "$(j market)" "$(j belltower)" "$(j observatory)" "$(j hotel)"
node tools/shot.mjs $O $P "$(j ferry)" "$(j museum)" "$(j windmill)" "$(j auction)"
