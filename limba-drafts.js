import {resolveCarMake,validCarMake} from './car-brands.js';
import {listingBatteryFromForm} from './limba-market-ui.js';

// One explicitly saved image-only snapshot per account. No cloud or original-file storage.
const PHOTO_DRAFT_TTL=7*86400000, PHOTO_DRAFT_MAX=5*1024*1024;
const photoDraftId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
function openDevicePhotoDb(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('limba-local-draft-photos-v1',1);
  req.onupgradeneeded=()=>{const store=req.result.createObjectStore('drafts');store.createIndex('expiresAt','expiresAt');};
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Photo storage blocked'));
  req.onsuccess=()=>resolve(req.result);
 });
}
async function photoTransaction(work){
 const db=await openDevicePhotoDb();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts','readwrite'),store=tx.objectStore('drafts');let result;
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Photo storage aborted'));
  const expiry=store.index('expiresAt').openKeyCursor(IDBKeyRange.upperBound(Date.now()));
  expiry.onsuccess=()=>{const cursor=expiry.result;if(cursor){store.delete(cursor.primaryKey);cursor.continue();}else{try{work(store,value=>{result=value;});}catch(error){tx.abort();reject(error);}}};
 });}finally{db.close();}
}
export function validDevicePhotoDraft(row,draftId,now=Date.now()){
 return photoDraftId(draftId)&&row?.draftId===draftId&&Number.isSafeInteger(row.savedAt)&&row.savedAt<=now&&row.expiresAt===row.savedAt+PHOTO_DRAFT_TTL&&row.expiresAt>now&&
 Array.isArray(row.photos)&&row.photos.length>=1&&row.photos.length<=6&&row.photos.every(blob=>blob instanceof Blob&&blob.type==='image/jpeg'&&blob.size>0&&blob.size<PHOTO_DRAFT_MAX);
}
export async function clearDeviceDraftPhotos(uid,draftId=null){
 if(!uid||!globalThis.indexedDB)return;
 await photoTransaction((store,done)=>{if(draftId===null){store.delete(uid);done(true);return;}
  const req=store.get(uid);req.onsuccess=()=>{if(req.result?.draftId===draftId)store.delete(uid);done(true);};});
}
export async function storeDeviceDraftPhotos(uid,draftId,photos,guard){
 const now=Date.now(),row={draftId,photos,savedAt:now,expiresAt:now+PHOTO_DRAFT_TTL};
 if(!uid||!validDevicePhotoDraft(row,draftId,now))throw Error('Invalid photo snapshot');
 return photoTransaction((store,done)=>{if(!guard()){done(false);return;}store.put(row,uid);done(true);});
}
export async function readDeviceDraftPhotos(uid,draftId){
 return photoTransaction((store,done)=>{const req=store.get(uid);req.onsuccess=()=>done(validDevicePhotoDraft(req.result,draftId)?req.result.photos:null);});
}
// Explicit privacy export reads the single valid snapshot of the supplied account only.
export async function readDeviceDraftPhotoSnapshot(uid){
 if(!uid||!globalThis.indexedDB)return null;
 return photoTransaction((store,done)=>{const req=store.get(uid);req.onsuccess=()=>{const row=req.result;done(validDevicePhotoDraft(row,row?.draftId)?row:null);};});
}

const fieldLimits = {
  make: 35, model: 65, modelExtension: 40, year: 4, mileage: 12,
  fuel: 16, transmission: 16, body: 16, power: 10, engineName: 80, engineCapacity: 10,
  price: 12, sellerType: 20, country: 2, city: 90, placeId: 13, customsStatus: 14,
  condition: 12, warrantyStatus: 7, accidentStatus: 12, conditionNote: 240, serviceHistory: 500,
  modificationNotes: 500, documentNotes: 240, description: 3000,
  batteryHealth: 16, batteryMeasuredAt: 10, batteryIssuer: 120, batteryUrl: 500,
  equipmentText:500, consumptionL100km:10, electricConsumptionKwh100km:10, batteryCapacityKwh:10, electricRangeKm:10,
};

