import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here=path.dirname(fileURLToPath(import.meta.url))
const dataDir=process.env.DATA_DIR || path.resolve(here,'../data')
const file=path.join(dataDir,'store.json')
const initial={users:[],messages:[],channels:[
  {id:'general',name:'general',description:'A shared space for the whole team',createdAt:new Date().toISOString()},
  {id:'design',name:'design',description:'Ideas, inspiration and creative work',createdAt:new Date().toISOString()},
  {id:'development',name:'development',description:'Build notes, questions and launches',createdAt:new Date().toISOString()}
]}
fs.mkdirSync(dataDir,{recursive:true})
if(!fs.existsSync(file)) fs.writeFileSync(file,JSON.stringify(initial,null,2))
export function readStore(){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return structuredClone(initial)}}
export function writeStore(data){const temp=`${file}.tmp`;fs.writeFileSync(temp,JSON.stringify(data,null,2));fs.renameSync(temp,file)}

