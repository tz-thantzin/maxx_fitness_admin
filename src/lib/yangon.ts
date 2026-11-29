import { useLocale } from '../locales/locale'
import { myCalendar } from '../locales/my'

const zone = 'Asia/Yangon'
const dateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
const dayFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const weekdayFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short' })
const timeFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const numberFormatter = new Intl.NumberFormat('en-GB')

export const today = (date = new Date()) => {
  const parts = Object.fromEntries(dateFormatter.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function offsetDate(date: string, days: number) {
  const target = new Date(`${date}T00:00:00Z`)
  target.setUTCDate(target.getUTCDate() + days)
  return target.toISOString().slice(0, 10)
}

// Time inputs and API values continue to use a 24-hour time with Latin digits.
export const timeLabel = (value: string) => timeFormatter.format(new Date(value))
const asDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00+06:30` : value)
const asYangonDay = (value: string) => new Date(`${today(asDate(value))}T00:00:00Z`)

function myDigits(value: string) {
  return value.replace(/[0-9]/g, (digit) => myCalendar.digits[Number(digit)] ?? digit)
}

export function useYangonLabels() {
  const { language } = useLocale()
  if (language === 'en') {
    return {
      dayLabel: (value: string) => dayFormatter.format(asDate(value)),
      weekdayLabel: (value: string) => weekdayFormatter.format(asDate(value)),
      timeLabel,
      number: (value: number) => numberFormatter.format(value),
    }
  }
  return {
    dayLabel: (value: string) => {
      const day = asYangonDay(value)
      return `${myCalendar.weekdays[day.getUTCDay()]}၊ ${myDigits(String(day.getUTCDate()))} ${myCalendar.months[day.getUTCMonth()]} ${myDigits(String(day.getUTCFullYear()))}`
    },
    weekdayLabel: (value: string) => myCalendar.weekdays[asYangonDay(value).getUTCDay()],
    timeLabel: (value: string) => myDigits(timeLabel(value)),
    number: (value: number) => myDigits(numberFormatter.format(value)),
  }
}
