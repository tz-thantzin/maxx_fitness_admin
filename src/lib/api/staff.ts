import { api } from './client'
import type { Booking, BookingDetails, MemberInput, MemberRecord, Settings, StaffSlot, StaffTrainer, User } from './types'

type Profile = Omit<StaffTrainer, 'id'>
export interface ScheduleInput { trainer_id: string; date: string; time: string; blocked: boolean; capacity: number }

function query(values: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value) })
  return params.toString()
}

export const staffApi = {
  session: async () => (await api<{ user: User }>('/auth/session')).user,
  signIn: async (email: string, password: string) => (await api<{ user: User }>('/auth/signin', { method: 'POST', body: { email, password, client: 'staff' } })).user,
  signOut: () => api('/auth/signout', { method: 'POST' }),
  members: (member_id: string, page: number) => api<{ members: MemberRecord[]; hasMore: boolean }>(`/admin/members?${query({ member_id, page: String(page) })}`),
  saveMember: async (body: MemberInput, id?: string) =>
    (await api<{ member: MemberRecord }>(`/admin/members${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body })).member,
  uploadPhoto: async (photo: Blob) => (await api<{ photo_url: string }>('/admin/trainer-photos', { method: 'POST', body: photo })).photo_url,
  trainers: async () => (await api<{ trainers: StaffTrainer[] }>('/admin/trainers')).trainers,
  saveTrainer: async (body: Profile, id?: string) => (await api<{ trainer: StaffTrainer }>(`/admin/trainers${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body })).trainer,
  availability: (date: string, trainer_id?: string) => api<{ slots: StaffSlot[]; settings: Settings }>(`/admin/availability?${query({ date, trainer_id })}`),
  saveSlot: async (body: ScheduleInput, id?: string) => (await api<{ slot: StaffSlot }>(`/admin/availability${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body })).slot,
  bookings: (filters: Record<string, string>) => api<{ bookings: Booking[]; hasMore: boolean }>(`/admin/bookings?${query(filters)}`),
  booking: (id: string) => api<BookingDetails>(`/admin/bookings/${id}`),
  cancel: async (id: string) => (await api<{ booking: Booking }>(`/admin/bookings/${id}/cancel`, { method: 'POST' })).booking,
}
