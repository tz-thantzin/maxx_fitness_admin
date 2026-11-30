export interface Trainer {
  id: string
  name: string
  specialties: string[]
  bio: string
  photo_url: string | null
}

export interface Slot {
  id: string
  trainer_id: string
  starts_at: string
  ends_at: string
}

export interface Booking {
  id: string
  slot_id: string
  trainer_id: string
  trainer_name: string
  starts_at: string
  ends_at: string
  status: 'confirmed' | 'cancelled'
  can_cancel: boolean
  cancelled_at: string | null
}

export interface Settings {
  duration_minutes: number
  lead_minutes: number
  cancellation_minutes: number
}

export interface User {
  id: string
  username?: string
  role: 'member' | StaffRole
}

export interface StaffTrainer extends Trainer {
  active: boolean
  default_capacity: number
}

export interface StaffSlot extends Slot {
  blocked: boolean
  reserved: boolean
  capacity: number
  reserved_count: number
}

export interface BookingDetails {
  booking: Booking & { created_at: string }
  member: { id: string; member_id: string | null; name: string | null; email: string | null; phone: string | null }
}

export type StaffBooking = Booking & {
  member?: Pick<MemberRecord, 'member_id' | 'name' | 'email' | 'phone'> | null
}

export interface MemberRecord {
  id: string
  member_id: string
  name: string
  email: string | null
  phone: string | null
  membership_status: 'active' | 'inactive' | 'suspended'
  expires_on: string | null
  pt_sessions_remaining: number | null
  activated_at: string | null
  temporary_password_expires_at: string | null
  version: number
}

export type MemberInput = Omit<MemberRecord, 'id' | 'member_id' | 'activated_at' | 'temporary_password_expires_at' | 'version'> & { version?: number }

export interface MemberCredentials { member_id: string; temporary_password: string }
export interface MemberSaveResult { member: MemberRecord; temporary_password?: string }

export type StaffRole = 'owner' | 'admin' | 'manager' | 'staff'
export interface StaffAccount { id: string; username: string; role: StaffRole }
