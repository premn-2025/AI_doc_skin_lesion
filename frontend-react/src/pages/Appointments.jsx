import { useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { useToast } from '../components/Toast.jsx'

// Review Modal Component
function ReviewModal({ isOpen, onClose, appointment, doctors, onSubmit }) {
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const doctor = doctors.find(d => d.doctor_id === appointment?.doctor_id)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onSubmit({
        patient_id: appointment.patient_id,
        doctor_id: appointment.doctor_id,
        appointment_id: appointment.appointment_id,
        rating,
        review_text: reviewText.trim() || null
      })
      onClose()
      setRating(5)
      setReviewText('')
    } catch (error) {
      console.error('Review submission error:', error)
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96 max-w-md mx-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-900">Rate Your Experience</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            disabled={submitting}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Doctor: {doctor?.username || 'Unknown Doctor'}
            </label>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Appointment Date: {new Date(appointment?.appointment_date).toLocaleDateString()}
            </label>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Rating</label>
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`text-2xl ${star <= rating ? 'text-yellow-400' : 'text-gray-300'} hover:text-yellow-400`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Review (Optional)</label>
            <textarea
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share your experience with this doctor..."
              className="w-full p-2 border border-gray-300 rounded-md resize-none"
              rows={4}
            />
          </div>
          
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Appointments(){
  const [list, setList] = useState([])
  const [doctors, setDoctors] = useState([])
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:00')
  const [reason, setReason] = useState('')
  const [reviewModal, setReviewModal] = useState({ isOpen: false, appointment: null })
  const [reviews, setReviews] = useState({}) // Track existing reviews by appointment_id
  const pid = parseInt(localStorage.getItem('patient_id'))
  const did = parseInt(localStorage.getItem('doctor_id'))
  const role = (localStorage.getItem('role')||'').toUpperCase()
  const { push } = useToast()
  const [availability, setAvailability] = useState([])

  const [loading, setLoading] = useState(false)

  async function load(){
    setLoading(true)
    try{
      let data = await api.listAppointments()
      if (role === 'DOCTOR' && did) data = data.filter(a=> a.doctor_id === did)
      else if (pid) data = data.filter(a=> a.patient_id === pid)
      setList(data)
      const docs = await api.listDoctors()
      console.log('Appointments.load(): doctors fetched =', Array.isArray(docs)?docs.length:docs)
      setDoctors(docs)
      
      // Load existing reviews for patient's completed appointments
      if (role === 'PATIENT' && pid) {
        try {
          const reviewsData = await api.getPatientReviews(pid)
          const reviewsMap = {}
          reviewsData.forEach(review => {
            reviewsMap[review.appointment_id] = review
          })
          setReviews(reviewsMap)
        } catch (error) {
          console.error('Failed to load reviews:', error)
        }
      }
    }catch(e){ console.error('Appointments.load() failed:', e) }
    setLoading(false)
  }
  useEffect(()=>{ load() },[])
  useEffect(()=>{ 
    if (doctorId) api.listDoctorAvailability(doctorId).then(setAvailability).catch(()=>setAvailability([])) 
  }, [doctorId])

  // Simple date validation - just check if date is selected
  const isDateValid = (selectedDate) => {
    return selectedDate && new Date(selectedDate) >= new Date().setHours(0,0,0,0)
  }

  async function submit(e){
    e.preventDefault()
    if (!date) return push('Pick a date','error')
    if (!time) return push('Please select a time','error')
    if (!isDateValid(date)) return push('Please select a valid future date','error')
    if (!pid) return push('You must be logged in as a patient to book appointments','error')
    if (!doctorId) return push('Please select a doctor','error')
    try {
      // Combine date and time without timezone conversion
      const localDateTime = `${date}T${time}:00`
      await api.createAppointment({ patient_id: pid, doctor_id: parseInt(doctorId), appointment_date: localDateTime, reason })
      push('Appointment booked!','success')
      setDoctorId(''); setDate(''); setTime('09:00'); setReason(''); load()
    } catch(err) { push(err.message||'Failed to book','error') }
  }

  const handleReviewSubmit = async (reviewData) => {
    try {
      await api.createReview(reviewData)
      push('Review submitted for admin approval', 'success')
      load() // Reload to update review status
    } catch (error) {
      push(error.message || 'Failed to submit review', 'error')
      throw error
    }
  }

  return (
    <div>
      <h1>Appointments</h1>
      {role !== 'DOCTOR' && (
        <form onSubmit={submit} className="card stack">
          <select value={doctorId} onChange={e=>setDoctorId(e.target.value)} required>
            <option value="" disabled>Select Doctor</option>
          {doctors.map(d=> (
            <option key={d.doctor_id} value={d.doctor_id}>{d.username || `Doctor #${d.doctor_id}`} {d.specialization?`(${d.specialization})`:''}</option>
          ))}
          </select>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} required />
            <input type="time" value={time} onChange={e=>setTime(e.target.value)} min="09:00" max="17:00" step="1800" required />
            <input placeholder="Reason (optional)" value={reason} onChange={e=>setReason(e.target.value)} />
          </div>
          <div className="text-sm text-gray-600 mt-2">
            💡 Available hours: Monday-Friday, 9:00 AM - 5:00 PM
          </div>
          <button className="btn-primary" type="submit">Book</button>
        </form>
      )}
      {doctorId && availability.length===0 && (
        <div className="muted" style={{marginTop:8}}>No availability set for this doctor. Try another doctor or time.</div>
      )}
      <div className="card">
        <table>
          <thead><tr><th>ID</th><th>Doctor</th><th>Date</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {loading && (
              <tr><td colSpan="6">
                <div className="grid grid-cols-3 gap-2">
                  <div className="skeleton h-6"></div>
                  <div className="skeleton h-6"></div>
                  <div className="skeleton h-6"></div>
                </div>
              </td></tr>
            )}
            {!loading && list.map(a=> {
              const d = doctors.find(x=> x.doctor_id === a.doctor_id)
              return (
                <tr key={a.appointment_id}>
                  <td>{a.appointment_id}</td>
                  <td>{d ? `${d.username}${d.specialization?` (${d.specialization})`:''}` : a.doctor_id}</td>
                  <td>{new Date(a.appointment_date).toLocaleDateString()}</td>
                  <td>{a.reason||'-'}</td>
                  <td><span className="chip">{a.status}</span></td>
                  <td>
                    {role==='PATIENT' && ['Scheduled','Confirmed'].includes(a.status) && (
                      <button className="btn-primary" onClick={async()=>{ await api.updateAppointmentStatus(a.appointment_id,'Cancelled'); load() }}>Cancel</button>
                    )}
                    {role==='PATIENT' && a.status === 'Completed' && !reviews[a.appointment_id] && (
                      <button 
                        className="btn-primary bg-green-600 hover:bg-green-700" 
                        onClick={() => setReviewModal({ isOpen: true, appointment: a })}
                      >
                        Rate Doctor
                      </button>
                    )}
                    {role==='PATIENT' && a.status === 'Completed' && reviews[a.appointment_id] && (
                      <span className="text-sm text-gray-500">
                        {reviews[a.appointment_id].status === 'PENDING' && 'Review Pending Approval'}
                        {reviews[a.appointment_id].status === 'APPROVED' && `Rated: ${reviews[a.appointment_id].rating}/5`}
                        {reviews[a.appointment_id].status === 'REJECTED' && 'Review Rejected'}
                      </span>
                    )}
                    {role==='DOCTOR' && a.status==='Scheduled' && (
                      <button className="btn-primary" onClick={async()=>{ await api.updateAppointmentStatus(a.appointment_id,'Confirmed'); load() }}>Confirm</button>
                    )}
                    {role==='DOCTOR' && ['Scheduled','Confirmed'].includes(a.status) && (
                      <button className="btn-primary" onClick={async()=>{ await api.updateAppointmentStatus(a.appointment_id,'Cancelled'); load() }}>Cancel</button>
                    )}
                    {role==='DOCTOR' && ['Scheduled','Confirmed'].includes(a.status) && (
                      <button className="btn-primary" onClick={async()=>{ await api.updateAppointmentStatus(a.appointment_id,'Completed'); load() }}>Complete</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      
      <ReviewModal
        isOpen={reviewModal.isOpen}
        appointment={reviewModal.appointment}
        doctors={doctors}
        onClose={() => setReviewModal({ isOpen: false, appointment: null })}
        onSubmit={handleReviewSubmit}
      />
    </div>
  )
}