const fieldSteps = [
 ['body'], ['make','model','modelExtension'], ['year','mileage','fuel','transmission','power','engineName','engineCapacity','batteryHealth','batteryMeasuredAt','batteryIssuer','batteryUrl','consumptionL100km','electricConsumptionKwh100km','batteryCapacityKwh','electricRangeKm'],
 ['equipmentText','modificationNotes','description'], ['condition','warrantyStatus','accidentStatus','conditionNote','serviceHistory','documentNotes'], ['images'],
 ['price','sellerType','customsStatus'], ['country','city','placeId'], [], []
];
const stepLabels=Array.from({length:10},(_,i)=>'wizardStep'+(i+1));
export function listingFieldStep(name){const index=fieldSteps.findIndex(fields=>fields.includes(name));return index<0?2:index;}
export function wizardInteger(value,min,max){return /^\d+$/.test(String(value).trim())&&Number.isSafeInteger(Number(value))&&Number(value)>=min&&Number(value)<=max;}
export function wizardResumeStep(value){return Number.isInteger(value)?Math.max(0,Math.min(5,value)):0;}
export function draftAlreadyPublished(record,id){return Boolean(id&&record?.draftId===id&&record.state==='published'&&record.listingId);}

function draftVersion(record) {
  return record ? `${record.draftId}:${record.revision}:${record.state}` : '';
}

function sameFields(first, second) {
  return Object.keys(fieldLimits).every(name => (first[name] ?? '') === (second[name] ?? ''));
}

function draftFields(form) {
  const fields = {};
  for (const [name, limit] of Object.entries(fieldLimits)) {
    const control = form.elements.namedItem(name);
    if (!control || control.closest('fieldset[disabled]')) continue;
    const value = control.value.trim().slice(0, limit);
    if (name !== 'placeId' || /^gn-[0-9]{1,10}$/.test(value)) fields[name] = value;
  }
  return fields;
}

class DraftConflict extends Error {
  constructor(remote) {
    super('The listing draft has changed.');
    this.code = 'listing-draft-conflict';
    this.remote = remote;
  }
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}

