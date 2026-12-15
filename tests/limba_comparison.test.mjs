import assert from 'node:assert/strict';
import {comparisonIds,comparisonNumber,comparisonDiffers,comparisonAnnualCost,comparisonConsumptionCost,borderlessEstimate} from '../limba-lux-ui.js';
assert.deepEqual(comparisonIds(['a','b','a','c','d','e','demo-x']),['a','b','c','d']);
assert.deepEqual(comparisonIds([null,'','a/b','demo-x','a']),['a']);
assert.equal(comparisonNumber(null),null);
assert.equal(comparisonNumber('0'),null);
assert.equal(comparisonNumber(0),0);
assert.equal(comparisonNumber(NaN),null);
assert.equal(comparisonDiffers([null,10,10]),false);
assert.equal(comparisonDiffers([null,10,20]),true);
assert.equal(comparisonAnnualCost(100,200),300);
assert.equal(comparisonAnnualCost(NaN,200),null);
assert.equal(comparisonAnnualCost(-1,200),null);
assert.equal(borderlessEstimate(10000,1000,10,20,100).total,14620);
console.log('PASS comparison selection, missing values, difference filter and explicit cost scenarios');

assert.equal(comparisonConsumptionCost(8,15000,2,600),3000);
assert.equal(comparisonConsumptionCost(null,15000,2,600),null);
assert.equal(comparisonConsumptionCost(8,-1,2,600),null);
