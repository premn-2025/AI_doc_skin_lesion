import React, { useEffect, useState } from 'react'
import { api } from '../services/api.js'
import { useToast } from '../components/Toast.jsx'

type Profile = {
  doctor_id: number | null
  bio: string
  specialization: string
  visible: boolean
}

export default function DoctorProfile(){
  const [me, setMe] = useState<any>(null)
  const [profile, setProfile] = useState<Profile>({ doctor_id: null, bio: '', specialization: '', visible: true })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { push } = useToast()

  async function load(){
    try{
      const [user, prof] = await Promise.all([api.me(), api.doctorGetProfile()])
      setMe(user)
      setProfile({
        doctor_id: prof.doctor_id ?? null,
        bio: prof.bio || '',
        specialization: prof.specialization || '',
        visible: !!prof.visible,
      })
    }catch(err){
      push(err instanceof Error ? err.message : 'Failed to load profile', 'error')
    }finally{ setLoading(false) }
  }

  useEffect(()=>{ load() },[])

  async function save(){
    setSaving(true)
    try{
      const updated = await api.doctorUpdateProfile({
        bio: profile.bio,
        visibility: profile.visible,
        specialization: profile.specialization,
      })
      setProfile(prev => ({
        doctor_id: updated.doctor_id ?? prev.doctor_id,
        bio: updated.bio || '',
        specialization: updated.specialization || '',
        visible: !!updated.visible,
      }))
      push('Profile updated', 'success')
    }catch(err){
      push(err instanceof Error ? err.message : 'Save failed', 'error')
    }finally{ setSaving(false) }
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] grid place-items-center">
        <div className="muted">Loading profile…</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="muted">Control what patients see when browsing doctors.</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card space-y-4">
          <div>
            <div className="font-semibold mb-2">Public bio</div>
            <textarea
              className="w-full"
              rows={6}
              placeholder="Short introduction, clinical focus, language preferences"
              value={profile.bio}
              onChange={e=>setProfile(prev=>({...prev, bio: e.target.value.slice(0, 800)}))}
            />
            <div className="text-xs muted mt-1">Shown on patient-facing doctor search. 800 characters max.</div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Primary specialization</label>
            <input
              value={profile.specialization}
              onChange={e=>setProfile(prev=>({...prev, specialization: e.target.value.slice(0, 100)}))}
              placeholder="e.g., Dermatologic Oncology"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={profile.visible}
              onChange={e=>setProfile(prev=>({...prev, visible: e.target.checked}))}
            />
            <span>Appear in patient doctor listings</span>
          </label>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
        <div className="card space-y-2">
          <div className="font-semibold">Account details</div>
          <InfoRow label="Username" value={me?.username||'-'} />
          <InfoRow label="Email" value={me?.email||'-'} />
          <InfoRow label="Doctor ID" value={profile.doctor_id ? `#${profile.doctor_id}` : 'Pending admin approval'} />
          <InfoRow label="Role" value={me?.role||'-'} />
          <InfoRow label="Visible to patients" value={profile.visible ? 'Yes' : 'Hidden'} />
          <div className="muted text-xs mt-3">
            Admins can override visibility from the control panel. Saving updates audit logs automatically.
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value }:{ label:string, value:React.ReactNode }){
  return (
    <div className="grid grid-cols-3 gap-2 items-start">
      <div className="muted text-sm">{label}</div>
      <div className="col-span-2 text-sm">{value}</div>
    </div>
  )
}