function button(label, className, action) {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

export function mountListingWizard(form, { state, L, T, preview = false, onRestored = () => {}, sanitizePhoto }) {
  const uid = state.user?.uid;
  const service = !preview && state.fb;
  const modules = service?.modules;
  const reference = modules?.doc(service.db, 'users', uid, 'listingDrafts', 'current');
  const cacheKey = `luma_auto_user:${uid}:listingDraftV1`;
  const belongsToAccount = () => state.user?.uid === uid;

  function readCache() {
    if (!uid) return {};
    try {
      return JSON.parse(localStorage.getItem(cacheKey)) || {};
    } catch {
      return {};
    }
  }

  const cache = readCache();
  let remote = cache.remote ?? null;
  let pending = cache.pending ?? null;
  let conflict = false;
  let saving;
  let discarding = false;
  let preparing = false;
  let publishing = false;
  let publishingVersion;
  let deferredRemote;
  let timer;
  let destroyed = false;
  let step = wizardResumeStep(cache.step);
  let reached=step;
  let previewFields=cache.previewFields||{};
  let completedPreview=false;
  let photoUrls = [];
  let photoGeneration=0,restoringPhotos=false;
  const devicePhotoEnabled=()=>!preview&&state.draftPhotoLocalEnabled===true&&typeof sanitizePhoto==='function'&&!!globalThis.indexedDB;
  const photoDraft=()=>pending?.draftId??(remote?.state==='open'?remote.draftId:null);
  const forgetPhotos=(id=photoDraft())=>{photoGeneration++;if(uid&&id)void clearDeviceDraftPhotos(uid,id).catch(()=>{});};
  let localSaved = true;

  const isBusy = () => discarding || preparing || publishing;
  const active = () => !destroyed && form.isConnected && belongsToAccount();
  const controls = [...form.elements].filter(control => Object.hasOwn(fieldLimits, control.name));
  const defaults = Object.fromEntries(controls.map(control => [control.name, control.value]));
  const photoInput = form.elements.namedItem('images');
  const submit = form.querySelector('#sellSubmit');
  const note = form.querySelector('#sellNote');
  const submitRow = submit.parentElement;
  const inputSteps = Array.from({ length: 10 }, () => []);

  const shell = element('div', 'listing-wizard full-span');
  const steps = element('ol', 'listing-wizard-steps');
  const progress=stepLabels.map((label,index)=>{
    const item=element('li');const control=button(String(index+1),'wizard-step-button',()=>{if(!isBusy()&&index<=reached){if(index<=step||Array.from({length:index},(_,i)=>i).every(validateStep))showStep(index);}});
    control.setAttribute('aria-label',String(index+1)+' · '+L(label));item.append(control);return item;
  });
  steps.append(...progress);
  const meter=element('progress','wizard-progress');meter.max=10;meter.setAttribute('aria-label',L('draftVehicleStep'));
  const counter=element('p','wizard-counter');counter.setAttribute('role','status');
  shell.append(counter,meter,steps,element('p','helper full-span',L('wizardRequired')));
  const panes = stepLabels.map((label, index) => {
    const heading = element('h3', 'listing-wizard-heading', L(label));
    heading.tabIndex = -1;
    heading.id = `listingStepHeading${index}`;
    const pane = element('section', 'listing-wizard-pane form-grid');
    pane.setAttribute('aria-labelledby', heading.id);
    heading.classList.add('full-span');
    pane.append(heading);
    shell.append(pane);
    return { heading, pane };
  });

  const photosSection = form.querySelector('#marketPhotoFields')?.closest('fieldset');
  for (const child of [...form.children]) {
    if (child === submitRow) continue;
    const input = child.matches('input, select, textarea') ? child : child.querySelector('input, select, textarea');
    let destination=listingFieldStep(input?.name);
    if(input===photoInput||child===photosSection)destination=5;
    else if(child.matches('.helper'))destination=6;
    panes[destination].pane.append(child);
  }
  for (let index = 0; index < panes.length; index++) {
    inputSteps[index] = [...panes[index].pane.querySelectorAll('input, select, textarea')];
  }
  const photosHint = element('p', 'helper full-span', L(devicePhotoEnabled()?'draftPhotoDeviceInfo':'draftPhotosLocal'));
  panes[5].pane.append(photosHint);
  if(devicePhotoEnabled()){
   const info=element('p','helper full-span');info.setAttribute('role','status');
   const tools=element('div','detail-actions full-span');
   const keep=button(L('draftPhotoKeep'),'outline-btn',async()=>{
    if(!active()||isBusy()||!devicePhotoEnabled()||!photoInput.files.length||conflict)return;
    queueEdit();const id=photoDraft(),generation=photoGeneration,files=[...photoInput.files];
    if(!id)return;keep.disabled=true;info.textContent=L('loading');
    const guard=()=>active()&&!conflict&&devicePhotoEnabled()&&generation===photoGeneration&&id===photoDraft();
    try{
     const photos=[];for(const file of files){if(!guard())throw Error('Photo selection changed');photos.push(await sanitizePhoto(file));}
     const saved=await storeDeviceDraftPhotos(uid,id,photos,guard);
     if(guard())info.textContent=L(saved?'draftSaved':'featureUnavailable');
    }catch{if(active())info.textContent=L('featureUnavailable');}finally{if(active())keep.disabled=false;}
   });
   const load=button(L('draftPhotoRestore'),'outline-btn',async()=>{
    if(!active()||isBusy()||!devicePhotoEnabled()||conflict||photoInput.files.length)return;
    const id=photoDraft(),generation=photoGeneration;if(!id){info.textContent=L('draftPhotoMissing');return;}
    load.disabled=true;
    try{
     const photos=await readDeviceDraftPhotos(uid,id);
     if(!active()||conflict||generation!==photoGeneration||id!==photoDraft()||photoInput.files.length||!devicePhotoEnabled())return;
     if(!photos){info.textContent=L('draftPhotoMissing');return;}
     const transfer=new DataTransfer();photos.forEach((blob,index)=>transfer.items.add(new File([blob],`photo-${index+1}.jpg`,{type:'image/jpeg'})));
     restoringPhotos=true;try{photoInput.files=transfer.files;photoInput.dispatchEvent(new Event('change',{bubbles:true}));}finally{restoringPhotos=false;}
     info.textContent=L('draftSaved');
    }catch{if(active())info.textContent=L('featureUnavailable');}finally{if(active())load.disabled=false;}
   });
   const remove=button(L('draftPhotoDelete'),'outline-btn',async()=>{if(!active()||isBusy())return;photoGeneration++;
    try{await clearDeviceDraftPhotos(uid);if(active())info.textContent=L('draftDiscarded');}catch{if(active())info.textContent=L('featureUnavailable');}
   });
   tools.append(keep,load,remove);panes[5].pane.append(tools,info);
  }
  panes[7].pane.append(element('p','helper full-span',L('wizardContact')));
  panes[9].pane.append(element('p','helper full-span',L('wizardConfirm')));
  for(const input of form.querySelectorAll('[required]')){const label=input.closest('label')||form.querySelector('label[for="'+input.id+'"]');if(label)label.append(element('span','wizard-required',' *'));}
  const summary = element('div', 'listing-draft-preview full-span');
  panes[8].pane.append(summary);

  const status = element('p', 'helper');
  status.setAttribute('role', 'status');
  const warning = element('div', 'listing-draft-conflict');
  warning.append(element('p', '', L('draftConflict')));
  const keep = button(L('draftKeepDevice'), 'primary-btn', async () => {
    if (isBusy() || !pending) return;
    if(draftAlreadyPublished(remote,pending.draftId)){forgetPhotos(pending.draftId);pending=null;conflict=false;persist();clearPhotos();restore({});showStep(0);setStatus('wizardPublished');return;}
    pending = {
      base: draftVersion(remote),
      draftId: remote?.state === 'open' ? remote.draftId : crypto.randomUUID(),
      fields: pending.fields,
    };
    conflict = false;
    persist();
    await save();
  });
  const load = button(L('draftLoadCloud'), 'outline-btn', () => {
    if (isBusy()) return;
    if (remote?.state !== 'open' || remote.draftId !== pending?.draftId) clearPhotos();
    pending = null;
    conflict = false;
    restore(remote?.state === 'open' ? remote.fields : {});
    persist();
    setStatus(remote?.state === 'open' ? 'draftSynced' : '');
  });
  warning.append(keep, load);
  const retry = button(L('draftTryAgain'), 'outline-btn compact-btn', () => void save());
  retry.hidden = true;
  const discard = button(L('draftDiscard'), 'outline-btn compact-btn', () => void discardDraft());
  const tools = element('div', 'listing-draft-tools');
  tools.append(status, warning, retry, discard);
  shell.append(tools);

  const previous = button(L('draftPrevious'), 'outline-btn', () => showStep(step - 1));
  const next = button(L('draftNext'), 'primary-btn', advance);
  previous.dataset.wizardAction = 'previous';
  next.dataset.wizardAction = 'next';
  const actions = element('div', 'listing-wizard-actions');
  actions.append(previous, next, submit);
  shell.append(note, actions);
  submitRow.remove();
  form.append(shell);
  const restoreValidation = form.noValidate;
  form.noValidate = true;

  function persist() {
    if (!uid||!belongsToAccount()) return;
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ remote, pending, step:wizardResumeStep(step), previewFields:preview?previewFields:undefined }));
      localSaved = true;
    } catch {
      localSaved = false;
    }
  }

  function restore(fields) {
    if (!active()) return;
    for (const field of controls) field.value = defaults[field.name];
    for (const field of controls) {
      const value = fields[field.name];
      if (typeof value !== 'string') continue;
      if (field instanceof HTMLSelectElement && ![...field.options].some(option => option.value === value)) continue;
      field.value = value;
    }
    form.elements.namedItem('fuel')?.dispatchEvent(new Event('change'));
    onRestored(fields);
    if (step === 8) renderPreview();
  }

  function clearPhotos() {
    forgetPhotos();
    photoInput.value = '';
    photoInput.dispatchEvent(new Event('change'));
  }

  function setStatus(key) {
    if (!active()) return;
    status.textContent = key ? L(key === 'draftOffline' && !localSaved ? 'draftRetry' : key) : '';
    warning.hidden = !conflict;
    retry.hidden = key !== 'draftOffline' || !pending || conflict;
    discard.hidden = conflict || (preview?!Object.keys(previewFields).length:(!pending && remote?.state !== 'open'));
    for (const control of [keep, load, retry, discard, previous, next]) control.disabled = isBusy();
    for (const { pane } of panes) pane.inert = isBusy();
    progress.forEach((item,index)=>{item.querySelector('button').disabled=isBusy()||index>reached;});
  }

  function reconcile(incoming) {
    const changed = draftVersion(remote) !== draftVersion(incoming);
    const differentDraft = remote?.draftId !== incoming?.draftId || incoming?.state !== 'open';
    if(differentDraft&&remote?.draftId)forgetPhotos(remote.draftId);
    remote = incoming;
    if(pending&&draftAlreadyPublished(remote,pending.draftId)){
      forgetPhotos(pending.draftId);pending=null;conflict=false;clearPhotos();restore({});reached=0;showStep(0,false);setStatus('wizardPublished');persist();return;
    }
    if (pending) {
      conflict = pending.base !== draftVersion(remote);
      if (conflict && remote?.state === 'open' && remote.draftId === pending.draftId &&
            sameFields(pending.fields, remote.fields)) {
        pending = null;
        conflict = false;
      }
      if (conflict) setStatus(remote?.state === 'published' ? 'draftPublishedElsewhere' : '');
      else if (pending) schedule();
      else setStatus('draftSynced');
    } else if (changed) {
      if (active() && differentDraft && photoInput.files.length) {
        clearPhotos();
        showStep(0, false);
      }
      restore(remote?.state === 'open' ? remote.fields : {});
      if(differentDraft){reached=0;showStep(0,false);}
      setStatus(remote?.state === 'open' ? 'draftSynced' : remote?.state === 'published' ? 'draftPublishedElsewhere' : '');
    }
    persist();
  }

  function processDeferred(previousVersion) {
    if (deferredRemote === undefined || saving || isBusy()) return;
    const incoming = deferredRemote;
    deferredRemote = undefined;
    if (draftVersion(incoming) !== previousVersion || draftVersion(remote) === previousVersion) {
      reconcile(incoming);
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (!conflict && active() && !isBusy()) timer = setTimeout(() => void save(), 650);
  }

  function queueEdit() {
    if (!active() || isBusy()) return;
    const fields = draftFields(form);
    if(preview){previewFields=fields;persist();setStatus('draftSynced');return;}
    if(!reference)return;
    const previousFields = pending?.fields ?? remote?.fields;
    if (previousFields && sameFields(fields, previousFields)) return;
    pending = {
      base: pending?.base ?? draftVersion(remote),
      draftId: pending?.draftId ?? (remote?.state === 'open' ? remote.draftId : crypto.randomUUID()),
      fields,
    };
    persist();
    if (!conflict) setStatus('draftSaving');
    schedule();
  }

  function save() {
    clearTimeout(timer);
    if (saving) return saving;
    if (!reference || !pending || conflict || !belongsToAccount()) return Promise.resolve(!pending);
    const work = pending;
    setStatus('draftSaving');
    saving = modules.runTransaction(service.db, async transaction => {
      const current = (await transaction.get(reference)).data() ?? null;
      if (draftVersion(current) !== work.base) throw new DraftConflict(current);
      const revision = current?.state === 'open' && current.draftId === work.draftId ? current.revision + 1 : 1;
      const record = { draftId: work.draftId, revision, state: 'open', fields: work.fields };
      transaction.set(reference, { ...record, updatedAt: modules.serverTimestamp() });
      return record;
    }).then(record => {
      remote = record;
      if (pending === work) pending = null;
      else if (pending?.base === work.base) pending = { ...pending, base: draftVersion(record) };
      persist();
      setStatus(pending ? 'draftSaving' : 'draftSynced');
      return !pending;
    }).catch(error => {
      if (error.code === 'listing-draft-conflict') reconcile(error.remote);
      else setStatus('draftOffline');
      return false;
    }).finally(() => {
      saving = undefined;
      processDeferred(work.base);
      if (pending && pending !== work && !conflict) schedule();
    });
    return saving;
  }

  async function discardDraft() {
    if (isBusy() || conflict || !confirm(L('draftDiscardConfirm'))) return;
    if(preview){previewFields={};clearPhotos();restore({});reached=0;showStep(0);persist();setStatus('');return;}
    const discardedPhotoId=photoDraft();
    discarding = true;
    clearTimeout(timer);
    setStatus('draftSaving');
    let previousVersion;
    let failed = false;
    try {
      if (saving) await saving;
      if (!belongsToAccount() || conflict) return;
      previousVersion = draftVersion(remote);
      if (remote?.state === 'open') {
        remote = await modules.runTransaction(service.db, async transaction => {
          const current = (await transaction.get(reference)).data() ?? null;
          if (draftVersion(current) !== previousVersion) throw new DraftConflict(current);
          const marker = { draftId: current.draftId, revision: current.revision + 1, state: 'discarded' };
          transaction.set(reference, { ...marker, updatedAt: modules.serverTimestamp() });
          return marker;
        });
      }
      if(discardedPhotoId)forgetPhotos(discardedPhotoId);
      pending = null;
      persist();
      clearPhotos();
      restore({});
      reached=0;showStep(0);
    } catch (error) {
      if (error.code === 'listing-draft-conflict') reconcile(error.remote);
      else failed = true;
    } finally {
      discarding = false;
      processDeferred(previousVersion);
      setStatus((failed || pending) && !conflict ? 'draftOffline' : '');
    }
  }

  function renderPreview() {
    summary.replaceChildren();
    photoUrls.forEach(url=>URL.revokeObjectURL(url));
    photoUrls=[];
    const fields = draftFields(form);
    const gallery=element('div','draft-preview-gallery');
    for(const [index,file] of [...photoInput.files].slice(0,6).entries()){
      const url=URL.createObjectURL(file);photoUrls.push(url);
      const figure=element('figure');const image=element('img');image.alt=`${L('photoNumber')} ${index+1}`;image.src=url;figure.append(image);
      const detail=form.elements.namedItem(`photoNote${index}`)?.value.trim();
      figure.append(element('figcaption','',`${L('photoNumber')} ${index+1}${detail?' · '+detail:''}`));gallery.append(figure);
    }
    summary.append(gallery);
    const title = [fields.make, fields.model, fields.modelExtension].filter(Boolean).join(' ');
    summary.append(element('h4', '', title));
    if (fields.price) {
      const currency = new Intl.NumberFormat(state.locale === 'cnr' ? 'sr-Latn' : state.locale, {
        style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
      });
      summary.append(element('strong', '', currency.format(Number(fields.price))));
    }
    const specs=element('dl','draft-preview-specs');
    for(const [label,value] of [['firstReg',fields.year],['mileage',fields.mileage?`${fields.mileage} km`:''],['fuel',fields.fuel&&T(fields.fuel)],['transmission',fields.transmission&&T(fields.transmission)],['body',fields.body&&T(fields.body)],['power',fields.power?`${fields.power} ${T('powerUnit')}`:''],['location',[fields.city,fields.country].filter(Boolean).join(', ')]]){
      if(value){specs.append(element('dt','',T(label)),element('dd','',value));}
    }
    summary.append(specs);
    summary.append(element('p', '', fields.description));
  }

  function showStep(index, focus = true) {
    step = Math.max(0,Math.min(9,index));reached=Math.max(reached,step);persist();
    meter.value=step+1;counter.textContent=(step+1)+' / 10 · '+L(stepLabels[step]);
    panes.forEach(({ pane }, position) => { pane.hidden = position !== step; });
    progress.forEach((item, position) => {
      item.querySelector('button').disabled=position>reached||isBusy();
      if (position === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    previous.hidden = step === 0;
    next.hidden = step === 9;
    submit.hidden = step !== 9;
    note.textContent = '';
    if (step === 8) renderPreview();
    if (focus) panes[step].heading.focus();
  }

  function validateStep(index) {
    if (index === 5) {
      const files = [...photoInput.files];
      const maxSize = preview ? 800000 : 5 * 1024 * 1024;
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      const invalid = files.length > (preview ? 1 : 6) || files.some(file => file.size > maxSize || !allowed.includes(file.type));
      photoInput.setCustomValidity(invalid ? T('fileError') : '');
    }
    if (index === 3) {
      const description = form.elements.namedItem('description');
      const short = description.value.trim().length < description.minLength;
      description.setCustomValidity(short ? L('draftDescriptionTooShort') : '');
    }
    if(index===1){
      const make=form.elements.namedItem('make'),model=form.elements.namedItem('model'),extension=form.elements.namedItem('modelExtension');
      make.setCustomValidity(!validCarMake(resolveCarMake(make.value))?L('wizardRequired'):'');
      model.setCustomValidity(!model.value.trim()||[make.value,model.value,extension.value].map(v=>v.trim()).filter(Boolean).join(' ').length>110?L('wizardRequired'):'');
    }
    if(index===2){
      const health=form.elements.namedItem('batteryHealth');
      health?.setCustomValidity(listingBatteryFromForm(new FormData(form))===false?L('batteryInvalid'):'');
    }
    if(index===7){const city=form.elements.namedItem('city');city.setCustomValidity(!city.value.trim()?L('wizardRequired'):'');}
    const limits=index===2?{year:[1950,new Date().getFullYear()+1],mileage:[0,1500000],power:[1,2000],engineCapacity:[0,12000]}:index===6?{price:[1,999999999]}:{};
    for(const [name,[min,max]] of Object.entries(limits)){const control=form.elements.namedItem(name);if(control)control.setCustomValidity((name==='engineCapacity'&&!control.value)||wizardInteger(control.value,min,max)?'':L('wizardRequired'));}
    const invalid = inputSteps[index].find(input => input.willValidate && !input.checkValidity());
    if (!invalid) return true;
    if (step !== index) showStep(index);
    invalid.reportValidity();
    return false;
  }

  function advance() {
    if(step<9&&!isBusy()&&validateStep(step)&&(step!==7||Array.from({length:8},(_,i)=>i).every(validateStep))){queueEdit();showStep(step+1);}
  }

  function onSubmit(event) {
    if (step === 9 && !isBusy() && Array.from({length:8},(_,i)=>i).every(validateStep)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (step < 9 && !isBusy()) advance();
  }

  function onEdit(event) {
    if(event.target.setCustomValidity)event.target.setCustomValidity('');
    if(event.target.name?.startsWith('battery'))form.elements.namedItem('batteryHealth')?.setCustomValidity('');
    if (Object.hasOwn(fieldLimits, event.target.name)||event.target===photoInput||event.target.name?.startsWith('photo')){
      reached=Math.min(reached,step);progress.forEach((item,index)=>{item.querySelector('button').disabled=isBusy()||index>reached;});queueEdit();
    }
  }

  function onPhotoSelection(){if(!restoringPhotos)forgetPhotos();}

  function onOnline() {
    if (pending) schedule();
  }

  form.addEventListener('submit', onSubmit, true);
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);
  form.addEventListener('draft-photo-selection',onPhotoSelection);
  if (reference) window.addEventListener('online', onOnline);
  if(preview&&Object.keys(previewFields).length)restore(previewFields);
  else if(pending||remote?.state==='open')restore(pending?.fields??remote.fields);
  else step=0;
  for(let i=0;i<step;i++){if(!validateStep(i)){step=i;break;}}
  reached=step;showStep(step,false);
  setStatus(pending ? 'draftSaving' : remote?.state === 'open' ? 'draftSynced' : '');
  const unsubscribe = reference && modules.onSnapshot(reference, { includeMetadataChanges: true }, snapshot => {
    if (!active() || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
    const incoming = snapshot.data() ?? null;
    if (saving || isBusy()) deferredRemote = incoming;
    else reconcile(incoming);
  }, () => setStatus('draftOffline'));
  if (pending) schedule();

  return {
    completePreview(){completedPreview=true;previewFields={};step=0;persist();},
    async preparePublish() {
      if (!reference) return null;
      if (!belongsToAccount() || isBusy()) throw new Error(L('draftOffline'));
      if (conflict) throw new DraftConflict(remote);
      if (!pending && (remote?.state !== 'open' || !sameFields(remote.fields, draftFields(form)))) queueEdit();
      preparing = true;
      setStatus('draftSaving');
      if (saving) await saving;
      if (pending && !conflict) await save();
      if (conflict) throw new DraftConflict(remote);
      if (pending || !belongsToAccount() || remote?.state !== 'open') throw new Error(L('draftOffline'));
      preparing = false;
      publishing = true;
      publishingVersion = draftVersion(remote);
      return { draftId: remote.draftId, revision: remote.revision };
    },
    async markPublished(transaction, expected, listingId) {
      const current = (await transaction.get(reference)).data() ?? null;
      if (!belongsToAccount() || !current || current.state !== 'open' ||
          current.draftId !== expected.draftId || current.revision !== expected.revision) {
        throw new DraftConflict(current);
      }
      transaction.set(reference, {
        draftId: expected.draftId, revision: expected.revision + 1,
        state: 'published', listingId, updatedAt: modules.serverTimestamp(),
      });
    },
    acceptPublished(expected, listingId) {
      if (!expected) return;
      forgetPhotos(expected.draftId);
      const cached = readCache();
      if (cached.remote?.draftId && cached.remote.draftId !== expected.draftId) return;
      remote = { draftId: expected.draftId, revision: expected.revision + 1, state: 'published', listingId };
      pending = null;step=0;
      persist();
    },
    async commitStatus(expected, listingId) {
      if (!expected || !listingId || !belongsToAccount()) return 'unknown';
      try {
        const current = (await modules.getDocFromServer(reference)).data();
        if (current?.draftId === expected.draftId && current.state === 'published' && current.listingId === listingId) return 'published';
        if (current?.draftId === expected.draftId && current.state !== 'published') return 'open';
        const listing = (await modules.getDocFromServer(modules.doc(service.db, 'listings', listingId))).data();
        return listing?.uid === uid ? 'published' : 'unknown';
      } catch {
        return 'unknown';
      }
    },
    releasePublish(error) {
      preparing = false;
      publishing = false;
      if (error?.code === 'listing-draft-conflict') {
        pending ??= {
          base: draftVersion(remote), draftId: remote?.draftId ?? crypto.randomUUID(), fields: draftFields(form),
        };
        remote = error.remote;
        conflict = true;
        persist();
      }
      processDeferred(publishingVersion);
      publishingVersion = undefined;
      setStatus(conflict ? '' : pending ? 'draftOffline' : remote?.state === 'open' ? 'draftSynced' : '');
    },
    destroy() {
      clearTimeout(timer);
      unsubscribe?.();
      destroyed = true;
      photoUrls.forEach(url=>URL.revokeObjectURL(url));photoUrls=[];
      form.noValidate = restoreValidation;
      form.removeEventListener('submit', onSubmit, true);
      form.removeEventListener('input', onEdit);
      form.removeEventListener('change', onEdit);
      form.removeEventListener('draft-photo-selection',onPhotoSelection);
      window.removeEventListener('online', onOnline);
      if (preview&&!completedPreview)persist();
      if (pending && !isBusy()) void save();
    },
  };
}
