// Bounded, opt-in advisory signals. No identity linkage, browsing, DNS, IP/device collection or sanctions.
const {listingSignals}=require('./fraud-signals');
const DAY=86400000;
const millis=x=>typeof x?.toMillis==='function'?x.toMillis():NaN;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function activitySignals(subject,candidates,now){
 const hints=[],created=millis(subject.createdAt);
 if(!id(subject.uid)||!Number.isFinite(created)||created>now)return hints;
 const rows=candidates.slice(0,30).filter(x=>id(x.uid)&&Number.isFinite(millis(x.createdAt))&&millis(x.createdAt)<=now);
 // Existing same-model/country sample; not an account-wide publication-rate measurement.
 if(rows.filter(x=>x.uid===subject.uid&&Math.abs(millis(x.createdAt)-created)<=60000).length>=2)hints.push('riskListingBurst');
 if(rows.some(x=>x.uid!==subject.uid&&listingSignals(subject,[x],null,[]).includes('riskDuplicateListing')))hints.push('riskCrossAccountDuplicate');
 return hints;
}
function canonicalHost(s){
 if(typeof s!=='string'||s.length>253||s!==s.toLowerCase()||!s.includes('.')||!/[a-z]$/.test(s))return null;
 if(!s.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))return null;
 return s;
}
// Server-only curated exact host list; expiry and provenance required. No wildcard or URL paths.
function reviewedHosts(config,now){
 const hosts=new Set();
 if(!Array.isArray(config?.entries)||config.entries.length>100||!Number.isFinite(now))return hosts;
 for(const e of config.entries){
  const host=canonicalHost(e?.host);
  if(host&&typeof e.source==='string'&&e.source.trim()&&e.source.length<=120&&
    Number.isSafeInteger(e.reviewedAt)&&Number.isSafeInteger(e.expiresAt)&&
    e.reviewedAt<=now&&now<e.expiresAt&&e.expiresAt-e.reviewedAt<=30*DAY)hosts.add(host);
 }
 return hosts;
}
function linkReputation(messages,config,now){
 const known=reviewedHosts(config,now);
 if(!known.size)return [];
 for(const message of messages.slice(0,20)){
  if(typeof message?.text!=='string')continue;
  const text=message.text.slice(0,2000);
  for(const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"']{1,2048}/giu)){
   const raw=match[0].replace(/[.,;!?\])}]+$/u,'');
   try{
    const url=new URL(/^www\./i.test(raw)?'https://'+raw:raw);
    if(['http:','https:'].includes(url.protocol)&&known.has(url.hostname.toLowerCase().replace(/\.$/,'')))return ['riskListedDomain'];
   }catch{/* malformed or unknown is not a clean verdict */}
  }
 }
 return [];
}
module.exports={activitySignals,reviewedHosts,linkReputation};
