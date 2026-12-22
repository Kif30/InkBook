import { mkdir, writeFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0) }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const name = Buffer.from(type)
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, checksum])
}
function png(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const scale = size / 64
  const px = (x,y,color) => { x=Math.floor(x); y=Math.floor(y); if(x<0||y<0||x>=size||y>=size)return; const i=(y*size+x)*4; rgba[i]=color[0];rgba[i+1]=color[1];rgba[i+2]=color[2];rgba[i+3]=color[3] }
  const rect = (x1,y1,x2,y2,color,radius=0) => {
    x1*=scale;y1*=scale;x2*=scale;y2*=scale;radius*=scale
    for(let y=Math.floor(y1);y<Math.ceil(y2);y++)for(let x=Math.floor(x1);x<Math.ceil(x2);x++){
      const cx=Math.max(x1+radius,Math.min(x2-radius,x+.5)),cy=Math.max(y1+radius,Math.min(y2-radius,y+.5))
      if((x+.5-cx)**2+(y+.5-cy)**2<=radius*radius)px(x,y,color)
    }
  }
  const green=[97,122,105,255], ivory=[247,245,238,255], sage=[130,151,128,255]
  rect(0,0,64,64,green,15)
  rect(17,17,48,54,ivory,3)
  rect(15,12,49,21,ivory,3)
  rect(24,9,40,15,ivory,2)
  for(const y of [27,33,39,45])rect(22,y,43,y+1.2,sage,.5)
  const rows = Buffer.concat(Array.from({length:size},(_,y)=>Buffer.concat([Buffer.from([0]),rgba.subarray(y*size*4,(y+1)*size*4)])))
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}
await mkdir('assets/icons',{recursive:true})
const sizes=[64,256], images=sizes.map(png)
await writeFile('assets/icons/inkbook.ico',Buffer.concat([(()=>{const h=Buffer.alloc(6);h.writeUInt16LE(1,2);h.writeUInt16LE(images.length,4);return h})(),...images.flatMap((image,i)=>{const e=Buffer.alloc(16);e[0]=sizes[i]===256?0:sizes[i];e[1]=e[0];e[2]=0;e[3]=0;e.writeUInt16LE(1,4);e.writeUInt16LE(32,6);e.writeUInt32LE(image.length,8);e.writeUInt32LE(6+16*images.length+images.slice(0,i).reduce((sum,v)=>sum+v.length,0),12);return[e]}),...images]))
