import {icon} from './icons.js';
import {askAdminReason} from './limba-admin-dialog.js';
export function createDealerAccountUI({ el, state, h, L, T, modal, toast, openAuth,
  carCard, openListing, countryLabel, COUNTRIES, number, callSecureMarketplace, onProfileChange }) {
  let application;
  let canReview = false;
  let stopApplication;
  let reviewingUid = null;
  let loadingVerification = false;
  const dealerViews = new Set();

  function applicationRef(user) {
    const { db, modules } = state.fb;
    return modules.doc(db, 'dealerApplications', user.uid);
  }

  async function saveApplication(user, name) {
    const { modules } = state.fb;
    const reference = applicationRef(user);
    if (user.emailVerified) await user.getIdToken(true);
    const existing = await modules.getDocFromServer(reference);
    const data = {
      companyName: name.trim(),
      email: user.email,
      status: user.emailVerified ? 'pending' : 'verificationRequired',
      reviewerUid: '',
      updatedAt: modules.serverTimestamp(),
    };
    if (existing.exists()) {
      await modules.updateDoc(reference, data);
    } else {
      await modules.setDoc(reference, { ...data, createdAt: modules.serverTimestamp() });
    }
  }

  async function submitVerified(user) {
    if (!user?.emailVerified || user.uid !== state.user?.uid ||
        application?.status !== 'verificationRequired' || loadingVerification) return;
    loadingVerification = true;
    try {
      await user.getIdToken(true);
      const { modules } = state.fb;
      await modules.updateDoc(applicationRef(user), {
        email: user.email,
        status: 'pending',
        updatedAt: modules.serverTimestamp(),
      });
    } catch (error) {
      console.warn('dealer application verification', error.code);
    } finally {
      loadingVerification = false;
    }
  }

  function connectAccount(user) {
    stopApplication?.();
    stopApplication = undefined;
    application = undefined;
    canReview = false;
    if (reviewingUid !== (user?.uid ?? null)) dealerViews.clear();
    reviewingUid = user?.uid ?? null;
    if (!state.fb || !user || user.isPreview) return;
    const { modules } = state.fb;
    stopApplication = modules.onSnapshot(applicationRef(user), snapshot => {
      if (state.user?.uid !== user.uid || snapshot.metadata.hasPendingWrites) return;
      application = snapshot.data() ?? null;
      renderAccount();onProfileChange?.();
      void submitVerified(user);
    }, () => {
      if (state.user?.uid !== user.uid) return;
      application=undefined;onProfileChange?.();
      const panel = el('dealerAccountPanel');
      if (panel) panel.textContent = L('dealerLoadError');
    });
  }

  async function refreshReviewer() {
    const user = state.user;
    if (!user || user.isPreview) return;
    const uid = user.uid;
    try {
      const token = await user.getIdTokenResult(true);
      if (reviewingUid !== uid || state.user?.uid !== uid) return;
      canReview = user.emailVerified && token.claims.limbaAdmin === true;
      renderAccount();
    } catch {
      // Firestore still enforces the reviewer claim for reads and decisions.
    }
  }

  const statusKeys = {
    verificationRequired: 'dealerVerificationRequired',
    pending: 'dealerPending',
    approved: 'dealerApproved',
    rejected: 'dealerRejected',
    revoked: 'dealerRevoked',
  };

  function renderAccount() {
    const panel = el('dealerAccountPanel');
    if (!panel || !state.user || state.user.isPreview) return;
    const status = application?.status;
    const label = application === undefined ? L('loading') : status ? L(statusKeys[status]) : T('privateSeller');
    const apply = application === null || status === 'rejected';
    panel.innerHTML = `<p role="status"><strong>${h(L('accountType'))}</strong> · ${h(label)}</p>
      <div class="detail-actions">
      ${apply ? `<button type="button" id="dealerApply" class="outline-btn">${icon('dealer')}${h(L('dealerApply'))}</button>` : ''}
      ${status === 'approved' ? `<button type="button" id="dealerEditProfile" class="outline-btn">${icon('edit')}${h(L('dealerEditProfile'))}</button>
        <button type="button" id="dealerShowStatistics" class="outline-btn">${icon('performance')}${h(L('dealerStatistics'))}</button>` : ''}
      ${canReview ? `<button type="button" id="dealerReview" class="primary-btn">${icon('admin')}${h(L('dealerReview'))}</button>` : ''}
      </div>`;
    el('dealerApply')?.addEventListener('click', openApplication);
    el('dealerReview')?.addEventListener('click', showReview);
    el('dealerEditProfile')?.addEventListener('click', editProfile);
    el('dealerShowStatistics')?.addEventListener('click', showStatistics);
  }

  function profileRef(uid) {
    const { db, modules } = state.fb;
    return modules.doc(db, 'dealerProfiles', uid);
  }

  function validWebsite(value) {
    try {
      const url = new URL(value);
      return /^https:\/\/[A-Za-z0-9]+([.-][A-Za-z0-9]+)+(:[0-9]{1,5})?([/?#][^\s<>]*)?$/.test(url.href) && !url.username && !url.password && url.href.length <= 300 ? url.href : '';
    } catch {
      return '';
    }
  }

  const mediaSlots=['logo','photo1','photo2'];
  const mediaLabel=slot=>slot==='logo'?L('dealerLogo'):`${L('dealerPhoto')} ${slot.slice(-1)}`;
  function mediaImage(data,slot){const value=data?.[slot];return typeof value==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,214000}$/.test(value)?`<img class="photo-order-thumb" width="160" height="120" alt="${h(mediaLabel(slot))}" src="${h(value)}">`:'';}
  async function mountMediaEditor(uid,anchor){
    if(!anchor||!state.dealerMediaEnabled||state.user?.uid!==uid)return;
    const {db,modules:m}=state.fb;
    try{
      const data=(await m.getDocFromServer(m.doc(db,'dealerMedia',uid))).data()||{};
      if(!anchor.isConnected||state.user?.uid!==uid)return;
      anchor.innerHTML=mediaSlots.map(slot=>`<fieldset><legend>${h(mediaLabel(slot))}</legend>${mediaImage(data,slot)}<label>${h(mediaLabel(slot))}<input type="file" accept="image/jpeg,image/png,image/webp" data-media-file="${slot}"></label><button type="button" class="outline-btn" data-media-save="${slot}">${icon('check')}${h(L('saveChanges'))}</button><button type="button" class="outline-btn" data-media-remove="${slot}">${icon('delete')}${h(L('removeCompanyPhoto'))}</button></fieldset>`).join('')+'<p role="status"></p>';
      anchor.onclick=async event=>{const b=event.target.closest('[data-media-save],[data-media-remove]');if(!b||state.user?.uid!==uid)return;const slot=b.dataset.mediaSave||b.dataset.mediaRemove,remove=!!b.dataset.mediaRemove,file=anchor.querySelector(`[data-media-file="${slot}"]`).files[0],note=anchor.querySelector('[role=status]');if(!remove&&(!file||file.size>=5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))){note.textContent=T('fileError');return;}anchor.querySelectorAll('button').forEach(x=>x.disabled=true);try{let payload={slot,remove};if(!remove){const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});payload={...payload,mimeType:file.type,base64};}if(!anchor.isConnected||state.user?.uid!==uid)return;await callSecureMarketplace('setDealerMedia',payload);await mountMediaEditor(uid,anchor);}catch{note.textContent=L('dealerProfileSaveError');}finally{anchor.querySelectorAll('button').forEach(x=>x.disabled=false);}};
    }catch{if(anchor.isConnected)anchor.textContent=L('dealerProfileUnavailable');}
  }
  async function editProfile() {
    const uid = state.user?.uid;
    const companyName = application?.companyName;
    if (!uid || application?.status !== 'approved' || !state.fb) return;
    modal(`<h2 id="modalTitle" data-glyph="dealer">${h(L('dealerEditProfile'))}</h2><p id="dealerProfileLoading" role="status">${h(L('loading'))}</p>`);
    const anchor = el('dealerProfileLoading');
    const { modules } = state.fb;
    try {
      const snapshot = await modules.getDocFromServer(profileRef(uid));
      if (!anchor.isConnected || state.user?.uid !== uid) return;
      const profile = snapshot.data() || {};
      const countries = COUNTRIES.map(([code]) => `<option value="${h(code)}" ${code === profile.country ? 'selected' : ''}>${h(countryLabel(code))}</option>`).join('');
      modal(`<h2 id="modalTitle" data-glyph="dealer">${h(L('dealerEditProfile'))}</h2>
        <form class="form-stack" id="dealerProfileForm">
         <p><strong>${h(companyName)}</strong> · ${h(L('dealerApprovedPublic'))}</p>
         <label>${h(T('country'))}<select name="country" required>${countries}</select></label>
         <label>${h(T('location'))}<input name="city" maxlength="90" required autocomplete="address-level2" value="${h(profile.city)}"></label>
         <label>${h(L('dealerWebsite'))}<input type="url" name="website" maxlength="300" placeholder="https://" value="${h(profile.website)}"></label>
         <label class="checkbox-label"><input type="checkbox" name="published" ${profile.published ? 'checked' : ''}> ${h(L('dealerPublishProfile'))}</label>
         <button type="submit" class="primary-btn">${icon('check')}${h(L('saveChanges'))}</button>
         <button type="button" class="outline-btn" id="dealerSettingsBack">${h(L('accountNav'))}</button>
         <p class="helper" role="status"></p>
        </form><div id="dealerMediaEditor"></div>`);
      if(snapshot.exists())void mountMediaEditor(uid,el('dealerMediaEditor'));
      const form = el('dealerProfileForm');
      const status = form.querySelector('[role=status]');
      el('dealerSettingsBack').addEventListener('click', openAuth);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (state.user?.uid !== uid) return;
        const rawWebsite = form.elements.website.value.trim();
        const website = rawWebsite ? validWebsite(rawWebsite) : '';
        if (rawWebsite && !website) { status.textContent = L('dealerWebsiteInvalid'); return; }
        const city = form.elements.city.value.trim();
        if (!city) { status.textContent = L('dealerCityRequired'); return; }
        const submit = form.querySelector('[type=submit]');
        submit.disabled = true;
        status.textContent = L('loading');
        try {
          await modules.setDoc(profileRef(uid), {
            companyName, country: form.elements.country.value, city, website,
            published: form.elements.published.checked, updatedAt: modules.serverTimestamp(),
          });
          status.textContent = L('dealerProfileSaved');
          void mountMediaEditor(uid,el('dealerMediaEditor'));
        } catch {
          status.textContent = L('dealerProfileSaveError');
        } finally {
          submit.disabled = false;
        }
      });
    } catch {
      if (anchor.isConnected) anchor.textContent = L('dealerProfileUnavailable');
    }
  }

  async function showStatistics() {
    const uid = state.user?.uid;
    if (!uid || application?.status !== 'approved') return;
    modal(`<h2 id="modalTitle" data-glyph="performance">${h(L('dealerStatistics'))}</h2>
      <p class="muted-copy">${h(L('dealerStatisticsNote'))}</p>
      <label for="dealerPeriod">${h(L('dealerStatisticsWindow'))}</label>
      <select id="dealerPeriod" class="settings-language-select"><option value="7">7 ${h(L('days'))}</option><option value="30" selected>30 ${h(L('days'))}</option></select>
      <p id="dealerPackageSummary"></p><div id="dealerStatisticsResult" role="status"></div>`);
    const windowSelect = el('dealerPeriod');
    const result = el('dealerStatisticsResult');
    let generation = 0;
    async function load() {
      const request = ++generation;
      result.textContent = L('loading');
      try {
        const data = await callSecureMarketplace('getDealerStatistics', { days: Number(windowSelect.value), includeDaily: true });
        if (!result.isConnected || request !== generation || state.user?.uid !== uid) return;
        result.innerHTML = `<dl class="dealer-stats"><div><dt>${h(L('dealerListingViews'))}</dt><dd>${h(number(data.views))}</dd></div>
          <div><dt>${h(L('dealerInquiries'))}</dt><dd>${h(number(data.inquiries))}</dd></div></dl>${Array.isArray(data.daily) ? `<details><summary>${h(L('dealerDaily'))}</summary><table class="dealer-daily"><thead><tr><th scope="col">UTC</th><th scope="col">${h(L('dealerListingViews'))}</th><th scope="col">${h(L('dealerInquiries'))}</th></tr></thead><tbody>${data.daily.map(day=>`<tr><th scope="row">${h(day.date)}</th><td>${h(number(day.views))}</td><td>${h(number(day.inquiries))}</td></tr>`).join('')}</tbody></table></details>` : ''}`;
      } catch {
        if (request === generation && result.isConnected) result.textContent = L('featureUnavailable');
      }
    }
    windowSelect.addEventListener('change', load);
    void load();
    try {
      const current=await callSecureMarketplace('getDealerPackage',{});
      if(!windowSelect.isConnected||state.user?.uid!==uid)return;
      const plan=current?.package;
      if(plan?.customStatisticsWindow===true&&Number.isSafeInteger(plan.expiresAt)&&plan.expiresAt>Date.now()){
        el('dealerPackageSummary').textContent=`${L('dealerPackages')}: ${plan.name} · ${new Date(plan.expiresAt).toLocaleDateString()}`;
        for(let days=1;days<=30;days++)if(days!==7&&days!==30){const option=document.createElement('option');option.value=String(days);option.textContent=`${days} ${L('days')}`;windowSelect.append(option);}
      }
    }catch{/* Older backend: standard 7/30-day statistics stay available. */}
  }

  async function openPublic(uid, fromAd = null) {
    if (!state.fb || !uid || uid.length > 128 || uid.includes('/')) return;
    modal(`<h2 id="modalTitle" data-glyph="dealer">${h(L('dealerProfile'))}</h2><p id="dealerPublicLoading" role="status">${h(L('loading'))}</p>`);
    const anchor = el('dealerPublicLoading'), viewer = state.user?.uid;
    const { db, modules: m } = state.fb;
    let profile;
    try {
      profile = (await m.getDocFromServer(profileRef(uid))).data();
    } catch {
      // The authorization check also hides unpublished profiles from visitors.
    }
    if (!anchor.isConnected || state.user?.uid !== viewer) return;
    if (!profile?.published || (viewer === uid && application?.status !== 'approved')) { anchor.textContent = L('dealerProfileUnavailable'); return; }
    const website = validWebsite(profile.website);
    modal(`${fromAd ? `<button type="button" class="detail-back outline-btn" id="dealerBackToListing">${icon('arrow_left')}${h(L('backToAd'))}</button>` : ''}
      <h2 id="modalTitle" data-glyph="dealer">${h(profile.companyName)}</h2>
      <p class="dealer-badge">${h(L('dealerApprovedPublic'))}</p><p>${h(profile.city)}, ${h(countryLabel(profile.country))}</p>
      <div class="detail-actions">
       ${website ? `<a class="outline-btn" href="${h(website)}" target="_blank" rel="noopener noreferrer">${h(L('dealerWebsite'))}</a>` : ''}
       <button type="button" class="outline-btn" id="dealerShare">${icon('share')}${h(T('shareCar'))}</button>
      </div>
      <div id="dealerPublicMedia" class="detail-actions"></div><h3>${h(L('dealerStock'))}</h3><div id="dealerStockGrid" class="car-grid dealer-stock-grid"></div>
      <p id="dealerStockStatus" role="status"></p><button type="button" id="dealerStockMore" class="outline-btn hidden">${h(L('loadMore'))}</button>`);
    const mediaAnchor=el('dealerPublicMedia');
    if(state.dealerMediaEnabled)void m.getDocFromServer(m.doc(db,'dealerMedia',uid)).then(s=>{if(mediaAnchor?.isConnected&&state.user?.uid===viewer)mediaAnchor.innerHTML=mediaSlots.map(slot=>mediaImage(s.data(),slot)).join('');}).catch(()=>{});
    el('dealerBackToListing')?.addEventListener('click', () => openListing(fromAd, { fromHistory: true }));
    el('dealerShare').addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}#dealer=${encodeURIComponent(uid)}`;
      try {
        await navigator.clipboard.writeText(url);
        toast(T('linkCopied'));
      } catch { toast(url); }
    });
    const grid = el('dealerStockGrid'), status = el('dealerStockStatus'), more = el('dealerStockMore');
    const pageSize = 12;
    let cursor;
    async function load() {
      more.disabled = true;
      more.textContent = L('loadMore');
      status.textContent = L('loading');
      try {
        const query = m.query(m.collection(db, 'listings'), m.where('uid', '==', uid), m.where('status', '==', 'active'),
          m.where('sellerType', '==', 'dealer'), m.orderBy(m.documentId()), ...(cursor ? [m.startAfter(cursor)] : []), m.limit(pageSize));
        const rows = await m.getDocsFromServer(query);
        if (!grid.isConnected || state.user?.uid !== viewer) return;
        if (!rows.empty) cursor = rows.docs.at(-1);
        grid.insertAdjacentHTML('beforeend', rows.docs.filter(row => row.data().category === 'vehicles').map(row => carCard({ ...row.data(), id: row.id, createdAt: row.data().createdAt?.toMillis?.() || 0 })).join(''));
        status.textContent = grid.children.length ? '' : L('dealerStockEmpty');
        more.classList.toggle('hidden', rows.size < pageSize);
      } catch {
        status.textContent = L('featureUnavailable');
        more.textContent = L('retry');
        more.classList.remove('hidden');
      } finally {
        more.disabled = false;
      }
    }
    more.addEventListener('click', load);
    await load();
  }

  function attachListing(listing, panel) {
    const uid = state.user?.uid;
    const viewKey = `${new Date().toISOString().slice(0, 10)}:${uid}:${listing.id}`;
    if (uid && state.user.emailVerified && !state.user.isPreview && listing.uid !== uid && !dealerViews.has(viewKey)) {
      if (dealerViews.size >= 1000) dealerViews.clear();
      dealerViews.add(viewKey);
      void callSecureMarketplace('recordDealerListingView', { listingId: listing.id }).catch(() => dealerViews.delete(viewKey));
    }
    if (!state.fb || !listing.uid || !panel) return;
    const {db,modules:m}=state.fb;
    const current=()=>panel.isConnected&&state.user?.uid===uid;
    void m.getDocFromServer(profileRef(listing.uid)).then(snapshot => {
      const profile = snapshot.data();
      if (!current() || !profile?.published || (listing.uid===uid&&application?.status!=='approved')) return;
      panel.innerHTML = `<div class="detail-dealer-card"><div id="detailDealerLogo"></div><div><strong>${h(profile.companyName)}</strong><p class="dealer-badge">${h(L('dealerApprovedPublic'))}</p><p>${h([profile.city,profile.country?countryLabel(profile.country):''].filter(Boolean).join(', '))}</p></div><button class="outline-btn" type="button">${icon('mycar')}${h(L('dealerStock'))}</button></div>`;
      panel.querySelector('button').addEventListener('click', () => void openPublic(listing.uid, listing.id));
      const logo=panel.querySelector('#detailDealerLogo');
      if(state.dealerMediaEnabled)void m.getDocFromServer(m.doc(db,'dealerMedia',listing.uid)).then(s=>{
        if(current()&&logo?.isConnected){logo.innerHTML=mediaImage(s.data(),'logo');const img=logo.querySelector('img');if(img){img.className='detail-dealer-logo';img.removeAttribute('width');img.removeAttribute('height');}}
      }).catch(()=>{});
    }).catch(() => {});
  }

  function openApplication() {
    const user = state.user;
    if (!user || user.isPreview) return;
    modal(`<h2 id="modalTitle" data-glyph="dealer">${h(L('dealerApply'))}</h2>
      <form id="dealerForm" class="form-stack">
        <label>${h(L('dealerCompany'))}<input id="dealerCompany" required minlength="2" maxlength="120"
          autocomplete="organization" value="${h(application?.companyName ?? '')}"></label>
        <button class="primary-btn" type="submit">${icon('connect')}${h(L('dealerSend'))}</button>
        <p class="helper" role="status"></p>
      </form>`);
    const form = el('dealerForm');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const name = el('dealerCompany').value.trim();
      if (name.length < 2) {
        form.querySelector('[role=status]').textContent = L('dealerCompany');
        return;
      }
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await saveApplication(user, name);
        if (form.isConnected) openAuth();
      } catch {
        form.querySelector('[role=status]').textContent = L('dealerSaveError');
      } finally {
        button.disabled = false;
      }
    });
  }

  function showReview() {
    if (!canReview) return;
    modal(`<h2 id="modalTitle" data-glyph="admin">${h(L('dealerReview'))}</h2><div id="dealerQueue" class="form-stack" aria-live="polite"></div>`);
    const panel = el('dealerQueue');
    const uid = state.user.uid;
    const { db, modules } = state.fb;
    async function loadQueue() {
      panel.textContent = L('loading');
      try {
        const rows = await modules.getDocs(modules.query(modules.collection(db, 'dealerApplications'),
          modules.where('status', '==', 'pending'), modules.limit(50)));
        if (!panel.isConnected || state.user?.uid !== uid) return;
        if (!rows.size) {
          panel.textContent = L('dealerQueueEmpty');
          return;
        }
        panel.replaceChildren(...rows.docs.map(row => {
          const { companyName, email } = row.data();
          const section = document.createElement('section');
          section.className = 'dealer-queue-item';
          section.innerHTML = `<strong>${h(companyName)}</strong><p>${h(email)}</p><div class="detail-actions">
            <button type="button" class="primary-btn" data-dealer-decision="approved">${icon('check')}${h(L('dealerApprove'))}</button>
            <button type="button" class="outline-btn" data-dealer-decision="rejected">${icon('undo')}${h(L('dealerReject'))}</button></div>`;
          if (row.id === uid) { section.querySelector('.detail-actions').textContent = L('dealerNoOwnReview'); return section; }
          section.querySelectorAll('button').forEach(button => button.addEventListener('click', async () => {
            section.querySelectorAll('button').forEach(action => action.disabled = true);
            try {
              const reason=(await askAdminReason(L('adminDecisionReason')))?.trim();
              if (!reason || state.user?.uid!==uid || !panel.isConnected) { section.querySelectorAll('button').forEach(action => action.disabled=false); return; }
              await callSecureMarketplace('reviewDealer',{uid:row.id,decision:button.dataset.dealerDecision,reason});
              if (panel.isConnected) await loadQueue();
            } catch {
              toast(L('dealerSaveError'));
              if (panel.isConnected) await loadQueue();
            }
          }));
          return section;
        }));
      } catch {
        panel.textContent = L('dealerLoadError');
      }
    }
    void loadQueue();
  }

  return {
    connectAccount, renderAccount, refreshReviewer, saveApplication, submitVerified,
    openPublic, attachListing,
    approved: () => application?.status === 'approved',
    profileStatus: () => application === undefined ? 'loading' : application?.status ? (statusKeys[application.status] || 'dealerLoadError') : 'privateSeller',
  };
}
