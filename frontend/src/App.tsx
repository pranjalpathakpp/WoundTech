import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Users,
  Stethoscope,
  FileText,
  Filter,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  Activity,
  CalendarDays,
  ListTodo,
  UserPlus,
  UserCircle,
  Notebook,
  AlertCircle,
  CheckCircle2,
  Moon,
  Sun,
  Pencil,
  Trash2,
} from 'lucide-react';

const API_BASE = 'http://localhost:4000/api';

interface Clinician {
  id: number;
  name: string;
  specialization?: string | null;
}

interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth?: string | null;
}

interface VisitRow {
  id: number;
  clinician_id: number;
  patient_id: number;
  visit_time: string;
  notes?: string | null;
  clinician_name: string;
  clinician_specialization?: string | null;
  patient_first_name: string;
  patient_last_name: string;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body?.error || res.statusText || 'Request failed';
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

function formatTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fullName(p: Patient) {
  return `${p.first_name} ${p.last_name}`;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function App() {
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [newClinicianName, setNewClinicianName] = useState('');
  const [newClinicianSpecialization, setNewClinicianSpecialization] = useState('');
  const [newClinicianEmail, setNewClinicianEmail] = useState('');
  const [newClinicianPhone, setNewClinicianPhone] = useState('');

  const [newPatientFirstName, setNewPatientFirstName] = useState('');
  const [newPatientLastName, setNewPatientLastName] = useState('');
  const [newPatientDob, setNewPatientDob] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [newPatientAddress, setNewPatientAddress] = useState('');

  const [selectedClinicianId, setSelectedClinicianId] = useState<number | ''>('');
  const [selectedPatientId, setSelectedPatientId] = useState<number | ''>('');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [visitNotes, setVisitNotes] = useState('');

  const [filterClinicianId, setFilterClinicianId] = useState<number | ''>('');
  const [filterPatientId, setFilterPatientId] = useState<number | ''>('');

  const [isSavingVisit, setIsSavingVisit] = useState(false);
  const [isCreatingClinician, setIsCreatingClinician] = useState(false);
  const [isCreatingPatient, setIsCreatingPatient] = useState(false);

  const [editingVisitId, setEditingVisitId] = useState<number | null>(null);

  const [activeView, setActiveView] = useState<'calendar' | 'list'>('calendar');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showAddForms, setShowAddForms] = useState<'clinician' | 'patient' | null>(null);
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [cliniciansRes, patientsRes, visitsRes] = await Promise.all([
          api<Clinician[]>('/clinicians'),
          api<Patient[]>('/patients'),
          api<VisitRow[]>('/visits'),
        ]);
        setClinicians(cliniciansRes);
        setPatients(patientsRes);
        setVisits(visitsRes);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredVisits = useMemo(() => {
    return visits.filter((v) => {
      if (filterClinicianId && v.clinician_id !== filterClinicianId) return false;
      if (filterPatientId && v.patient_id !== filterPatientId) return false;
      return true;
    });
  }, [visits, filterClinicianId, filterPatientId]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    const startingDayOfWeek = firstDay.getDay();
    const totalDays = lastDay.getDate();
    
    const days = [];
    
    for (let i = 0; i < startingDayOfWeek; i++) {
      const date = new Date(year, month, -startingDayOfWeek + i + 1);
      days.push({
        date,
        isCurrentMonth: false,
        visits: [],
      });
    }
    
    for (let i = 1; i <= totalDays; i++) {
      const date = new Date(year, month, i);
      const dayVisits = filteredVisits
        .filter(v => new Date(v.visit_time).toDateString() === date.toDateString())
        .sort((a, b) => new Date(a.visit_time).getTime() - new Date(b.visit_time).getTime());
      days.push({
        date,
        isCurrentMonth: true,
        visits: dayVisits,
      });
    }
    
    const remainingDays = 42 - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(year, month + 1, i);
      days.push({
        date,
        isCurrentMonth: false,
        visits: [],
      });
    }
    
    return days;
  }, [currentMonth, filteredVisits]);

  const visitsByDate = useMemo(() => {
    const grouped = new Map<string, VisitRow[]>();
    filteredVisits.forEach(visit => {
      const date = new Date(visit.visit_time).toDateString();
      if (!grouped.has(date)) {
        grouped.set(date, []);
      }
      grouped.get(date)!.push(visit);
    });
    return grouped;
  }, [filteredVisits]);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function resetVisitForm() {
    setSelectedClinicianId('');
    setSelectedPatientId('');
    setVisitDate('');
    setVisitTime('');
    setVisitNotes('');
    setEditingVisitId(null);
  }

  function startEditingVisit(visit: VisitRow) {
    setEditingVisitId(visit.id);
    setSelectedClinicianId(visit.clinician_id);
    setSelectedPatientId(visit.patient_id);
    const d = new Date(visit.visit_time);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const h = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      setVisitDate(`${y}-${m}-${day}`);
      setVisitTime(`${h}:${min}`);
    }
    setVisitNotes(visit.notes ?? '');
    setSuccessMessage('Editing existing visit – adjust details and click Update.');
    setTimeout(() => setSuccessMessage(null), 3000);
  }

  async function handleCreateClinician(e: React.FormEvent) {
    e.preventDefault();
    if (!newClinicianName.trim()) return;
    try {
      setIsCreatingClinician(true);
      const created = await api<Clinician>('/clinicians', {
        method: 'POST',
        body: JSON.stringify({
          name: newClinicianName.trim(),
          specialization: newClinicianSpecialization.trim() || undefined,
        }),
      });
      setClinicians((prev) => [created, ...prev]);
      setNewClinicianName('');
      setNewClinicianSpecialization('');
      setNewClinicianEmail('');
      setNewClinicianPhone('');
      setShowAddForms(null);
      setSuccessMessage('Clinician added successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsCreatingClinician(false);
    }
  }

  async function handleCreatePatient(e: React.FormEvent) {
    e.preventDefault();
    if (!newPatientFirstName.trim() || !newPatientLastName.trim()) return;
    try {
      setIsCreatingPatient(true);
      const created = await api<Patient>('/patients', {
        method: 'POST',
        body: JSON.stringify({
          first_name: newPatientFirstName.trim(),
          last_name: newPatientLastName.trim(),
          date_of_birth: newPatientDob || undefined,
        }),
      });
      setPatients((prev) => [created, ...prev]);
      setNewPatientFirstName('');
      setNewPatientLastName('');
      setNewPatientDob('');
      setNewPatientPhone('');
      setNewPatientAddress('');
      setShowAddForms(null);
      setSuccessMessage('Patient added successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsCreatingPatient(false);
    }
  }

  async function handleCreateVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClinicianId || !selectedPatientId || !visitDate || !visitTime) return;
    
    const dateTime = new Date(`${visitDate}T${visitTime}`);
    
    try {
      setIsSavingVisit(true);
      const created = await api<VisitRow>('/visits', {
        method: 'POST',
        body: JSON.stringify({
          clinician_id: selectedClinicianId,
          patient_id: selectedPatientId,
          visit_time: dateTime.toISOString(),
          notes: visitNotes.trim() || undefined,
        }),
      });

      const clinician = clinicians.find((c) => c.id === created.clinician_id);
      const patient = patients.find((p) => p.id === created.patient_id);

      setVisits((prev) => [
        {
          ...created,
          clinician_name: clinician?.name ?? 'Unknown',
          clinician_specialization: clinician?.specialization ?? null,
          patient_first_name: patient?.first_name ?? 'Unknown',
          patient_last_name: patient?.last_name ?? '',
        },
        ...prev,
      ]);

      setVisitNotes('');
      setVisitDate('');
      setVisitTime('');
      setSuccessMessage('Visit scheduled successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSavingVisit(false);
    }
  }

  async function handleUpdateVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingVisitId || !selectedClinicianId || !selectedPatientId || !visitDate || !visitTime) {
      return;
    }

    const dateTime = new Date(`${visitDate}T${visitTime}`);

    try {
      setIsSavingVisit(true);
      const updated = await api<VisitRow>(`/visits/${editingVisitId}`, {
        method: 'PUT',
        body: JSON.stringify({
          clinician_id: selectedClinicianId,
          patient_id: selectedPatientId,
          visit_time: dateTime.toISOString(),
          notes: visitNotes.trim() || undefined,
        }),
      });

      const clinician = clinicians.find((c) => c.id === updated.clinician_id);
      const patient = patients.find((p) => p.id === updated.patient_id);

      setVisits((prev) =>
        prev.map((v) =>
          v.id === updated.id
            ? {
                ...updated,
                clinician_name: clinician?.name ?? 'Unknown',
                clinician_specialization: clinician?.specialization ?? null,
                patient_first_name: patient?.first_name ?? 'Unknown',
                patient_last_name: patient?.last_name ?? '',
              }
            : v,
        ),
      );

      resetVisitForm();
      setSuccessMessage('Visit updated successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSavingVisit(false);
    }
  }

  async function handleDeleteVisit(visitId: number) {
    const confirmed = window.confirm('Are you sure you want to delete this visit?');
    if (!confirmed) return;

    try {
      await api<{ success: boolean }>(`/visits/${visitId}`, { method: 'DELETE' });
      setVisits((prev) => prev.filter((v) => v.id !== visitId));
      if (editingVisitId === visitId) {
        resetVisitForm();
      }
      setSuccessMessage('Visit deleted');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const getVisitsForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    return filteredVisits.filter(v => 
      new Date(v.visit_time).toDateString() === selectedDate.toDateString()
    ).sort((a, b) => 
      new Date(a.visit_time).getTime() - new Date(b.visit_time).getTime()
    );
  }, [selectedDate, filteredVisits]);

  const theme = {
    bg: 'bg-[#0f0f0f]',
    card: 'bg-[#1e1e1e]',
    cardHover: 'hover:bg-[#2a2a2a]',
    border: 'border-[#2a2a2a]',
    text: 'text-gray-200',
    textMuted: 'text-gray-400',
    textDim: 'text-gray-500',
    input: 'bg-[#2a2a2a] border-[#3a3a3a] text-gray-200 focus:border-purple-500',
    button: 'bg-[#2a2a2a] hover:bg-[#3a3a3a] text-gray-300',
    accent: 'bg-purple-600 hover:bg-purple-700',
    accentLight: 'bg-purple-900/30 text-purple-300',
  };

  return (
    <div className={`min-h-screen ${darkMode ? theme.bg : 'bg-gray-50'} ${darkMode ? 'text-gray-200' : 'text-gray-900'} transition-colors`}>
      <div className={`border-b ${darkMode ? 'border-[#2a2a2a] bg-[#1a1a1a]/80' : 'border-gray-200 bg-white/80'} backdrop-blur-xl sticky top-0 z-10`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-purple-800 shadow-lg">
                <CalendarIcon className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Visit schedule</h1>
                <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Calender</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className={`rounded-lg p-2 ${darkMode ? 'bg-[#2a2a2a] text-gray-300' : 'bg-gray-100 text-gray-600'} hover:opacity-80`}
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              
              <div className={`flex items-center gap-1 rounded-lg ${darkMode ? 'bg-[#2a2a2a]' : 'bg-gray-100'} p-1`}>
                <button
                  onClick={() => setActiveView('calendar')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    activeView === 'calendar' 
                      ? darkMode ? 'bg-purple-600 text-white' : 'bg-white text-gray-900 shadow' 
                      : darkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Calendar
                </button>
                <button
                  onClick={() => setActiveView('list')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    activeView === 'list' 
                      ? darkMode ? 'bg-purple-600 text-white' : 'bg-white text-gray-900 shadow' 
                      : darkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <ListTodo className="h-3.5 w-3.5" />
                  List
                </button>
              </div>
              
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                darkMode ? 'bg-emerald-900/30 text-emerald-300 ring-1 ring-emerald-800' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              }`}>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"></span>
                Live
              </span>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        
        {successMessage && (
          <div className={`mb-4 flex items-center gap-2 rounded-lg px-4 py-3 text-sm ${
            darkMode ? 'bg-emerald-900/30 text-emerald-300 ring-1 ring-emerald-800' : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
          } animate-slideDown`}>
            <CheckCircle2 className="h-4 w-4" />
            {successMessage}
          </div>
        )}
        {error && (
          <div className={`mb-4 flex items-center gap-2 rounded-lg px-4 py-3 text-sm ${
            darkMode ? 'bg-red-900/30 text-red-300 ring-1 ring-red-800' : 'bg-red-50 text-red-700 ring-1 ring-red-200'
          }`}>
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}

        <div className="mb-6 grid gap-4 sm:grid-cols-4">
          {[
            { label: 'Clinicians', value: clinicians.length, icon: Stethoscope, color: 'blue' },
            { label: 'Patients', value: patients.length, icon: Users, color: 'emerald' },
            { 
              label: "Today's Visits", 
              value: visits.filter(v => new Date(v.visit_time).toDateString() === new Date().toDateString()).length,
              icon: Activity,
              color: 'amber'
            },
            { 
              label: 'This Month', 
              value: visits.filter(v => {
                const d = new Date(v.visit_time);
                const now = new Date();
                return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
              }).length,
              icon: CalendarIcon,
              color: 'purple'
            }
          ].map((stat, idx) => {
            const iconBgClass = darkMode
              ? (stat.color === 'blue' ? 'bg-blue-900/30' : stat.color === 'emerald' ? 'bg-emerald-900/30' : stat.color === 'amber' ? 'bg-amber-900/30' : 'bg-purple-900/30')
              : (stat.color === 'blue' ? 'bg-blue-100' : stat.color === 'emerald' ? 'bg-emerald-100' : stat.color === 'amber' ? 'bg-amber-100' : 'bg-purple-100');
            const iconColorClass = darkMode
              ? (stat.color === 'blue' ? 'text-blue-400' : stat.color === 'emerald' ? 'text-emerald-400' : stat.color === 'amber' ? 'text-amber-400' : 'text-purple-400')
              : (stat.color === 'blue' ? 'text-blue-600' : stat.color === 'emerald' ? 'text-emerald-600' : stat.color === 'amber' ? 'text-amber-600' : 'text-purple-600');
            return (
            <div key={idx} className={`group rounded-xl ${darkMode ? theme.card : 'bg-white'} p-4 shadow-sm ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'} transition hover:shadow-md`}>
              <div className="flex items-center gap-3">
                <div className={`rounded-lg p-2 transition ${iconBgClass}`}>
                  <stat.icon className={`h-5 w-5 ${iconColorClass}`} />
                </div>
                <div>
                  <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</p>
                  <p className={`text-2xl font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                </div>
              </div>
            </div>
          );})}
        </div>

        <div className="grid gap-6 lg:grid-cols-[400px,1fr]">
          <div className="space-y-4">
            <div className={`rounded-2xl ${darkMode ? theme.card : 'bg-white'} p-5 shadow-xl ${darkMode ? 'shadow-black/20' : 'shadow-gray-200/50'} ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
              <div className="mb-4 flex items-center gap-2">
                <div className="rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 p-1.5">
                  <PlusCircle className="h-4 w-4 text-white" />
                </div>
                <h2 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Schedule New Visit</h2>
              </div>
              
              <form
                onSubmit={editingVisitId ? handleUpdateVisit : handleCreateVisit}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`mb-1.5 block text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      <User className="mr-1 inline h-3 w-3" />
                      Clinician
                    </label>
                    <select
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500`}
                      value={selectedClinicianId || ''}
                      onChange={(e) => setSelectedClinicianId(e.target.value ? Number(e.target.value) : '')}
                    >
                      <option value="">Select</option>
                      {clinicians.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={`mb-1.5 block text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      <UserCircle className="mr-1 inline h-3 w-3" />
                      Patient
                    </label>
                    <select
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500`}
                      value={selectedPatientId || ''}
                      onChange={(e) => setSelectedPatientId(e.target.value ? Number(e.target.value) : '')}
                    >
                      <option value="">Select</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {fullName(p)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`mb-1.5 block text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Date</label>
                    <input
                      type="date"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500 ${darkMode ? 'input-picker-dark' : ''}`}
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className={`mb-1.5 block text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Time</label>
                    <input
                      type="time"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500 ${darkMode ? 'input-picker-dark' : ''}`}
                      value={visitTime}
                      onChange={(e) => setVisitTime(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={`mb-1.5 block text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    <FileText className="mr-1 inline h-3 w-3" />
                    Notes (optional)
                  </label>
                  <textarea
                    className={`min-h-[60px] w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm focus:border-purple-500 focus:ring-purple-500`}
                    placeholder="Add any notes about the visit..."
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={
                      !selectedClinicianId || !selectedPatientId || !visitDate || !visitTime || isSavingVisit
                    }
                    className="flex-1 rounded-lg bg-gradient-to-r from-purple-600 to-purple-800 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-purple-900/30 transition hover:from-purple-700 hover:to-purple-900 hover:shadow-xl disabled:opacity-50"
                  >
                    {isSavingVisit
                      ? editingVisitId
                        ? 'Updating...'
                        : 'Scheduling...'
                      : editingVisitId
                        ? 'Update Visit'
                        : 'Schedule Visit'}
                  </button>
                  {editingVisitId && (
                    <button
                      type="button"
                      onClick={resetVisitForm}
                      className={`rounded-lg px-3 py-2 text-xs font-medium ${
                        darkMode
                          ? 'bg-[#2a2a2a] text-gray-300 hover:bg-[#3a3a3a]'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className={`rounded-2xl ${darkMode ? theme.card : 'bg-white'} p-5 shadow-xl ${darkMode ? 'shadow-black/20' : 'shadow-gray-200/50'} ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className={`text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Quick Add</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowAddForms(showAddForms === 'clinician' ? null : 'clinician')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      showAddForms === 'clinician'
                        ? darkMode ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-700'
                        : darkMode ? 'bg-[#2a2a2a] text-gray-400 hover:bg-[#3a3a3a]' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    + Clinician
                  </button>
                  <button
                    onClick={() => setShowAddForms(showAddForms === 'patient' ? null : 'patient')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      showAddForms === 'patient'
                        ? darkMode ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-700'
                        : darkMode ? 'bg-[#2a2a2a] text-gray-400 hover:bg-[#3a3a3a]' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    + Patient
                  </button>
                </div>
              </div>

              {showAddForms === 'clinician' && (
                <form onSubmit={handleCreateClinician} className="mt-4 space-y-3 animate-slideDown">
                  <input
                    type="text"
                    placeholder="Full name *"
                    className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                    value={newClinicianName}
                    onChange={(e) => setNewClinicianName(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Specialization"
                    className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                    value={newClinicianSpecialization}
                    onChange={(e) => setNewClinicianSpecialization(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="email"
                      placeholder="Email"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newClinicianEmail}
                      onChange={(e) => setNewClinicianEmail(e.target.value)}
                    />
                    <input
                      type="tel"
                      placeholder="Phone"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newClinicianPhone}
                      onChange={(e) => setNewClinicianPhone(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!newClinicianName.trim() || isCreatingClinician}
                    className="w-full rounded-lg bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700"
                  >
                    {isCreatingClinician ? 'Adding...' : 'Add Clinician'}
                  </button>
                </form>
              )}

              {showAddForms === 'patient' && (
                <form onSubmit={handleCreatePatient} className="mt-4 space-y-3 animate-slideDown">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="First name *"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newPatientFirstName}
                      onChange={(e) => setNewPatientFirstName(e.target.value)}
                      required
                    />
                    <input
                      type="text"
                      placeholder="Last name *"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newPatientLastName}
                      onChange={(e) => setNewPatientLastName(e.target.value)}
                      required
                    />
                  </div>
                  <input
                    type="date"
                    placeholder="Date of birth"
                    className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm ${darkMode ? 'input-picker-dark' : ''}`}
                    value={newPatientDob}
                    onChange={(e) => setNewPatientDob(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      placeholder="Phone"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newPatientPhone}
                      onChange={(e) => setNewPatientPhone(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Address"
                      className={`w-full rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-2 text-sm`}
                      value={newPatientAddress}
                      onChange={(e) => setNewPatientAddress(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!newPatientFirstName.trim() || !newPatientLastName.trim() || isCreatingPatient}
                    className="w-full rounded-lg bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700"
                  >
                    {isCreatingPatient ? 'Adding...' : 'Add Patient'}
                  </button>
                </form>
              )}
            </div>

            <div className={`rounded-2xl ${darkMode ? theme.card : 'bg-white'} p-5 shadow-xl ${darkMode ? 'shadow-black/20' : 'shadow-gray-200/50'} ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
              <h3 className={`mb-3 text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Today's Schedule</h3>
              <div className="space-y-2">
                {visits.filter(v => {
                  const today = new Date().toDateString();
                  return new Date(v.visit_time).toDateString() === today;
                }).length > 0 ? (
                  visits
                    .filter(v => new Date(v.visit_time).toDateString() === new Date().toDateString())
                    .sort((a, b) => new Date(a.visit_time).getTime() - new Date(b.visit_time).getTime())
                    .slice(0, 3)
                    .map(visit => (
                      <div key={visit.id} className={`flex items-center gap-2 rounded-lg ${darkMode ? 'bg-[#2a2a2a]' : 'bg-gray-50'} p-2 text-xs`}>
                        <Clock className={`h-3 w-3 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                        <span className={`font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{formatTime(visit.visit_time)}</span>
                        <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>{visit.clinician_name}</span>
                        <span className={darkMode ? 'text-gray-500' : 'text-gray-400'}>with</span>
                        <span className={`font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{visit.patient_first_name}</span>
                      </div>
                    ))
                ) : (
                  <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>No visits scheduled for today</p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`rounded-xl ${darkMode ? theme.card : 'bg-white'} p-3 shadow-sm ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
              <div className="flex flex-wrap items-center gap-3">
                <Filter className={`h-4 w-4 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                <select
                  className={`rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-1.5 text-sm`}
                  value={filterClinicianId || ''}
                  onChange={(e) => setFilterClinicianId(e.target.value ? Number(e.target.value) : '')}
                >
                  <option value="">All Clinicians</option>
                  {clinicians.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select
                  className={`rounded-lg ${darkMode ? theme.input : 'border-gray-200 bg-gray-50'} px-3 py-1.5 text-sm`}
                  value={filterPatientId || ''}
                  onChange={(e) => setFilterPatientId(e.target.value ? Number(e.target.value) : '')}
                >
                  <option value="">All Patients</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{fullName(p)}</option>
                  ))}
                </select>
                <span className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                  {filteredVisits.length} visit{filteredVisits.length !== 1 ? 's' : ''}
                </span>
              </div>
            </div>

            {activeView === 'calendar' && (
              <div className={`rounded-2xl ${darkMode ? theme.card : 'bg-white'} shadow-xl ${darkMode ? 'shadow-black/20' : 'shadow-gray-200/50'} ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
                <div className={`border-b ${darkMode ? 'border-[#2a2a2a]' : 'border-gray-100'} p-4`}>
                  <div className="flex items-center justify-between">
                    <h2 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      {currentMonth.toLocaleDateString('default', { month: 'long', year: 'numeric' })}
                    </h2>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))}
                        className={`rounded-lg p-1.5 ${darkMode ? 'hover:bg-[#2a2a2a]' : 'hover:bg-gray-100'}`}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setCurrentMonth(new Date())}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium ${darkMode ? 'hover:bg-[#2a2a2a]' : 'hover:bg-gray-100'}`}
                      >
                        Today
                      </button>
                      <button
                        onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))}
                        className={`rounded-lg p-1.5 ${darkMode ? 'hover:bg-[#2a2a2a]' : 'hover:bg-gray-100'}`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  <div className="mb-2 grid grid-cols-7 gap-1">
                    {weekDays.map(day => (
                      <div key={day} className={`text-center text-xs font-medium ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                        {day}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((day, index) => {
                      const isToday = day.date.toDateString() === new Date().toDateString();
                      const isSelected = selectedDate?.toDateString() === day.date.toDateString();
                      
                      return (
                        <button
                          key={index}
                          onClick={() => setSelectedDate(day.date)}
                          className={`group relative min-h-[90px] rounded-lg p-1 text-left transition ${
                            !day.isCurrentMonth ? 'opacity-40' : ''
                          } ${
                            isSelected 
                              ? darkMode ? 'ring-2 ring-purple-500 bg-purple-900/20' : 'ring-2 ring-purple-500 bg-purple-50'
                              : darkMode ? 'hover:bg-[#2a2a2a]' : 'hover:bg-gray-50'
                          }`}
                        >
                          <span className={`absolute right-1 top-1 text-xs ${
                            isToday ? 'font-bold text-purple-500' : darkMode ? 'text-gray-400' : 'text-gray-600'
                          }`}>
                            {day.date.getDate()}
                          </span>
                          
                          <div className="mt-5 space-y-0.5">
                            {day.visits.slice(0, 3).map((visit, i) => (
                              <div
                                key={i}
                                className="flex items-center gap-1 rounded bg-purple-600 px-1 py-0.5 text-[10px] font-medium text-white truncate"
                                title={`${formatTime(visit.visit_time)} - ${visit.clinician_name} with ${visit.patient_first_name}`}
                              >
                                <span className="shrink-0">{formatTime(visit.visit_time)}</span>
                                <span className="truncate">· {getInitials(visit.clinician_name)}</span>
                              </div>
                            ))}
                            {day.visits.length > 3 && (
                              <div className={`text-[9px] ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                                +{day.visits.length - 3} more
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedDate && (
                  <div className={`border-t ${darkMode ? 'border-[#2a2a2a]' : 'border-gray-100'} p-4`}>
                    <h3 className={`mb-3 text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                      Visits for {selectedDate.toLocaleDateString('default', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-auto">
                      {getVisitsForSelectedDate.length > 0 ? (
                        getVisitsForSelectedDate.map(visit => (
                          <div key={visit.id} className={`flex items-center gap-3 rounded-lg ${darkMode ? 'bg-[#2a2a2a]' : 'bg-gray-50'} p-3`}>
                            <div className="min-w-[60px] rounded-md bg-purple-600 px-2 py-1 text-center">
                              <span className="text-xs font-medium text-white">
                                {formatTime(visit.visit_time)}
                              </span>
                            </div>
                            <div className="flex-1">
                              <p className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-900'}`}>
                                {visit.clinician_name} · {visit.patient_first_name} {visit.patient_last_name}
                              </p>
                              {visit.notes && (
                                <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{visit.notes}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditingVisit(visit)}
                                className={`rounded-md p-1.5 text-xs ${
                                  darkMode
                                    ? 'bg-[#2a2a2a] text-gray-300 hover:bg-[#3a3a3a]'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteVisit(visit.id)}
                                className={`rounded-md p-1.5 text-xs ${
                                  darkMode
                                    ? 'bg-red-900/40 text-red-300 hover:bg-red-900/70'
                                    : 'bg-red-50 text-red-600 hover:bg-red-100'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className={`text-sm ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>No visits scheduled for this date</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeView === 'list' && (
              <div className={`rounded-2xl ${darkMode ? theme.card : 'bg-white'} shadow-xl ${darkMode ? 'shadow-black/20' : 'shadow-gray-200/50'} ring-1 ${darkMode ? 'ring-[#2a2a2a]' : 'ring-gray-200'}`}>
                <div className={`border-b ${darkMode ? 'border-[#2a2a2a]' : 'border-gray-100'} p-4`}>
                  <h2 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>All Visits</h2>
                </div>
                
                <div className="p-4">
                  {loading ? (
                    <div className="flex h-64 items-center justify-center">
                      <div className="h-8 w-8 animate-spin rounded-full border-3 border-purple-200 border-t-purple-600"></div>
                    </div>
                  ) : filteredVisits.length === 0 ? (
                    <div className="flex h-64 flex-col items-center justify-center gap-2 text-center">
                      <CalendarIcon className={`h-12 w-12 ${darkMode ? 'text-gray-600' : 'text-gray-300'}`} />
                      <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>No visits scheduled</p>
                      <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>Schedule a visit to get started</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {Array.from(visitsByDate.entries())
                        .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
                        .map(([date, dayVisits]) => (
                          <div key={date} className={`rounded-lg ${darkMode ? 'border-[#2a2a2a]' : 'border-gray-100'} border`}>
                            <div className={`${darkMode ? 'bg-[#2a2a2a]' : 'bg-gray-50'} px-4 py-2 rounded-t-lg`}>
                              <p className={`text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                                {new Date(date).toLocaleDateString('default', { 
                                  weekday: 'long', 
                                  month: 'long', 
                                  day: 'numeric' 
                                })}
                              </p>
                            </div>
                            <div className={`divide-y ${darkMode ? 'divide-[#2a2a2a]' : 'divide-gray-100'}`}>
                              {dayVisits
                                .sort((a, b) => new Date(a.visit_time).getTime() - new Date(b.visit_time).getTime())
                                .map(visit => (
                                  <div key={visit.id} className={`p-4 transition ${darkMode ? 'hover:bg-[#2a2a2a]' : 'hover:bg-gray-50'}`}>
                                    <div className="flex items-start gap-4">
                                      <div className="min-w-[80px] rounded-md bg-purple-600 px-2 py-1 text-center">
                                        <span className="text-xs font-medium text-white">
                                          {formatTime(visit.visit_time)}
                                        </span>
                                      </div>
                                      <div className="flex-1">
                                        <div className="mb-1 flex items-center gap-2">
                                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                            darkMode ? 'bg-purple-900/30 text-purple-300' : 'bg-purple-100 text-purple-700'
                                          }`}>
                                            <Stethoscope className="h-3 w-3" />
                                            {visit.clinician_name}
                                          </span>
                                          <span className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>→</span>
                                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                            darkMode ? 'bg-purple-900/30 text-purple-300' : 'bg-purple-100 text-purple-700'
                                          }`}>
                                            <UserCircle className="h-3 w-3" />
                                            {visit.patient_first_name} {visit.patient_last_name}
                                          </span>
                                        </div>
                                        {visit.notes && (
                                          <p className={`flex items-start gap-1.5 text-xs ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                            <Notebook className={`mt-0.5 h-3 w-3 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                                            <span>{visit.notes}</span>
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => startEditingVisit(visit)}
                                          className={`rounded-md p-1.5 text-xs ${
                                            darkMode
                                              ? 'bg-[#2a2a2a] text-gray-300 hover:bg-[#3a3a3a]'
                                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                          }`}
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteVisit(visit.id)}
                                          className={`rounded-md p-1.5 text-xs ${
                                            darkMode
                                              ? 'bg-red-900/40 text-red-300 hover:bg-red-900/70'
                                              : 'bg-red-50 text-red-600 hover:bg-red-100'
                                          }`}
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <style>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slideDown {
          animation: slideDown 0.2s ease-out;
        }
        .dark ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .dark ::-webkit-scrollbar-track {
          background: #1a1a1a;
        }
        .dark ::-webkit-scrollbar-thumb {
          background: #4a4a4a;
          border-radius: 4px;
        }
        .dark ::-webkit-scrollbar-thumb:hover {
          background: #5a5a5a;
        }
      `}</style>
    </div>
  );
}

export default App;