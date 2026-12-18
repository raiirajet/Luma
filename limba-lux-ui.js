// Simplified, manually entered scenario; not a jurisdiction-specific tax quote.
export function borderlessEstimate(price, transport, customsRate, taxRate, registration) {
 if (![price,transport,registration].every(v=>Number.isFinite(v)&&v>=0&&v<=100000000) || price<=0 || ![customsRate,taxRate].every(v=>Number.isFinite(v)&&v>=0&&v<=100)) return null;
 const customs=(price+transport)*customsRate/100, tax=(price+transport+customs)*taxRate/100;
 return {customs,tax,total:price+transport+customs+tax+registration};
}
export function comparisonIds(values) {
 return Array.isArray(values)?[...new Set(values.filter(id=>typeof id==='string'&&id.trim().length>0&&id.length<=1500&&!id.includes('/')&&!id.startsWith('demo-')))].slice(0,4):[];
}
export function comparisonNumber(value,min=0,max=100000000) {
 return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max?value:null;
}
export function comparisonDiffers(values) {
 return new Set(values.filter(value=>value!==null&&value!==undefined&&value!=='')).size>1;
}
export function comparisonAnnualCost(energy,other) {
 const a=comparisonNumber(energy),b=comparisonNumber(other);
 return a===null||b===null?null:a+b;
}
export function comparisonConsumptionCost(consumption,distance,rate,other) {
 const c=comparisonNumber(consumption,0.1,200),d=comparisonNumber(distance,0,1000000),p=comparisonNumber(rate,0,1000),o=comparisonNumber(other);
 return [c,d,p,o].includes(null)?null:d*c*p/100+o;
}
export const createLimbaExperiences=function createLimbaExperiences(api){
 const {el,state,filtered,carCard,cardGallery,price,number,flag,countryLabel,h,safeURL,T,F,X,L,isDemo,openDetails,modal,toast,fetchFresh,loadSaved,saveSaved,attachValue,allowPreview,clearQuick,selection} = api;
 const selected=selection||new Set();
 let selectionGeneration=0;
 let spotlightId=null;
 function passport(car){
  const detail=key=>h(car[key]||X('noInfo'));
  return `<section class="limba-passport"><div class="lux-heading"><span class="lux-symbol">✦</span><div><h3>${h(X('vehiclePass'))}</h3><small>${h(X('sellerClaims'))}</small></div></div><div class="passport-facts"><div><strong>${h(X('serviceHistory'))}</strong><p>${detail('serviceHistory')}</p></div><div><strong>${h(X('tuningDetails'))}</strong><p>${detail('modificationNotes')}</p></div><div><strong>${h(X('documentNotes'))}</strong><p>${detail('documentNotes')}</p></div></div><p class="lux-disclaimer">${h(X('notVerified'))}</p></section>`;
 }
 function borderless(car){
  const keys=['borderTransport','borderCustoms','borderTax','borderRegistration'];
  return `<details class="market-listing-section"><summary>${h(L('borderTitle'))}</summary><p>${h(L('borderDisclaimer'))}</p>
    <form class="form-stack" id="borderlessForm">${keys.map((key,i)=>`<label>${h(L(key))}<input name="${key}" type="number" min="0" max="${i===1||i===2?100:100000000}" step="any" placeholder="0"></label>`).join('')}
    <button class="outline-btn" type="submit">${h(L('borderCalculate'))}</button><output id="borderlessResult" aria-live="polite"></output></form></details>`;
 }
 function attachBorderless(car){
  const form=el('borderlessForm'); if(!form)return;
  form.addEventListener('submit',event=>{event.preventDefault();const values=['borderTransport','borderCustoms','borderTax','borderRegistration'].map(key=>Number(form.elements[key].value||0));const estimate=borderlessEstimate(Number(car.price),...values);const out=el('borderlessResult');out.textContent=estimate?[`${L('borderCustoms')}: ${price(estimate.customs)}`,`${L('borderTax')}: ${price(estimate.tax)}`,`${L('borderTotal')}: ${price(estimate.total)}`].join(' · '):L('borderInvalid');});
 }
 function garageCards(cars){
  // Keep market selections when opening the garage.
  if(!cars.length)return `<div class="empty-panel"><h3>${h(X('noGarage'))}</h3></div>`;
  return cars.map(car=>`<div class="garage-item">${carCard(car)}<label class="garage-pick"><input type="checkbox" data-garage-pick="${h(car.id)}" ${selected.has(car.id)?'checked':''}><span>${h(X('compare'))}</span></label></div>`).join('');
 }
 async function compare(ids=[...selected]){
  const generation=++selectionGeneration,uid=state.user?.uid,view=state.view;
  const unique=[...new Set(ids)].slice(0,4);
  if(unique.length<2){toast(L('comparePick'));return;}
  try{
   const cars=await Promise.all(unique.map(fetchFresh));
   if(generation!==selectionGeneration||uid!==state.user?.uid||view!==state.view)return;
   if(cars.some(car=>!car||car.status!=='active'||(!allowPreview&&isDemo(car)))){toast(L('listingUnavailable'));return;}
   showComparison(cars);
  }catch{if(generation===selectionGeneration&&uid===state.user?.uid&&view===state.view)toast(L('listingUnavailable'));}
 }
 function showComparison(pair){
  if(pair.length<2||pair.length>4||new Set(pair.map(c=>c.id)).size!==pair.length)return;
  const uid=state.user?.uid;
  const str=(v)=>typeof v==='string'&&v.trim()?v.trim():null;
  const n=(c,k,min=0,max=100000000)=>comparisonNumber(c[k],min,max);
  const year=c=>n(c,'year',1886,new Date().getFullYear()+1);
  const label=k=>{const l=L(k);return l!==k?l:X(k)!==k?X(k):T(k);};
  const data=[
   ['price',c=>n(c,'price',1),price,true],
   ['make',c=>str(c.make)],['model',c=>str([c.model,c.modelExtension].filter(Boolean).join(' '))],
   ['firstReg',year,String],['compareAge',c=>year(c)===null?null:Math.max(0,new Date().getFullYear()-year(c)),String],['mileage',c=>n(c,'mileage'),v=>number(v)+' '+T('kmUnit'),true],
   ['power',c=>n(c,'power',1),v=>number(v)+' '+T('powerUnit'),true],
   ['fuel',c=>str(c.fuel),T],['transmission',c=>str(c.transmission),T],
   ['engineName',c=>str(c.engineName)],['engineCapacity',c=>n(c,'engineCapacity',1),v=>number(v)+' cm³'],
   ['consumptionL100km',c=>n(c,'consumptionL100km',0.1,100),number,true],
   ['electricConsumptionKwh100km',c=>n(c,'electricConsumptionKwh100km',0.1,200),number,true],
   ['electricRangeKm',c=>n(c,'electricRangeKm',1,2000),number,true],
   ['batteryCapacityKwh',c=>n(c,'batteryCapacityKwh',0.1,500),number,true],
   ['equipmentText',c=>str(c.equipmentText)],['compareWarranty',c=>['yes','no'].includes(c.warrantyStatus)?c.warrantyStatus:null,v=>L(v==='yes'?'officialYes':'officialNo')],
   ['condition',c=>str(c.condition),T],['accidentStatus',c=>str(c.accidentStatus),T],['conditionNote',c=>str(c.conditionNote)],
   ['sellerType',c=>str(c.sellerType),T],['filterCountry',c=>str(c.country),countryLabel],['city',c=>str(c.city)],
   ['serviceHistory',c=>str(c.serviceHistory)],['tuningDetails',c=>str(c.modificationNotes)],['documentNotes',c=>str(c.documentNotes)]
  ];
  const rows=data.map(([key,read,format=String,chart=false])=>{
   const vals=pair.map(read),diff=comparisonDiffers(vals),max=chart?Math.max(0,...vals.filter(v=>v!==null)):0;
   return '<tr data-comparison-difference="'+diff+'"><th scope="row">'+h(label(key))+'</th>'+vals.map(v=>'<td class="'+(diff?'compare-different':'')+'">'+h(v===null?X('noInfo'):format(v))+(chart&&v!==null&&max>0?'<meter min="0" max="'+max+'" value="'+v+'" aria-label="'+h(label(key))+'"></meter>':'')+'</td>').join('')+'</tr>';
  }).join('');
  const save=uid&&!state.user?.isPreview&&pair.every(c=>!isDemo(c));
  const euroCost=v=>new Intl.NumberFormat(state.locale==='cnr'?'sr-Latn':state.locale,{style:'currency',currency:'EUR'}).format(v);
  const scenarioForms=car=>[['consumptionL100km','compareFuelRate',100],['electricConsumptionKwh100km','compareElectricRate',200]].map(([field,rate,max])=>{
   const c=n(car,field,0.1,max);
   if(c===null)return '';
   return '<form data-consumption-cost="'+c+'" class="form-stack"><p>'+h(L(field))+': '+h(number(c))+'</p>'+[['compareAnnualDistance',1000000],[rate,1000],['compareOtherCost',100000000]].map(([key,limit])=>'<label>'+h(L(key))+'<input required type="number" min="0" max="'+limit+'" step="any"></label>').join('')+'<button type="submit" class="outline-btn">'+h(L('borderCalculate'))+'</button><output aria-live="polite"></output></form>';
  }).join('');
  const costs=pair.map((car,i)=>'<section class="compare-cost-card"><h3>'+h(car.title)+'</h3><div data-compare-value="'+i+'">'+h(L('featureUnavailable'))+'</div><details><summary>'+h(L('compareMaintenance'))+'</summary><p>'+h(L('compareScenario'))+'</p><form data-annual-cost class="form-stack">'+['compareEnergyCost','compareOtherCost'].map(k=>'<label>'+h(L(k))+'<input required type="number" min="0" max="100000000" step="any"></label>').join('')+'<button type="submit" class="outline-btn">'+h(L('borderCalculate'))+'</button><output aria-live="polite"></output></form>'+scenarioForms(car)+'</details><details><summary>'+h(L('compareImport'))+'</summary><p>'+h(L('borderDisclaimer'))+'</p><form data-import-cost="'+i+'" class="form-stack">'+['borderTransport','borderCustoms','borderTax','borderRegistration'].map((k,j)=>'<label>'+h(L(k))+'<input required type="number" min="0" max="'+(j===1||j===2?100:100000000)+'" step="any"></label>').join('')+'<button type="submit" class="outline-btn">'+h(L('borderCalculate'))+'</button><output aria-live="polite"></output></form></details></section>').join('');
  modal('<h2 id="modalTitle" data-glyph="comparison">'+h(X('compare'))+' ('+pair.length+'/4)</h2><div class="garage-toolbar"><label><input type="checkbox" id="compareDifferences">'+h(L('compareDifferences'))+'</label><button class="outline-btn" type="button" id="compareResetQuick">'+h(X('clearCompare'))+'</button>'+(save?'<button class="outline-btn" type="button" id="compareSave">'+h(L('compareSave'))+'</button>':'')+'</div><p>'+h(L('compareLocal'))+'</p><div class="compare-table"><table class="compare-v2-table" data-columns="'+pair.length+'"><thead><tr><th scope="col"></th>'+pair.map(c=>'<th scope="col">'+h(c.title)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div><p id="compareNoDifferences" hidden>'+h(L('compareNoDifferences'))+'</p><p class="lux-disclaimer">'+h(X('sellerClaims'))+'</p><div class="compare-cost-grid">'+costs+'</div>');
  const root=el('modalContent'),check=el('compareDifferences');
  check.onchange=()=>{let visible=0;root.querySelectorAll('[data-comparison-difference]').forEach(row=>{row.hidden=check.checked&&row.dataset.comparisonDifference!=='true';if(!row.hidden)visible++;});el('compareNoDifferences').hidden=visible!==0;};
  el('compareResetQuick').onclick=()=>{selected.clear();selectionGeneration++;clearQuick?.();document.querySelectorAll('[data-garage-pick]').forEach(check=>check.checked=false);render();el('modalClose')?.click();};
  if(save)el('compareSave').onclick=()=>{if(state.user?.uid===uid)toast(saveSaved(comparisonIds(pair.map(c=>c.id)))?L('compareSaved'):L('featureUnavailable'));};
  root.querySelectorAll('[data-compare-value]').forEach((target,i)=>attachValue?.(pair[i],target));
  root.querySelectorAll('[data-annual-cost],[data-import-cost],[data-consumption-cost]').forEach(form=>form.onsubmit=event=>{
   event.preventDefault();if(state.user?.uid!==uid)return;
   const nums=[...form.querySelectorAll('input')].map(input=>input.value.trim()===''?NaN:input.valueAsNumber);
   const out=form.querySelector('output');
   if(form.hasAttribute('data-annual-cost')){const total=comparisonAnnualCost(...nums);out.textContent=total===null?L('borderInvalid'):euroCost(total);}
   else if(form.hasAttribute('data-consumption-cost')){const total=comparisonConsumptionCost(Number(form.dataset.consumptionCost),...nums);out.textContent=total===null?L('borderInvalid'):euroCost(total);}
   else{const estimate=borderlessEstimate(pair[Number(form.dataset.importCost)].price,...nums);out.textContent=estimate?L('borderTotal')+': '+euroCost(estimate.total):L('borderInvalid');}
  });
 }
 function render(){
  const arr=filtered(),spot=el('showroomSpotlight');
  if(spot){
   const live=arr.filter(x=>!isDemo(x)), candidates=(live.length?live:arr).slice(0,8);
   const car=candidates.find(x=>x.id===spotlightId)||candidates[0];
   spotlightId=car?.id??null;
   spot.classList.toggle('hidden',!car);
   if(car)spot.innerHTML=`<div class="showroom-picture">${cardGallery(car)}<span class="showroom-label">${h(X('showroomBadge'))}</span></div><div class="showroom-copy"><p class="showroom-eyebrow">LIMBA SHOWROOM</p><h2>${h(car.title)}</h2><p>${flag(car.country)} ${h(car.city)} · ${number(car.mileage)} ${h(T('kmUnit'))}</p><strong>${price(car.price)}</strong><p>${h(X('showroomDesc'))}</p>${isDemo(car)?`<small>${h(F('previewOnly'))}</small>`:''}<button type="button" class="white-btn" data-open="${h(car.id)}">${h(X('openShowroom'))}</button>${car.status==='active'?`<button type="button" class="outline-btn card-compare" data-card-compare="${h(car.id)}" aria-pressed="false">${h(X('compare'))}</button>`:''}${candidates.length>1?`<button type="button" class="outline-btn" id="showroomNext">${h(L('showroomNext'))} · ${candidates.indexOf(car)+1}/${candidates.length}</button>`:''}</div>`;
   el('showroomNext')?.addEventListener('click',()=>{spotlightId=candidates[(candidates.indexOf(car)+1)%candidates.length].id;render();el('showroomNext')?.focus({preventScroll:true});});
  }
  const performance=el('performanceGrid');
  if(performance){
   const cars=arr.filter(car=>car.performance===true||String(car.modelExtension||'').trim()||String(car.modificationNotes||'').trim());
   performance.innerHTML=cars.length?`<p class="lux-disclaimer full-span">${h(L('performanceClaimNote'))}</p>`+(api.performanceWindow?.(cars)??cars).map(car=>carCard(car,{performance:true})).join(''):`<div class="empty-panel"><h3>${h(X('noPerformance'))}</h3><p>${h(X('performanceDesc'))}</p></div>`;
  }
  const summary=el('garageComparison');
  if(summary)summary.innerHTML=`<div class="garage-toolbar"><p>${h(X('garageDesc'))}</p><div><button type="button" class="outline-btn" data-compare-clear>${h(X('clearCompare'))}</button><button type="button" class="primary-btn" data-compare-open ${selected.size>=2?'':'disabled'}>${h(X('compare'))} (${selected.size}/4)</button>${state.user?.uid&&!state.user?.isPreview?`<button type="button" class="outline-btn" data-compare-load>${h(L('compareLoad'))}</button><button type="button" class="outline-btn" data-compare-delete>${h(L('compareDeleteSaved'))}</button>`:''}</div></div>`;
 }
 document.addEventListener('change',event=>{
  const check=event.target.closest?.('[data-garage-pick]');if(!check)return;
  const id=check.dataset.garagePick;
  selectionGeneration++;
  if(check.checked){if(selected.size>=4){check.checked=false;toast(L('compareLimit'));return;}selected.add(id)}
  else selected.delete(id);
  document.querySelectorAll('[data-card-compare]').forEach(b=>b.setAttribute('aria-pressed',String(selected.has(b.dataset.cardCompare))));
  render();
 });
 document.addEventListener('click',event=>{
  if(event.target.closest?.('[data-compare-clear]')){selected.clear();selectionGeneration++;clearQuick?.();document.querySelectorAll('[data-garage-pick]').forEach(check=>check.checked=false);render();}
  if(event.target.closest?.('[data-compare-open]'))void compare();
  if(event.target.closest?.('[data-compare-load]')){const ids=comparisonIds(loadSaved());if(ids.length<2)toast(L('compareEmptySaved'));else void compare(ids);}
  if(event.target.closest?.('[data-compare-delete]')){selectionGeneration++;toast(saveSaved([])?L('compareDeleteSaved'):L('featureUnavailable'));}
 });
 return {passport,borderless,attachBorderless,garageCards,render,showComparison,clearSelection:id=>{selected.delete(id);selectionGeneration++},clearAll:()=>{selected.clear();selectionGeneration++}};
};
