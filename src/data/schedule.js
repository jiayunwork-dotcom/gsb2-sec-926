// route A：北岸到南岸；route B：南岸到北岸。时间为本地时间，24 小时制。
export const SCHEDULE = [
  { id: 'A-0630', route: 'A', depart: '06:30' },
  { id: 'A-0800', route: 'A', depart: '08:00' },
  { id: 'A-1000', route: 'A', depart: '10:00' },
  { id: 'A-1230', route: 'A', depart: '12:30' },
  { id: 'A-1500', route: 'A', depart: '15:00' },
  { id: 'A-1730', route: 'A', depart: '17:30' },
  { id: 'A-1930', route: 'A', depart: '19:30' },
  { id: 'B-0700', route: 'B', depart: '07:00' },
  { id: 'B-0900', route: 'B', depart: '09:00' },
  { id: 'B-1100', route: 'B', depart: '11:00' },
  { id: 'B-1330', route: 'B', depart: '13:30' },
  { id: 'B-1530', route: 'B', depart: '15:30' },
  { id: 'B-1800', route: 'B', depart: '18:00' },
  { id: 'B-2000', route: 'B', depart: '20:00' }
]

export const ROUTE_NAMES = { A: '北岸 → 南岸', B: '南岸 → 北岸' }
