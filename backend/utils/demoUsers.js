/**
 * Shared demo account directory matching database/seeds/seedData.js.
 * Enables seamless authentication across Vercel serverless routes and offline/demo fallback mode.
 */

const DEMO_USERS = [
  {
    _id: 'demo-user-john',
    name: 'John Smith',
    email: 'john@nexus.ai',
    password: 'Pass@123',
    department: 'Engineering',
    role: 'Employee',
    phone: '+91 98765 43210',
    skills: ['React', 'Node.js', 'Python', 'AWS', 'Docker'],
    photo: '',
    status: 'online',
    leaveBalance: 15,
    attendanceRate: 96,
    burnoutRisk: 45,
    workHoursThisWeek: 48,
  },
  {
    _id: 'demo-user-priya',
    name: 'Priya Patel',
    email: 'priya@nexus.ai',
    password: 'Pass@123',
    department: 'HR',
    role: 'hr',
    phone: '+91 87654 32109',
    skills: ['Recruitment', 'Policy', 'Analytics', 'Excel', 'HRMS'],
    photo: '',
    status: 'away',
    leaveBalance: 18,
    attendanceRate: 99,
    burnoutRisk: 30,
    workHoursThisWeek: 42,
  },
  {
    _id: 'demo-user-admin',
    name: 'Admin User',
    email: 'admin@nexus.ai',
    password: 'Admin@123',
    department: 'Engineering',
    role: 'admin',
    phone: '+91 99999 00001',
    skills: ['Management', 'Strategy', 'Analytics', 'Leadership'],
    photo: '',
    status: 'online',
    leaveBalance: 20,
    attendanceRate: 98,
    burnoutRisk: 25,
    workHoursThisWeek: 44,
  },
  {
    _id: 'demo-user-rahul',
    name: 'Rahul Gupta',
    email: 'rahul@nexus.ai',
    password: 'Pass@123',
    department: 'Engineering',
    role: 'Team Lead',
    phone: '+91 76543 21098',
    skills: ['Python', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'OpenCV', 'FastAPI'],
    photo: '',
    status: 'online',
    leaveBalance: 12,
    attendanceRate: 94,
    burnoutRisk: 72,
    workHoursThisWeek: 58,
  },
];

function sanitizeUser(record) {
  const { password: _pw, ...publicUser } = record;
  return publicUser;
}

function findDemoUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  return DEMO_USERS.find((u) => u.email.toLowerCase() === normalized) || null;
}

function authenticateDemoUser(email, password) {
  const match = findDemoUserByEmail(email);
  if (!match) return { found: false, authenticated: false, user: null };
  if (String(password || '') !== match.password) {
    return { found: true, authenticated: false, user: null };
  }
  return { found: true, authenticated: true, user: sanitizeUser(match) };
}

module.exports = {
  DEMO_USERS,
  findDemoUserByEmail,
  authenticateDemoUser,
  sanitizeUser,
};
