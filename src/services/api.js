import axios from 'axios';

// عنوان الباك إند: يُقرأ من VITE_API_BASE_URL في Vercel أو يستخدم الرابط المنشور تلقائياً
export const BACKEND_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '') || 
  (import.meta.env.PROD ? 'https://exam-backend-ten.vercel.app' : 'http://localhost:5000');

export const API_BASE = import.meta.env.VITE_API_BASE_URL || `${BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  // تحديد التوكن المناسب حسب نوع الصفحة المفتوحة
  const path = window.location.pathname;
  let token = null;

  if (path.startsWith('/admin')) {
    token = localStorage.getItem('admin_token');
  } else if (path.startsWith('/student')) {
    token = localStorage.getItem('student_token');
  } else {
    token = localStorage.getItem('teacher_token');
  }

  // Fallback لأي توكن مسجل
  if (!token) {
    token = localStorage.getItem('admin_token') || localStorage.getItem('teacher_token') || localStorage.getItem('student_token');
  }

  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  teacherLogin: (data) => api.post('/auth/teacher/login', data),
  teacherRegister: (data) => api.post('/auth/teacher/register', data),
  studentLogin: (data) => api.post('/auth/student/login', data),
  adminLogin: (data) => api.post('/auth/admin/login', data),
  // token: دخول بكلمة مرور افتراضية، لسه ماتحفظش
  changePassword: (data, token) => api.post('/auth/change-password', data, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined),
  getMe: () => api.get('/auth/me'),
};

export const plansAPI = {
  get: () => api.get('/plans'),
};

export const groupsAPI = {
  getAll: () => api.get('/groups'),
  // القايمة ومعاها طلاب مجموعة واحدة (من غير id: الأحدث) في طلب واحد
  getAllWith: (id) => api.get('/groups', { params: { open: id || 'latest' } }),
  create: (data) => api.post('/groups', data),
  getById: (id) => api.get(`/groups/${id}`),
  addStudent: (groupId, data) => api.post(`/groups/${groupId}/students`, data),
  addStudentsBatch: (groupId, students) => api.post(`/groups/${groupId}/students/batch`, { students }),
  getPublicInfo: (groupId) => api.get(`/groups/${groupId}/public-info`),
  selfRegister: (groupId, data) => api.post(`/groups/${groupId}/self-register`, data),
  getPendingStudents: (groupId) => api.get(`/groups/${groupId}/pending-students`),
  // confirmed: المعلم شاف مين تاني على نفس الرقم وأكّد
  approveStudent: (groupId, studentId, confirmed = false) => api.post(`/groups/${groupId}/students/${studentId}/approve`, { confirmed }),
  approveAllPending: (groupId) => api.post(`/groups/${groupId}/approve-all`),
  rejectStudent: (groupId, studentId) => api.delete(`/groups/${groupId}/students/${studentId}/reject`),
  updateStudent: (groupId, studentId, data) => api.patch(`/groups/${groupId}/students/${studentId}`, data),
  deleteStudent: (groupId, studentId) => api.delete(`/groups/${groupId}/students/${studentId}`),
  getStudentProfile: (studentId) => api.get(`/groups/students/${studentId}/profile`),
  resetPasswords: (groupId, studentIds) => api.post(`/groups/${groupId}/passwords`, studentIds ? { studentIds } : {}),
  importExcel: (groupId, formData) => api.post(`/groups/${groupId}/import-excel`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  aiExtractStudents: (groupId, formData) => api.post(`/groups/${groupId}/ai-extract-students`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  delete: (id) => api.delete(`/groups/${id}`),
};

export const examsAPI = {
  getAll: () => api.get('/exams'),
  getById: (id) => api.get(`/exams/${id}`),
  create: (formData) => api.post('/exams', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  duplicate: (id, data) => api.post(`/exams/${id}/duplicate`, data),
  updateSchedule: (id, data) => api.patch(`/exams/${id}/schedule`, data),
  delete: (id) => api.delete(`/exams/${id}`),
  // ملف مش رابط: التوكن في الرابط كان بيتسجّل في تاريخ المتصفح
  exportExcel: (id) => api.get(`/exams/${id}/export-excel`, { responseType: 'blob' }),
  omrScanSubmit: (id, data) => api.post(`/exams/${id}/omr-scan`, data),
  aiGradeEssay: (data) => api.post('/exams/ai-grade-essay', data),
  // صفحات ورقة طالب واحد. { images, modelAnswer, questionDegree }
  aiGradePaper: (data) => api.post('/exams/ai-grade-paper', data),
  // ورق فصل على مرجع محفوظ: المرجع وطلبة الامتحان، تصحيح كذا ورقة في طلب واحد، وتسجيل الورقة بعد المراجعة
  getPaperKey: (id) => api.get(`/exams/${id}/paper-key`),
  gradeKeyedPapers: (id, papers) => api.post(`/exams/${id}/grade-paper`, { papers }),
  saveKeyedPaper: (id, data) => api.post(`/exams/${id}/papers`, data),
  setGradingRule: (id, resultOnly) => api.patch(`/exams/${id}/grading-rule`, { resultOnly }),
  getPaperAccuracy: () => api.get('/exams/paper-accuracy'),
  // صفحة واحدة في الطلب
  aiExtractQuestions: (page) => {
    const data = new FormData();
    data.append('paperImage', page, 'page.jpg');
    return api.post('/exams/ai-extract-questions', data, { timeout: 200 * 1000 });
  },
  aiCheckKey: (data) => api.post('/exams/ai-check-key', data),
  // { message, history, attemptId }
  askAssistant: (id, data) => api.post(`/exams/${id}/assistant`, data, { timeout: 90 * 1000 }),
  gradePending: (id, auto = false) => api.post(`/exams/${id}/grade-pending`, { auto }),
  updateQuestion: (id, questionId, data) => api.patch(`/exams/${id}/questions/${questionId}`, data),
  reopenAttempt: (id, attemptId) => api.post(`/exams/${id}/attempts/${attemptId}/reopen`),
  approveSuggested: (id, answerIds) => api.post(`/exams/${id}/approve-suggested`, { answerIds }),
  retryGrading: (attemptId) => api.post(`/exams/attempts/${attemptId}/grade-pending`),
  // Student Portal
  studentJoin: (data) => api.post('/exams/student/join', data),
  uploadAnswerImage: (formData) => api.post('/exams/upload-answer-image', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60 * 1000 }),
  logCheatEvent: (attemptId, reason) => api.post(`/exams/attempts/${attemptId}/cheat-event`, { reason }),
  submitAttempt: (attemptId, answers) => api.post(`/exams/attempts/${attemptId}/submit`, { answers }),
  getParentReport: (attemptId) => api.get(`/exams/reports/parent/${attemptId}`),
  updateAnswerGrade: (attemptId, answerId, data) => api.patch(`/exams/attempts/${attemptId}/answers/${answerId}`, data),
  distributeBonusDegree: (examId, questionId) => api.post(`/exams/${examId}/questions/${questionId}/bonus-full-degree`),
};

export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getTeachers: () => api.get('/admin/teachers'),
  resetTeacherPassword: (id) => api.post(`/admin/teachers/${id}/reset-password`),
  activatePlan: (teacherId, data) => api.post(`/admin/teachers/${teacherId}/activate`, data),
  getPilotMetrics: (days) => api.get('/admin/pilot', { params: { days } }),
  getPayments: () => api.get('/admin/payments'),
  getReceipt: (id) => api.get(`/admin/payments/${id}/receipt`),
  updatePaymentStatus: (id, status, adminNotes) => api.patch(`/admin/payments/${id}/status`, { status, adminNotes }),
  getSettings: () => api.get('/admin/settings'),
  updateSettings: (data) => api.put('/admin/settings', data),
  getAIStatus: () => api.get('/admin/ai-status'),
  saveAIConfig: (data) => api.post('/admin/ai-config', data),
};

export const subscriptionAPI = {
  get: () => api.get('/subscription'),
  getPaperBalance: () => api.get('/subscription/paper-balance'),
  startTrial: () => api.post('/subscription/trial'),
  pay: (data) => api.post('/subscription/pay', data),
  getReceipt: (id) => api.get(`/subscription/payments/${id}/receipt`),
  updatePricing: (data) => api.put('/subscription/pricing', data),
  updateCollection: (data) => api.put('/subscription/collection-settings', data),
};

// مصاريف الطلاب عند المعلم
export const studentFeesAPI = {
  get: (month) => api.get('/subscription/student-payments', { params: { month } }),
  getPendingCount: () => api.get('/subscription/student-payments/pending-count'),
  mark: (data) => api.post('/subscription/student-payments', data),
  unmark: (id) => api.delete(`/subscription/student-payments/${id}`),
  review: (id, status, note) => api.patch(`/subscription/student-payments/${id}`, { status, note }),
  getReceipt: (id) => api.get(`/subscription/student-payments/${id}/receipt`),
};

export const studentAPI = {
  login: (data) => api.post('/auth/student/login', data),
  getDashboard: () => api.get('/student/dashboard'),
  getResult: (attemptId) => api.get(`/student/results/${attemptId}`),
  getPayments: () => api.get('/student/payments'),
  pay: (data) => api.post('/student/payments', data),
  getReceipt: (id) => api.get(`/student/payments/${id}/receipt`),
  aiExplain: (data) => api.post('/student/ai-explain', data),
  submitAppeal: (answerId, appealNote) => api.post(`/student/answers/${answerId}/appeal`, { appealNote }),
  getAIStatus: () => api.get('/student/ai-status'),
  saveAIConfig: (data) => api.post('/student/ai-config', data),
};

export default api;
