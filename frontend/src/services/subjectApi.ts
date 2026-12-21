import axios from 'axios';
import api from './api';
import { errorText } from './departmentApi';

export interface TeacherSubject {
  id: string;
  name: string;
  code: string;
  credits: number;
  semesterName: string;
  divisionId: string;
  divisionName: string;
}
export interface SyllabusUnit {
  unitNumber: number;
  title: string;
}

// हे दोन endpoints backend ला अजून बनवायचे आहेत
export const subjectApi = {
  mine: () => api.get<TeacherSubject[]>('/teacher/subjects').then(r => r.data),
  syllabus: (subjectId: string) =>
      api.get<SyllabusUnit[]>(`/teacher/subjects/${subjectId}/syllabus`).then(r => r.data),
};

export const subjectError = (e: unknown) =>
    axios.isAxiosError(e) && [403, 404].includes(e.response?.status ?? 0)
        ? 'This backend API is not available yet.'
        : errorText(e);
