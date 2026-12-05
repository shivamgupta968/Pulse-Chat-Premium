import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { io } from 'socket.io-client'
import {
  Activity, ArrowUpRight, Bell, Check, CheckCheck, ChevronDown,
  CircleHelp, Hash, LogOut, MessageCircle, MoreHorizontal, Paperclip,
  Plus, Search, Send, Settings2, ShieldCheck, Smile, Sparkles, Users,
  Wifi, X, Zap
} from 'lucide-react'
import './styles.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const SOCKET = import.meta.env.VITE_SOCKET_URL || API
const initials = (name='U') => name.split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase()
const time = value => new Date(value).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})
const dayLabel = value => {
  const d = new Date(value), today = new Date()
  return d.toDateString() === today.toDateString() ? 'Today' : d.toLocaleDateString([], {weekday:'long',month:'short',day:'numeric'})
}

function App() {
  const [token,setToken] = useState(localStorage.getItem('pulse_token') || '')
  const [me,setMe] = useState(JSON.parse(localStorage.getItem('pulse_user') || 'null'))
  const [authMode,setAuthMode] = useState('login')
  const [authForm,setAuthForm] = useState({name:'',mobile:''})
  const [authError,setAuthError] = useState('')
  const [channels,setChannels] = useState([])
  const [people,setPeople] = useState([])
  const [messages,setMessages] = useState([])
  const [active,setActive] = useState({type:'channel',id:'general',name:'general'})
  const [online,setOnline] = useState([])
  const [typing,setTyping] = useState([])
  const [draft,setDraft] = useState('')
  const [query,setQuery] = useState('')
  const [mobileNav,setMobileNav] = useState(false)
  const [loading,setLoading] = useState(false)
  const [socket,setSocket] = useState(null)
  const bottomRef = useRef(null)
  const typingTimer = useRef(null)

  const authHeaders = useMemo(()=>({Authorization:`Bearer ${token}`}),[token])
  const roomId = active.type === 'channel' ? `channel:${active.id}` : `dm:${[me?.id,active.id].sort().join(':')}`

  async function request(path, options={}) {
    const response = await fetch(`${API}${path}`, {
      ...options, headers:{'Content-Type':'application/json', ...(options.headers||{}), ...(token?authHeaders:{})}
    })
    const data = await response.json().catch(()=>({}))
    if (!response.ok) throw new Error(data.error || 'Something went wrong')
    return data
  }

  async function authenticate(e) {
    e.preventDefault(); setAuthError(''); setLoading(true)
    try {
      const data = await request(`/api/auth/${authMode}`, {method:'POST',body:JSON.stringify(authForm)})
      localStorage.setItem('pulse_token',data.token); localStorage.setItem('pulse_user',JSON.stringify(data.user))
      setToken(data.token); setMe(data.user)
    } catch(err) { setAuthError(err.message) } finally { setLoading(false) }
  }

  useEffect(()=>{
    if(!token || !me) return
    let alive=true
    request('/api/bootstrap').then(data=>{
      if(!alive) return
      setChannels(data.channels); setPeople(data.users.filter(u=>u.id!==me.id))
      setOnline(data.online || [])
      if(data.channels.length && !data.channels.some(c=>c.id===active.id)) setActive({type:'channel',id:data.channels[0].id,name:data.channels[0].name})
    }).catch(()=>logout())
    return ()=>{alive=false}
  },[token])

  useEffect(()=>{
    if(!token || !me) return
    const s=io(SOCKET,{auth:{token},transports:['websocket','polling']})
    setSocket(s)
    s.on('connect_error',()=>{})
    s.on('presence:update',setOnline)
    s.on('message:new',msg=>{
      if(msg.roomId===roomId) setMessages(prev=>prev.some(m=>m.id===msg.id)?prev:[...prev,msg])
    })
    s.on('typing:update',payload=>{
      if(payload.roomId!==roomId) return
      setTyping(prev=>{
        const rest=prev.filter(p=>p.userId!==payload.userId)
        return payload.isTyping && payload.userId!==me.id ? [...rest,payload] : rest
      })
    })
    return ()=>{s.disconnect();setSocket(null)}
  },[token,me,roomId])

  useEffect(()=>{
    if(!socket || !roomId) return
    socket.emit('room:join',{roomId})
    request(`/api/messages?roomId=${encodeURIComponent(roomId)}`).then(data=>setMessages(data.messages||[])).catch(()=>setMessages([]))
    setTyping([])
  },[socket,roomId])

  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'})},[messages,typing])

  function logout(){
    socket?.disconnect(); localStorage.removeItem('pulse_token');localStorage.removeItem('pulse_user')
    setToken('');setMe(null);setSocket(null);setMessages([])
  }
  function chooseChannel(channel){
    setActive({type:'channel',id:channel.id,name:channel.name});setMobileNav(false)
  }
  function choosePerson(person){
    setActive({type:'dm',id:person.id,name:person.name,avatar:person.avatar});setMobileNav(false)
  }
  function sendMessage(e){
    e.preventDefault()
    const content=draft.trim()
    if(!content || !socket) return
    socket.emit('message:send',{roomId,content})
    setDraft('')
    socket.emit('typing:set',{roomId,isTyping:false})
  }
  function updateDraft(value){
    setDraft(value)
    if(!socket) return
    socket.emit('typing:set',{roomId,isTyping:Boolean(value.trim())})
    clearTimeout(typingTimer.current)
    typingTimer.current=setTimeout(()=>socket.emit('typing:set',{roomId,isTyping:false}),1300)
  }

  const filteredPeople=people.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())||String(p.mobile||'').includes(query))
  const grouped=messages.reduce((acc,m)=>{
    const key=dayLabel(m.createdAt);(acc[key] ||= []).push(m);return acc
  },{})

  if(!token || !me) return <div className="auth-shell">
    <div className="auth-visual"><div className="auth-orbit orbit-one"/><div className="auth-orbit orbit-two"/>
      <div className="auth-brand"><span className="brand-mark"><Zap size={20} fill="currentColor"/></span> pulse<span className="brand-dot">.</span></div>
      <div className="auth-copy"><span className="eyebrow"><span className="live-dot"/> REAL-TIME, REIMAGINED</span>
        <h1>Good conversations<br/>move <em>everything.</em></h1>
        <p>A calmer space for your team to think out loud, share ideas and make things happen — together.</p>
      </div>
      <div className="auth-foot"><span>✳ &nbsp;Built for momentum</span><span>01 / 03</span></div>
    </div>
    <div className="auth-panel"><div className="auth-panel-top"><span>YOUR WORKSPACE</span><span className="secure"><ShieldCheck size={14}/> Secure access</span></div>
      <form className="auth-form" onSubmit={authenticate}>
        <div className="form-kicker">WELCOME {authMode==='login'?'BACK':'ABOARD'}</div>
        <h2>{authMode==='login'?'Sign in to Pulse':'Create your account'}</h2>
        <p className="muted">{authMode==='login'?'Pick up right where the conversation left off.':'Your team’s next great idea starts here.'}</p>
        <label>Full name<input required minLength="2" maxLength="60" autoComplete="name" placeholder="e.g. Alex Morgan" value={authForm.name} onChange={e=>setAuthForm({...authForm,name:e.target.value})}/></label>
        <label>Mobile number<input required type="tel" inputMode="numeric" autoComplete="tel-national" maxLength="10" minLength="10" pattern="[6-9][0-9]{9}" placeholder="10-digit mobile number" value={authForm.mobile} onChange={e=>setAuthForm({...authForm,mobile:e.target.value.replace(/\D/g,'').slice(0,10)})}/></label>
        <p className="muted" style={{fontSize:12,marginTop:-8}}>No email, password, OTP or SMS verification.</p>
        {authError&&<div className="error-box">{authError}</div>}
        <button className="primary-btn auth-submit" disabled={loading}>{loading?'Please wait…':authMode==='login'?'Sign in':'Create account'} <ArrowUpRight size={17}/></button>
        <div className="switch-auth">{authMode==='login'?"New to Pulse?":"Already have an account?"} <button type="button" onClick={()=>{setAuthMode(authMode==='login'?'register':'login');setAuthError('')}}>{authMode==='login'?'Create an account':'Sign in'}</button></div>
      </form>
      <div className="auth-panel-bottom">© 2026 Pulse Chat <span>Privacy · Terms</span></div>
    </div>
  </div>

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'sidebar-open':''}`}>
      <div className="side-brand"><span className="brand-mark"><Zap size={18} fill="currentColor"/></span><span>pulse<span className="brand-dot">.</span></span><button className="mobile-close icon-btn" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">S</div><div><strong>Studio Workspace</strong><small>Free plan</small></div><ChevronDown size={16}/></div>
      <div className="side-search"><Search size={16}/><input placeholder="Search people..." value={query} onChange={e=>setQuery(e.target.value)}/><kbd>⌘ K</kbd></div>
      <div className="side-scroll">
        <div className="side-section-head"><span>WORKSPACE</span><button className="tiny-icon" title="Workspace options"><MoreHorizontal size={17}/></button></div>
        <button className="nav-link active"><Activity size={17}/> Overview</button>
        <div className="side-section-head channels-head"><span>CHANNELS <b>{channels.length}</b></span><button className="tiny-icon" title="Add channel"><Plus size={16}/></button></div>
        {channels.map(c=><button key={c.id} onClick={()=>chooseChannel(c)} className={`nav-link ${active.type==='channel'&&active.id===c.id?'selected':''}`}><Hash size={16}/><span>{c.name}</span>{c.unread>0&&<i>{c.unread}</i>}</button>)}
        <div className="side-section-head people-head"><span>DIRECT MESSAGES</span><button className="tiny-icon"><Plus size={16}/></button></div>
        {filteredPeople.map(p=><button key={p.id} onClick={()=>choosePerson(p)} className={`person-link ${active.type==='dm'&&active.id===p.id?'selected':''}`}><span className="avatar small" style={{'--avatar':p.color||'#b8d66b'}}>{initials(p.name)}<i className={online.includes(p.id)?'online':''}/></span><span>{p.name}</span><span className="person-status">{online.includes(p.id)?'':' '}</span></button>)}
        {!filteredPeople.length&&<div className="empty-side">No teammates found</div>}
      </div>
      <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><strong>Make room for more</strong><p>Bring every conversation into focus.</p><button onClick={()=>{}}>Explore workspace <ArrowUpRight size={14}/></button></div>
        <div className="profile-row"><div className="avatar profile-avatar">{initials(me.name)}</div><div className="profile-info"><strong>{me.name}</strong><small>Personal workspace</small></div><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17}/></button></div>
      </div>
    </aside>
    <main className="main-panel">
      <header className="topbar"><div className="breadcrumb"><button className="mobile-menu icon-btn" onClick={()=>setMobileNav(true)}><MoreHorizontal size={20}/></button><span>Workspace</span><span className="crumb-slash">/</span><strong>{active.type==='channel'?'# ':''}{active.name}</strong></div><div className="top-actions"><div className="online-summary"><span className="live-dot"/>{online.length} online</div><button className="icon-btn"><Bell size={18}/></button><button className="help-btn"><CircleHelp size={16}/> Help</button></div></header>
      <section className="chat-heading"><div className="heading-icon">{active.type==='channel'?<Hash size={23}/>:<span className="avatar">{initials(active.name)}</span>}</div><div className="heading-copy"><div className="heading-title"><h1>{active.name}</h1><span className="private-tag">{active.type==='channel'?'PUBLIC CHANNEL':'DIRECT MESSAGE'}</span></div><p>{active.type==='channel'?'A shared space for ideas, updates and everything in between.':`A private conversation with ${active.name}.`}</p></div><div className="heading-tools"><div className="member-stack">{[me,...people.slice(0,2)].map((p,i)=><span key={p.id||i} className="avatar stack-avatar" style={{'--avatar':p.color||'#b8d66b'}}>{initials(p.name)}</span>)}</div><button className="tool-btn"><Users size={16}/> <span>{active.type==='channel'?'Members':'Details'}</span></button><button className="icon-btn"><MoreHorizontal size={19}/></button></div></section>
      <div className="chat-body">
        {Object.entries(grouped).length===0?<div className="welcome-state"><div className="welcome-symbol"><MessageCircle size={27}/><span>✳</span></div><div className="welcome-kicker">THE CONVERSATION STARTS HERE</div><h2>Make the first move.</h2><p>Say hello, share an update or drop an idea.<br/>Great things start with a message.</p><div className="suggestions"><button onClick={()=>setDraft('Hey everyone! 👋')}>👋 &nbsp;Say hello</button><button onClick={()=>setDraft('What is everyone working on today?')}>✳ &nbsp;Check in</button><button onClick={()=>setDraft('I have an idea to share…')}>💡 &nbsp;Share an idea</button></div></div>:<div className="message-stream">
          {Object.entries(grouped).map(([day,items])=><div key={day}><div className="day-divider"><span>{day}</span></div>{items.map((m,i)=><article className={`message ${m.userId===me.id?'mine':''}`} key={m.id}><div className="avatar message-avatar" style={{'--avatar':m.color||'#b8d66b'}}>{initials(m.userName||'U')}</div><div className="message-content"><div className="message-meta"><strong>{m.userName||'Member'}</strong><time>{time(m.createdAt)}</time>{m.userId===me.id&&<span className="sent-check"><CheckCheck size={13}/></span>}</div><div className="message-bubble">{m.content}</div></div></article>)}</div>)}
          {typing.length>0&&<div className="typing-row"><span className="typing-dots"><i/><i/><i/></span><span>{typing.map(t=>t.userName).join(', ')} {typing.length===1?'is':'are'} typing</span></div>}
          <div ref={bottomRef}/></div>}
      </div>
      <div className="composer-wrap"><form className="composer" onSubmit={sendMessage}><button type="button" className="composer-icon" title="Attach file"><Paperclip size={18}/></button><input value={draft} onChange={e=>updateDraft(e.target.value)} placeholder={`Message ${active.type==='channel'?'#'+active.name:active.name}…`} aria-label="Message input"/><div className="composer-actions"><button type="button" className="composer-icon" title="Emoji"><Smile size={18}/></button><span className="composer-divider"/><button className="send-btn" disabled={!draft.trim()} aria-label="Send message"><Send size={17}/></button></div></form><div className="composer-hint"><span><strong>Enter</strong> to send</span><span>Be kind. Build together. <span className="hint-star">✳</span></span></div></div>
    </main>
    <aside className="details-panel"><div className="details-top"><span>WORKSPACE PULSE</span><button className="icon-btn"><Settings2 size={17}/></button></div><div className="pulse-card"><div className="pulse-card-top"><span className="pulse-orb"><Activity size={17}/></span><span className="live-pill"><i/> LIVE</span></div><div className="pulse-number">{online.length.toString().padStart(2,'0')}<small> / {people.length+1}</small></div><strong>People online</strong><p>Your team is here and ready to connect.</p><div className="pulse-bar"><i style={{width:`${Math.min(100,Math.round(online.length/(people.length+1)*100))}%`}}/></div></div>
      <div className="detail-section"><div className="detail-title">QUICK GUIDE <span>✳</span></div><div className="guide-item"><span className="guide-icon lime"><Hash size={16}/></span><div><strong>Channels</strong><p>Keep team topics in one shared place.</p></div></div><div className="guide-item"><span className="guide-icon yellow"><MessageCircle size={16}/></span><div><strong>Direct messages</strong><p>Take one-to-one conversations private.</p></div></div><div className="guide-item"><span className="guide-icon green"><Wifi size={16}/></span><div><strong>Live presence</strong><p>See who's around in real time.</p></div></div></div>
      <div className="detail-bottom"><div className="tip-card"><Sparkles size={16}/><div><strong>A little reminder</strong><p>Good communication isn't about more messages. It's about better moments.</p></div></div><div className="version-line">PULSE CHAT <span>VERSION 1.0.0</span></div></div>
    </aside>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
