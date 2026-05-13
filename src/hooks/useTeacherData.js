import { useQuery } from '@tanstack/react-query';
import { supabase } from '../services/supabase';

export const useTeacherData = (teacherId) => {
  return useQuery({
    queryKey: ['teacherDashboard', teacherId],
    queryFn: async () => {
      if (!teacherId) return { students: [], attendanceHistory: [] };

      // 1. Fetch Students
      const { data: sData, error: sErr } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacherId);
        
      if (sErr) throw new Error(sErr.message);
      
      const mappedStudents = (sData || []).map(s => ({
         id: s.id,
         name: s.name,
         rollNumber: s.roll_number,
         studentId: s.student_id,
         parentPhone: s.parent_phone,
         teacherId: s.teacher_id
      }));

      // 2. Fetch Attendance History
      const { data: aData, error: aErr } = await supabase
        .from('attendance')
        .select('*')
        .eq('teacher_id', teacherId);
        
      if (aErr) throw new Error(aErr.message);
      
      const mappedHistory = (aData || []).map(a => ({
         id: a.id,
         teacherId: a.teacher_id,
         date: a.date,
         records: typeof a.records === 'string' ? JSON.parse(a.records) : a.records
      })).sort((a, b) => new Date(b.date) - new Date(a.date));

      // 3. Fetch School end_date
      const { data: teacherRow } = await supabase
        .from('teachers')
        .select('schools(end_date)')
        .eq('id', teacherId)
        .single();

      return {
        students: mappedStudents,
        attendanceHistory: mappedHistory,
        endDate: teacherRow?.schools?.end_date
      };
    },
    enabled: !!teacherId,
  });
};
