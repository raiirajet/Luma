import assert from 'node:assert/strict';
import {scanPixels,scanSimilar,scanMissing,scanHeader} from '../limba-scan.js';
const pixels=fn=>Uint8ClampedArray.from({length:64*64*4},(_,i)=>i%4===3?255:fn(Math.floor(i/4)%64,Math.floor(i/256),i%4));
const dark=scanPixels(pixels(()=>20),640,480);assert(dark.issues.includes('scanDark'));assert(dark.issues.includes('scanBlur'));
const bright=scanPixels(pixels(()=>250),640,480);assert(bright.issues.includes('scanBright'));assert(!scanSimilar(dark,bright));
const check=scanPixels(pixels((x,y)=>(Math.floor(x/4)+Math.floor(y/4))%2?220:40),800,600);
assert.deepEqual(check.issues,[]);assert(scanSimilar(check,check));assert(!scanSimilar(check,scanPixels(pixels((x,y)=>(Math.floor(x/4)+Math.floor(y/4))%2?40:220),800,600)));
assert(scanPixels(pixels(()=>120),320,240).issues.includes('scanResolution'));
assert.deepEqual(scanMissing(['scanFront','scanInterior']),['scanRear','scanLeft','scanRight']);
assert(!scanSimilar(dark,dark));assert(scanSimilar({...dark,digest:'same'},{...dark,digest:'same'}));
assert.throws(()=>scanPixels([],640,480));console.log('PASS Limba Scan deterministic quality and manual perspective coverage');

// Header-only synthetic fixtures: decoder must never receive oversized or mismatched input.
const png=new Uint8Array(33);png.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);const pv=new DataView(png.buffer);pv.setUint32(16,800);pv.setUint32(20,600);
assert.deepEqual(scanHeader(png,'image/png'),{width:800,height:600});
assert.throws(()=>scanHeader(png,'image/jpeg'));pv.setUint32(16,100000);assert.throws(()=>scanHeader(png,'image/png'));assert.throws(()=>scanHeader(png.slice(0,20),'image/png'));
const jpg=Uint8Array.from([255,216,255,192,0,11,8,2,88,3,32,1,1,17,0]);assert.deepEqual(scanHeader(jpg,'image/jpeg'),{width:800,height:600});assert.throws(()=>scanHeader(jpg.slice(0,10),'image/jpeg'));
const webp=new Uint8Array(30);webp.set([82,73,70,70,22,0,0,0,87,69,66,80,86,80,56,88,10,0,0,0]);webp.set([31,3,0,87,2,0],24);assert.deepEqual(scanHeader(webp,'image/webp'),{width:800,height:600});webp[26]=255;assert.throws(()=>scanHeader(webp,'image/webp'));

const asymmetric=(x,y)=>x<20?40:y<15?220:120;
const original=scanPixels(pixels(asymmetric),800,600);
assert(scanSimilar(original,scanPixels(pixels((x,y)=>asymmetric(y,63-x)),600,800)));
assert(scanSimilar(original,scanPixels(pixels((x,y)=>asymmetric(63-x,63-y)),800,600)));
assert(!scanSimilar(original,scanPixels(pixels((x,y)=>asymmetric(y,63-x)),800,600)));

assert(scanSimilar(original,scanPixels(pixels((x,y)=>asymmetric(x,y)+15),800,600)));
assert(!scanSimilar(original,scanPixels(pixels((x,y)=>asymmetric(x,y)+25),800,600)));
assert(!scanSimilar(original,scanPixels(pixels((x,y,ch)=>asymmetric(x,y)+(ch===0?15:0)),800,600)));
