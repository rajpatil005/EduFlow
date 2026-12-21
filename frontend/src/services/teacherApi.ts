import api from './api';
import type { Assessment } from './teacherDashboardApi';

export type TeacherAssessment = Assessment & { teacherAssignmentId: string; maxMarks: number };
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
export interface Student {
  studentId: string;
  name: string;
  enrollmentNo: string | null;
  rollNo: string | null;
  marksObtained: number | null;
}
export interface AttendanceRecord {
  id?: string;
  studentId: string;
  subjectId: string;
  teacherAssignmentId: string;
  date: string;
  status: AttendanceStatus;
}

export const teacherApi = {
  assessments: () => api.get<TeacherAssessment[]>('/teacher/assessments').then(r => r.data),
  students: (assessmentId: string) =>
      api.get<Student[]>(`/teacher/assessments/${assessmentId}/students`).then(r => r.data),
  attendanceBySubject: (subjectId: string) =>
      api.get<AttendanceRecord[]>(`/attendance-records/subject/${subjectId}`).then(r => r.data),
  saveAttendance: ({ id, ...body }: AttendanceRecord) =>
      id ? api.put(`/attendance-records/${id}`, body) : api.post('/attendance-records', body),
};
