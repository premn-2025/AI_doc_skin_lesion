import { useEffect, useState } from 'react'
import { api } from '../services/api'
import ConfirmModal from '../components/ConfirmModal.jsx'

export default function AdminDashboard(){
  const [overview, setOverview] = useState(null)
  const [tab, setTab] = useState('apps')
  // Applications
  const [apps, setApps] = useState([])
  const [appsTotal, setAppsTotal] = useState(0)
  const [appsPage, setAppsPage] = useState(1)
  const [appsStatus, setAppsStatus] = useState('PENDING')
  const [appsQ, setAppsQ] = useState('')
  // Users
  const [users, setUsers] = useState([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [usersPage, setUsersPage] = useState(1)
  const [usersQ, setUsersQ] = useState('')
  const [usersRole, setUsersRole] = useState('')
  // Doctors
  const [docs, setDocs] = useState([])
  const [docsTotal, setDocsTotal] = useState(0)
  const [docsPage, setDocsPage] = useState(1)
  const [docsQ, setDocsQ] = useState('')
  // Audit
  const [logs, setLogs] = useState([])
  const [logsTotal, setLogsTotal] = useState(0)
  const [logsPage, setLogsPage] = useState(1)
  // Reviews
  const [reviews, setReviews] = useState([])


  useEffect(()=>{ (async()=>{ try{ setOverview(await api.adminOverview()) }catch{} })() },[])
  async function refreshOverview(){ try{ setOverview(await api.adminOverview()) }catch{} }

  async function loadApps(p=appsPage){
    const res = await api.adminListDoctorAppsPaged({ status: appsStatus||undefined, q: appsQ||undefined, page:p, page_size: 20 })
    setApps(res.items||[]); setAppsTotal(res.total||0); setAppsPage(res.page||p)
  }
  useEffect(()=>{ loadApps(1) }, [appsStatus, appsQ])

  async function loadUsers(p=usersPage){
    const res = await api.adminListUsers({ q: usersQ||undefined, role: usersRole||undefined, page:p, page_size:20 })
    setUsers(res.items||[]); setUsersTotal(res.total||0); setUsersPage(res.page||p)
  }
  useEffect(()=>{ if(tab==='users') loadUsers(1) }, [tab, usersQ, usersRole])

  async function loadDocs(p=docsPage){
    const res = await api.adminListDoctors({ q: docsQ||undefined, page:p, page_size:20 })
    setDocs(res.items||[]); setDocsTotal(res.total||0); setDocsPage(res.page||p)
  }
  useEffect(()=>{ if(tab==='doctors') loadDocs(1) }, [tab, docsQ])

  async function loadLogs(p=logsPage){
    const res = await api.adminListAudit({ page:p, page_size:50 })
    setLogs(res.items||[]); setLogsTotal(res.total||0); setLogsPage(res.page||p)
  }
  useEffect(()=>{ if(tab==='audit') loadLogs(1) }, [tab])



  async function loadReviews(){
    try{
      const data = await api.getPendingReviews()
      setReviews(data)
    }catch(e){ console.error('Failed to load reviews:', e) }
  }
  useEffect(()=>{ if(tab==='reviews') loadReviews() }, [tab])

  const appsMax = Math.max(1, Math.ceil(appsTotal/20))
  const usersMax = Math.max(1, Math.ceil(usersTotal/20))
  const docsMax = Math.max(1, Math.ceil(docsTotal/20))
  const logsMax = Math.max(1, Math.ceil(logsTotal/50))

  const act = async (id, what)=>{
    try{
      if (what==='approve') await api.adminApproveDoctor(id)
      else await api.adminRejectDoctor(id)
      await loadApps()
    }catch(e){ alert(e.message) }
  }

  async function exportApps(){ try{ await api.adminExportDoctorApps({ status: appsStatus||undefined, q: appsQ||undefined }) }catch(e){ alert(e.message) } }

  // Role changes are handled via Applications approval; no direct role changes here per requirements.



  async function handleReviewAction(reviewId, status, comment = '') {
    try {
      await api.updateReviewStatus(reviewId, { status, admin_comment: comment })
      await loadReviews() // Refresh the list
      alert(`Review ${status.toLowerCase()} successfully`)
    } catch (error) {
      alert(error.message || `Failed to ${status.toLowerCase()} review`)
    }
  }

  return (
    <div>
      <div className="row mb-4" style={{justifyContent:'space-between'}}>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <div className="row">
          <button className={"btn-ghost "+(tab==='apps'?'underline':'')} onClick={()=>setTab('apps')}>Applications</button>
          <button className={"btn-ghost "+(tab==='users'?'underline':'')} onClick={()=>setTab('users')}>Users</button>
          <button className={"btn-ghost "+(tab==='doctors'?'underline':'')} onClick={()=>setTab('doctors')}>Doctors</button>
          <button className={"btn-ghost "+(tab==='reviews'?'underline':'')} onClick={()=>setTab('reviews')}>Reviews</button>
          <button className={"btn-ghost "+(tab==='audit'?'underline':'')} onClick={()=>setTab('audit')}>Audit Log</button>
        </div>
      </div>

      {overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
          {Object.entries(overview).map(([k,v])=> (
            <div key={k} className="card">
              <div className="muted text-sm capitalize">{k.replace('_',' ')}</div>
              <div className="text-2xl font-semibold">{v}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">Loading metrics…</div>
      )}

      {tab==='apps' && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <div className="row">
              <h3 className="text-lg font-semibold">Doctor Applications</h3>
              <span className="chip">{appsTotal} total</span>
            </div>
            <div className="row">
              <input placeholder="Search name/email" value={appsQ} onChange={e=>setAppsQ(e.target.value)} />
              <select value={appsStatus} onChange={e=>setAppsStatus(e.target.value)}>
                <option value="">All</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <a className="button" onClick={exportApps}>Export CSV</a>
            </div>
          </div>
          <div style={{overflowX:'auto'}}>
            <table>
              <thead className="sticky top-0 bg-white"><tr><th>ID</th><th>Name</th><th>Email</th><th>Specialization</th><th>License</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {apps.map(a=> (
                  <tr key={a.application_id}>
                    <td>{a.application_id}</td>
                    <td>{(a.first_name||'') + ' ' + (a.last_name||'')}</td>
                    <td>{a.email}</td>
                    <td>{a.specialization||'-'}</td>
                    <td>{a.license_no||'-'}</td>
                    <td>{a.department||'-'}</td>
                    <td><span className="chip">{a.status}</span></td>
                    <td>
                      {a.status==='PENDING' && (
                        <div className="row">
                          <button className="button" onClick={()=>act(a.application_id,'approve')}>Approve</button>
                          <button className="button" onClick={()=>act(a.application_id,'reject')}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row mt-2" style={{justifyContent:'space-between'}}>
            <div className="muted">Page {appsPage} of {appsMax}</div>
            <div className="row">
              <button className="button" disabled={appsPage<=1} onClick={()=>loadApps(appsPage-1)}>Prev</button>
              <button className="button" disabled={appsPage>=appsMax} onClick={()=>loadApps(appsPage+1)}>Next</button>
            </div>
          </div>
        </div>
      )}

      {tab==='users' && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <h3 className="text-lg font-semibold">Users</h3>
            <div className="row">
              <input placeholder="Search username/email" value={usersQ} onChange={e=>setUsersQ(e.target.value)} />
              <select value={usersRole} onChange={e=>setUsersRole(e.target.value)}>
                <option value="">All roles</option>
                <option value="ADMIN">ADMIN</option>
                <option value="DOCTOR">DOCTOR</option>
                <option value="PATIENT">PATIENT</option>
                <option value="PENDING_DOCTOR">PENDING_DOCTOR</option>
              </select>
            </div>
          </div>
          <div style={{overflowX:'auto'}}>
            <table>
              <thead><tr><th>ID</th><th>Username</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead>
              <tbody>
                {users.map(u=> (
                  <tr key={u.user_id}>
                    <td>{u.user_id}</td>
                    <td>{u.username}</td>
                    <td>{u.email}</td>
                    <td><span className="chip">{u.role}</span></td>
                    <td>
                      {/* Account management buttons removed as requested */}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row mt-2" style={{justifyContent:'space-between'}}>
            <div className="muted">Page {usersPage} of {usersMax}</div>
            <div className="row">
              <button className="button" disabled={usersPage<=1} onClick={()=>loadUsers(usersPage-1)}>Prev</button>
              <button className="button" disabled={usersPage>=usersMax} onClick={()=>loadUsers(usersPage+1)}>Next</button>
            </div>
          </div>

        </div>
      )}

      {tab==='doctors' && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <h3 className="text-lg font-semibold">Doctors</h3>
            <div className="row" style={{gap:8}}>
              <input placeholder="Search name/email/specialization" value={docsQ} onChange={e=>setDocsQ(e.target.value)} />
              <button className="button" onClick={async()=>{ await api.adminSyncDoctors(); await loadDocs(1); await refreshOverview() }}>Sync Doctors</button>
            </div>
          </div>
          <div style={{overflowX:'auto'}}>
            <table>
              <thead><tr><th>ID</th><th>User</th><th>Email</th><th>Specialization</th></tr></thead>
              <tbody>
                {docs.map(d=> (
                  <tr key={d.doctor_id}>
                    <td>{d.doctor_id}</td>
                    <td>{d.username}</td>
                    <td>{d.email}</td>
                    <td>{d.specialization||'-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row mt-2" style={{justifyContent:'space-between'}}>
            <div className="muted">Page {docsPage} of {docsMax}</div>
            <div className="row">
              <button className="button" disabled={docsPage<=1} onClick={()=>loadDocs(docsPage-1)}>Prev</button>
              <button className="button" disabled={docsPage>=docsMax} onClick={()=>loadDocs(docsPage+1)}>Next</button>
            </div>
          </div>
        </div>
      )}

      {tab==='reviews' && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <h3 className="text-lg font-semibold">Pending Reviews</h3>
            <div className="muted">{reviews.length} pending reviews</div>
          </div>
          {reviews.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No pending reviews
            </div>
          ) : (
            <div style={{overflowX:'auto'}}>
              <table>
                <thead><tr><th>ID</th><th>Patient</th><th>Doctor</th><th>Rating</th><th>Review</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  {reviews.map(review=> (
                    <tr key={review.review_id}>
                      <td>{review.review_id}</td>
                      <td>{review.patient_name || `Patient #${review.patient_id}`}</td>
                      <td>{review.doctor_name || `Doctor #${review.doctor_id}`}</td>
                      <td>
                        <div className="flex items-center">
                          <span className="mr-1">{review.rating}</span>
                          <span className="text-yellow-400">★</span>
                        </div>
                      </td>
                      <td>
                        <div className="max-w-xs truncate" title={review.review_text}>
                          {review.review_text || 'No comment'}
                        </div>
                      </td>
                      <td>{new Date(review.created_at).toLocaleDateString()}</td>
                      <td>
                        <div className="flex space-x-2">
                          <button 
                            className="btn-primary text-sm px-3 py-1" 
                            onClick={() => {
                              const comment = prompt('Add admin comment (optional):')
                              if (comment !== null) {
                                handleReviewAction(review.review_id, 'APPROVED', comment)
                              }
                            }}
                          >
                            Approve
                          </button>
                          <button 
                            className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1 rounded" 
                            onClick={() => {
                              const comment = prompt('Reason for rejection (optional):')
                              if (comment !== null) {
                                handleReviewAction(review.review_id, 'REJECTED', comment)
                              }
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}



      {tab==='audit' && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between'}}>
            <h3 className="text-lg font-semibold">Audit Log</h3>
            <div className="muted">Page {logsPage} of {logsMax} ({logsTotal} total)</div>
          </div>
          <div style={{overflowX:'auto'}}>
            <table>
              <thead><tr><th>ID</th><th>User</th><th>Action</th><th>Meta</th><th>When</th></tr></thead>
              <tbody>
                {logs.map(r=> (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{r.user_id||'-'}</td>
                    <td>{r.action}</td>
                    <td>{r.meta||''}</td>
                    <td>{new Date(r.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row mt-2" style={{justifyContent:'space-between'}}>
            <div />
            <div className="row">
              <button className="button" disabled={logsPage<=1} onClick={()=>loadLogs(logsPage-1)}>Prev</button>
              <button className="button" disabled={logsPage>=logsMax} onClick={()=>loadLogs(logsPage+1)}>Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
