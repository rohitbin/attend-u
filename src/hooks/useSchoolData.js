import { useQuery } from '@tanstack/react-query';
import { supabase } from '../services/supabase';

export const useSchoolData = (schoolId) => {
  return useQuery({
    queryKey: ['schoolOverview', schoolId],
    queryFn: async () => {
      if (!schoolId) return { teachers: [], students: [], attendance: [] };

      // 1. Fetch teachers for this school
      const { data: tData, error: tErr } = await supabase
        .from('teachers')
        .select('*')
        .eq('school_id', schoolId);
        
      if (tErr) throw new Error(tErr.message);
      
      const mappedTeachers = (tData || []).map(t => ({ 
        id: t.id, 
        name: t.name, 
        assignedClass: t.assigned_class, 
        email: t.email, 
        password: t.password, 
        schoolId: t.school_id 
      }));

      const teacherIds = mappedTeachers.map(t => t.id);
      
      let mappedStudents = [];
      let mappedAttendance = [];
      
      if (teacherIds.length > 0) {
        // 2. Fetch students for these teachers
        const { data: sData, error: sErr } = await supabase
          .from('students')
          .select('*')
          .in('teacher_id', teacherIds);
          
        if (sErr) throw new Error(sErr.message);
        mappedStudents = (sData || []).map(s => ({ 
          id: s.id, 
          name: s.name, 
          rollNumber: s.roll_number, 
          studentId: s.student_id, 
          parentPhone: s.parent_phone, 
          teacherId: s.teacher_id 
        }));
        
        // 3. Fetch attendance for these teachers
        const { data: aData, error: aErr } = await supabase
          .from('attendance')
          .select('*')
          .in('teacher_id', teacherIds);
          
        if (aErr) throw new Error(aErr.message);
        mappedAttendance = (aData || []).map(a => ({ 
          id: a.id, 
          teacherId: a.teacher_id, 
          date: a.date, 
          records: typeof a.records === 'string' ? JSON.parse(a.records) : a.records 
        }));
      }
      
      // 4. Fetch School end_date
      const { data: schoolRow } = await supabase
        .from('schools')
        .select('end_date')
        .eq('id', schoolId)
        .single();
      
      return {
        teachers: mappedTeachers,
        students: mappedStudents,
        attendance: mappedAttendance,
        endDate: schoolRow?.end_date,
      };
    },
    enabled: !!schoolId,
  });
};
