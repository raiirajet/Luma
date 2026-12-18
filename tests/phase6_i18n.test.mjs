import assert from 'node:assert/strict';
import fs from 'node:fs';
import {releaseText, RELEASE_TRANSLATIONS, PHASE6_TRANSLATIONS, RELEASE199, RELEASE200, RELEASE201, RELEASE202} from '../release-i18n.js';
const native = JSON.parse(fs.readFileSync(new URL('../android/app/src/main/assets/release-i18n.json',import.meta.url)));
const keys='chatOlder chatUnread chatRead chatSent dealerDaily dealerRate dealerNoOwnReview showroomNext performanceClaimNote borderTransport borderCustoms borderTax borderRegistration borderCalculate borderTotal borderDisclaimer borderInvalid privacyTitle privacyExport privacyRequest privacyStatus privacyWeb priceDrop'.split(' ');
assert.equal(Object.keys(native).length,14);
for(const locale of Object.keys(RELEASE_TRANSLATIONS)) for(const key of keys){
 assert.ok(native[locale][key]?.trim(),`${locale}:${key}`);
 assert.equal(releaseText(locale,key),native[locale][key],`${locale}:${key}`);
 assert.equal(PHASE6_TRANSLATIONS[locale][key],native[locale][key],`${locale}:${key} missing explicit translation`);
}
console.log(`PASS ${keys.length} translated labels x 14 locales with native/web parity`);

for(const locale of Object.keys(native)) for(const key of Object.keys(RELEASE199.en)){assert.ok(RELEASE199[locale][key]);assert.equal(releaseText(locale,key),native[locale][key]);}
console.log("PASS 6 new labels x 14 locales");

for(const locale of Object.keys(native)) for(const key of Object.keys(RELEASE200.en)){assert.ok(RELEASE200[locale][key]);assert.equal(releaseText(locale,key),native[locale][key]);}
console.log("PASS 3 new labels x 14 locales");

for(const locale of Object.keys(native)) for(const key of Object.keys(RELEASE201.en)){assert.ok(RELEASE201[locale][key]);assert.equal(releaseText(locale,key),native[locale][key]);}
console.log("PASS 11 new admin labels x 14 locales");

for(const locale of Object.keys(native)) for(const key of Object.keys(RELEASE202.en)){assert.ok(RELEASE202[locale][key]);assert.equal(releaseText(locale,key),native[locale][key]);}
console.log("PASS 27 new admin and package labels x 14 locales");

for(const locale of Object.keys(native)) for(const key of ['homeWelcome','homePersonalize','homeRecent','homeNew','homeMatches','homeAvailable','homeEnable','homeRadar']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native)){assert.ok(native[locale].cardNewListing?.trim());assert.equal(releaseText(locale,'cardNewListing'),native[locale].cardNewListing);}

