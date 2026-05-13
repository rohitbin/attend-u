import { useQuery } from '@tanstack/react-query';
import { supabase } from '../services/supabase';

export const useStudentData = (studentId) => {
  return useQuery({
    queryKey: ['studentDashboard', studentId],
    queryFn: async () => {
      if (!studentId) return { student: null, attendance: [] };

      // 1. Fetch student details
      const { data: sData, error: sErr } = await supabase
        .from('students')
        .select('*')
        .eq('id', studentId)
        .single();
        
      if (sErr) throw new Error(sErr.message);
      
      const mappedStudent = {
        id: sData.id,
        name: sData.name,
        rollNumber: sData.roll_number,
        studentId: sData.student_id,
        teacherId: sData.teacher_id,
        parentPhone: sData.parent_phone
      };

      // 2. Fetch all attendance (ideally you'd filter by teacherId if you had it upfront)
      const { data: aData, error: aErr } = await supabase
        .from('attendance')
        .select('*');
        
      if (aErr) throw new Error(aErr.message);
      
      // Filter for this student's records
      const studentRecords = (aData || []).filter(record => {
        const recordsArray = typeof record.records === 'string' ? JSON.parse(record.records) : record.records;
        return recordsArray.some(r => String(r.studentId) === String(studentId));
      }).map(record => {
        const recordsArray = typeof record.records === 'string' ? JSON.parse(record.records) : record.records;
        const studentInfo = recordsArray.find(r => String(r.studentId) === String(studentId));
        return {
          id: record.id,
          date: record.date,
          status: studentInfo.status,
          teacherId: record.teacher_id
        };
      }).sort((a, b) => new Date(b.date) - new Date(a.date));

      return {
        student: mappedStudent,
        attendance: studentRecords,
      };
    },
    enabled: !!studentId,
  });
};
