// Simplified, manually entered scenario; not a jurisdiction-specific tax quote.
export function borderlessEstimate(price, transport, customsRate, taxRate, registration) {
 if (![price,transport,registration].every(v=>Number.isFinite(v)&&v>=0&&v<=100000000) || price<=0 || ![customsRate,taxRate].every(v=>Number.isFinite(v)&&v>=0&&v<=100)) return null;
 const customs=(price+transport)*customsRate/100, tax=(price+transport+customs)*taxRate/100;
 return {customs,tax,total:price+transport+customs+tax+registration};
}
export const createLimbaExperiences=function createLimbaExperiences(api){
 const {el,state,filtered,carCard,cardGallery,price,number,flag,countryLabel,h,safeURL,T,F,X,L,isDemo,openDetails,modal,toast} = api;
 const selected=new Set();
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
  for(const id of [...selected])if(!cars.some(car=>car.id===id))selected.delete(id);
  if(!cars.length)return `<div class="empty-panel"><h3>${h(X('noGarage'))}</h3></div>`;
  return cars.map(car=>`<div class="garage-item">${carCard(car)}<label class="garage-pick"><input type="checkbox" data-garage-pick="${h(car.id)}" ${selected.has(car.id)?'checked':''}><span>${h(X('compare'))}</span></label></div>`).join('');
 }
 function compare(){
  const pair=[...selected].map(id=>state.listings.find(car=>car.id===id&&car.status==='active'&&state.favorites.includes(id))).filter(Boolean);
  if(pair.length!==2){toast(X('selectTwo'));return;}
  showComparison(pair);
 }
 function showComparison(pair){
  const data=[
   ['make',car=>car.make],['model',car=>[car.model,car.modelExtension].filter(Boolean).join(' ')],
   ['firstReg',car=>Number(car.year)>0?car.year:X('noInfo')],['mileage',car=>car.mileage!=null&&Number.isFinite(Number(car.mileage))&&Number(car.mileage)>=0?`${number(car.mileage)} ${T('kmUnit')}`:X('noInfo')],
   ['power',car=>Number(car.power)>0?`${number(car.power)} ${T('powerUnit')}`:X('noInfo')],['fuel',car=>car.fuel?T(car.fuel):X('noInfo')],
   ['transmission',car=>car.transmission?T(car.transmission):X('noInfo')],['engineName',car=>car.engineName||X('noInfo')],['engineCapacity',car=>car.engineCapacity?`${number(car.engineCapacity)} cm³`:X('noInfo')],['serviceHistory',car=>car.serviceHistory||X('noInfo')],
   ['tuningDetails',car=>car.modificationNotes||X('noInfo')],['documentNotes',car=>car.documentNotes||X('noInfo')]];
  modal(`<h2 id="modalTitle">${h(X('compare'))}</h2><div class="compare-table" role="table"><div class="compare-row compare-names"><span></span>${pair.map(car=>`<strong>${h(car.title)}<br>${price(car.price)}</strong>`).join('')}</div>${data.map(([k,fn])=>`<div class="compare-row"><span>${h(X(k)!==k?X(k):T(k))}</span>${pair.map(car=>`<strong>${h(fn(car))}</strong>`).join('')}</div>`).join('')}</div><p class="lux-disclaimer">${h(X('sellerClaims'))}</p>`);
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
   performance.innerHTML=cars.length?`<p class="lux-disclaimer full-span">${h(L('performanceClaimNote'))}</p>`+cars.map(car=>carCard(car,{performance:true})).join(''):`<div class="empty-panel"><h3>${h(X('noPerformance'))}</h3><p>${h(X('performanceDesc'))}</p></div>`;
  }
  const summary=el('garageComparison');
  if(summary)summary.innerHTML=`<div class="garage-toolbar"><p>${h(X('garageDesc'))}</p><div><button type="button" class="outline-btn" data-compare-clear>${h(X('clearCompare'))}</button><button type="button" class="primary-btn" data-compare-open ${selected.size===2?'':'disabled'}>${h(X('compare'))} (${selected.size}/2)</button></div></div>`;
 }
 document.addEventListener('change',event=>{
  const check=event.target.closest?.('[data-garage-pick]');if(!check)return;
  const id=check.dataset.garagePick;
  if(check.checked){if(selected.size>=2){check.checked=false;toast(X('compareTooMany'));return;}selected.add(id)}
  else selected.delete(id);
  render();
 });
 document.addEventListener('click',event=>{
  if(event.target.closest?.('[data-compare-clear]')){selected.clear();render();}
  if(event.target.closest?.('[data-compare-open]'))compare();
 });
 return {passport,borderless,attachBorderless,garageCards,render,showComparison,clearSelection:id=>{selected.delete(id)}};
};
