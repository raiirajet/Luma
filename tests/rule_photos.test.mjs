import assert from 'node:assert/strict';
import {rulePhotoPath} from '../limba-rule-photos.js';
const base='https://firebasestorage.googleapis.com/v0/b/test/o/listings%2Falice%2Fcar%2Fclean-0.jpg?alt=media';
assert.equal(rulePhotoPath(base,'test'),'listings/alice/car/clean-0.jpg');
for(const url of [base+'&token=secret',base.replace('/test/','/other/'),base.replace('https:','http:'),base.replace('clean-0','..%2Fclean-0'),base+'#fragment',base.replace('firebasestorage.googleapis.com','evil.test')])assert.equal(rulePhotoPath(url,'test'),null);
console.log('PASS rule-controlled photo URL validation');
