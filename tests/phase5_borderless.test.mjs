import assert from 'node:assert/strict';
import {borderlessEstimate} from '../limba-lux-ui.js';
assert.deepEqual(borderlessEstimate(10000,1000,10,20,300),{customs:1100,tax:2420,total:14820});
assert.deepEqual(borderlessEstimate(10000,0,0,0,0),{customs:0,tax:0,total:10000});
for(const values of [[0,0,0,0,0],[10000,-1,0,0,0],[10000,0,101,0,0],[10000,0,0,NaN,0],[10000,0,0,0,Infinity],[10000,0,0,0,1e9]])assert.equal(borderlessEstimate(...values),null);
console.log('PASS Borderless formula, EUR bounds and invalid inputs');
