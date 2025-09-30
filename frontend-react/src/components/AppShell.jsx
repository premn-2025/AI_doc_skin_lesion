import { Link, useLocation } from 'react-router-dom'
import { ToastProvider } from './Toast.jsx'
import { useEffect, useState } from 'react'
import { api } from '../services/api.js'

export default function AppShell({ children }){
  const loc = useLocation()
  const role = (localStorage.getItem('role') || '').toUpperCase()
  const loggedIn = !!role
  const onLogout = (e)=>{ e.preventDefault(); localStorage.clear(); location.href='/login' }

  // Disable dark mode globally: ensure class is removed
  useEffect(()=>{ document.documentElement.classList.remove('dark'); try{ localStorage.removeItem('theme') }catch{} }, [])

  const name = (localStorage.getItem('username')||'')
  const initials = name.split(' ').map(s=>s[0]).join('').slice(0,2).toUpperCase() || 'U'

  return (
    <ToastProvider>
    <div className="min-h-screen bg-backgroundSoft dark:bg-slate-900 text-textLuxury dark:text-slate-100 flex flex-col">
      <header className="bg-backgroundSecondary/90 dark:bg-slate-800/80 backdrop-blur supports-[backdrop-filter]:bg-backgroundSecondary/80 border-b border-borderElegant dark:border-slate-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to={role==='ADMIN'?'/admin':'/dashboard'} className="flex items-center gap-3 text-inherit no-underline">
            <div className="h-8 w-8 rounded-md bg-gradient-to-tr from-primaryBlue to-accentPurple2 ring-2 ring-accentGold/40" />
            <div className="text-xl font-semibold">AI Skin Doctor</div>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {loggedIn ? (
              role==='ADMIN' ? (
                <>
                  <Nav to="/admin" label="Admin" active={loc.pathname==='/admin'} />
                  <Nav to="/admin/transactions" label="Transactions" active={loc.pathname==='/admin/transactions'} />
                </>
              ) : (
                <>
                  {role==='DOCTOR' && <Nav to="/doctor" label="Doctor" active={loc.pathname.startsWith('/doctor')} />}
                  <Nav to="/lesions" label="Lesion Classification" active={loc.pathname==='/lesions'} />
                  <Nav to="/chat" label="AI Chat" active={loc.pathname==='/chat'} />
                  <Nav to="/appointments" label="Appointments" active={loc.pathname==='/appointments'} />
                  <Nav to="/transactions" label="Transactions" active={loc.pathname==='/transactions'} />
                  <Nav to="/messages" label="Messages" active={loc.pathname==='/messages'} />
                </>
              )
            ) : (
              <>
                <Nav to="/login" label="Login" active={loc.pathname==='/login'} />
                <Nav to="/register" label="Register" active={loc.pathname==='/register'} />
              </>
            )}
          </nav>
          <div className="flex items-center gap-2">
            {loggedIn ? (
              <>
                <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center text-sm font-semibold text-textLuxury dark:text-white">{initials}</div>
                <a href="#" onClick={onLogout} className="btn-primary">Logout</a>
              </>
            ) : null}
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full">
        {children}
      </main>
      <footer className="border-t border-borderElegant dark:border-slate-700 bg-backgroundSecondary dark:bg-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8 text-sm text-textLuxuryMuted dark:text-slate-300">
          <div>
            <div className="text-lg font-semibold text-textLuxury dark:text-white mb-2">AI Skin Doctor</div>
            <p>Your private dermatology + AI concierge.</p>
            <div className="mt-4">© {new Date().getFullYear()} AI Skin Doctor</div>
          </div>
          <div>
            <div className="font-semibold text-textLuxury dark:text-white mb-2">Quick Links</div>
            <div className="grid grid-cols-2 gap-2">
              {role==='ADMIN' ? (
                <>
                  <Link to="/admin" className="text-primaryBlue">Admin</Link>
                  <Link to="/transactions" className="text-primaryBlue">Transactions</Link>
                </>
              ) : (
                <>
                  <Link to="/dashboard" className="text-primaryBlue">Dashboard</Link>
                  <Link to="/lesions" className="text-primaryBlue">Lesion Classification</Link>
                  <Link to="/chat" className="text-primaryBlue">AI Chat</Link>
                  <Link to="/appointments" className="text-primaryBlue">Appointments</Link>
                  <Link to="/transactions" className="text-primaryBlue">Transactions</Link>
                  <Link to="/messages" className="text-primaryBlue">Messages</Link>
                  <Link to="/contact" className="text-primaryBlue">Contact</Link>
                </>
              )}
            </div>
          </div>
          <div>
            <div className="font-semibold text-textLuxury dark:text-white mb-2">Newsletter</div>
            <NewsletterForm />
            <div className="mt-4">
              <div>support@example.com</div>
              <div>+91-00000 00000</div>
            </div>
          </div>
        </div>
      </footer>
    </div>
    </ToastProvider>
  )
}

function Nav({ to, label, active }){
  return (
    <Link className={("px-4 py-2 text-sm font-medium text-textLuxury dark:text-slate-100 hover:text-primaryBlue border-b-2 ")+(active?"border-primaryBlue text-primaryBlue":"border-transparent")} to={to}>{label}</Link>
  )
}

function NewsletterForm(){
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState('subscribe')
  const [consent, setConsent] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(e){
    e.preventDefault()
    setMessage('')
    try{
      if (mode === 'subscribe'){
        await api.subscribeNewsletter({ email, consent })
        setMessage('Check your inbox for confirmation. You can opt out anytime.')
      }else{
        await api.unsubscribeNewsletter(email)
        setMessage('You will no longer receive updates from us.')
      }
      setEmail('')
      setConsent(false)
    }catch(err){
      const detail = err instanceof Error ? err.message : 'Unable to process request'
      setMessage(detail)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <input
          className="min-w-[220px] sm:flex-1"
          type="email"
          placeholder="you@domain.com"
          value={email}
          onChange={e=>setEmail(e.target.value)}
          required
        />
        <select
          value={mode}
          onChange={e=>setMode(e.target.value)}
          className="sm:w-40"
        >
          <option value="subscribe">Subscribe</option>
          <option value="unsubscribe">Unsubscribe</option>
        </select>
        <button className="btn-primary btn-sm" type="submit">Submit</button>
      </div>
      {mode === 'subscribe' && (
        <label className="flex items-start gap-2 text-xs leading-snug">
          <input
            type="checkbox"
            checked={consent}
            onChange={e=>setConsent(e.target.checked)}
            required
            className="mt-0.5"
          />
          <span>I agree to receive educational updates and can opt out at any time.</span>
        </label>
      )}
      {message && <div className="text-xs muted">{message}</div>}
    </form>
  )
}
