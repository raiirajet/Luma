// Cheap integrity check for already server-rasterized evidence, not a decoder or document authentication.
function boundedJpeg(bytes){
 return Buffer.isBuffer(bytes)&&bytes.length>=5&&bytes.length<=400*1024&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
}
module.exports={boundedJpeg};
