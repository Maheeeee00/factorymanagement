import { useMemo, useState } from 'react'
import { Wallet, Users, ChevronLeft, ChevronRight, Search, Pencil, FileText, CheckCircle2, Plus, Trash2, HandCoins, Printer, Phone, CalendarDays, IdCard, Undo2, Banknote } from 'lucide-react'
import { useStore, useMoney, calcPay, payRecord, monthLabel } from '../lib/store'
import { monthKey, shiftMonth } from '../lib/data'
import { PageHead, Tabs, Modal, Field, ConfirmButton, Empty, toast } from '../components/ui'

const METHODS = ['Cash', 'Bank transfer', 'Cheque', 'JazzCash', 'Easypaisa']
const DEPT_COLOR = { Production: 'from-amber-500 to-orange-600', Packing: 'from-emerald-500 to-teal-600', Store: 'from-sky-500 to-blue-600', Office: 'from-violet-500 to-fuchsia-600', Transport: 'from-rose-500 to-pink-600', Security: 'from-slate-600 to-slate-800' }
const initials = (n) => n.split(' ').map((x) => x[0]).slice(0, 2).join('')

export default function Payroll() {
  const { state } = useStore()
  const money = useMoney()
  const [tab, setTab] = useState('payroll')
  const [month, setMonth] = useState(monthKey())
  const active = state.employees.filter((e) => e.active !== false)
  const rows = active.map((e) => { const rec = payRecord(state, month, e.id); return { emp: e, rec, pay: calcPay(e, rec, state.settings) } })
  const total = rows.reduce((s, r) => s + r.pay.net, 0)
  const paid = rows.filter((r) => r.rec.status === 'paid').reduce((s, r) => s + r.pay.net, 0)
  const short = (v) => (v >= 1e6 ? `${state.settings.currency} ${(v / 1e6).toFixed(2)}M` : money(v))

  return (
    <div>
      <PageHead tone="pink" icon={Wallet} title="Payroll" sub="Employees, monthly salaries, advances and payslips"
        stats={[['Employees', active.length], [`Payroll · ${monthLabel(month)}`, short(total)], ['Paid', short(paid)], ['Pending', short(total - paid)]]} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[['payroll', 'Monthly payroll'], ['employees', 'Employees', active.length]]} />
        {tab === 'payroll' && (
          <div className="flex w-full items-center justify-between gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200 sm:w-auto">
            <button onClick={() => setMonth(shiftMonth(month, -1))} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-100" aria-label="Previous month"><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <span className="flex min-w-[150px] items-center justify-center gap-2 px-2 text-sm font-bold text-ink-900"><CalendarDays className="h-4 w-4 text-pink-600" />{monthLabel(month)}</span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= monthKey()} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30" aria-label="Next month"><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
        )}
      </div>

      {tab === 'payroll' ? <MonthlyPayroll month={month} rows={rows} /> : <Employees />}
    </div>
  )
}

