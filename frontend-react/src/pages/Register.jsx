import { useEffect, useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api } from '../services/api'

export default function Register() {
  const [form, setForm] = useState({ first_name:'', last_name:'', email:'', password:'', age:'', gender:'' })
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const set = (k,v)=> setForm(prev=>({...prev,[k]:v}))

  const pwdScore = useMemo(()=>{
    const p = form.password||''; let s=0
    if (p.length>=8) s++
    if (/[A-Z]/.test(p)) s++
    if (/[0-9]/.test(p)) s++
    if (/[^A-Za-z0-9]/.test(p)) s++
    return s
  }, [form.password])

  const onSubmit = async (e) => {
    e.preventDefault()
    setMsg('')
    try {
      setLoading(true)
      await api.register({ ...form, age: parseInt(form.age) })
      setMsg('Registered successfully! Please login.')
      setTimeout(()=> navigate('/login'), 600)
    } catch (err) {
      setMsg(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background grid place-items-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-4">
          <div className="mx-auto h-10 w-10 rounded-md bg-gradient-to-tr from-primary to-accent" />
        </div>
        <h1 className="text-2xl font-semibold text-center">Create account</h1>
        <form onSubmit={onSubmit} className="card stack mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">First Name</label>
              <input placeholder="Enter your first name" value={form.first_name} onChange={e=>set('first_name', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Last Name</label>
              <input placeholder="Enter your last name" value={form.last_name} onChange={e=>set('last_name', e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
            <input type="email" placeholder="your.email@example.com" value={form.email} onChange={e=>set('email', e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
            <input type="password" placeholder="Create a secure password" value={form.password} onChange={e=>set('password', e.target.value)} required />
            <div className="mt-1 flex items-center gap-2">
              <div className="flex-1 bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-full rounded-full transition-all ${
                    pwdScore === 1 ? 'w-1/4 bg-red-400' :
                    pwdScore === 2 ? 'w-2/4 bg-yellow-400' :
                    pwdScore === 3 ? 'w-3/4 bg-blue-400' :
                    pwdScore === 4 ? 'w-full bg-green-400' : 'w-0'
                  }`}
                />
              </div>
              <span className="text-xs text-gray-600">
                {["Weak","Fair","Good","Strong"][Math.max(0,pwdScore-1)] || 'Weak'}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Age</label>
              <input type="number" placeholder="25" min="18" max="120" value={form.age} onChange={e=>set('age', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
              <select value={form.gender} onChange={e=>set('gender', e.target.value)} required>
                <option value="">Select gender</option>
                <option>Female</option>
                <option>Male</option>
                <option>Other</option>
                <option>Prefer not to say</option>
              </select>
            </div>
          </div>
          <button className="btn-primary mt-2" type="submit" disabled={loading}>{loading?'Creating Account…':'Create Account'}</button>
          {msg && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm mt-2">{msg}</div>}
        </form>
        <p className="text-center text-textMuted mt-3">Have an account? <Link className="text-primary" to="/login">Login</Link></p>
      </div>
    </div>
  )
}
