import {icon} from './icons.js';
const marketPhotoKinds = ['exterior', 'interior', 'odometer', 'damage', 'other'];
const marketPhotoLabels = {
 exterior: 'photoExterior', interior: 'photoInterior', odometer: 'photoOdometer',
 damage: 'photoDamage', other: 'photoOther'
};

export function listingPhotoDetail(car, index) {
 const detail = car.photoDetails?.[index];
 return marketPhotoKinds.includes(detail?.kind) ? detail : null;
}

export function listingReportLink(value) {
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
 } catch {
  return '';
 }
}

export function listingPhotoDetailsFromForm(form, count) {
 const details = {};
 for (let index = 0; index < Math.min(count, 6); index++) {
  const kind = String(form.get('photoKind' + index) || '');
  const note = String(form.get('photoNote' + index) || '').trim().slice(0, 160);
  if (marketPhotoKinds.includes(kind) || note) details[index] = {kind: marketPhotoKinds.includes(kind) ? kind : 'other', note};
 }
 return details;
}

export function listingBatteryFromForm(form) {
 if (form.get('fuel') !== 'electric') return null;
 const rawHealth = String(form.get('batteryHealth') || '').trim();
 const measuredAt = String(form.get('batteryMeasuredAt') || '');
 const issuer = String(form.get('batteryIssuer') || '').trim();
 const rawUrl = String(form.get('batteryUrl') || '').trim();
 if (![rawHealth, measuredAt, issuer, rawUrl].some(Boolean)) return null;
 const health = Number(rawHealth);
 const url = rawUrl && listingReportLink(rawUrl);
 const date = new Date(measuredAt);
 const validDate = /^\d{4}-\d{2}-\d{2}$/.test(measuredAt)
  && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === measuredAt
  && measuredAt <= new Date().toISOString().slice(0, 10);
 if (!rawHealth || !Number.isFinite(health) || health < 0 || health > 100
   || !validDate || !issuer || issuer.length > 120 || (rawUrl && (!url || url.length > 500))) return false;
 return {health, measuredAt, issuer, ...(url ? {url} : {})};
}

export function savedSearchKey(item, keys) {
 const filters = keys.map(key => String(item.filters?.[key] ?? '').trim());
 const countries = [...new Set(item.countries || [])].sort();
 const key = [String(item.name || '').trim(), filters, countries];
 if (item.radius?.placeId && item.radius?.km) key.push([item.radius.placeId, item.radius.km]);
 return JSON.stringify(key);
}

// Draw only recorded price events, not estimated prices or interpolated dates.
export function recordedPricePoints(events) {
 return events.map(e=>({time:e.changedAt?.toMillis?.(),price:e.price})).filter(e=>Number.isFinite(e.time)&&e.time>0&&Number.isSafeInteger(e.price)&&e.price>0).sort((a,b)=>a.time-b.time);
}
export function priceChartGeometry(events) {
 const p=recordedPricePoints(events);if(p.length<2||p[0].time===p.at(-1).time)return null;
 const low=Math.min(...p.map(e=>e.price)),high=Math.max(...p.map(e=>e.price)),span=high-low;
 return {low,high,points:p.map(e=>[12+296*(e.time-p[0].time)/(p.at(-1).time-p[0].time),span?100-88*(e.price-low)/span:56])};
}

export function validValueResult(row) {
 if(row?.source!=='limba-asking-prices'||!Number.isSafeInteger(row.asOf)||row.asOf<=0||!Number.isInteger(row.count)||row.count<0||row.count>80)return false;
 if(row.status==='insufficient')return true;
 return row.status==='ok'&&row.count>=6&&['below','typical','above'].includes(row.classification)&&['limited','moderate'].includes(row.quality)&&['regional','national'].includes(row.scope)&&
 ['lower','upper','median','listingPrice'].every(k=>Number.isSafeInteger(row[k])&&row[k]>0&&row[k]<=999999999)&&row.lower<=row.median&&row.median<=row.upper&&
 Number.isSafeInteger(row.oldestAt)&&Number.isSafeInteger(row.newestAt)&&row.oldestAt>0&&row.oldestAt<=row.newestAt&&row.newestAt<=row.asOf&&row.asOf-row.oldestAt<=90*86400000&&typeof row.truncated==='boolean'&&row.classification===(row.listingPrice<row.lower?'below':row.listingPrice>row.upper?'above':'typical')&&typeof row.country==='string'&&/^(AL|TR|GR|RS|SI|XK|MK|HR|BA|ME|BG|RO)$/.test(row.country);
}
// A document snapshot cursor includes Firestore's implicit document-ID tie-breaker.
export function notificationPage(docs) {
 const rows=docs.slice(0,100);
 return {rows:rows.map(doc=>({...doc.data(),id:doc.id})),cursor:docs.length>100?rows.at(-1):null};
}
export function chatSearchTerm(value, locale) {
 return String(value ?? '').normalize('NFC').toLocaleLowerCase(locale).trim();
}