// ---------------------------------------------------------------- monthly payroll
function MonthlyPayroll({ month, rows }) {
  const { state, dispatch } = useStore()
  const money = useMoney()
  const [q, setQ] = useState('')
  const [dept, setDept] = useState('all')
  const [sel, setSel] = useState([])
  const [edit, setEdit] = useState(null)
  const [slip, setSlip] = useState(null)
  const [paying, setPaying] = useState(null) // array of ids

  const list = rows.filter((r) => (dept === 'all' || r.emp.department === dept) && `${r.emp.name} ${r.emp.code} ${r.emp.designation}`.toLowerCase().includes(q.toLowerCase()))
  const pendingIds = list.filter((r) => r.rec.status !== 'paid').map((r) => r.emp.id)
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])
  const selPending = sel.filter((id) => pendingIds.includes(id))

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input ps-9" placeholder="Search employee, code or job" />
        </div>
        <select value={dept} onChange={(e) => setDept(e.target.value)} className="input flex-1 sm:w-auto sm:flex-none">
          <option value="all">All departments</option>
          {state.departments.map((d) => <option key={d}>{d}</option>)}
        </select>
        <div className="flex w-full gap-2 sm:w-auto">
          {selPending.length > 0 && <button onClick={() => setPaying(selPending)} className="btn-ghost flex-1 sm:flex-none"><CheckCircle2 className="h-4 w-4" />Pay selected ({selPending.length})</button>}
          <button disabled={!pendingIds.length} onClick={() => setPaying(pendingIds)} className="btn flex-1 bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white shadow-lg hover:opacity-95 sm:flex-none"><Banknote className="h-4 w-4" />Pay all pending ({pendingIds.length})</button>
        </div>
      </div>

      {/* mobile cards */}
      <div className="stagger divide-y divide-slate-100 md:hidden">
        {list.map(({ emp, rec, pay }) => (
          <div key={emp.id} className="p-4">
            <div className="flex items-center gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-sm font-bold text-white ${DEPT_COLOR[emp.department] || 'from-slate-500 to-slate-700'}`}>{initials(emp.name)}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold text-ink-900">{emp.name}</p><p className="truncate text-xs text-slate-500">{emp.code} · {emp.designation}</p></div>
              <PayStatus rec={rec} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
              <div><p className="text-slate-500">Absent</p><p className="font-bold">{rec.absentDays || 0}</p></div>
              <div><p className="text-slate-500">Overtime</p><p className="font-bold">{rec.overtimeHours || 0}h</p></div>
              <div><p className="text-slate-500">Deductions</p><p className="font-bold text-rose-600">{Math.round(pay.deductions).toLocaleString()}</p></div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="font-display text-xl font-extrabold text-ink-900">{money(pay.net)}</p>
              <div className="flex gap-1.5">
                <button onClick={() => setSlip(emp.id)} className="grid h-10 w-10 place-items-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200" aria-label="Payslip"><FileText className="h-4 w-4" /></button>
                {rec.status !== 'paid' && <button onClick={() => setEdit(emp.id)} className="grid h-10 w-10 place-items-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200" aria-label="Edit"><Pencil className="h-4 w-4" /></button>}
                {rec.status !== 'paid' && <button onClick={() => setPaying([emp.id])} className="btn bg-gradient-to-r from-rose-500 to-fuchsia-600 px-3 text-white">Pay</button>}
              </div>
            </div>
          </div>
        ))}
        {!list.length && <Empty icon={Users} title="No employees found" text="Try a different search or department" />}
      </div>

      {/* desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="th w-10"><input type="checkbox" className="h-4 w-4 accent-pink-600" checked={pendingIds.length > 0 && pendingIds.every((id) => sel.includes(id))} onChange={(e) => setSel(e.target.checked ? pendingIds : [])} /></th>
              <th className="th">Employee</th><th className="th">Pay type</th><th className="th text-right">Basic</th><th className="th text-right">Absent</th><th className="th text-right">Overtime</th><th className="th text-right">Bonus</th><th className="th text-right">Deductions</th><th className="th text-right">Net pay</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="stagger divide-y divide-slate-100">
            {list.map(({ emp, rec, pay }) => (
              <tr key={emp.id} className="hover:bg-pink-50/30">
                <td className="td"><input type="checkbox" disabled={rec.status === 'paid'} checked={sel.includes(emp.id)} onChange={() => toggle(emp.id)} className="h-4 w-4 accent-pink-600 disabled:opacity-30" /></td>
                <td className="td">
                  <div className="flex items-center gap-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-xs font-bold text-white ${DEPT_COLOR[emp.department] || 'from-slate-500 to-slate-700'}`}>{initials(emp.name)}</span>
                    <div className="min-w-[150px]"><p className="whitespace-nowrap font-semibold text-ink-900">{emp.name}</p><p className="text-xs text-slate-500">{emp.code} · {emp.designation}</p></div>
                  </div>
                </td>
                <td className="td whitespace-nowrap text-slate-600">{emp.payType === 'daily' ? <span>Daily wage<span className="block text-xs text-slate-400">{money(emp.salary)} / day</span></span> : 'Monthly'}</td>
                <td className="td whitespace-nowrap text-right">{money(pay.base)}</td>
                <td className="td text-right">{rec.absentDays ? <span className="text-rose-600">{rec.absentDays}d <span className="block text-xs">−{Math.round(pay.absentCut).toLocaleString()}</span></span> : <span className="text-slate-400">—</span>}</td>
                <td className="td text-right">{rec.overtimeHours ? <span className="text-emerald-600">{rec.overtimeHours}h <span className="block text-xs">+{Math.round(pay.overtime).toLocaleString()}</span></span> : <span className="text-slate-400">—</span>}</td>
                <td className="td text-right">{rec.bonus ? <span className="text-emerald-600">+{rec.bonus.toLocaleString()}</span> : <span className="text-slate-400">—</span>}</td>
                <td className="td text-right">{pay.deductions ? <span className="text-rose-600">−{Math.round(pay.deductions).toLocaleString()}</span> : <span className="text-slate-400">—</span>}</td>
                <td className="td whitespace-nowrap text-right font-display text-base font-extrabold text-ink-900">{money(pay.net)}</td>
                <td className="td"><PayStatus rec={rec} /></td>
                <td className="td">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setSlip(emp.id)} title="Payslip" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><FileText className="h-4 w-4" /></button>
                    {rec.status !== 'paid' && <button onClick={() => setEdit(emp.id)} title="Edit attendance & deductions" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>}
                    {rec.status !== 'paid' ? <button onClick={() => setPaying([emp.id])} className="rounded-lg bg-gradient-to-r from-rose-500 to-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white shadow">Pay</button>
                      : <ConfirmButton onConfirm={() => { dispatch({ type: 'UNDO_PAY', month, id: emp.id }); toast('Payment reversed') }} armedLabel="Undo?" title="Undo payment" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><Undo2 className="h-4 w-4" /></ConfirmButton>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          {list.length > 0 && (
            <tfoot className="bg-slate-50 font-semibold">
              <tr><td className="td" /><td className="td" colSpan={7}>Total · {list.length} employees</td><td className="td text-right font-display text-base font-extrabold">{money(list.reduce((s, r) => s + r.pay.net, 0))}</td><td className="td" colSpan={2} /></tr>
            </tfoot>
          )}
        </table>
        {!list.length && <Empty icon={Users} title="No employees found" text="Try a different search or department" />}
      </div>

      {edit && <EditPay month={month} id={edit} onClose={() => setEdit(null)} />}
      {slip && <Payslip month={month} id={slip} onClose={() => setSlip(null)} />}
      {paying && <PayModal month={month} ids={paying} onClose={() => setPaying(null)} onDone={() => setSel([])} />}
    </div>
  )
}

function PayStatus({ rec }) {
  return rec.status === 'paid'
    ? <span className="chip bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-3 w-3" />Paid</span>
    : <span className="chip bg-amber-100 text-amber-700">Pending</span>
}

function EditPay({ month, id, onClose }) {
  const { state, dispatch } = useStore()
  const money = useMoney()
  const emp = state.employees.find((e) => e.id === id)
  const [f, setF] = useState(payRecord(state, month, id))
  const pay = calcPay(emp, f, state.settings)
  const num = (k) => (e) => setF({ ...f, [k]: Math.max(0, Number(e.target.value) || 0) })
  const save = (e) => {
    e.preventDefault()
    dispatch({ type: 'SET_PAY', month, id, patch: { absentDays: f.absentDays, overtimeHours: f.overtimeHours, bonus: f.bonus, advanceDeduction: Math.min(f.advanceDeduction, emp.advanceBalance || 0), otherDeduction: f.otherDeduction } })
    toast('Payroll updated'); onClose()
  }
  return (
    <Modal open onClose={onClose} title={`${emp.name} · ${monthLabel(month)}`}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Absent days (of ${state.settings.workingDays})`}><input type="number" min="0" max={state.settings.workingDays} className="input" value={f.absentDays} onChange={num('absentDays')} /></Field>
          <Field label="Overtime hours"><input type="number" min="0" className="input" value={f.overtimeHours} onChange={num('overtimeHours')} /></Field>
          <Field label="Bonus"><input type="number" min="0" className="input" value={f.bonus} onChange={num('bonus')} /></Field>
          <Field label="Other deduction"><input type="number" min="0" className="input" value={f.otherDeduction} onChange={num('otherDeduction')} /></Field>
          <Field label={`Advance deduction (balance ${money(emp.advanceBalance || 0)})`} className="col-span-2"><input type="number" min="0" max={emp.advanceBalance || 0} className="input" value={f.advanceDeduction} onChange={num('advanceDeduction')} /></Field>
        </div>
        <Breakdown emp={emp} pay={pay} />
        <button className="btn-primary w-full py-3">Save</button>
      </form>
    </Modal>
  )
}

function Breakdown({ emp, pay }) {
  const money = useMoney()
  const { state } = useStore()
  const line = (l, v, cls = '') => <div className={`flex justify-between ${cls}`}><span>{l}</span><span>{v}</span></div>
  return (
    <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
      {line(emp.payType === 'daily' ? `Daily wage × ${state.settings.workingDays} days` : 'Basic salary', money(pay.base))}
      {pay.absentCut > 0 && line(`Absent cut`, `− ${money(pay.absentCut)}`, 'text-rose-600')}
      {pay.overtime > 0 && line(`Overtime`, `+ ${money(pay.overtime)}`, 'text-emerald-600')}
      {pay.bonus > 0 && line('Bonus', `+ ${money(pay.bonus)}`, 'text-emerald-600')}
      {pay.deductions > 0 && line('Deductions', `− ${money(pay.deductions)}`, 'text-rose-600')}
      <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-ink-900"><span>Net pay</span><span>{money(pay.net)}</span></div>
    </div>
  )
}

function PayModal({ month, ids, onClose, onDone }) {
  const { state, dispatch } = useStore()
  const money = useMoney()
  const [method, setMethod] = useState(ids.length === 1 && state.employees.find((e) => e.id === ids[0])?.payType === 'daily' ? 'Cash' : 'Bank transfer')
  const items = ids.map((id) => { const emp = state.employees.find((e) => e.id === id); return { emp, pay: calcPay(emp, payRecord(state, month, id), state.settings) } }).filter((x) => x.emp)
  const total = items.reduce((s, x) => s + x.pay.net, 0)
  const confirm = () => { dispatch({ type: 'PAY_SALARY', month, ids, method }); toast(`${items.length} salar${items.length === 1 ? 'y' : 'ies'} paid`); onDone(); onClose() }
  return (
    <Modal open onClose={onClose} title={`Pay salaries · ${monthLabel(month)}`}>
      <div className="space-y-4">
        <div className="max-h-56 space-y-1 overflow-auto rounded-2xl ring-1 ring-slate-200">
          {items.map(({ emp, pay }) => <div key={emp.id} className="flex justify-between px-4 py-2 text-sm"><span>{emp.name}</span><b>{money(pay.net)}</b></div>)}
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-rose-500 to-fuchsia-600 p-4 text-white"><span className="font-semibold">{items.length} employee(s)</span><span className="font-display text-2xl font-extrabold">{money(total)}</span></div>
        <div role="group" aria-label="Payment method">
          <span className="label">Payment method</span>
          <div className="flex flex-wrap gap-2">{METHODS.map((m) => <button type="button" key={m} aria-pressed={method === m} onClick={() => setMethod(m)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 ${method === m ? 'bg-pink-50 text-pink-700 ring-pink-400' : 'ring-slate-200 hover:bg-slate-50'}`}>{m}</button>)}</div>
        </div>
        <button onClick={confirm} className="btn w-full bg-gradient-to-r from-rose-500 to-fuchsia-600 py-3 text-white shadow-lg"><CheckCircle2 className="h-4 w-4" />Confirm payment</button>
        <p className="text-center text-xs text-slate-500">Advance installments are deducted from each employee's advance balance. Logged in History.</p>
      </div>
    </Modal>
  )
}

function Payslip({ month, id, onClose }) {
  const { state } = useStore()
  const money = useMoney()
  const emp = state.employees.find((e) => e.id === id)
  const rec = payRecord(state, month, id)
  const pay = calcPay(emp, rec, state.settings)
  const row = (l, v) => <div className="flex justify-between gap-3 py-1"><span className="shrink-0 text-slate-500">{l}</span><span className="text-end font-semibold">{v}</span></div>
  return (
    <Modal open onClose={onClose} title="Payslip">
      <div id="payslip" className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
        <div className="bg-gradient-to-r from-rose-500 to-fuchsia-600 p-5 text-white">
          <p className="font-display text-lg font-extrabold">{state.settings.companyName}</p>
          <p className="text-xs text-white/80">{state.settings.address}</p>
          <p className="mt-3 text-sm font-semibold">Salary slip · {monthLabel(month)}</p>
        </div>
        <div className="space-y-4 p-5 text-sm">
          <div className="grid gap-x-6 sm:grid-cols-2">
            {row('Name', emp.name)}{row('Code', emp.code)}
            {row('Designation', emp.designation)}{row('Department', emp.department)}
            {row('CNIC', emp.cnic || '—')}{row('Days worked', `${pay.daysWorked} / ${state.settings.workingDays}`)}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="mb-1 text-xs font-bold uppercase text-emerald-700">Earnings</p>
              {row(emp.payType === 'daily' ? 'Wages' : 'Basic salary', money(pay.base))}
              {row(`Overtime (${rec.overtimeHours || 0}h)`, money(pay.overtime))}
              {row('Bonus', money(pay.bonus))}
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="mb-1 text-xs font-bold uppercase text-rose-700">Deductions</p>
              {row(`Absent (${rec.absentDays || 0} days)`, money(pay.absentCut))}
              {row('Advance', money(rec.advanceDeduction || 0))}
              {row('Other', money(rec.otherDeduction || 0))}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-ink-900 p-4 text-white"><span className="font-semibold">Net pay</span><span className="font-display text-2xl font-extrabold">{money(pay.net)}</span></div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>{rec.status === 'paid' ? `Paid by ${rec.method} · ${new Date(rec.paidAt).toLocaleDateString()}` : 'Not paid yet'}</span>
            <span>Advance balance: {money(Math.max(0, (emp.advanceBalance || 0) - (rec.status === 'paid' ? 0 : rec.advanceDeduction || 0)))}</span>
          </div>
        </div>
      </div>
      <button onClick={() => window.print()} className="btn-ghost mt-4 w-full"><Printer className="h-4 w-4" />Print payslip</button>
    </Modal>
  )
}

// ---------------------------------------------------------------- employees
const BLANK = { name: '', department: 'Production', designation: '', payType: 'monthly', salary: '', phone: '', cnic: '', joinDate: new Date().toISOString().slice(0, 10) }

function Employees() {
  const { state, dispatch } = useStore()
  const money = useMoney()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [adv, setAdv] = useState(null)
  const list = useMemo(() => state.employees.filter((e) => `${e.name} ${e.code} ${e.designation} ${e.department}`.toLowerCase().includes(q.toLowerCase())), [state.employees, q])
  const totalAdv = state.employees.reduce((s, e) => s + (e.advanceBalance || 0), 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto sm:min-w-[260px] sm:flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input ps-9" placeholder="Search employees" />
        </div>
        <span className="chip bg-amber-100 px-3 py-1.5 text-sm text-amber-800"><HandCoins className="h-4 w-4" />Advances outstanding: {money(totalAdv)}</span>
        <button onClick={() => setEdit({ ...BLANK })} className="btn-primary w-full sm:w-auto"><Plus className="h-4 w-4" />Add employee</button>
      </div>
      <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((e) => (
          <div key={e.id} className="card lift overflow-hidden">
            <div className={`relative h-16 bg-gradient-to-r ${DEPT_COLOR[e.department] || 'from-slate-500 to-slate-700'}`}>
              <span className="absolute end-3 top-3 chip bg-white/25 text-white backdrop-blur">{e.department}</span>
            </div>
            <div className="relative z-10 -mt-8 px-4 pb-4">
              <span className={`grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br text-xl font-extrabold text-white shadow-xl ring-4 ring-white ${DEPT_COLOR[e.department] || 'from-slate-500 to-slate-700'}`}>{initials(e.name)}</span>
              <p className="mt-2 text-lg font-bold text-ink-900">{e.name}</p>
              <p className="text-sm text-slate-500">{e.designation} · {e.code}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-500">{e.payType === 'daily' ? 'Daily wage' : 'Monthly salary'}</p><p className="font-display text-base font-extrabold text-ink-900">{money(e.salary)}</p></div>
                <div className={`rounded-xl p-2.5 ${e.advanceBalance ? 'bg-amber-50' : 'bg-slate-50'}`}><p className="text-slate-500">Advance balance</p><p className={`font-display text-base font-extrabold ${e.advanceBalance ? 'text-amber-700' : 'text-ink-900'}`}>{money(e.advanceBalance || 0)}</p></div>
              </div>
              <div className="mt-3 space-y-1 text-xs text-slate-500">
                <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{e.phone || '—'}</p>
                <p className="flex items-center gap-1.5"><IdCard className="h-3.5 w-3.5" />{e.cnic || '—'}</p>
                <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Joined {e.joinDate ? new Date(e.joinDate).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '—'}</p>
              </div>
              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                <button onClick={() => setAdv(e)} className="btn flex-1 bg-amber-50 py-2 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"><HandCoins className="h-4 w-4" />Advance</button>
                <button onClick={() => setEdit(e)} className="btn-ghost px-3 py-2" title="Edit"><Pencil className="h-4 w-4" /></button>
                <ConfirmButton onConfirm={() => { dispatch({ type: 'DELETE_EMPLOYEE', id: e.id }); toast(`${e.name} removed`) }} armedLabel="Remove?" title="Remove" className="btn-ghost px-3 py-2 text-rose-600"><Trash2 className="h-4 w-4" /></ConfirmButton>
              </div>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <div className="card"><Empty icon={Users} title="No employees found" /></div>}
      {edit && <EmployeeModal item={edit} onClose={() => setEdit(null)} />}
      {adv && <AdvanceModal emp={adv} onClose={() => setAdv(null)} />}
    </div>
  )
}

function EmployeeModal({ item, onClose }) {
  const { state, dispatch } = useStore()
  const [f, setF] = useState(item)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = (e) => { e.preventDefault(); dispatch({ type: 'SAVE_EMPLOYEE', item: { ...f, salary: Number(f.salary) || 0 } }); toast(item.id ? 'Employee updated' : 'Employee added'); onClose() }
  return (
    <Modal open onClose={onClose} title={item.id ? 'Edit employee' : 'Add employee'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" className="sm:col-span-2"><input required className="input" value={f.name} onChange={set('name')} /></Field>
          <Field label="Department"><select className="input" value={f.department} onChange={set('department')}>{state.departments.map((d) => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Designation"><input className="input" value={f.designation} onChange={set('designation')} placeholder="e.g. Machine Operator" /></Field>
        </div>
        <div role="group" aria-label="Pay type">
          <span className="label">Pay type</span>
          <div className="grid grid-cols-2 gap-2">
            {[['monthly', 'Monthly salary'], ['daily', 'Daily wage']].map(([k, l]) => <button type="button" key={k} aria-pressed={f.payType === k} onClick={() => setF({ ...f, payType: k })} className={`rounded-xl py-2.5 text-sm font-semibold ring-1 ${f.payType === k ? 'bg-pink-50 text-pink-700 ring-pink-400' : 'ring-slate-200 hover:bg-slate-50'}`}>{l}</button>)}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={f.payType === 'daily' ? `Wage per day (${state.settings.currency})` : `Monthly salary (${state.settings.currency})`}><input required type="number" min="0" className="input" value={f.salary} onChange={set('salary')} /></Field>
          <Field label="Joining date"><input type="date" className="input" value={f.joinDate} onChange={set('joinDate')} /></Field>
          <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} placeholder="03xx-xxxxxxx" /></Field>
          <Field label="CNIC"><input className="input" value={f.cnic} onChange={set('cnic')} placeholder="xxxxx-xxxxxxx-x" /></Field>
        </div>
        <button className="btn-primary w-full py-3">Save employee</button>
      </form>
    </Modal>
  )
}

function AdvanceModal({ emp, onClose }) {
  const { state, dispatch } = useStore()
  const money = useMoney()
  const [amount, setAmount] = useState('')
  const [inst, setInst] = useState(emp.installment || '')
  const [note, setNote] = useState('')
  const history = (state.advances || []).filter((a) => a.emp === emp.id).slice(0, 5)
  const save = (e) => {
    e.preventDefault()
    const a = Number(amount) || 0
    if (a <= 0) return
    dispatch({ type: 'GIVE_ADVANCE', id: emp.id, amount: a, installment: Number(inst) || 0, note })
    toast(`Advance of ${money(a)} given`); onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Advance · ${emp.name}`}>
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200"><span className="text-sm font-semibold text-amber-800">Current balance</span><span className="font-display text-xl font-extrabold text-amber-800">{money(emp.advanceBalance || 0)}</span></div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Advance amount"><input autoFocus required type="number" min="1" className="input py-3 text-lg" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Monthly installment"><input type="number" min="0" className="input py-3 text-lg" value={inst} onChange={(e) => setInst(e.target.value)} /></Field>
        </div>
        <Field label="Note (optional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Medical, wedding, school fees" /></Field>
        <button className="btn w-full bg-gradient-to-r from-amber-500 to-orange-600 py-3 text-white shadow-lg"><HandCoins className="h-4 w-4" />Give advance</button>
        <p className="text-center text-xs text-slate-500">The installment is deducted from salary each month until the balance is cleared.</p>
        {history.length > 0 && (
          <div className="rounded-2xl ring-1 ring-slate-200">
            <p className="border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase text-slate-500">Recent advances</p>
            {history.map((h) => <div key={h.id} className="flex justify-between px-4 py-2 text-sm"><span>{new Date(h.at).toLocaleDateString()}{h.note ? ` · ${h.note}` : ''}</span><b>{money(h.amount)}</b></div>)}
          </div>
        )}
      </form>
    </Modal>
  )
}
