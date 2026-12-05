import 'dotenv/config'
import express from 'express'
import http from 'node:http'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import {Server} from 'socket.io'
import {nanoid} from 'nanoid'
import rateLimit from 'express-rate-limit'
import {readStore,writeStore} from './store.js'

const app=express(), server=http.createServer(app)
const PORT=Number(process.env.PORT||4000)
const JWT_SECRET=process.env.JWT_SECRET
if(!JWT_SECRET || JWT_SECRET.length<24){console.error('Set JWT_SECRET to a random string of at least 24 characters.');process.exit(1)}
const allowed=(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(',').map(x=>x.trim())
app.use(cors({origin(origin,cb){if(!origin||allowed.includes(origin))return cb(null,true);cb(new Error('Origin not allowed'))},credentials:true}))
app.use(express.json({limit:'32kb'}))
app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false}))
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'Pulse Chat API'}))
const sign=user=>jwt.sign({id:user.id,mobile:user.mobile},JWT_SECRET,{expiresIn:'7d'})
function auth(req,res,next){
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'')
  try{req.user=jwt.verify(token,JWT_SECRET);next()}catch{return res.status(401).json({error:'Please sign in again.'})}
}
const safeUser=u=>({id:u.id,name:u.name,mobile:u.mobile,color:u.color})
app.post('/api/auth/register',(req,res)=>{
  const name=String(req.body.name||'').trim(),mobile=String(req.body.mobile||'').replace(/\D/g,'')
  if(name.length<2||name.length>60)return res.status(400).json({error:'Name must be between 2 and 60 characters.'})
  if(!/^[6-9]\d{9}$/.test(mobile))return res.status(400).json({error:'Enter a valid 10-digit Indian mobile number.'})
  const db=readStore();if(db.users.some(u=>u.mobile===mobile))return res.status(409).json({error:'An account with this mobile number already exists. Please sign in.'})
  const user={id:nanoid(),name,mobile,color:['#d9e9a8','#f0d98b','#b9d9c0','#d9c1e8','#b9d7e8'][db.users.length%5],createdAt:new Date().toISOString()}
  db.users.push(user);writeStore(db);res.status(201).json({token:sign(user),user:safeUser(user)})
})
app.post('/api/auth/login',(req,res)=>{
  const name=String(req.body.name||'').trim().toLocaleLowerCase(),mobile=String(req.body.mobile||'').replace(/\D/g,'')
  if(name.length<2||! /^[6-9]\d{9}$/.test(mobile))return res.status(400).json({error:'Enter your name and a valid 10-digit mobile number.'})
  const user=readStore().users.find(u=>u.mobile===mobile&&String(u.name||'').trim().toLocaleLowerCase()===name)
  if(!user)return res.status(401).json({error:'No matching account found. Check your details or create an account.'})
  res.json({token:sign(user),user:safeUser(user)})
})
app.get('/api/bootstrap',auth,(req,res)=>{
  const db=readStore(),online=[...new Set([...presence.values()])]
  res.json({channels:db.channels,users:db.users.map(safeUser),online})
})
function validRoom(roomId,userId,db){
  if(typeof roomId!=='string'||roomId.length>180)return false
  if(roomId.startsWith('channel:'))return db.channels.some(c=>c.id===roomId.slice(8))
  if(roomId.startsWith('dm:'))return roomId.slice(3).split(':').includes(userId)
  return false
}
app.get('/api/messages',auth,(req,res)=>{
  const db=readStore(),roomId=String(req.query.roomId||'')
  if(!validRoom(roomId,req.user.id,db))return res.status(403).json({error:'You cannot access this conversation.'})
  res.json({messages:db.messages.filter(m=>m.roomId===roomId).slice(-200)})
})
const io=new Server(server,{cors:{origin:allowed,methods:['GET','POST']},maxHttpBufferSize:1e5})
const presence=new Map(), socketsByUser=new Map()
io.use((socket,next)=>{
  try{socket.user=jwt.verify(socket.handshake.auth?.token||'',JWT_SECRET);next()}catch{next(new Error('Unauthorized'))}
})
function broadcastPresence(){io.emit('presence:update',[...new Set([...presence.values()])])}
io.on('connection',socket=>{
  const userId=socket.user.id,db=readStore(),user=db.users.find(u=>u.id===userId)
  if(!user){socket.disconnect(true);return}
  presence.set(socket.id,userId);socketsByUser.set(userId,(socketsByUser.get(userId)||0)+1);broadcastPresence()
  socket.on('room:join',({roomId}={})=>{
    const current=readStore();if(validRoom(roomId,userId,current))socket.join(roomId)
  })
  socket.on('message:send',({roomId,content}={})=>{
    const text=String(content||'').trim(),current=readStore()
    if(!validRoom(roomId,userId,current)||!text||text.length>4000)return
    const msg={id:nanoid(),roomId,userId,userName:user.name,color:user.color,content:text,createdAt:new Date().toISOString()}
    current.messages.push(msg);if(current.messages.length>10000)current.messages=current.messages.slice(-10000)
    writeStore(current);io.to(roomId).emit('message:new',msg)
  })
  socket.on('typing:set',({roomId,isTyping}={})=>{
    const current=readStore();if(!validRoom(roomId,userId,current))return
    socket.to(roomId).emit('typing:update',{roomId,userId,userName:user.name,isTyping:Boolean(isTyping)})
  })
  socket.on('disconnect',()=>{
    presence.delete(socket.id)
    const count=(socketsByUser.get(userId)||1)-1
    if(count<=0)socketsByUser.delete(userId);else socketsByUser.set(userId,count)
    broadcastPresence()
  })
})
server.listen(PORT,'0.0.0.0',()=>console.log(`Pulse Chat API listening on ${PORT}`))
