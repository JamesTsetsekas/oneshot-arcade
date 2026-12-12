export const tiers=['Field','Tuned','Advanced','Masterwork','Prototype']
export const shapes=['●','❯','◆','♛','★'],colors=['#dce6eb','#69ee9d','#54c5ff','#ca91ff','#ffce45']
export const ammo=['Light','Shell','Heavy'],caps=[240,48,80]
export const guns=[
 // capacity, damage, shots/sec, falloff range, reload seconds, ammo, spread
 [30,24,7.6,54,1.85,0,.014],
 [28,20,10,40,1.65,0,.022],
 [5,14,1.15,13,2.35,1,.085],
 [6,10,2.15,12,2.1,1,.1],
 [36,16,13,24,1.6,0,.031],
 [12,49,3,82,2.1,2,.006],
 [15,29,5,34,1.35,0,.015]
]
export const names=['Wayfarer Rifle','Tempest Carbine','Breakwater','Coil Shotgun','Needler SMG','Sundial DMR','Harbor Pistol','Med Injector','Shield Flask','Aegis Cell','Trauma Kit','Grapple Spool']
export const limits=[4,4,2,2,3],times=[3,2.5,3,7,0]
export type Item={id:number,tier:number,n:number}
export const item=(id:number,tier=0,n?:number):Item=>({id,tier,n:n??guns[id]?.[0]??(id===11?3:1)})
export const power=(it:Item)=>Math.round(guns[it.id][1]*(1+it.tier*.028))
export const phases=[ // wait, move, end radius, damage
 [23,22,121,1],[10,20,81,2],[8,18,49,4],[8,15,29,7],[6,14,15,10],[4,13,9,13],[0,12,0,20]
]
export const ruleVersion='highwake-1'
export const callsigns='Kestrel Moss Juniper Mistral Flick Rune Ember Cirrus Brisk Sable Kit Calico Sol Tide Rook Aster Halo Flint Vesper Patch Hush Marlin Cove'.split(' ')