for(const locale of Object.keys(native)) for(const key of ['detailOverview','detailConditionHistory','detailSeller','detailSelectVehicle']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native)) for(const key of ['profileDashboard','prefAccount','prefDesign','prefLanguage','prefCountries','prefCurrency','prefNotifications','prefPrivacy','prefSecurity','prefDealers','prefAdministration','prefHelp','prefApp','prefChangelog','profileLoaded','profileGuest','profileDetails','profileDevVersion']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of [...Array.from({length:10},(_,i)=>'wizardStep'+(i+1)),'wizardRequired','wizardContact','wizardConfirm','wizardPublished']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ['photoCover','photoMoveUp','photoMoveDown','photoRotate','photoCrop','photoLowResolution','photoProcessingFailed','photoDrop']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS photo labels x 14 locales');

for(const locale of Object.keys(native)){assert.ok(native[locale].clearSearchHistory?.trim());assert.equal(releaseText(locale,'clearSearchHistory'),native[locale].clearSearchHistory);}

for(const locale of Object.keys(native))for(const key of ["equipmentText","consumptionL100km","electricConsumptionKwh100km","batteryCapacityKwh","electricRangeKm"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ['filterGroupVehicle','filterGroupPrice','filterGroupEngine','filterGroupEfficiency','filterInvalid','filterLocalOnly']){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native)) for(const key of ['radarIntro','radarPriceOn','radarPriceOff','radarPriceEnabled','radarPriceDisabled']) { assert.ok(native[locale][key]?.trim(),locale+':'+key); assert.equal(releaseText(locale,key),native[locale][key]); }
console.log('PASS 5 Radar labels x 14 locales with native/web parity');

for(const locale of Object.keys(native))for(const key of ["radarIntro","radarFrequency","radarImmediate","radarHourly","radarDaily","radarFrequencySaved","pushPriceDrops","pushPriceBody"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS 8 Radar delivery labels x 14 locales');

for(const locale of Object.keys(native))for(const key of ["priceAlertVehicle","priceTarget","pricePercent","priceAvailableAgain","priceSaveAlert","priceAlertSaved","priceSaveFirst","priceMasterConsent","priceTrend"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS 9 price alert labels x 14 locales');

for(const locale of Object.keys(native))for(const key of ["radarPause","radarResume","radarPaused","radarResumed"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["valueCheck","valueDisclaimer","valueSignIn","valueInsufficient","valueBelow","valueTypical","valueAbove","valueRange","valueMedian","valueSample","valueRegional","valueNational","valueQuality","valueModerate","valueLimited","valueUpdated","valueDates","valueCapped","valueMethod"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS Limba Value labels in 14 locales');

for(const locale of Object.keys(native))for(const key of ["comparePick","compareLimit","compareDifferences","compareSave","compareLoad","compareDeleteSaved","compareLocal","compareSaved","compareWarranty","compareMaintenance","compareEnergyCost","compareOtherCost","compareScenario","compareNoDifferences","compareEmptySaved"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS comparison labels in all 14 locales');

for(const locale of Object.keys(native))for(const key of ["compareAnnualDistance","compareFuelRate","compareElectricRate","compareAge"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["aiTitle","aiPrompt","aiSearch","aiFacts","aiEquipment","aiDraft","aiInspection","aiDecision","aiReview","aiApply","aiPartial","aiNoResults","aiSource","aiDraftReview","aiConsent","aiCheckService","aiCheckDrive","aiCheckEngine","aiCheckCosts","aiBounded","aiChooseListing","aiLanguage","aiSample"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["aiTranslate","aiImprove","aiTextConsent","aiTextReview"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["aiQuestion","aiNoFact"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["driveSettings","driveConsent","driveFavorites","driveSearches","driveSwipes","driveReset","driveResetDone","driveUndo","driveSeen","driveReasonFavorite","driveReasonSearch","driveReasonSwipe","driveReasonNeutral","driveSample","driveSimilarReason","driveNoPaid","driveHistory"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["aiEngineCompare","aiPickCompare","aiGlossary","aiGlossarySource","aiGlossaryPower","aiGlossaryBattery","aiGlossaryConsumption","aiGlossaryAWD"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native)) for(const key of ["radarEdit","radarEditPrompt","radarEdited","radarDigestIntro","radarDigestHourly","radarDigestDaily","radarDigestBatch","radarEditName"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS 8 Radar edit and digest labels x 14 locales');

for(const locale of Object.keys(native)) for(const key of ["draftPhotoDeviceInfo","draftPhotoKeep","draftPhotoRestore","draftPhotoDelete","draftPhotoMissing"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS local photo draft labels x 14 locales');

for(const locale of Object.keys(native)){
 assert.ok(native[locale].privacyLocalPhotoExport?.trim(),locale);
 assert.equal(releaseText(locale,'privacyLocalPhotoExport'),native[locale].privacyLocalPhotoExport,locale);
}
console.log('PASS local draft photo export text x 14 locales');

for(const locale of Object.keys(native))for(const key of ['eeaReferenceTitle','eeaReferenceNote']){
 assert.ok(native[locale][key]?.trim(),locale+':'+key);
 assert.equal(releaseText(locale,key),native[locale][key]);
}
console.log('PASS EEA reference labels x 14 locales');

for(const locale of Object.keys(native))for(const key of ["photoCropLeft","photoCropTop","photoCropRight","photoCropBottom"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}
console.log('PASS free crop margin labels x 14 locales');

for(const locale of Object.keys(native))for(const key of ["trustEmail","trustPhone","trustIdentity","trustCompany","trustDealer","trustOwnership","trustDocuments","trustNotChecked","trustPending","trustReview","trustConfirmed","trustRejected","trustExpired","trustRevoked","trustDisclaimer"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["trustManage","trustSubmit","trustWithdraw","trustConsent","trustQueue","trustReason","trustRevoke","trustView","trustAttest","trustNext"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["passIdentification","passRepair","passInvoice","passInspection","passService","passAccident","passModification","passFiled","passSeller","passPrivateNote","passPrivate","passPublic","passRecipient","passShare","passUnshare","passRemove","passAdd","passDate","passMileage","passNotes","passVin","passEvidence","passShareConsent","passEvidenceConsent"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["scanResolution","scanDark","scanBright","scanBlur","scanUnreadable","scanDuplicate","scanNoHints","scanDisclaimer","scanManual","scanMissing","scanComplete","scanFront","scanRear","scanLeft","scanRight","scanInterior","scanAcknowledge"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["riskNotice","riskLowPrice","riskPriceChange","riskDuplicateListing","riskSamePhoto","riskPayment","riskLink","riskSpam"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["riskSameBytes","riskUploadBurst"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["appealTitle","appealSubmit","appealNone","appealPending","appealRejected","appealLifted","appealReject"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["sellerReviewTitle","sellerReviewCommunication","sellerReviewScore","sellerReviewText","sellerReviewSubmit","sellerReviewReply","sellerReviewPending","sellerReviewPublished","sellerReviewHidden","sellerReviewReports","sellerReviewPublish","sellerReviewHide"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["riskListingBurst","riskCrossAccountDuplicate","riskListedDomain"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for(const locale of Object.keys(native))for(const key of ["documentReviewTitle","documentReviewed","documentReviewNote","documentReviewConsent"]){assert.ok(native[locale][key]?.trim());assert.equal(releaseText(locale,key),native[locale][key]);}

for (const [locale,labels] of Object.entries(native)) {
 assert.ok(labels.chatSearchLoaded?.trim(),locale);
 assert.equal(releaseText(locale,'chatSearchLoaded'),labels.chatSearchLoaded,locale);
}
console.log('PASS chat search labels in 14 languages on Android and web');

import {chatSearchTerm} from '../limba-market-ui.js';
assert.equal(chatSearchTerm('  İLAN  ', 'tr'), 'ilan');
assert.equal(chatSearchTerm('Café', 'fr'), chatSearchTerm('CAFE\u0301', 'fr'));
assert.equal(chatSearchTerm('ПОРУКА', 'sr-Cyrl'), 'порука');
assert.equal(chatSearchTerm(null, 'de'), '');
assert.equal(chatSearchTerm('.*', 'de'), '.*');
