// Installed by tools/install_eea_engine_reference.py from a verified official snapshot.
// No European values are bundled until a real source has been imported.
export const EEA_ENGINE_SNAPSHOT=null;
const eeaKey=value=>String(value??'').trim().replace(/\s+/g,' ').toLowerCase();
export function eeaEngineRows(snapshot,make,model,year){
 const source=snapshot?.source,y=Number(year);
 if(snapshot?.schemaVersion!==1||source?.authority!=='EEA'||source.status!=='final'||!(/^[a-f0-9]{64}$/).test(source.sha256??'')||!Number.isInteger(y)||source.registrationYear!==y||!Array.isArray(snapshot.models))return [];
 const k=eeaKey(make),m=eeaKey(model);if(!k||!m)return [];
 const variants=snapshot.models.find(row=>row.make===k&&row.model===m)?.variants;
 if(!Array.isArray(variants))return [];
 const valid=(v,max)=>v===null||(Number.isInteger(v)&&v>=1&&v<=max);
 return variants.filter(v=>v&&valid(v.capacityCm3,12000)&&valid(v.powerKw,2000)&&(v.capacityCm3!==null||v.powerKw!==null)&&typeof v.fuelSource==='string'&&v.fuelSource.trim()&&v.fuelSource.length<=120);
}
