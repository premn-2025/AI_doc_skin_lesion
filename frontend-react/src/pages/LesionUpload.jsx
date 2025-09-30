import { useState, useEffect } from 'react'
import { api } from '../services/api'
import { useToast } from '../components/Toast.jsx'

export default function LesionUpload(){
  const [file, setFile] = useState(null)
  const [res, setRes] = useState(null)
  const [diag, setDiag] = useState('')
  const [report, setReport] = useState(null)
  const [reportForLesion, setReportForLesion] = useState(null)
  const [shareResult, setShareResult] = useState(null)
  const [diagnosisLoading, setDiagnosisLoading] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const patientId = parseInt(localStorage.getItem('patient_id'))
  const role = (localStorage.getItem('role')||'').toUpperCase()
  const [overridePatientId, setOverridePatientId] = useState('')
  const [error, setError] = useState('')
  const [patientSearch, setPatientSearch] = useState('')
  const [patientOptions, setPatientOptions] = useState([])
  const [doctorSearch, setDoctorSearch] = useState('')
  const [doctorOptions, setDoctorOptions] = useState([])
  const [doctorLoading, setDoctorLoading] = useState(false)
  const [selectedDoctor, setSelectedDoctor] = useState('')
  const [tab, setTab] = useState('upload')
  const [highSensitivity, setHighSensitivity] = useState(true)
  const [patientHistory, setPatientHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const { push } = useToast()

  const onSubmit = async (e) => {
    e.preventDefault()
    setRes(null); setDiag(''); setError(''); setReport(null); setShareResult(null); setReportForLesion(null)
    const pid = (role==='ADMIN' || role==='DOCTOR') ? parseInt(overridePatientId||'0') : patientId
    if (!pid) { setError('Select a patient first'); return }
    if (!file) { setError('Select an image'); return }
    try {
      const result = await api.predictLesion(pid, file, { sensitivity: highSensitivity ? 'high' : undefined })
      const merged = { ...result, patient_id: result?.patient_id ?? pid }
      setRes(merged)
      push('Lesion uploaded for analysis', 'success')
    } catch (err) { 
      console.error('Upload error:', err)
      const errorMessage = err?.message || err?.detail || (typeof err === 'string' ? err : 'Upload failed')
      setError(errorMessage)
    }
  }

  const runDiagnosis = async (auto = false) => {
    if (!res?.lesion_id) return
    try{
      setDiagnosisLoading(true)
      const pid = (role==='ADMIN' || role==='DOCTOR') ? parseInt(overridePatientId||'0') : patientId
      // Create structured report (compassionate details)
      const rep = await api.createDiagnosisReport(res.lesion_id, pid)
      setReport(rep)
      setDiag(rep.details || '')
      setReportForLesion(res.lesion_id)
      if (!auto) {
        push('Clinical summary ready', 'success')
      }
    }catch(err){ 
      console.error('Diagnosis error:', err)
      const errorMessage = err?.message || err?.detail || (typeof err === 'string' ? err : 'Diagnosis failed')
      setDiag(errorMessage)
    }
    finally { setDiagnosisLoading(false) }
  }

  // Admin: search patients for selection
  async function fetchPatients(q){
    try{ 
      const patients = await api.listPatients(q||'')
      console.log('Fetched patients:', patients)
      setPatientOptions(patients) 
    }catch(error){
      console.error('Error fetching patients:', error)
      setPatientOptions([])
    }
  }
  async function fetchDoctors(q){
    try{
      setDoctorLoading(true)
      const opts = role === 'ADMIN' ? { include_hidden: true } : {}
      const doctors = await api.listDoctors(q||'', opts)
      setDoctorOptions(doctors)
    }catch(error){
      console.error('Error fetching doctors:', error)
      setDoctorOptions([])
    } finally {
      setDoctorLoading(false)
    }
  }

  // Fetch patient's lesion history
  async function fetchPatientHistory(patientId){
    if (!patientId || (role !== 'DOCTOR' && role !== 'ADMIN')) return
    
    try{
      setHistoryLoading(true)
      console.log('Fetching history for patient:', patientId)
      const reports = await api.listDiagnosisReports(patientId)
      console.log('Fetched patient history:', reports)
      setPatientHistory(reports || [])
    } catch(error){
      console.error('Error fetching patient history:', error)
      setPatientHistory([])
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(()=>{
    if (role!=='PATIENT'){
      const h = setTimeout(()=> fetchPatients(patientSearch), 250)
      return ()=> clearTimeout(h)
    }
  }, [patientSearch])
  useEffect(()=>{
    const h = setTimeout(()=> fetchDoctors(doctorSearch), 250)
    return ()=> clearTimeout(h)
  }, [doctorSearch])

  // Load doctors initially
  useEffect(()=>{
    fetchDoctors('')
  }, [])

  // Load patients initially for doctors and admins
  useEffect(()=>{
    if (role !== 'PATIENT') {
      fetchPatients('')
    }
  }, [role])

  // Load patient history when a patient is selected
  useEffect(()=>{
    if (overridePatientId && (role === 'DOCTOR' || role === 'ADMIN')) {
      fetchPatientHistory(parseInt(overridePatientId))
    } else {
      setPatientHistory([])
    }
  }, [overridePatientId, role])

  useEffect(()=>{
    if (res?.lesion_id && reportForLesion !== res.lesion_id){
      runDiagnosis(true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res?.lesion_id])

  const riskScore = typeof res?.risk_score === 'number' ? res.risk_score : null
  const severity = (()=>{
    if (riskScore == null) return null
    if (riskScore >= 0.7) return { level: 'High concern', tone: 'text-red-600', guidance: 'Fast-track a dermatology consult within 48 hours.' }
    if (riskScore >= 0.4) return { level: 'Moderate concern', tone: 'text-amber-600', guidance: 'Schedule a dermatologist visit soon and monitor changes.' }
    return { level: 'Low concern', tone: 'text-emerald-600', guidance: 'Continue monitoring; document any evolution in the lesion.' }
  })()

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <h1 className="text-2xl font-semibold">Lesion Classification</h1>
        <div className="flex gap-2">
          <button className={`btn-ghost ${tab==='upload'?'underline':''}`} onClick={()=>setTab('upload')}>Upload</button>
          <button className={`btn-ghost ${tab==='history'?'underline':''}`} onClick={()=>setTab('history')}>History</button>
        </div>
      </div>
      {tab==='upload' && (
      <form onSubmit={onSubmit} className="card space-y-6">
        {role!=='PATIENT' && (
          <div className="grid gap-4 md:grid-cols-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Search Patient</label>
              <input 
                placeholder="Enter name, email, or patient ID" 
                value={patientSearch} 
                onChange={e=>setPatientSearch(e.target.value)} 
                className="w-full"
              />
              <p className="text-xs text-gray-600">Type to search and filter registered patients.</p>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Select Patient</label>
              <select value={overridePatientId} onChange={e=>setOverridePatientId(e.target.value)} className="w-full">
                <option value="">Choose a patient…</option>
                {patientOptions.map(p=> (
                  <option key={p.patient_id} value={p.patient_id}>
                    {p.first_name} {p.last_name} (#{p.patient_id}) — {p.email}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-600">Select the patient for this lesion analysis.</p>
            </div>
          </div>
        )}

        {/* Patient History Section */}
        {(role === 'DOCTOR' || role === 'ADMIN') && overridePatientId && (
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-700">Patient Lesion History</h3>
              {historyLoading && <span className="text-xs text-gray-500">Loading...</span>}
            </div>
            
            {patientHistory.length > 0 ? (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {patientHistory.map((report, index) => (
                  <div key={report.report_id || index} className="bg-white p-3 rounded border">
                    <div className="flex items-start gap-3">
                      {report.image_path && (
                        <img 
                          src={`http://127.0.0.1:8000/images/${report.lesion_id}`}
                          alt="Lesion" 
                          className="w-16 h-16 object-cover rounded border"
                          onError={(e) => {e.target.style.display = 'none'}}
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-xs text-gray-500">
                            {new Date(report.created_at).toLocaleDateString()}
                          </span>
                          {report.risk_assessment && (
                            <span className={`text-xs px-2 py-1 rounded ${
                              report.risk_assessment.includes('High') ? 'bg-red-100 text-red-800' :
                              report.risk_assessment.includes('Moderate') ? 'bg-yellow-100 text-yellow-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {report.risk_assessment}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700 line-clamp-2">{report.details || 'No details available'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No previous lesion reports found for this patient.</p>
            )}
          </div>
        )}
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Upload Lesion Photo</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 transition-colors">
              <div className="space-y-4">
                <div className="mx-auto w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                {file ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-green-600">✓ Photo selected: {file.name}</p>
                    <p className="text-xs text-gray-500">Click below to select a different image</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700">Click to upload or drag and drop</p>
                    <p className="text-xs text-gray-500">PNG, JPG, JPEG up to 10MB</p>
                  </div>
                )}
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={e=>setFile(e.target.files?.[0])} 
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
            </div>
          </div>
          
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">Photo Guidelines for Best Results:</h4>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Use good lighting - natural daylight works best</li>
              <li>• Take a close-up photo showing the entire lesion</li>
              <li>• Ensure the image is in focus and not blurry</li>
              <li>• Minimum image size: 128×128 pixels</li>
              <li>• Include a ruler or coin for size reference if possible</li>
            </ul>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
          <input 
            type="checkbox" 
            id="sensitivity" 
            checked={highSensitivity} 
            onChange={e=>setHighSensitivity(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="sensitivity" className="text-sm font-medium text-gray-700">
            High sensitivity mode
          </label>
          <span className="text-xs text-gray-500 ml-auto">
            (Flags borderline lesions for extra caution)
          </span>
        </div>

        <button className="btn-primary w-full py-3 text-base font-medium" type="submit" disabled={!file}>
          {file ? 'Upload & Analyze Lesion' : 'Please Select an Image First'}
        </button>
        
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            <strong>Error:</strong> {error}
          </div>
        )}
      </form>
      )}

      {res && (
        <div className="card space-y-4">
          <div className="text-sm"><b>Prediction:</b> {res.prediction}</div>
          {severity && (
            <div className={`text-sm font-medium ${severity.tone}`}>
              {`Risk score ${(riskScore*100).toFixed(1)}% — ${severity.level}. ${severity.guidance}`}
            </div>
          )}
          <div><b>Lesion ID:</b> {res.lesion_id}</div>
          {res.image_path && (
            <div>
              <div className="muted">Uploaded photo</div>
              <img
                src={res.image_path.startsWith('http') ? res.image_path : `${api.base}${res.image_path}`}
                alt={`Lesion ${res.lesion_id}`}
                style={{ maxWidth: '320px', width: '100%', borderRadius: 12, border: '1px solid #E2E8F0' }}
              />
            </div>
          )}
          {res.explain_url && (
            <div>
              <div className="muted">Model explanation (Grad‑CAM)</div>
              <img src={res.explain_url} alt="Explanation heatmap" style={{maxWidth:'100%', borderRadius:8, border:'1px solid #E2E8F0'}} />
            </div>
          )}
          <button className="btn-secondary" onClick={()=>runDiagnosis(false)} disabled={diagnosisLoading}>
            {diagnosisLoading ? 'Generating…' : 'Regenerate AI Diagnosis'}
          </button>
          {diag && (
            <div className="stack">
              <h3 className="text-lg font-semibold">AI Guidance</h3>
              <pre className="pre whitespace-pre-wrap text-sm">{diag}</pre>
              <div className="grid gap-4 md:grid-cols-[1.5fr,2fr]">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Search doctor</label>
                  <input placeholder="Name or specialization" value={doctorSearch} onChange={e=>setDoctorSearch(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium flex justify-between">
                    <span>Send summary to doctor</span>
                    <span className="text-xs muted">
                      {doctorLoading ? 'Loading...' : `${doctorOptions.length} available`}
                    </span>
                  </label>
                  <div className="flex flex-col md:flex-row gap-2">
                    <select
                      className="flex-1"
                      value={selectedDoctor}
                      onChange={e=>{
                        setSelectedDoctor(e.target.value)
                        setShareResult(null)
                      }}
                      disabled={doctorLoading}
                    >
                      <option value="">
                        {doctorLoading ? 'Loading doctors...' : 
                         doctorOptions.length === 0 ? 'No doctors found' : 
                         'Choose a doctor…'}
                      </option>
                      {doctorOptions.map(d=> (
                        <option key={d.doctor_id} value={d.doctor_id}>
                          {d.username} — {d.specialization||'General'}{d.visible ? '' : ' (hidden)'}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn-primary"
                      type="button"
                      disabled={!report || !selectedDoctor || shareLoading || doctorLoading}
                      onClick={async()=>{
                        if(!report || !selectedDoctor) return
                        setShareLoading(true)
                        try {
                          setShareResult(null)
                          const response = await api.sendDiagnosisReport(report.report_id, parseInt(selectedDoctor))
                          const doctor = doctorOptions.find(d=> d.doctor_id === parseInt(selectedDoctor))
                          setShareResult({
                            roomId: response?.room_id ?? null,
                            doctorName: doctor?.username || `Doctor #${selectedDoctor}`,
                            messagesSent: response?.messages_sent ?? null,
                          })
                          push('Report shared with doctor. Conversation updated in Messages.', 'success')
                        } catch (err) {
                          push((err instanceof Error && err.message) ? err.message : 'Failed to share report', 'error')
                        } finally {
                          setShareLoading(false)
                        }
                      }}
                    >
                      {shareLoading ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                  {shareResult && (
                    <div className="text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded-lg">
                      <div className="flex items-center gap-2 font-medium mb-2">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        Report Successfully Shared!
                      </div>
                      <div className="text-sm mb-3">
                        Your diagnosis report has been sent to <strong>{shareResult.doctorName}</strong>
                        {shareResult.messagesSent ? ` (${shareResult.messagesSent} message${shareResult.messagesSent>1?'s':''} sent)` : ''}.
                      </div>
                      <div className="flex gap-2">
                        <a 
                          href="/messages" 
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                          Open Messages
                        </a>
                        {shareResult.roomId && (
                          <a 
                            href={`/messages?room=${shareResult.roomId}`}
                            className="inline-flex items-center gap-1 text-green-600 hover:text-green-800 text-sm font-medium"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a2 2 0 01-2-2v-2M9 4h6a2 2 0 012 2v4a2 2 0 01-2 2H9a2 2 0 01-2-2V6a2 2 0 012-2z" />
                            </svg>
                            Direct Chat
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {!doctorLoading && !doctorOptions.length && !doctorSearch && (
                    <div className="text-xs text-amber-600 bg-amber-50 p-3 rounded border border-amber-200">
                      <div className="font-medium mb-1">⚠️ No doctors available</div>
                      <div className="mb-2">No doctors are currently approved in the system.</div>
                      <div className="text-xs">
                        <strong>To fix this:</strong><br/>
                        1. Ensure the backend is running<br/>
                        2. Run the setup script: <code className="bg-amber-100 px-1 rounded">python setup_admin_and_approve.py</code><br/>
                        3. Or create doctor applications via the registration page
                      </div>
                    </div>
                  )}
                  {!doctorLoading && !doctorOptions.length && doctorSearch && (
                    <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
                      No doctors match your search "{doctorSearch}". Try a different search term or clear the search to see all doctors.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          <div className="muted text-xs">
            AI output supplements but does not replace clinical evaluation. Flag suspicious lesions for manual review and biopsy as needed.
          </div>
        </div>
      )}

      {tab==='history' && (
        <History
          patientId={role==='ADMIN'? (overridePatientId||patientId) : patientId}
          refreshToken={report?.report_id || 0}
        />
      )}
    </div>
  )
}

function History({ patientId, refreshToken }){
  const [items, setItems] = useState([])
  useEffect(()=>{
    if (!patientId) {
      setItems([])
      return
    }
    (async()=>{
      try{ setItems(await api.listDiagnosisReports(patientId)) }catch{}
    })()
  },[patientId, refreshToken])
  if (!patientId) {
    return (
      <div className="card">
        <div className="text-sm muted">Select a patient to view report history.</div>
      </div>
    )
  }
  if (!items.length) {
    return (
      <div className="card">
        <div className="text-sm muted">No diagnosis reports yet.</div>
      </div>
    )
  }
  return (
    <div className="grid gap-4">
      {items.map(r=> (
        <div key={r.report_id} className="card grid gap-3 md:grid-cols-[200px,1fr]">
          <div className="space-y-2">
            <div className="text-xs muted">{new Date(r.created_at).toLocaleString()}</div>
            <div className="text-sm font-medium">Prediction: {r.prediction||'-'}</div>
            <div className="text-xs muted">{r.summary||'No summary provided.'}</div>
            {r.image_path && (
              <img
                src={r.image_path.startsWith('http') ? r.image_path : `${api.base}${r.image_path}`}
                alt={`Lesion ${r.report_id}`}
                className="rounded-lg border border-borderGray max-h-40 object-contain"
              />
            )}
          </div>
          <div className="space-y-2">
            <div className="text-sm font-semibold">Detailed explanation</div>
            <pre className="pre whitespace-pre-wrap text-sm max-h-64 overflow-auto">{r.details}</pre>
          </div>
        </div>
      ))}
    </div>
  )
}
