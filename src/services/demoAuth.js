export const QUICK_FILL_ACCOUNTS = [
  {
    id: 'employee',
    label: 'Employee',
    name: 'John Smith',
    email: 'john@nexus.ai',
    password: 'Pass@123',
    role: 'Employee',
    department: 'Engineering',
    phone: '+91 98765 43210',
    skills: ['React', 'Node.js', 'Python', 'AWS', 'Docker'],
    leaveBalance: 15,
    attendanceRate: 96,
    burnoutRisk: 45,
    workHoursThisWeek: 48,
  },
  {
    id: 'hr',
    label: 'HR Manager',
    name: 'Priya Patel',
    email: 'priya@nexus.ai',
    password: 'Pass@123',
    role: 'hr',
    department: 'HR',
    phone: '+91 87654 32109',
    skills: ['Recruitment', 'Policy', 'Analytics', 'Excel', 'HRMS'],
    leaveBalance: 18,
    attendanceRate: 99,
    burnoutRisk: 30,
    workHoursThisWeek: 42,
  },
  {
    id: 'admin',
    label: 'IT Admin',
    name: 'Admin User',
    email: 'admin@nexus.ai',
    password: 'Admin@123',
    role: 'admin',
    department: 'Engineering',
    phone: '+91 99999 00001',
    skills: ['Management', 'Strategy', 'Analytics', 'Leadership'],
    leaveBalance: 20,
    attendanceRate: 98,
    burnoutRisk: 25,
    workHoursThisWeek: 44,
  },
];

const EXTRA_SEED_ACCOUNTS = [
  {
    id: 'lead',
    label: 'ML Lead',
    name: 'Rahul Gupta',
    email: 'rahul@nexus.ai',
    password: 'Pass@123',
    role: 'Team Lead',
    department: 'Engineering',
    phone: '+91 76543 21098',
    skills: ['Python', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'OpenCV', 'FastAPI'],
    leaveBalance: 12,
    attendanceRate: 94,
    burnoutRisk: 72,
    workHoursThisWeek: 58,
  },
];

const ALL_SEEDED = [...QUICK_FILL_ACCOUNTS, ...EXTRA_SEED_ACCOUNTS];

export function resolveDemoLogin(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const matched = ALL_SEEDED.find((acc) => acc.email.toLowerCase() === normalizedEmail);

  if (matched) {
    if (String(password || '') !== matched.password) {
      return { knownAccount: true, valid: false, user: null };
    }
    const { password: _pw, label: _lbl, id: _id, ...profile } = matched;
    return {
      knownAccount: true,
      valid: true,
      user: {
        _id: `demo-${matched.id}`,
        ...profile,
        photo: '',
        status: 'online',
      },
    };
  }

  const isAdmin = normalizedEmail.includes('admin');
  const isHr = !isAdmin && (normalizedEmail.includes('hr') || normalizedEmail.startsWith('priya'));
  return {
    knownAccount: false,
    valid: true,
    user: {
      _id: 'demo-user-custom',
      name: isAdmin ? 'Admin User' : isHr ? 'HR Manager' : (normalizedEmail.split('@')[0] || 'Demo Employee'),
      email: normalizedEmail,
      role: isAdmin ? 'admin' : isHr ? 'hr' : 'Employee',
      department: isHr ? 'HR' : 'Engineering',
      photo: '',
      status: 'online',
      skills: ['React', 'Node.js', 'Python', 'AI/ML'],
      leaveBalance: 18,
      attendanceRate: 98,
    },
  };
}
