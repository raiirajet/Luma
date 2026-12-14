// Optional, operator-defined packages. No billing or implicit entitlements.
async function activeDealerPackage(db, uid, now = Date.now()) {
  const assignment = (await db.collection('dealerPackageAssignments').doc(uid).get()).data();
  if (!assignment || typeof assignment.packageId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(assignment.packageId) || !Number.isSafeInteger(assignment.expiresAt) || assignment.expiresAt <= now) return null;
  const catalog = (await db.collection('dealerPackageCatalog').doc(assignment.packageId).get()).data();
  if (!catalog || catalog.active !== true || typeof catalog.name !== 'string' || !catalog.name.trim()) return null;
  return {id:assignment.packageId,name:catalog.name,expiresAt:assignment.expiresAt,customStatisticsWindow:true};
}
module.exports={activeDealerPackage};