export function createLimbaMarketplace(api) {
 const {el, state, h, price, number, L, F, W, X, modal, toast, openAuth, openListing, renderSavedSearches, queueContact} = api;
 let accountStops = [];
 let panelStops = [];
 let alerts = null;
 let notifications = null;
 let latestNotificationCursor=null, historicalNotifications=null, historyBusy=false, historyEpoch=0;
 let unreadChats = 0;

 let notificationsFailed = false;
 let accountGeneration = 0;
 let busyAlertKeys = new Set();

 const collection = (...path) => state.fb.modules.collection(state.fb.db, ...path);
 const documentRef = (...path) => state.fb.modules.doc(state.fb.db, ...path);
 const call = async (name, data) => (await state.fb.modules.httpsCallable(state.fb.functions, name)(data)).data;
 const canUseAccount = () => Boolean(state.user && !state.user.isPreview && state.fb?.functions);
 const filterKeys = () => Object.keys(state.filters);
 const searchKey = item => savedSearchKey(item, filterKeys());
 const hasAlert = item => !!alerts?.some(alert => searchKey(alert) === searchKey(item));
 const dateText = timestamp => {
  const date = timestamp?.toDate?.() || (typeof timestamp === 'string' ? new Date(timestamp + 'T00:00:00Z') : null);
  return date && Number.isFinite(date.getTime())
   ? new Intl.DateTimeFormat(state.locale === 'cnr' ? 'sr-Latn' : state.locale, {
     dateStyle: 'medium', ...(typeof timestamp === 'string' ? {timeZone: 'UTC'} : {timeStyle: 'short'})
    }).format(date)
   : '';
 };

 function stopPanel() {
  panelStops.forEach(stop => stop());
  panelStops = [];
 }

 function connectAccount(user) {
  const generation = ++accountGeneration;
  accountStops.forEach(stop => stop());
  accountStops = [];
  alerts = null;
  notifications = null;
  latestNotificationCursor=null;historicalNotifications=null;historyBusy=false;historyEpoch++;
  unreadChats = 0;
  notificationsFailed = false;
  busyAlertKeys = new Set();
  updateInboxButton();
  if (!user || user.isPreview || !state.fb) return;
  const m = state.fb.modules;
  accountStops.push(m.onSnapshot(m.query(collection('chatThreads'), m.where('participants', 'array-contains', user.uid),
   m.orderBy('updatedAt', 'desc'), m.limit(50)), snapshot => {
   if (generation !== accountGeneration || state.user?.uid !== user.uid) return;
   unreadChats = snapshot.docs.filter(doc => {
    const thread = doc.data();
    return thread.lastSenderUid && thread.lastSenderUid !== user.uid && Number(thread.messageSequence) >
     Number((user.uid === thread.buyerUid ? thread.buyerReadSequence : thread.sellerReadSequence) || 0);
   }).length;
   updateInboxButton();
  }, () => {
   if (generation !== accountGeneration) return;
   unreadChats = 0;
   updateInboxButton();
  }));
  accountStops.push(m.onSnapshot(m.query(collection('users', user.uid, 'searchAlerts'), m.limit(20)), snapshot => {
   if (generation !== accountGeneration) return;
   alerts = snapshot.docs.map(doc => ({...doc.data(),...(doc.id?{id:doc.id}:{})}));
   renderSavedSearches();
  }, () => {
   if (generation !== accountGeneration) return;
   alerts = null;
   renderSavedSearches();
  }));
  accountStops.push(m.onSnapshot(m.query(collection('users', user.uid, 'notifications'),
   m.orderBy('createdAt', 'desc'), m.limit(101)), snapshot => {
   if (generation !== accountGeneration) return;
   notificationsFailed = false;
   const page=notificationPage(snapshot.docs);notifications=page.rows;latestNotificationCursor=page.cursor;
   updateInboxButton();
   renderNotifications();
  }, () => {
   if (generation !== accountGeneration) return;
   notifications = null;latestNotificationCursor=null;
   notificationsFailed = true;
   updateInboxButton();
   renderNotifications();
  }));
 }

 function updateInboxButton() {
  const unread = notifications?.filter(item => !item.read).length || 0;
  function badge(id, count) {
   const target = el(id);
   if (!target) return;
   target.classList.toggle('hidden', !count);
   target.textContent = count ? number(count) : '';
  }
  badge('inboxCount', unread);
  badge('navInboxCount', unreadChats);
  badge('headerNotificationCount', unread);
  badge('navChatCount', unreadChats);
  badge('desktopChatCount', unreadChats);
  el('navInbox')?.setAttribute('aria-label', L('messages') + (unreadChats ? ' (' + L('chatUnread') + ': ' + number(unreadChats) + ')' : ''));
  el('inboxBtn')?.setAttribute('aria-label', L('messages') + (unread ? ' (' + L('notifications') + ': ' + number(unread) + ')' : ''));
  el('headerNotifications')?.setAttribute('aria-label', L('notifications') + (unread ? ' (' + number(unread) + ')' : ''));
  const chatLabel = L('messages') + (unreadChats ? ' (' + L('chatUnread') + ': ' + number(unreadChats) + ')' : '');
  el('navChats')?.setAttribute('aria-label', chatLabel);
  el('desktopChats')?.setAttribute('aria-label', chatLabel);
  if (el('inboxBtn')) el('inboxBtn').title = L('messages');
  api.onHomeData?.();
 }

 function orphanedAlerts() {
  if (!alerts) return [];
  const savedKeys = new Set(state.searches.map(searchKey));
  return alerts.filter(alert => !savedKeys.has(searchKey(alert)));
 }

 function savedAlertButton(item, index, orphaned = false) {
  if (!canUseAccount() || !state.user.emailVerified) return '';
  const enabled = orphaned || hasAlert(item);
  const attribute = orphaned ? 'data-orphan-alert' : 'data-alert';
  const active = alerts?.find(alert=>searchKey(alert)===searchKey(item));
  const priceEnabled = active?.priceDrops === true;
  const interval = [0,60,1440].includes(active?.intervalMinutes)?active.intervalMinutes:0;
  const disabled = !alerts || busyAlertKeys.has(searchKey(item));
  const frequencies = active ? `<label>${h(L('radarFrequency'))} <select ${orphaned?'data-orphan-radar-interval':'data-radar-interval'}="${index}" ${disabled?'disabled':''}>${[[0,'radarImmediate'],[60,state.radarDigestEnabled?'radarDigestHourly':'radarHourly'],[1440,state.radarDigestEnabled?'radarDigestDaily':'radarDaily']].map(([value,label])=>`<option value="${value}" ${value===interval?'selected':''}>${h(L(label))}</option>`).join('')}</select></label>`:'';
  const pause=active?`<button type="button" ${orphaned?'data-orphan-radar-pause':'data-radar-pause'}="${index}" aria-pressed="${active.paused===true}" ${disabled?'disabled':''}>${h(L(active.paused?'radarResume':'radarPause'))}</button>`:'';
  const edit=active&&state.radarEditingEnabled===true?`<button type="button" ${orphaned?'data-orphan-radar-edit':'data-radar-edit'}="${index}" ${disabled?'disabled':''}>${h(L('radarEdit'))}</button>`:'';
  return frequencies+pause+edit+`<button type="button" ${attribute}="${index}" aria-pressed="${enabled}"
    ${!alerts || busyAlertKeys.has(searchKey(item)) ? 'disabled' : ''}>
    ${h(L(enabled ? 'searchAlertDisable' : 'searchAlertEnable'))}</button>${enabled && alerts ? `<button type="button" ${orphaned?'data-orphan-radar-price':'data-radar-price'}="${index}" aria-pressed="${priceEnabled}" ${disabled||(!priceEnabled&&state.radarPriceDropsEnabled!==true)?'disabled':''}>${h(L(priceEnabled?'radarPriceOff':'radarPriceOn'))}${!priceEnabled&&state.radarPriceDropsEnabled!==true?' · '+h(L('featureUnavailable')):''}</button>`:''}`;
 }

 async function setAlert(item, enabled, priceDrops, intervalMinutes, paused) {
  const key = searchKey(item);
  const generation = accountGeneration;
  if (!canUseAccount() || !alerts || busyAlertKeys.has(key)) return false;
  busyAlertKeys.add(key);
  renderSavedSearches();
  try {
   const result = await call('setSavedSearchAlert', {
    name: item.name, filters: Object.fromEntries(Object.entries(item.filters||{}).filter(([key,value])=>!['equipmentTerm','consumptionTo','electricConsumptionTo','batteryCapacityFrom','rangeFrom'].includes(key)||String(value).trim())), countries: item.countries || [], ...(item.radius ? {radius: item.radius} : {}), enabled, ...(typeof priceDrops==='boolean'?{priceDrops}:{}), ...(intervalMinutes!==undefined?{intervalMinutes}:{}), ...(paused!==undefined?{paused}:{})
   });
   if (accountGeneration !== generation) return false;
   if ((typeof priceDrops==='boolean' && result?.priceDrops !== priceDrops) || (intervalMinutes!==undefined && result?.intervalMinutes!==intervalMinutes) || (paused!==undefined && result?.paused!==paused)) throw new Error('Radar backend unavailable');
   // The snapshot can arrive before the callable resolves. Apply the same
   // change locally so the control stays consistent while it is in flight.
   if (alerts) {
    if(paused!==undefined) alerts=alerts.map(alert=>searchKey(alert)===key?{...alert,paused}:alert);
    else if (intervalMinutes!==undefined) alerts=alerts.map(alert=>searchKey(alert)===key?{...alert,intervalMinutes}:alert);
    else if (typeof priceDrops==='boolean') alerts=alerts.map(alert=>searchKey(alert)===key?{...alert,priceDrops}:alert);
    else alerts = enabled ? [...alerts.filter(alert => searchKey(alert) !== key), alerts.find(alert=>searchKey(alert)===key)||item] : alerts.filter(alert => searchKey(alert) !== key);
   }
   toast(L(paused!==undefined?(paused?'radarPaused':'radarResumed'):intervalMinutes!==undefined?'radarFrequencySaved':typeof priceDrops==='boolean'?(priceDrops?'radarPriceEnabled':'radarPriceDisabled'):(enabled ? 'searchAlertOn' : 'searchAlertOff')));
   return true;
  } catch {
   if (accountGeneration === generation) toast(L('featureUnavailable'));
   return false;
  } finally {
   if (accountGeneration === generation) {
    busyAlertKeys.delete(key);
    renderSavedSearches();
   }
  }
 }

 function toggleAlert(index, orphaned = false) {
  const item = (orphaned ? orphanedAlerts() : state.searches)[index];
  if (item) return setAlert(item, !orphaned && !hasAlert(item));
 }

 function toggleRadarPrice(index, orphaned = false) {
  const item=(orphaned?orphanedAlerts():state.searches)[index];
  const alert=item&&alerts?.find(a=>searchKey(a)===searchKey(item));
  if(alert&&(alert.priceDrops===true||state.radarPriceDropsEnabled===true))return setAlert(item,true,alert.priceDrops!==true);
 }

 function setRadarInterval(index, value, orphaned=false) {
  const item=(orphaned?orphanedAlerts():state.searches)[index];
  if(item&&hasAlert(item)&&[0,60,1440].includes(value))return setAlert(item,true,undefined,value);
 }

 function toggleRadarPause(index,orphaned=false){
  const item=(orphaned?orphanedAlerts():state.searches)[index],alert=item&&alerts?.find(a=>searchKey(a)===searchKey(item));
  if(alert)return setAlert(item,true,undefined,undefined,alert.paused!==true);
 }

 function radarCriteria(item){
  return {name:String(item.name||'').trim(),filters:Object.fromEntries(Object.entries(item.filters||{}).filter(([key,value])=>!['equipmentTerm','consumptionTo','electricConsumptionTo','batteryCapacityFrom','rangeFrom'].includes(key)||String(value).trim())),countries:[...(item.countries||[])],...(item.radius?{radius:{placeId:item.radius.placeId,km:item.radius.km}}:{})};
 }
 async function replaceRadar(item,target){
  const source=alerts?.find(a=>searchKey(a)===searchKey(item));
  const key=searchKey(item),targetKey=searchKey(target),generation=accountGeneration,owner=state.user?.uid;
  if(!source||!canUseAccount()||state.user.emailVerified!==true||state.radarEditingEnabled!==true||busyAlertKeys.has(key)||busyAlertKeys.has(targetKey))return false;
  busyAlertKeys.add(key);busyAlertKeys.add(targetKey);renderSavedSearches();
  try{
   const result=await call('setSavedSearchAlert',{...radarCriteria(target),enabled:true,replaceFrom:radarCriteria(source)});
   if(generation!==accountGeneration||owner!==state.user?.uid)return false;
   if(result?.enabled!==true||!(/^[a-f0-9]{64}$/.test(result?.alertId||''))||!(/^[a-f0-9]{64}$/.test(result?.replacedAlertId||''))||(source.id&&source.id!==result.replacedAlertId))throw Error('Radar backend unavailable');
   toast(L('radarEdited'));return true;
  }catch{if(generation===accountGeneration&&owner===state.user?.uid)toast(L('featureUnavailable'));return false;}
  finally{if(generation===accountGeneration&&owner===state.user?.uid){busyAlertKeys.delete(key);busyAlertKeys.delete(targetKey);renderSavedSearches();}}
 }
 function openRadarEdit(index,orphaned=false){
  const item=(orphaned?orphanedAlerts():state.searches)[index];
  if(!item||!hasAlert(item)||!canUseAccount()||state.radarEditingEnabled!==true)return;
  const owner=state.user.uid,generation=accountGeneration;
  const target=radarCriteria({...(api.currentRadarSearch?.()||{}),name:item.name});
  const details=Object.entries(target.filters).filter(([,v])=>String(v).trim()).map(([k,v])=>((api.radarFilterTitle?.(k)||k)+': '+v));
  if(target.countries.length)details.push(target.countries.join(', '));
  if(target.radius)details.push(target.radius.placeId+' · '+target.radius.km+' km');
  modal(`<h2 id="modalTitle" data-glyph="radar">${h(L('radarEdit'))}</h2><p>${h(L('radarEditPrompt'))}</p><label>${h(L('radarEditName'))}<input id="radarEditName" maxlength="120" value="${h(target.name)}"></label><p>${h(details.join(' · ')||L('filterGroupVehicle'))}</p><button type="button" class="primary-btn" id="radarEditSave">${icon('check')}${h(L('saveChanges'))}</button><p id="radarEditStatus" role="status"></p>`);
  const button=el('radarEditSave');
  button.onclick=async()=>{if(generation!==accountGeneration||owner!==state.user?.uid)return;
   const name=el('radarEditName').value.trim();if(!name)return;button.disabled=true;
   const ok=await replaceRadar(item,{...target,name});
   if(!button.isConnected||generation!==accountGeneration||owner!==state.user?.uid)return;
   el('radarEditStatus').textContent=L(ok?'radarEdited':'featureUnavailable');button.disabled=ok;
  };
 }

 function openInbox(tab = 'messages') {
  if (!state.user || state.user.isPreview) { openAuth(); return; }
  if (!canUseAccount()) { toast(L('featureUnavailable')); return; }
  modal(`<h2 id="modalTitle" data-glyph="${tab === 'notifications' ? 'notifications' : 'messages'}">${h(L(tab))}</h2>
   <div class="market-tabs">
    <button type="button" class="${tab === 'messages' ? 'primary-btn' : 'outline-btn'}" id="marketChatTab">${icon('messages')}${h(L('messages'))}</button>
    <button type="button" class="${tab === 'notifications' ? 'primary-btn' : 'outline-btn'}" id="marketNotificationsTab">${icon('notifications')}${h(L('notifications'))}</button>
   </div>
   ${tab === 'notifications' ? `<label class="market-listing-section"><input type="checkbox" id="priceAlertPreference" disabled> ${h(L('priceDrop'))} · ${h(L('notifications'))} <small id="priceAlertAvailability" role="status"></small></label>` : ''}
   <div class="market-list" id="${tab === 'messages' ? 'marketThreads' : 'marketNotifications'}" aria-live="polite"><p>${h(L('loading'))}</p></div>`);
  el('marketChatTab').addEventListener('click', () => openInbox('messages'));
  el('marketNotificationsTab').addEventListener('click', () => openInbox('notifications'));
  if (tab === 'notifications') {
   historicalNotifications=null;historyBusy=false;historyEpoch++;
   void connectPriceAlertPreference();
   renderNotifications();
   return;
  }
  const m = state.fb.modules;
  const target = el('marketThreads');
  const query = m.query(collection('chatThreads'), m.where('participants', 'array-contains', state.user.uid),
   m.orderBy('updatedAt', 'desc'), m.limit(50));
  panelStops.push(m.onSnapshot(query, snapshot => {
   if (!target.isConnected) return;
   target.innerHTML = snapshot.empty ? `<p>${h(L('chatEmpty'))}</p>` : snapshot.docs.map(doc => {
    const thread = doc.data();
    return `<button type="button" class="market-list-row" data-thread="${h(doc.id)}">
     <strong>${h(thread.listingTitle)}${thread.lastSenderUid && thread.lastSenderUid !== state.user.uid && Number(thread.messageSequence) > Number((state.user.uid === thread.buyerUid ? thread.buyerReadSequence : thread.sellerReadSequence) || 0) ? ` · ${h(L('chatUnread'))}` : ''}</strong><span>${h(thread.lastMessage || '')}</span>
     <small>${h(dateText(thread.updatedAt))}</small></button>`;
   }).join('');
  }, () => { if (target.isConnected) target.textContent = L('featureUnavailable'); }));
  target.addEventListener('click', event => {
   const row = event.target.closest('[data-thread]');
   if (row) openThread(row.dataset.thread);
  });
 }

 async function connectPriceAlertPreference() {
  const control = el('priceAlertPreference'), uid = state.user?.uid;
  if (!control || !uid || state.user?.emailVerified !== true) return;
  const m = state.fb.modules, ref = documentRef('users', uid, 'data', 'priceAlerts');
  const current = () => control.isConnected && state.user?.uid === uid;
  try {
   const [snapshot, release] = await Promise.all([m.getDocFromServer(ref), m.getDocFromServer(documentRef('marketplaceRelease', 'v1_9'))]);
   if (!current()) return;
   let enabled = snapshot.data()?.enabled === true;
   const available = release.data()?.priceAlertsEnabled === true;
   el('priceAlertAvailability').textContent = available ? '' : L('featureUnavailable');
   control.checked = enabled; control.disabled = !available && !enabled;
   control.onchange = async () => {
    if (!current()) return;
    const requested = control.checked; control.disabled = true;
    try { await m.setDoc(ref, {enabled:requested, updatedAt:m.serverTimestamp()}); enabled = requested; }
    catch { if (current()) toast(L('featureUnavailable')); }
    finally { if (current()) { control.checked = enabled; control.disabled = !available && !enabled; } }
   };
  } catch { if (current()) toast(L('featureUnavailable')); }
 }

 function renderNotifications() {
  const target = el('marketNotifications');
  if (!target) return;
  if (!historicalNotifications&&notificationsFailed) { target.textContent = L('featureUnavailable'); return; }
  const visible=historicalNotifications?.rows??notifications;
  if (!visible) return;
  const grouped=new Map();
  for(const item of visible){const batch=item.radarDigest===true&&item.radarBatchId?'batch:'+item.radarBatchId:'single:'+item.id;if(!grouped.has(batch))grouped.set(batch,[]);grouped.get(batch).push(item);}
  target.innerHTML = visible.length ? [...grouped.entries()].map(([key,items])=>(key.startsWith('batch:')?'<h3>'+h(L('radarDigestBatch'))+' · '+h(items[0].searchName||'')+'</h3>':'')+items.map(item =>
   `<button type="button" class="market-list-row ${item.read ? '' : 'market-unread'}" data-notice="${h(item.id)}">
    <strong>${h(item.listingTitle)}</strong><span>${h(item.kind === 'priceDrop' ? `${L('priceDrop')}: ${price(item.previousPrice)} → ${price(item.price)}` : item.kind==='availableAgain'?L('priceAvailableAgain'):item.searchName)}</span>
    <small>${h(dateText(item.createdAt))}</small></button>`).join('')).join('') : `<p>${h(L('notificationsEmpty'))}</p>`;
  const cursor=historicalNotifications?historicalNotifications.cursor:latestNotificationCursor;
  if(historicalNotifications)target.insertAdjacentHTML('beforeend',`<button type="button" class="outline-btn" data-notice-latest>${icon('notifications')}${h(L('notifications'))}</button>`);
  if(cursor)target.insertAdjacentHTML('beforeend',`<button type="button" class="outline-btn" data-notice-older ${historyBusy?'disabled':''}>${icon('messages')}${h(L('chatOlder'))}</button>`);
  target.onclick = async event => {
   const owner=state.user?.uid,generation=accountGeneration,epoch=historyEpoch;
   const current=()=>!!owner&&owner===state.user?.uid&&generation===accountGeneration&&epoch===historyEpoch&&target.isConnected&&el('marketNotifications')===target;
   if(event.target.closest('[data-notice-latest]')){historicalNotifications=null;historyBusy=false;historyEpoch++;renderNotifications();return;}
   if(event.target.closest('[data-notice-older]')){
    if(!cursor||historyBusy||!current())return;
    historyBusy=true;renderNotifications();
    try{const m=state.fb.modules;const page=await m.getDocsFromServer(m.query(collection('users',owner,'notifications'),m.orderBy('createdAt','desc'),m.startAfter(cursor),m.limit(101)));
     if(current())historicalNotifications=notificationPage(page.docs);
    }catch{if(current())toast(L('featureUnavailable'));}
    finally{if(current()){historyBusy=false;historyEpoch++;renderNotifications();}}
    return;
   }
   const row = event.target.closest('[data-notice]');
   if (!row) return;
   const item = visible.find(notice => notice.id === row.dataset.notice);
   if (!item||!current()||historyBusy) return;
   row.disabled = true;
   if (!item.read) {
    try {
     await state.fb.modules.updateDoc(documentRef('users', owner, 'notifications', item.id), {read: true});
     if(current()&&historicalNotifications){item.read=true;renderNotifications();}
    } catch {
     if (current()) toast(L('featureUnavailable'));
    }
   }
   if (current()) await openListing(item.listingId, {guard: current});
   row.disabled = false;
  };
 }

 async function startChat(car, button) {
  if (car.isDemo || car.isPreview) { toast(F('contactPreview')); return; }
  if (!state.user || state.user.isPreview) { queueContact(car.id); return; }
  if (!canUseAccount()) { toast(L('featureUnavailable')); return; }
  if (car.uid === state.user.uid) { openInbox(); return; }
  if (!state.user.emailVerified) { toast(W('verifiedRequired')); queueContact(car.id); return; }
  if (button.disabled) return;
  const uid = state.user.uid;
  button.disabled = true;
  try {
   const {threadId} = await call('startListingChat', {listingId: car.id});
   if (button.isConnected && state.user?.uid === uid) openThread(threadId, car.id);
  } catch (error) {
   if (button.isConnected) toast(L(error.code === 'functions/not-found' ? 'listingUnavailable' : 'featureUnavailable'));
  } finally {
   button.disabled = false;
  }
 }

 function openThread(threadId, listingId) {
  const uid = state.user?.uid;
  if (!canUseAccount() || !uid) return;
  const verified = state.user.emailVerified;
  modal(`<button type="button" class="detail-back outline-btn" id="marketChatBack">${icon('arrow_left')}${h(L(listingId ? 'backToAd' : 'chatBack'))}</button>
   <h2 id="modalTitle" data-glyph="messages"><span>${h(L('messages'))}</span></h2>
   <label class="chat-filter" for="chatFilter">${icon('search')}${h(L('chatSearchLoaded'))}</label>
   <div class="chat-filter"><input id="chatFilter" type="search" maxlength="120" autocomplete="off" spellcheck="false" disabled aria-controls="marketMessageList"><output id="chatMatches" for="chatFilter"></output></div>
   <button type="button" class="outline-btn hidden" id="marketOlder">${icon('messages')}${h(L('chatOlder'))}</button>
   <div id="marketMessageList" class="market-messages" role="log" aria-label="${h(L('messages'))}"><p>${h(L('loading'))}</p></div>
   <p id="marketChatStatus" role="status"></p>
   <form id="marketChatForm" class="market-compose">
    <div class="market-quick-replies">${['chatAvailableQuestion', 'chatTestDriveQuestion'].map(key =>
     `<button type="button" class="outline-btn" data-quick="${key}">${h(L(key))}</button>`).join('')}</div>
    <label for="marketMessage">${h(L('chatMessage'))}</label>
    <textarea id="marketMessage" maxlength="2000" required rows="2" disabled></textarea>
    <button type="submit" class="primary-btn" disabled>${icon('connect')}${h(L('chatSend'))}</button>
   </form>
   <div class="market-chat-actions">
    <button type="button" class="outline-btn" id="marketChatBlock" disabled>${icon('lock')}${h(L('chatBlock'))}</button>
    <button type="button" class="outline-btn" id="marketChatReport" disabled>${icon('security')}${h(L('chatReport'))}</button>
    <button type="button" class="outline-btn" id="sellerReviewChat" disabled>${icon('trust')}${h(L('sellerReviewTitle'))}</button>
   </div>
   <div id="sellerReviewChatPanel"></div>
   <form id="marketReportForm" class="market-report-form hidden">
    <label for="marketReportReason">${h(L('chatReportReason'))}</label>
    <textarea id="marketReportReason" required maxlength="160" rows="2"></textarea>
    <button type="submit" class="outline-btn">${icon('security')}${h(L('chatReport'))}</button>
   </form>`);
  const target = el('marketMessageList');
  const form = el('marketChatForm');
  const input = el('marketMessage');
  const submit = form.querySelector('[type=submit]');
  const blockButton = el('marketChatBlock');
  const reportButton = el('marketChatReport');
  const reportForm = el('marketReportForm');
  const status = el('marketChatStatus');
  const m = state.fb.modules;
  let thread = null;
  let sending = false;
  let blocking = false;
  let pending = null;

  function refreshThreadControls() {
   const blocked = !!thread?.blockedBy?.length;
   const blockedBySelf = thread?.blockedBy?.includes(uid);
   const canSend = verified && !!thread && !blocked && !sending;
   input.disabled = submit.disabled = !canSend;
   for (const button of form.querySelectorAll('[data-quick]')) button.disabled = !canSend;
   blockButton.disabled = !verified || !thread || blocking;
   reportButton.disabled = !verified || !thread;
   el('sellerReviewChat').disabled=!verified||!thread;
   blockButton.textContent = L(blockedBySelf ? 'chatUnblock' : 'chatBlock');
   status.textContent = !verified ? W('verifiedRequired') : blocked ? L('chatBlocked') : '';
  }
  refreshThreadControls();
  let messagesStarted = false;
  const older = el('marketOlder');
  const filter = el('chatFilter'), matches = el('chatMatches');
  let query = '';
  function clearConversation() {
   history.clear();
   cursor = null;
   query = filter.value = matches.textContent = '';
   filter.disabled = true;
   target.textContent = L('featureUnavailable');
   older.classList.add('hidden');
  }
  const history = new Map();
  let cursor = null, loadingOlder = false, exhausted = false, requestedRead = 0;
  const isCurrent = () => target.isConnected && state.user?.uid === uid;
  const ordered = () => [...history.values()].sort((a,b) => {
   const x=a.data().createdAt, y=b.data().createdAt;
   return ((x?.seconds ?? 0)-(y?.seconds ?? 0)) || ((x?.nanoseconds ?? 0)-(y?.nanoseconds ?? 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
  function renderMessages(preserve = false) {
   if (!isCurrent()) return;
   const height = target.scrollHeight, top = target.scrollTop;
   const nearBottom = height - top - target.clientHeight < 45;
   const read = Number((uid === thread?.buyerUid ? thread?.sellerReadSequence : thread?.buyerReadSequence) || 0);
   const rows = ordered().filter(doc => !query || chatSearchTerm(doc.data().text, state.locale).includes(query));
   matches.textContent = query ? rows.length+' / '+history.size : '';
   target.innerHTML = rows.length ? rows.map(doc => {
    const message = doc.data(), own = message.senderUid === uid;
    const receipt = own && Number.isSafeInteger(message.sequence) ? ` · ${h(L(read >= message.sequence ? 'chatRead' : 'chatSent'))}` : '';
    return `<div class="market-message ${own ? 'mine' : ''}"><p>${h(message.text)}</p><small>${h(dateText(message.createdAt))}${receipt}</small></div>`;
   }).join('') : query ? '' : `<p>${h(L('chatEmpty'))}</p>`;
   if (preserve) target.scrollTop = top + target.scrollHeight - height;
   else if (nearBottom) target.scrollTop = target.scrollHeight;
   older.classList.toggle('hidden', !cursor || exhausted || history.size >= 1000);
   older.disabled = loadingOlder;
  }
  filter.addEventListener('input', () => {
   if (!isCurrent() || filter.disabled) return;
   query = chatSearchTerm(filter.value, state.locale);
   renderMessages();
   target.scrollTop = query ? 0 : target.scrollHeight;
   if (!query) acknowledge();
  });
  function acknowledge() {
   if (query || !isCurrent() || !thread || !verified || document.visibilityState !== 'visible' || !document.hasFocus() || target.scrollHeight-target.scrollTop-target.clientHeight >= 45) return;
   const row = ordered().reverse().find(doc => doc.metadata?.fromCache === false && doc.data().senderUid !== uid && Number.isSafeInteger(doc.data().sequence));
   if (!row) return;
   const seq = row.data().sequence;
   const read = Number((uid === thread.buyerUid ? thread.buyerReadSequence : thread.sellerReadSequence) || 0);
   if (seq <= Math.max(read, requestedRead)) return;
   requestedRead = seq;
   void call('markListingChatRead', {threadId,messageId:row.id}).catch(() => {if(requestedRead === seq) requestedRead = 0;});
  }
  target.addEventListener('scroll', acknowledge, {passive:true});
  window.addEventListener('focus', acknowledge);
  panelStops.push(() => window.removeEventListener('focus', acknowledge));
  const baseQuery = () => [collection('chatThreads', threadId, 'messages'), m.orderBy('createdAt', 'desc'), m.orderBy(m.documentId(), 'desc')];
  older.addEventListener('click', async () => {
   if (!isCurrent() || !cursor || loadingOlder || exhausted) return;
   loadingOlder = true; older.disabled = true;
   try {
    const page = await m.getDocsFromServer(m.query(...baseQuery(), m.startAfter(cursor), m.limit(50)));
    if (!isCurrent() || !thread || filter.disabled) return;
    for (const doc of page.docs) history.set(doc.id, doc);
    if (page.docs.length) cursor = page.docs.at(-1);
    exhausted = page.size < 50;
    renderMessages(true);
   } catch { if (isCurrent()) toast(L('featureUnavailable')); }
   finally { loadingOlder = false; older.disabled = false; }
  });
  function subscribeMessages() {
   panelStops.push(m.onSnapshot(m.query(...baseQuery(), m.limit(50)), {includeMetadataChanges:true}, snapshot => {
    if (!isCurrent() || !thread) return;
    filter.disabled = false;
    // Keep previous live windows so incoming messages cannot evict already loaded history.
    for (const doc of snapshot.docs) history.set(doc.id, doc);
    if (!cursor && !snapshot.metadata.fromCache && snapshot.docs.length) {cursor = snapshot.docs.at(-1); exhausted = snapshot.size < 50;}
    if (history.size > 1050) {const rows = ordered(); for (const doc of rows.slice(0,rows.length-1000)) history.delete(doc.id); cursor=ordered()[0]; exhausted=false;}
    renderMessages(); acknowledge();
   }, () => { if (isCurrent()) {clearConversation();} }));
  }
  panelStops.push(m.onSnapshot(documentRef('chatThreads', threadId), snapshot => {
   if (!isCurrent()) return;
   thread = snapshot.exists() ? snapshot.data() : null;
   if (thread) el('modalTitle').querySelector('span').textContent = thread.listingTitle;
   else {clearConversation();}
   refreshThreadControls();
   if (thread && !messagesStarted) { messagesStarted = true; subscribeMessages(); }
   else if (thread && history.size) {renderMessages(); acknowledge();}
  }, () => { if (isCurrent()) {thread=null; clearConversation(); refreshThreadControls();} }));

  el('marketChatBack').addEventListener('click', () => {
   if (listingId) {
    const button = el('marketChatBack');
    void openListing(listingId, {fromHistory: true, guard: () => button.isConnected});
   } else openInbox();
  });
  form.querySelectorAll('[data-quick]').forEach(button => button.addEventListener('click', () => {
   const suggestion = L(button.dataset.quick);
   const next = input.value ? input.value+'\n'+suggestion : suggestion;
   if (next.length <= input.maxLength) input.value = next;
   input.focus();
  }));
  form.addEventListener('submit', async event => {
   event.preventDefault();
   const text = input.value.trim();
   if (!text || submit.disabled) return;
   if (pending?.text !== text) pending = {text, messageId: crypto.randomUUID()};
   sending = true;
   refreshThreadControls();
   try {
    await call('sendListingMessage', {threadId, ...pending});
    if (target.isConnected) { input.value = ''; pending = null; }
   } catch (error) {
    if (target.isConnected) {
     toast(error?.code === 'functions/failed-precondition' && !thread?.blockedBy?.length
      ? L('listingUnavailable') : L('featureUnavailable'));
    }
   } finally {
    sending = false;
    if (target.isConnected) { refreshThreadControls(); input.focus(); }
   }
  });
  blockButton.addEventListener('click', async () => {
   if (blockButton.disabled) return;
   const blocked = !thread.blockedBy?.includes(uid);
   blocking = true;
   refreshThreadControls();
   try {
    await call('setListingChatBlocked', {threadId, blocked});
   } catch {
    if (target.isConnected) toast(L('featureUnavailable'));
   } finally {
    blocking = false;
    if (target.isConnected) refreshThreadControls();
   }
  });
  el('sellerReviewChat').onclick=()=>void showReviewChat(threadId,el('sellerReviewChatPanel'));
  reportButton.addEventListener('click', () => {
   reportForm.classList.toggle('hidden');
   if (!reportForm.classList.contains('hidden')) el('marketReportReason').focus();
  });
  reportForm.addEventListener('submit', async event => {
   event.preventDefault();
   const reason = el('marketReportReason').value.trim();
   const button = reportForm.querySelector('button[type=submit]');
   if (!reason || button.disabled) return;
   button.disabled = true;
   try {
    await call('reportListingChat', {threadId, reason});
    if (target.isConnected) {
     reportForm.reset();
     reportForm.classList.add('hidden');
     toast(L('chatReported'));
    }
   } catch {
    if (target.isConnected) toast(L('featureUnavailable'));
   } finally {
    button.disabled = false;
   }
  });
 }

 const reviewCall=data=>api.callSecureMarketplace('limbaSellerReview',data);
 const reviewState=s=>L(({pending:'sellerReviewPending',published:'sellerReviewPublished',hidden:'sellerReviewHidden'})[s]||'adminEmpty');
 function reviewLine(panel,value){const p=document.createElement('p');p.textContent=value;panel.append(p);}
 function reviewButton(panel,key,fn){const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=L(key);b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch{if(b.isConnected)toast(L('featureUnavailable'));}finally{b.disabled=false;}};panel.append(b);return b;}
 const reviewCurrent=(panel,uid)=>panel?.isConnected&&uid&&state.user?.uid===uid;
 async function showReviewChat(threadId,panel){
  const uid=state.user?.uid;if(!reviewCurrent(panel,uid))return;const generation=String(Number(panel.dataset.reviewGeneration||0)+1);panel.dataset.reviewGeneration=generation;const current=()=>reviewCurrent(panel,uid)&&panel.dataset.reviewGeneration===generation;
  panel.textContent=L('loading');
  try{
   const res=await reviewCall({action:'chat',threadId});if(!current())return;panel.replaceChildren();reviewLine(panel,L('sellerReviewCommunication'));
   if(res.review){const row=res.review;reviewLine(panel,row.rating+'/5 · '+reviewState(row.state));reviewLine(panel,row.text);if(row.reply){reviewLine(panel,L('sellerReviewReply')+': '+row.reply+' · '+reviewState(row.replyState));}}
   if(res.appeal&&['pending','approved','rejected'].includes(res.appeal.state)){
    reviewLine(panel,L(res.appeal.state==='pending'?'appealPending':res.appeal.state==='approved'?'sellerReviewPublished':'appealRejected'));
    if(res.appeal.decisionReason)reviewLine(panel,res.appeal.decisionReason);
   }
   if(res.replyAppeal&&['pending','approved','rejected'].includes(res.replyAppeal.state)){
    reviewLine(panel,L('sellerReviewReply')+' · '+L(res.replyAppeal.state==='pending'?'appealPending':res.replyAppeal.state==='approved'?'sellerReviewPublished':'appealRejected'));
    if(res.replyAppeal.decisionReason)reviewLine(panel,res.replyAppeal.decisionReason);
   }
   if(res.canAppealReply===true&&res.review)reviewButton(panel,'appealSubmit',async()=>{
    if(!current())return;const reason=window.prompt(L('adminDecisionReason'));
    if(!reason?.trim()||reason.length>500||!current())return;
    await reviewCall({action:'appealReply',reviewId:res.review.id,revision:res.review.revision,reason});
    if(current())await showReviewChat(threadId,panel);
   });
   if(res.canAppeal===true&&res.review)reviewButton(panel,'appealSubmit',async()=>{
    if(!current())return;const reason=window.prompt(L('adminDecisionReason'));
    if(!reason?.trim()||reason.length>500||!current())return;
    await reviewCall({action:'appeal',reviewId:res.review.id,revision:res.review.revision,reason});
    if(current())await showReviewChat(threadId,panel);
   });
   if(res.canWithdraw===true&&res.review)reviewButton(panel,'sellerReviewWithdraw',async()=>{
    if(!current()||!window.confirm(L('sellerReviewWithdraw')))return;
    await reviewCall({action:'withdraw',reviewId:res.review.id,revision:res.review.revision});
    if(current())await showReviewChat(threadId,panel);
   });
   if(!res.canSubmit&&!res.canReply&&!res.review)reviewLine(panel,L('adminEmpty'));
   if(res.canSubmit||res.canReply){
    const form=document.createElement('form');form.className='form-stack';
    const label=document.createElement('label');let rating;
    if(res.canSubmit){label.textContent=L('sellerReviewScore');rating=document.createElement('select');for(let i=1;i<=5;i++){const opt=document.createElement('option');opt.value=String(i);opt.textContent=String(i);rating.append(opt);}label.append(rating);form.append(label);}
    const txtLabel=document.createElement('label');txtLabel.textContent=L(res.canSubmit?'sellerReviewText':'sellerReviewReply');const body=document.createElement('textarea');body.required=true;body.maxLength=500;txtLabel.append(body);form.append(txtLabel);
    const submit=document.createElement('button');submit.type='submit';submit.className='outline-btn';submit.textContent=L(res.canSubmit?'sellerReviewSubmit':'sellerReviewReply');form.append(submit);
    form.onsubmit=async e=>{e.preventDefault();if(!current()||submit.disabled||!body.value.trim())return;submit.disabled=true;try{await reviewCall(res.canSubmit?{action:'submit',threadId,rating:Number(rating.value),text:body.value}:{action:'reply',reviewId:res.review.id,revision:res.review.revision,text:body.value});if(current())await showReviewChat(threadId,panel);}catch{if(current())toast(L('featureUnavailable'));}finally{submit.disabled=false;}};panel.append(form);
   }
  }catch{if(current())panel.textContent=L('featureUnavailable');}
 }
 async function showSellerReviews(listingId,panel,cursor=null){
  const uid=state.user?.uid;if(!reviewCurrent(panel,uid))return;const generation=String(Number(panel.dataset.reviewGeneration||0)+1);panel.dataset.reviewGeneration=generation;const current=()=>reviewCurrent(panel,uid)&&panel.dataset.reviewGeneration===generation;
  panel.textContent=L('loading');
  try{
   const res=await reviewCall({action:'list',listingId,...(cursor?{cursor}:{})});if(!current())return;panel.replaceChildren();reviewLine(panel,L('sellerReviewCommunication'));
   if(!res.items.length)reviewLine(panel,L('adminEmpty'));
   for(const row of res.items){const section=document.createElement('section');reviewLine(section,row.rating+'/5 · '+row.text);if(row.reply)reviewLine(section,L('sellerReviewReply')+': '+row.reply);
    reviewButton(section,'chatReport',async()=>{if(!current())return;const reason=window.prompt(L('chatReportReason'));if(!reason?.trim()||reason.length>500)return;await reviewCall({action:'report',reviewId:row.id,reason});if(current())toast(L('chatReported'));});panel.append(section);}
   if(res.next)reviewButton(panel,'adminMore',()=>showSellerReviews(listingId,panel,res.next));
  }catch{if(current())panel.textContent=L('featureUnavailable');}
 }
 async function attachVehiclePriceAlert(car) {
  const target=el('vehiclePriceAlert');const uid=state.user?.uid;
  if(!target||!canUseAccount()||!state.user.emailVerified||car.uid===uid||car.isDemo||car.isPreview||String(car.id).startsWith('demo-'))return;
  const m=state.fb.modules,current=()=>target.isConnected&&state.user?.uid===uid;
  target.textContent=L('loading');
  try{
   const [favorite,flag,pref]=await Promise.all([m.getDocFromServer(documentRef('users',uid,'favorites',car.id)),m.getDocFromServer(documentRef('marketplaceRelease','v1_9')),m.getDocFromServer(documentRef('users',uid,'data','priceAlerts'))]);
   if(!current())return;
   if(!favorite.exists()){target.textContent=L('priceSaveFirst');return;}
   const config=favorite.data()?.priceAlert, available=flag.data()?.priceAlertsEnabled===true&&flag.data()?.priceAlertsV2Enabled===true;
   if(!available&&!config){target.textContent=L('featureUnavailable');return;}
   target.innerHTML=`<form class="vehicle-price-form"><h4>${h(L('priceAlertVehicle'))}</h4><p>${h(L('priceMasterConsent'))} · ${h(L(pref.data()?.enabled===true?'searchAlertOn':'searchAlertOff'))}</p><label><input type="checkbox" name="enabled" ${config?.enabled?'checked':''}> ${h(L('priceDrop'))}</label><label>${h(L('priceTarget'))}<input name="targetPrice" type="number" min="1" max="999999999" step="1" value="${Number.isSafeInteger(config?.targetPrice)?config.targetPrice:''}"></label><label>${h(L('pricePercent'))}<input name="minPercent" type="number" min="1" max="100" step="1" value="${Number.isSafeInteger(config?.minPercent)?config.minPercent:''}"></label><label><input type="checkbox" name="availableAgain" ${config?.availableAgain?'checked':''}> ${h(L('priceAvailableAgain'))}</label><button class="outline-btn" type="submit">${icon('radar')}${h(L('priceSaveAlert'))}</button><small role="status"></small></form>`;
   const form=target.querySelector('form'),fields=form.elements,status=form.querySelector('[role=status]');
   form.onsubmit=async event=>{
    event.preventDefault();if(!current()||!form.reportValidity())return;
    const data={listingId:car.id,enabled:fields.enabled.checked,availableAgain:fields.availableAgain.checked,targetPrice:fields.targetPrice.value===''?null:Number(fields.targetPrice.value),minPercent:fields.minPercent.value===''?null:Number(fields.minPercent.value)};
    if(!available&&(data.enabled||data.availableAgain)){status.textContent=L('featureUnavailable');return;}
    const controls=[...form.elements];controls.forEach(x=>x.disabled=true);
    try{const result=await call('setVehiclePriceAlert',data);if(current())status.textContent=L(result?.saved===true?'priceAlertSaved':'featureUnavailable');}
    catch{if(current())status.textContent=L('featureUnavailable');}
    finally{if(current())controls.forEach(x=>x.disabled=false);}
   };
  }catch{if(current())target.textContent=L('featureUnavailable');}
 }

 function attachLimbaValue(car, target=el('listingValue')) {const uid=state.user?.uid;
  if(!target||!state.fb||car.isDemo||car.isPreview||String(car.id).startsWith('demo-'))return;
  const current=()=>target.isConnected&&state.user?.uid===uid;
  const m=state.fb.modules;
  void (async()=>{
   try{
    const release=await m.getDocFromServer(documentRef('marketplaceRelease','v1_9'));
    if(!current()||release.data()?.limbaValueEnabled!==true)return;
    target.innerHTML=`<h3>Limba Value</h3><p>${h(L('valueDisclaimer'))}</p><button type="button" class="outline-btn">${icon('value')}${h(L('valueCheck'))}</button><div role="status" aria-live="polite"></div>`;
    const button=target.querySelector('button'),result=target.querySelector('[role=status]');
    button.onclick=async()=>{
     if(!current())return;
     if(!canUseAccount()||state.user.emailVerified!==true){result.textContent=L('valueSignIn');return;}
     button.disabled=true;result.textContent=L('loading');
     try{
      const row=await call('getLimbaValue',{listingId:car.id});
      if(!current())return;
      if(!validValueResult(row)){result.textContent=L('featureUnavailable');return;}
      const day=ts=>new Date(ts).toLocaleDateString(state.locale);
      if(row.status==='insufficient'){
       result.textContent=L('valueInsufficient')+' · '+L('valueSample')+': '+row.count+' · '+L('valueUpdated')+': '+day(row.asOf);
       return;
      }
      const category={below:'valueBelow',typical:'valueTypical',above:'valueAbove'}[row.classification];
      result.innerHTML=`<p><strong>${h(L(category))}</strong></p><p>${h(L('valueRange'))}: <strong>${h(price(row.lower))} – ${h(price(row.upper))}</strong></p><p>${h(L('valueMedian'))}: ${h(price(row.median))}</p><p>${h(L('valueSample'))}: ${row.count} · ${h(L(row.scope==='regional'?'valueRegional':'valueNational'))} (${h(row.country)})</p><p>${h(L('valueQuality'))}: ${h(L(row.quality==='moderate'?'valueModerate':'valueLimited'))}</p><p>${h(L('valueUpdated'))}: ${h(day(row.asOf))} · ${h(L('valueDates'))}: ${h(day(row.oldestAt))} – ${h(day(row.newestAt))}</p>${row.truncated?`<p>${h(L('valueCapped'))}</p>`:''}<p>${h(L('valueMethod'))}</p>`;
     }catch{if(current())result.textContent=L('featureUnavailable');}
     finally{if(current())button.disabled=false;}
    };
   }catch{if(current())target.textContent=L('featureUnavailable');}
  })();
 }

 async function loadPrices(car) {
  const target = el('listingPriceHistory');
  if (!target || !state.fb || car.isDemo || car.isPreview) return;
  const m = state.fb.modules;
  try {
   const results = await m.getDocsFromServer(m.query(collection('listings', car.id, 'priceHistory'),
    m.orderBy('changedAt', 'desc'), m.limit(50)));
   if (!target.isConnected) return;
   const chart=priceChartGeometry(results.docs.map(doc=>doc.data()));
   const graph=chart?`<figure class="price-chart"><figcaption>${h(L('priceTrend'))} · ${h(price(chart.low))} – ${h(price(chart.high))}</figcaption><svg viewBox="0 0 320 112" role="img" aria-label="${h(L('priceTrend'))}"><polyline points="${chart.points.map(p=>p.map(v=>v.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>${chart.points.map(([x,y])=>`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="2" fill="currentColor"/>`).join('')}</svg></figure>`:'';
   target.innerHTML = results.empty ? `<p>${h(L('priceHistoryEmpty'))}</p>` :
    graph+`<ol class="price-history-list">${results.docs.map(doc => {
     const entry = doc.data();
     const delta=Number.isFinite(entry.price)&&Number.isFinite(entry.previousPrice)?entry.price-entry.previousPrice:0;
     const change=delta?` · ${delta>0?'+':'−'}${price(Math.abs(delta))}`:'';
     return `<li><time>${h(dateText(entry.changedAt))}</time>
      <span>${h(L('pricePrevious'))} ${h(price(entry.previousPrice))}</span>
      <strong>${h(price(entry.price)+change)}</strong></li>`;
    }).join('')}</ol>`;
  } catch {
   if (target.isConnected) target.textContent = L('featureUnavailable');
  }
 }

 function photoFields(count, car, names = []) {
  return Array.from({length: Math.min(count, 6)}, (_, index) => {
   const detail = listingPhotoDetail(car, index);
   return `<fieldset class="market-photo-slot"><legend>${h(L('photoNumber'))} ${index + 1}</legend>
    ${names[index] ? `<small>${h(names[index])}</small>` : ''}
    <label>${h(L('photoDetails'))}<select name="photoKind${index}">
     <option value="">—</option>${marketPhotoKinds.map(kind =>
      `<option value="${kind}" ${detail?.kind === kind ? 'selected' : ''}>${h(L(marketPhotoLabels[kind]))}</option>`).join('')}
    </select></label>
    <label>${h(L('photoNote'))}<input name="photoNote${index}" maxlength="160" value="${h(detail?.note || '')}"></label></fieldset>`;
  }).join('');
 }

 function photoSummary(detail) {
  if (!detail) return '';
  return [L(marketPhotoLabels[detail.kind]), detail.note].filter(Boolean).join(' · ');
 }

 function batteryFields(report = {}) {
  return `<fieldset class="market-listing-section full-span hidden" id="marketBatteryFields"><legend>${h(L('batteryReport'))}</legend>
   <div class="market-paired-fields">
    <label>${h(L('batteryHealth'))} (%)<input name="batteryHealth" type="number" min="0" max="100" step="any" inputmode="decimal" value="${h(report.health ?? '')}"></label>
    <label>${h(L('batteryMeasuredAt'))}<input name="batteryMeasuredAt" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${h(report.measuredAt || '')}"></label>
    <label>${h(L('batteryIssuer'))}<input name="batteryIssuer" maxlength="120" value="${h(report.issuer || '')}"></label>
    <label>${h(L('batteryUrl'))}<input name="batteryUrl" maxlength="500" type="url" value="${h(report.url || '')}"></label>
   </div></fieldset>`;
 }

 function batteryReport(car) {
  const report = car.fuel === 'electric' && car.batteryReport;
  if (!report || !Number.isFinite(report.health) || report.health < 0 || report.health > 100) return '';
  const url = listingReportLink(report.url);
  return `<section class="market-listing-section market-battery">
   <h3>${h(L('batteryReport'))}</h3><p>${h(X('sellerClaims'))}</p>
   <dl><div><dt>${h(L('batteryHealth'))}</dt><dd>${h(number(report.health))} %</dd></div>
    <div><dt>${h(L('batteryMeasuredAt'))}</dt><dd>${h(dateText(report.measuredAt))}</dd></div>
    <div><dt>${h(L('batteryIssuer'))}</dt><dd>${h(report.issuer)}</dd></div></dl>
    ${url ? `<a class="outline-btn" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(L('batteryOpen'))}</a>` : ''}
  </section>`;
 }

 return {homeData:()=>({notices:notifications||[],unreadChats,unreadNotifications:notifications?.filter(n=>!n.read).length||0}),connectAccount, stopPanel, updateInboxButton, openInbox, savedAlertButton, orphanedAlerts, hasAlert, setAlert,
  toggleAlert, toggleRadarPrice, setRadarInterval, toggleRadarPause, openRadarEdit, replaceRadar, startChat, loadPrices, attachVehiclePriceAlert, attachLimbaValue, showSellerReviews, photoFields, photoSummary, batteryFields, batteryReport};
}
