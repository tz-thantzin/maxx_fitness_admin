import { api } from './client'
import type { Booking, BookingDetails, MemberCredentials, MemberInput, MemberRecord, MemberSaveResult, Settings, StaffAccount, StaffBooking, StaffRole, StaffSlot, StaffTrainer, User } from './types'

type Profile = Omit<StaffTrainer, 'id'>
export interface ScheduleInput { trainer_id: string; date: string; time: string; blocked: boolean; capacity: number }

export interface BulkSlotResult { created: number; skipped: { trainer_id: string; time: string }[] }

function query(values: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value) })
  return params.toString()
}

export const staffApi = {
  session: async () => (await api<{ user: User }>('/auth/session')).user,
  signIn: async (username: string, password: string) => (await api<{ user: User }>('/auth/signin', { method: 'POST', body: { username, password, client: 'staff' } })).user,
  signOut: () => api('/auth/signout', { method: 'POST' }),
  changePassword: (current_password: string, password: string) =>
    api<{ changed: boolean }>('/auth/staff/password/change', { method: 'POST', body: { current_password, password } }),
  accounts: async () => (await api<{ accounts: StaffAccount[] }>('/admin/staff-accounts')).accounts,
  createAccount: (username: string, role: StaffRole) =>
    api<{ account: StaffAccount; initial_password: string }>('/admin/staff-accounts', { method: 'POST', body: { username, role } }),
  resetAccountPassword: (id: string) =>
    api<{ account: StaffAccount; initial_password: string }>(`/admin/staff-accounts/${id}/reset-password`, { method: 'POST', body: {} }),
  deleteAccount: (id: string) => api<{ deleted: boolean }>(`/admin/staff-accounts/${id}`, { method: 'DELETE' }),
  members: (member_id: string, page: number) => api<{ members: MemberRecord[]; hasMore: boolean }>(`/admin/members?${query({ member_id, page: String(page) })}`),
  saveMember: (body: MemberInput, id?: string) =>
    api<MemberSaveResult>(`/admin/members${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body }),
  resetMemberPassword: (id: string) =>
    api<MemberCredentials>(`/admin/members/${id}/reset-password`, { method: 'POST', body: {} }),
  deleteMember: (id: string) => api<{ deleted: boolean }>(`/admin/members/${id}`, { method: 'DELETE' }),
  uploadPhoto: async (photo: Blob) => (await api<{ photo_url: string }>('/admin/trainer-photos', { method: 'POST', body: photo })).photo_url,
  trainers: async () => (await api<{ trainers: StaffTrainer[] }>('/admin/trainers')).trainers,
  saveTrainer: async (body: Profile, id?: string) => (await api<{ trainer: StaffTrainer }>(`/admin/trainers${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body })).trainer,
  deleteTrainer: (id: string) => api<{ deleted: boolean }>(`/admin/trainers/${id}`, { method: 'DELETE' }),
  availability: (date: string, trainer_id?: string) => api<{ slots: StaffSlot[]; settings: Settings }>(`/admin/availability?${query({ date, trainer_id })}`),
  saveSlot: async (body: ScheduleInput, id?: string) => (await api<{ slot: StaffSlot }>(`/admin/availability${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body })).slot,
  openSlots: (body: { trainer_ids: string[]; date: string; times: string[]; capacity?: number }) =>
    api<BulkSlotResult>('/admin/availability/bulk', { method: 'POST', body }),
  bookings: (filters: Record<string, string>) => api<{ bookings: StaffBooking[]; hasMore: boolean }>(`/admin/bookings?${query(filters)}`),
  booking: (id: string) => api<BookingDetails>(`/admin/bookings/${id}`),
  cancel: async (id: string) => (await api<{ booking: Booking }>(`/admin/bookings/${id}/cancel`, { method: 'POST' })).booking,
}
