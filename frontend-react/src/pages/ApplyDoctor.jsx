import { useState } from 'react'
import { api } from '../services/api'

export default function ApplyDoctor(){
  const [form, setForm] = useState({ first_name:'', last_name:'', email:'', password:'', specialization:'Dermatology', license_no:'' })
  const [msg, setMsg] = useState('')
  const set = (k,v)=> setForm(prev=>({...prev,[k]:v}))

  const submit = async (e)=>{
    e.preventDefault()
    setMsg('')
    try{
      await api.applyDoctor({ ...form })
      setMsg('Application submitted. An admin will review it.')
    }catch(err){ setMsg(err.message) }
  }

  return (
    <div className="min-h-screen bg-background grid place-items-center px-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-4">
          <div className="mx-auto h-10 w-10 rounded-md bg-gradient-to-tr from-primary to-accent" />
        </div>
        <h1 className="text-2xl font-semibold text-center">Apply as Doctor</h1>
        <p className="text-center text-textMuted">Your account will be reviewed by an admin.</p>
        <form onSubmit={submit} className="card stack mt-6">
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
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Medical License Number</label>
              <input placeholder="Enter your license number" value={form.license_no} onChange={e=>set('license_no', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Specialization</label>
              <div className="px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 flex items-center">
                <span className="text-blue-700 font-medium">Dermatology</span>
              </div>
            </div>
          </div>
          <button className="btn-primary mt-2" type="submit">Submit Application</button>
          {msg && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm mt-2">{msg}</div>}
        </form>
      </div>
    </div>
  )
}
