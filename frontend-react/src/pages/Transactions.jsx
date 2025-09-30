import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { useToast } from '../components/Toast.jsx'

const INR = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const STATUS_LABELS = {
  pending: 'Pending',
  completed: 'Completed',
  failed: 'Failed',
  refunded: 'Refunded',
}
const STATUS_TONES = {
  pending: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700',
  refunded: 'bg-cyan-100 text-cyan-700',
}
const CATEGORY_OPTIONS = [
  { value: 'consultation', label: 'Consultation' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'general', label: 'General' },
]
const titleCase = (value = '') => value.replace(/\b\w/g, (c) => c.toUpperCase())

export default function Transactions(){
  const [list, setList] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [refFilter, setRefFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [summary, setSummary] = useState(null)
  const [monthly, setMonthly] = useState([])

  const [entryAmount, setEntryAmount] = useState('')
  const [entryCategory, setEntryCategory] = useState('consultation')
  const [entryStatus, setEntryStatus] = useState('completed')
  const [entryMethod, setEntryMethod] = useState('UPI')
  const [entryReference, setEntryReference] = useState('')
  const [entryNote, setEntryNote] = useState('')
  const [entrySubmitting, setEntrySubmitting] = useState(false)

  const [targetRole, setTargetRole] = useState('PATIENT')
  const [userSearch, setUserSearch] = useState('')
  const [userOptions, setUserOptions] = useState([])
  const [selectedUserId, setSelectedUserId] = useState('')
  const [userLoading, setUserLoading] = useState(false)

  const uid = parseInt(localStorage.getItem('user_id') || '0', 10)
  const role = (localStorage.getItem('role')||'').toUpperCase()
  const isAdmin = role === 'ADMIN'
  const { push } = useToast()
  const selectedTarget = useMemo(() => userOptions.find(opt => String(opt.value) === String(selectedUserId)), [userOptions, selectedUserId])

  const fetchLedgerUsers = useCallback(async (roleFilter, keyword) => {
    if (!isAdmin) return []
    try {
      if (roleFilter === 'PATIENT') {
        const rows = await api.listPatients(keyword || '')
        return rows.map(p => ({
          value: p.user_id,
          label: `${p.first_name} ${p.last_name}`.trim() || p.username || `Patient #${p.patient_id}`,
          meta: `Patient #${p.patient_id} • ${p.email}`,
        }))
      }
      const docs = await api.listDoctors(keyword || '', { include_hidden: true })
      return docs.map(d => ({
        value: d.user_id,
        label: `Dr. ${d.username}`,
        meta: `${d.specialization || 'General practice'} • ${d.email}`,
      }))
    } catch (err) {
      console.error('Failed to load ledger users', err)
      return []
    }
  }, [isAdmin])

  useEffect(()=>{
    if (!isAdmin) return
    let cancelled = false
    setUserLoading(true)
    const handle = setTimeout(async () => {
      const options = await fetchLedgerUsers(targetRole, userSearch)
      if (!cancelled) {
        setUserOptions(options)
        setUserLoading(false)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(handle)
    }
  }, [isAdmin, targetRole, userSearch, fetchLedgerUsers])

  useEffect(()=>{
    if (!isAdmin) return
    if (selectedUserId && !userOptions.some(opt => String(opt.value) === String(selectedUserId))) {
      setSelectedUserId('')
    }
  }, [isAdmin, userOptions, selectedUserId])

  const load = useCallback(async () => {
    const isTxnId = /^\d+$/.test(refFilter.trim())
    const searchTerm = [search.trim(), isTxnId ? '' : refFilter.trim()].filter(Boolean).join(' ').trim() || undefined
    const transactionId = isTxnId ? parseInt(refFilter.trim(), 10) : undefined

    try {
      if (isAdmin) {
        const res = await api.adminListTransactions({
          q: searchTerm,
          status: statusFilter || undefined,
          category: categoryFilter || undefined,
          method: methodFilter || undefined,
          start: startDate || undefined,
          end: endDate || undefined,
          amount_min: amountMin || undefined,
          amount_max: amountMax || undefined,
          user_id: selectedUserId || undefined,
          page: 1,
          page_size: 200,
        })
        setList(res.items || [])
      } else {
        const data = await api.listTransactions({
          status: statusFilter || undefined,
          q: searchTerm,
          start: startDate || undefined,
          end: endDate || undefined,
          category: categoryFilter || undefined,
          method: methodFilter || undefined,
          amount_min: amountMin || undefined,
          amount_max: amountMax || undefined,
          transaction_id: transactionId,
        })
        setList(data || [])
      }
    } catch (err) {
      console.error('Failed to load transactions', err)
    }

    try {
      const summaryTarget = isAdmin ? (selectedUserId ? parseInt(selectedUserId, 10) : undefined) : uid
      const sums = await api.transactionsSummary(summaryTarget)
      setSummary(sums)
    } catch (err) {
      console.error('Failed to load transaction summary', err)
    }

    try {
      setMonthly(await api.monthly(12))
    } catch (err) {
      console.error('Failed to load monthly totals', err)
    }
  }, [isAdmin, refFilter, search, statusFilter, startDate, endDate, categoryFilter, methodFilter, amountMin, amountMax, selectedUserId, uid])

  useEffect(()=>{ load() }, [load])

  const handleRecordPayment = async (event) => {
    event.preventDefault()
    if (!isAdmin) return
    const userId = selectedUserId ? parseInt(selectedUserId, 10) : NaN
    if (!userId) {
      push('Select a patient or doctor before recording a payment.', 'error')
      return
    }
    const amountValue = parseFloat(entryAmount)
    if (Number.isNaN(amountValue) || amountValue <= 0) {
      push('Enter a valid amount greater than zero.', 'error')
      return
    }
    try {
      setEntrySubmitting(true)
      const txn = await api.createTransaction({ user_id: userId, amount: amountValue, status: entryStatus, category: entryCategory || 'general' })
      await api.setTransactionMeta(txn.transaction_id, {
        method: entryMethod,
        reference: entryReference || undefined,
        note: entryNote || undefined,
      })
      push('Payment recorded successfully.', 'success')
      setEntryAmount('')
      setEntryReference('')
      setEntryNote('')
      load()
    } catch (err) {
      push(err.message || 'Failed to record payment.', 'error')
    } finally {
      setEntrySubmitting(false)
    }
  }

  const formatAmount = (value) => `₹ ${INR.format(Number(value || 0))}`
  const ledgerOwnerLabel = useMemo(() => {
    if (!isAdmin) return 'your account'
    if (!selectedTarget) return 'all users'
    return selectedTarget.label
  }, [isAdmin, selectedTarget])

  const summaryCards = useMemo(() => {
    if (!summary) return []
    return [
      { label: 'Completed', amount: summary.completed || 0, tone: 'text-emerald-700', help: 'Cleared into bank' },
      { label: 'Pending', amount: summary.pending || 0, tone: 'text-amber-700', help: 'Awaiting settlement' },
      { label: 'Refunded', amount: summary.refunded || 0, tone: 'text-cyan-700', help: 'Returned to payer' },
      { label: 'Failed', amount: summary.failed || 0, tone: 'text-rose-700', help: 'Needs follow-up' },
    ]
  }, [summary])

  const emptyMessage = isAdmin
    ? 'No transactions match the current filters. Save an offline payment above to start the ledger.'
    : 'No billing records yet. Once a consultation is billed or refunded, it will appear here.'

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Billing & Payments</h1>
          <p className="text-sm muted">
            {isAdmin
              ? `Recording against ${ledgerOwnerLabel}. Filters help you audit payouts and patient receipts quickly.`
              : 'Track every consultation charge, refund, and payout associated with your account.'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <a className="btn-ghost" href={`${api.base}/transactions/export.csv`} target="_blank" rel="noreferrer">Export CSV</a>
          <a className="btn-ghost" href={`${api.base}/transactions/export.pdf`} target="_blank" rel="noreferrer">Export PDF</a>
        </div>
      </div>

      {summaryCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {summaryCards.map(card => (
            <SummaryCard key={card.label} label={card.label} amount={card.amount} tone={card.tone} helper={card.help} />
          ))}
          <SummaryCard label="Records" amount={summary?.count || 0} helper="Entries in this list" isCount />
        </div>
      )}

      {isAdmin && (
        <div className="card space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Record an offline payment</h2>
            <p className="text-xs muted">Log cash, card, or UPI receipts taken outside the portal, or note manual payouts for doctors.</p>
          </div>
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="targetRole" value="PATIENT" checked={targetRole==='PATIENT'} onChange={(e)=>{setTargetRole(e.target.value); setUserSearch('')}} />
                Patient payment
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="targetRole" value="DOCTOR" checked={targetRole==='DOCTOR'} onChange={(e)=>{setTargetRole(e.target.value); setUserSearch('')}} />
                Doctor payout
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-[1.2fr,1fr]">
              <div className="space-y-2">
                <label className="text-sm font-medium">Who is this for?</label>
                <input
                  placeholder={targetRole === 'PATIENT' ? 'Search patient by name/email' : 'Search doctor by name/specialisation'}
                  value={userSearch}
                  onChange={e=>setUserSearch(e.target.value)}
                />
                <select value={selectedUserId} onChange={e=>setSelectedUserId(e.target.value)}>
                  <option value="">Select a {targetRole === 'PATIENT' ? 'patient' : 'doctor'}…</option>
                  {userOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <div className="text-xs muted">
                  {userLoading ? 'Searching…' : (selectedTarget?.meta || 'Choose the account this ledger entry belongs to.')}
                </div>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Amount (₹)</label>
                  <input type="number" min="0" step="0.01" value={entryAmount} onChange={e=>setEntryAmount(e.target.value)} required />
                </div>
                <div>
                  <label className="text-sm font-medium">Status</label>
                  <select value={entryStatus} onChange={e=>setEntryStatus(e.target.value)}>
                    <option value="completed">Completed</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Category</label>
                  <select value={entryCategory} onChange={e=>setEntryCategory(e.target.value)}>
                    {CATEGORY_OPTIONS.map(opt => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Method</label>
                  <select value={entryMethod} onChange={e=>setEntryMethod(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Reference</label>
                <input placeholder="Txn/UPI reference" value={entryReference} onChange={e=>setEntryReference(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Internal note</label>
                <input placeholder="Optional comment" value={entryNote} onChange={e=>setEntryNote(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end">
              <button className="btn-primary" type="submit" disabled={entrySubmitting || userLoading}>
                {entrySubmitting ? 'Saving…' : 'Record payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card space-y-3">
        <h2 className="text-lg font-semibold">Filter ledger</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Search</label>
            <input
              placeholder={isAdmin ? 'Reference, email, or note' : 'Reference or note'}
              value={search}
              onChange={e=>setSearch(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Reference / Txn ID</label>
            <input
              placeholder="e.g. TXN-123 or 456"
              value={refFilter}
              onChange={e=>setRefFilter(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">From date</label>
            <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">To date</label>
            <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Category</label>
            <select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}>
              <option value="">All categories</option>
              {CATEGORY_OPTIONS.map(opt => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Method</label>
            <input placeholder="UPI / Card / Cash" value={methodFilter} onChange={e=>setMethodFilter(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Min amount (₹)</label>
            <input type="number" min="0" placeholder="0" value={amountMin} onChange={e=>setAmountMin(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Max amount (₹)</label>
            <input type="number" min="0" placeholder="10000" value={amountMax} onChange={e=>setAmountMax(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Status</label>
            <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              {isAdmin && <th>Account</th>}
              <th>Amount</th>
              <th>Category</th>
              <th>Method</th>
              <th>Reference</th>
              <th>Note</th>
              <th>Status</th>
              <th>Created</th>
              <th>Receipt</th>
            </tr>
          </thead>
          <tbody>
            {list.map((t) => {
              const statusKey = String(t.status || '').toLowerCase()
              const tone = STATUS_TONES[statusKey] || 'bg-slate-100 text-slate-700'
              const label = STATUS_LABELS[statusKey] || (t.status || '').toString()
              return (
                <tr key={t.transaction_id}>
                  <td>#{t.transaction_id}</td>
                  {isAdmin && (
                    <td>
                      <div className="flex flex-col text-sm">
                        <span className="font-medium">{t.username || '-'}</span>
                        <span className="muted">{t.email || '-'}</span>
                      </div>
                    </td>
                  )}
                  <td>{formatAmount(t.amount)}</td>
                  <td>{titleCase(t.category || 'general')}</td>
                  <td>{t.method || '-'}</td>
                  <td>{t.reference || '-'}</td>
                  <td>{t.note || '-'}</td>
                  <td>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${tone}`}>{label}</span>
                  </td>
                  <td>{new Date(t.created_at).toLocaleString()}</td>
                  <td>
                    <a className="btn-ghost btn-sm" href={`${api.base}/transactions/${t.transaction_id}/receipt.pdf`} target="_blank" rel="noreferrer">
                      PDF
                    </a>
                  </td>
                </tr>
              )
            })}
            {!list.length && (
              <tr>
                <td colSpan={isAdmin ? 10 : 9} className="text-center muted py-4">{emptyMessage}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {monthly.length > 0 && (
        <div className="card space-y-3">
          <h3 className="font-semibold">Last 12 months (completed + refunded)</h3>
          <Sparkline data={monthly.map(m => m.total)} labels={monthly.map(m => m.month)} />
        </div>
      )}
    </div>
  )
}

function SummaryCard({ label, amount, tone = '', helper, isCount = false }){
  const display = isCount ? amount : INR.format(Number(amount || 0))
  return (
    <div className="card px-4 py-3 space-y-1">
      <div className="text-xs uppercase tracking-wide muted">{label}</div>
      <div className={`text-lg font-semibold ${tone}`}>{isCount ? display : `₹ ${display}`}</div>
      {helper && <div className="text-xs muted">{helper}</div>}
    </div>
  )
}

function Sparkline({ data, labels }){
  if (!data.length) return null
  const w = 420
  const h = 90
  const pad = 8
  const max = Math.max(...data, 1)
  const step = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0
  const points = data.map((v, i) => [pad + i * step, h - pad - (v / max) * (h - pad * 2)])
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')
  return (
    <div className="overflow-x-auto">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <path d={d} fill="none" stroke="#2563EB" strokeWidth={2} />
        {points.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3} fill="#6366F1" />)}
        {labels.map((label, index) => (
          <text key={label} x={pad + index * step} y={h - 2} fontSize="8" fill="#64748B" textAnchor="middle">{label}</text>
        ))}
      </svg>
    </div>
  )
}
