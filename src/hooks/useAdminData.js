import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../services/supabase';

// Hook to fetch Admin Dashboard Data
export const useAdminData = () => {
  return useQuery({
    queryKey: ['adminOverview'],
    queryFn: async () => {
      const { data: schoolData, error: schoolErr } = await supabase
        .from('schools')
        .select('id, schoolName:school_name, email, password, logoUrl:logo_url');
      
      if (schoolErr) throw new Error(schoolErr.message);

      const [tRes, sRes] = await Promise.all([
        supabase.from('teachers').select('id, schoolId:school_id'),
        supabase.from('students').select('id, teacherId:teacher_id')
      ]);

      if (tRes.error) throw new Error(tRes.error.message);
      if (sRes.error) throw new Error(sRes.error.message);

      const validTeachers = (tRes.data || []).filter(t => (schoolData || []).some(s => s.id === t.schoolId));
      const validStudents = (sRes.data || []).filter(s => validTeachers.some(t => t.id === s.teacherId));
      
      return {
         schools: schoolData || [],
         teachersCount: validTeachers.length,
         studentsCount: validStudents.length,
      };
    }
  });
};
