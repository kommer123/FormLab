'use strict';
const {valid}=require('./review');
const uploadLimit=12*1024*1024;
function imageType(value){
 const b=Buffer.from(value.buffer,value.byteOffset,value.byteLength);
 if(b.length<33)return null;
 const ascii=(i,n)=>b.toString('latin1',i,i+n);
 if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&b.readUInt32BE(8)===13&&
    ascii(12,4)==='IHDR'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0&&ascii(b.length-8,4)==='IEND')return 'image/png';
 if(b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217)return 'image/jpeg';
 if(ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'&&b.readUInt32LE(4)===b.length-8&&
    ['VP8 ','VP8L','VP8X'].includes(ascii(12,4)))return 'image/webp';
 return null;
}
async function upload(req){
 const type=req.headers['content-type']?.split(';')[0].trim().toLowerCase();
 valid(['image/png','image/jpeg','image/webp'].includes(type),'请选择 PNG、JPEG 或 WebP 图片',415);
 valid(Number(req.headers['content-length']||0)<=uploadLimit,'请上传不大于 12 MiB 的图片',413);
 const chunks=[];let size=0;
 for await(const chunk of req){
  size+=chunk.length;
  valid(size<=uploadLimit,'请上传不大于 12 MiB 的图片',413);
  chunks.push(chunk);
 }
 const data=Buffer.concat(chunks);
 valid(imageType(data)===type,'文件内容与图片类型不匹配',415);
 return data;
}
module.exports={upload,imageType};
