import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList, Alert, TextInput, Switch, Platform, Linking } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClipboardList, Users, LogOut, CheckCircle, XCircle, Calendar, Plus, Info, ChevronLeft, ChevronRight, FileUp, Building2, UserPlus, Trash2 as TrashIcon, AlertCircle } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { Modal } from 'react-native';
import { getData, removeData } from '../utils/storage';
import { supabase } from '../services/supabase';
import CustomButton from '../components/CustomButton';
import { useQueryClient } from '@tanstack/react-query';
import { useTeacherData } from '../hooks/useTeacherData';

const TeacherDashboardScreen = ({ navigation }) => {
  const [currentView, setCurrentView] = useState('attendance'); 
  const [teacherData, setTeacherData] = useState({});
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState({}); 
  
  const queryClient = useQueryClient();
  const { data: tData, isLoading: loading, isError, refetch } = useTeacherData(teacherData?.id);
  const students = tData?.students || [];
  const attendanceHistory = tData?.attendanceHistory || [];
  const isExpired = tData?.endDate && new Date(tData.endDate).setHours(23, 59, 59, 999) < Date.now();
  const [showPicker, setShowPicker] = useState(false);
  const [studentModalVisible, setStudentModalVisible] = useState(false);
  const [studentForm, setStudentForm] = useState({ name: '', rollNumber: '', studentId: '', parentPhone: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    const data = await getData('teacherUser');
    if (data) {
      setTeacherData(data);
    } else {
      navigation.replace('Login');
    }
  };

  useEffect(() => {
    if (students.length > 0 && Object.keys(attendanceRecords).length === 0) {
      const initial = {};
      students.forEach(s => initial[s.id] = 'Present');
      setAttendanceRecords(initial);
    }
  }, [students]);

  const submitAttendance = async () => {
    const existingEntry = attendanceHistory.find(entry => entry.date === attendanceDate);
    const isUpdate = !!existingEntry;

    try {
      const recordsArray = students.map(s => ({
        studentId: s.id,
        status: attendanceRecords[s.id] || 'Absent'
      }));
      
      if (isUpdate) {
        const { error } = await supabase.from('attendance').update({ records: recordsArray }).eq('id', existingEntry.id);
        if (error) throw error;
        Alert.alert('Success', `Attendance for ${attendanceDate} updated!`);
      } else {
        const { error } = await supabase.from('attendance').insert([{
          teacher_id: teacherData.id,
          date: attendanceDate,
          records: recordsArray
        }]);
        if (error) throw error;
        Alert.alert('Success', `Attendance for ${attendanceDate} submitted!`);
      }
      
      queryClient.invalidateQueries(['teacherDashboard', teacherData.id]);
      setCurrentView('history');
    } catch (err) {
      Alert.alert('Error', `Failed to ${isUpdate ? 'update' : 'submit'} attendance`);
    }
  };

  const toggleStatus = (id) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [id]: prev[id] === 'Present' ? 'Absent' : 'Present'
    }));
  };

  const markAll = (status) => {
    const updated = {};
    students.forEach(s => updated[s.id] = status);
    setAttendanceRecords(updated);
  };

  const handleLogout = async () => {
    await removeData('teacherUser');
    navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
  };

  const handleContactWhatsApp = () => {
    Linking.openURL('https://wa.me/919415590278?text=Hello, I would like to renew my school subscription.'); 
  };

  const handleContactEmail = () => {
    Linking.openURL('mailto:rbind3512@gmail.com?subject=Subscription Renewal Request');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your teacher account? Your profile and attendance history will be removed. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete Account', 
          style: 'destructive', 
          onPress: async () => {
            try {
              setSubmitting(true);
              const { error } = await supabase.from('teachers').delete().eq('id', teacherData.id);
              if (error) throw error;
              await removeData('teacherUser');
              await supabase.auth.signOut();
              navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
              Alert.alert('Account Deleted', 'Your account has been removed.');
            } catch (err) {
              Alert.alert('Error', 'Failed to delete account.');
            } finally {
              setSubmitting(false);
            }
          }
        }
      ]
    );
  };

  const onDateChange = (event, selectedDate) => {
    setShowPicker(Platform.OS === 'ios');
    if (selectedDate) {
      const dateString = selectedDate.toISOString().split('T')[0];
      setAttendanceDate(dateString);
      
      // Load existing records for the selected date if they exist
      const existingEntry = attendanceHistory.find(entry => entry.date === dateString);
      if (existingEntry) {
         const loadedRecords = {};
         existingEntry.records.forEach(r => loadedRecords[r.studentId] = r.status);
         setAttendanceRecords(loadedRecords);
      } else {
         // Reset to all present for new dates
         const reset = {};
         students.forEach(s => reset[s.id] = 'Present');
         setAttendanceRecords(reset);
      }
    }
  };

  const getStudentPercentage = (id) => {
    if (attendanceHistory.length === 0) return '0%';
    let presentCount = 0;
    attendanceHistory.forEach(history => {
      const record = history.records.find(r => String(r.studentId) === String(id));
      if (record && record.status === 'Present') presentCount++;
    });
    return ((presentCount / attendanceHistory.length) * 100).toFixed(0) + '%';
  };

   const handleStudentSubmit = async () => {
    if (!studentForm.name || !studentForm.rollNumber || !studentForm.studentId || !studentForm.parentPhone) {
      Alert.alert('Error', 'Please fill in all fields including Parent Phone');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('students').insert([{
         name: studentForm.name,
         roll_number: parseInt(studentForm.rollNumber),
         student_id: parseInt(studentForm.studentId),
         parent_phone: studentForm.parentPhone,
         teacher_id: teacherData.id
      }]);
      if (error) throw error;
      Alert.alert('Success', 'Student added successfully');
      setStudentForm({ name: '', rollNumber: '', studentId: '', parentPhone: '' });
      setStudentModalVisible(false);
      queryClient.invalidateQueries(['teacherDashboard', teacherData.id]);
    } catch (err) {
      Alert.alert('Error', 'Failed to add student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true // Critical for file system access on many devices
      });

      if (result.canceled) return;

      const file = result.assets[0];
      const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: 'base64' });
      const workbook = XLSX.read(base64, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);

      console.log('Excel Data parsed:', data);

      const formattedStudents = data.map(item => {
        // Find keys case-insensitively or by common aliases
        const findVal = (aliases) => {
          const key = Object.keys(item).find(k => 
            aliases.some(a => k.toLowerCase().replace(/\s/g, '').includes(a.toLowerCase().replace(/\s/g, '')))
          );
          return key ? item[key] : null;
        };

        return {
          name: findVal(['name', 'studentname', 'fullname']),
          rollNumber: findVal(['roll', 'rollnumber', 'srno']),
          studentId: findVal(['id', 'studentid', 'admission']),
          parentPhone: findVal(['phone', 'mobile', 'parent', 'contact'])
        };
      }).filter(s => s.name && s.rollNumber && s.studentId);

      if (formattedStudents.length === 0) {
        Alert.alert('Invalid Format', 'We couldn\'t find the student data. Please ensure your Excel has headers like "Name", "Roll Number", "Student ID", and "Phone".');
        return;
      }

      Alert.alert('Bulk Register', `Register ${formattedStudents.length} students?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Import', onPress: async () => {
          try {
            const payload = formattedStudents.map(s => ({
               name: s.name,
               roll_number: parseInt(s.rollNumber),
               student_id: parseInt(s.studentId),
               parent_phone: s.parentPhone,
               teacher_id: teacherData.id
            }));
            const { error } = await supabase.from('students').insert(payload);
            if (error) throw error;
            Alert.alert('Success', 'Import successful!');
            queryClient.invalidateQueries(['teacherDashboard', teacherData.id]);
            setStudentModalVisible(false);
          } catch (err) {
            Alert.alert('Error', 'Bulk upload failed');
          }
        }}
      ]);
    } catch (err) {
      console.error('Pick/Parse Error Details:', err);
      Alert.alert('Import Failed', `Error: ${err.message || 'Unknown error occurred while reading the file'}`);
    }
  };

  const deleteStudent = (id) => {
    Alert.alert('Remove Student', 'Are you sure? This will remove the student\'s profile.', [
      { text: 'Cancel', style: 'cancel' },
       { text: 'Remove', style: 'destructive', onPress: async () => {
         try {
           const { error } = await supabase.from('students').delete().eq('id', id);
           if (error) throw error;
           queryClient.invalidateQueries(['teacherDashboard', teacherData.id]);
         } catch (err) {
           Alert.alert('Error', 'Failed to remove student');
         }
      }}
    ]);
  };

  const clearAllStudents = () => {
    Alert.alert('Clear Class', 'CRITICAL: This will remove ALL students and their attendance history. This cannot be undone!', [
      { text: 'Cancel', style: 'cancel' },
       { text: 'Clear All', style: 'destructive', onPress: async () => {
         try {
           const { error: sErr } = await supabase.from('students').delete().eq('teacher_id', teacherData.id);
           const { error: aErr } = await supabase.from('attendance').delete().eq('teacher_id', teacherData.id);
           if (sErr || aErr) throw new Error('Failed to clear');
           queryClient.invalidateQueries(['teacherDashboard', teacherData.id]);
         } catch (err) {
           Alert.alert('Error', 'Failed to clear class');
         }
      }}
    ]);
  };

  if (loading && !students.length) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text>Loading data...</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{color: 'red'}}>Failed to load offline data. Reconnecting...</Text>
        <CustomButton title="Retry" onPress={refetch} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Subscription Expiry Modal */}
      <Modal visible={!!isExpired} transparent animationType="fade">
        <View style={styles.expiredOverlay}>
          <View style={styles.expiredContent}>
            <View style={styles.expiredIconBox}>
              <AlertCircle size={40} color="#EF4444" />
            </View>
            <Text style={styles.expiredTitle}>Subscription Ended</Text>
            <Text style={styles.expiredText}>
              Your school's registration has expired on {tData?.endDate}. 
              Please contact your school administrator to renew access.
            </Text>
            
            <View style={{ width: '100%', gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
                <TouchableOpacity onPress={handleLogout} style={styles.expiredLogoutLink}>
                  <Text style={styles.expiredLogoutText}>Logout</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleDeleteAccount} style={styles.expiredLogoutLink}>
                  <Text style={[styles.expiredLogoutText, { color: '#64748b' }]}>Delete Account</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.header}>
        <View style={styles.teacherInfo}>
           <View style={styles.avatar}><Text style={styles.avatarText}>{teacherData.name?.[0]}</Text></View>
           <View>
              <Text style={styles.welcomeText}>Teacher Portal</Text>
              <Text style={styles.teacherName}>{teacherData.name}</Text>
           </View>
        </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <LogOut size={20} color="#EF4444" />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDeleteAccount} style={[styles.logoutBtn, { marginLeft: 5 }]}>
            <TrashIcon size={20} color="#94a3b8" />
          </TouchableOpacity>
        </View>

      <View style={styles.tabBar}>
         <TouchableOpacity style={[styles.tab, currentView === 'attendance' ? styles.activeTab : null]} onPress={() => setCurrentView('attendance')}>
            <ClipboardList size={20} color={currentView === 'attendance' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'attendance' && styles.activeTabText]}>Mark</Text>
         </TouchableOpacity>
         <TouchableOpacity style={[styles.tab, currentView === 'students' ? styles.activeTab : null]} onPress={() => setCurrentView('students')}>
            <Users size={20} color={currentView === 'students' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'students' && styles.activeTabText]}>Students</Text>
         </TouchableOpacity>
         <TouchableOpacity style={[styles.tab, currentView === 'history' ? styles.activeTab : null]} onPress={() => setCurrentView('history')}>
            <Calendar size={20} color={currentView === 'history' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'history' && styles.activeTabText]}>History</Text>
         </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {currentView === 'attendance' && (
           <View style={styles.content}>
              <View style={styles.dateRow}>
                 <Text style={styles.sectionTitle}>Take Attendance</Text>
                 <TouchableOpacity style={styles.datePickerPlaceholder} onPress={() => setShowPicker(true)}>
                    <Calendar size={16} color="#00A3FF" />
                    <Text style={styles.dateText}>{attendanceDate}</Text>
                 </TouchableOpacity>
              </View>

              {showPicker && (
                 <DateTimePicker
                   value={new Date(attendanceDate)}
                   mode="date"
                   display="default"
                   onChange={onDateChange}
                 />
              )}

              <View style={styles.bulkActions}>
                 <TouchableOpacity style={[styles.bulkBtn, { backgroundColor: '#10B98115' }]} onPress={() => markAll('Present')}>
                    <CheckCircle size={16} color="#10B981" />
                    <Text style={[styles.bulkBtnText, { color: '#10B981' }]}>All Present</Text>
                 </TouchableOpacity>
                 <TouchableOpacity style={[styles.bulkBtn, { backgroundColor: '#EF444415' }]} onPress={() => markAll('Absent')}>
                    <XCircle size={16} color="#EF4444" />
                    <Text style={[styles.bulkBtnText, { color: '#EF4444' }]}>All Absent</Text>
                 </TouchableOpacity>
              </View>

              <CustomButton 
                 title={attendanceHistory.some(e => e.date === attendanceDate) ? "Update Attendance" : "Submit Attendance"} 
                 onPress={submitAttendance} 
                 style={{ marginBottom: 15 }}
              />

              <FlatList 
                 data={students}
                 keyExtractor={item => item.id.toString()}
                 renderItem={({ item }) => (
                    <View style={styles.studentItem}>
                       <View style={styles.studentInfo}>
                          <Text style={styles.studentNameText}>{item.name}</Text>
                          <Text style={styles.studentRollText}>Roll: #{item.rollNumber}</Text>
                       </View>
                       <View style={styles.attendanceActions}>
                          <TouchableOpacity 
                             style={[styles.statusBtn, attendanceRecords[item.id] === 'Present' ? styles.presentActive : null]}
                             onPress={() => setAttendanceRecords(prev => ({...prev, [item.id]: 'Present'}))}
                          >
                             <Text style={[styles.statusBtnText, attendanceRecords[item.id] === 'Present' && styles.activeStatusText]}>P</Text>
                          </TouchableOpacity>
                          <TouchableOpacity 
                             style={[styles.statusBtn, attendanceRecords[item.id] === 'Absent' ? styles.absentActive : null]}
                             onPress={() => setAttendanceRecords(prev => ({...prev, [item.id]: 'Absent'}))}
                          >
                             <Text style={[styles.statusBtnText, attendanceRecords[item.id] === 'Absent' && styles.activeStatusText]}>A</Text>
                          </TouchableOpacity>
                       </View>
                    </View>
                 )}
                 contentContainerStyle={{ paddingBottom: 20 }}
              />
           </View>
        )}

         {currentView === 'students' && (
            <View style={styles.content}>
               <View style={styles.titleRow}>
                  <Text style={styles.sectionTitle}>Class Students ({students.length})</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {students.length > 0 && (
                      <TouchableOpacity style={[styles.addBtn, { backgroundColor: '#EF4444' }]} onPress={clearAllStudents}>
                        <TrashIcon size={20} color="white" />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.addBtn} onPress={() => setStudentModalVisible(true)}>
                      <Plus size={20} color="white" />
                    </TouchableOpacity>
                  </View>
               </View>

               <FlatList 
                  data={students}
                  keyExtractor={item => item.id.toString()}
                  renderItem={({ item }) => (
                      <View style={styles.listCard}>
                         <View style={styles.listAvatar}><Text style={styles.avatarText}>{item.name[0]}</Text></View>
                         <View style={styles.listInfo}>
                            <Text style={styles.studentNameText}>{item.name}</Text>
                            <Text style={styles.studentRollText}>ID: {item.studentId} • Roll: {item.rollNumber}</Text>
                            <Text style={styles.parentPhoneText}>Parent: {item.parentPhone || 'N/A'}</Text>
                         </View>
                         <View style={styles.studentListActions}>
                            <View style={[styles.percentBadge, { backgroundColor: parseInt(getStudentPercentage(item.id)) < 75 ? '#EF444410' : '#10B98110', marginRight: 10 }]}>
                               <Text style={[styles.percentText, { color: parseInt(getStudentPercentage(item.id)) < 75 ? '#EF4444' : '#10B981' }]}>{getStudentPercentage(item.id)}</Text>
                            </View>
                            <TouchableOpacity onPress={() => deleteStudent(item.id)}>
                               <TrashIcon size={18} color="#EF4444" />
                            </TouchableOpacity>
                         </View>
                      </View>
                  )}
               />

               <Modal
                  animationType="slide"
                  transparent={true}
                  visible={studentModalVisible}
                  onRequestClose={() => setStudentModalVisible(false)}
               >
                  <View style={styles.modalOverlay}>
                     <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                           <Text style={styles.modalTitle}>Manage Students</Text>
                           <TouchableOpacity onPress={() => setStudentModalVisible(false)}><Text style={styles.closeBtn}>✕</Text></TouchableOpacity>
                        </View>
                        
                        <ScrollView>
                           <TouchableOpacity style={styles.excelBtn} onPress={handleFileUpload}>
                              <View style={{ alignItems: 'center' }}>
                                <FileUp size={24} color="#00A3FF" />
                                <Text style={[styles.excelBtnText, { marginTop: 4 }]}>Import Excel (.xlsx)</Text>
                                <Text style={styles.excelHint}>Headers: Name, Roll, Student ID, Phone</Text>
                              </View>
                           </TouchableOpacity>

                           <View style={styles.separator}>
                              <View style={styles.sepLine} />
                              <Text style={styles.sepText}>OR ADD MANUALLY</Text>
                              <View style={styles.sepLine} />
                           </View>

                           <TextInput 
                              placeholder="Full Name" 
                              style={styles.formInput}
                              value={studentForm.name}
                              onChangeText={val => setStudentForm({...studentForm, name: val})}
                           />
                           <TextInput 
                              placeholder="Roll Number" 
                              style={styles.formInput}
                              value={studentForm.rollNumber}
                              onChangeText={val => setStudentForm({...studentForm, rollNumber: val})}
                              keyboardType="numeric"
                           />
                           <TextInput 
                              placeholder="Student ID" 
                              style={styles.formInput}
                              value={studentForm.studentId}
                              onChangeText={val => setStudentForm({...studentForm, studentId: val})}
                           />
                           <TextInput 
                              placeholder="Parent Phone Number" 
                              style={styles.formInput}
                              value={studentForm.parentPhone}
                              onChangeText={val => setStudentForm({...studentForm, parentPhone: val})}
                              keyboardType="phone-pad"
                           />

                           <CustomButton 
                              title={submitting ? "Adding..." : "Confirm Addition"} 
                              onPress={handleStudentSubmit}
                              disabled={submitting}
                              style={{ marginTop: 10 }}
                           />
                        </ScrollView>
                     </View>
                  </View>
               </Modal>
            </View>
         )}

        {currentView === 'history' && (
           <View style={styles.content}>
              <Text style={styles.sectionTitle}>Attendance History</Text>
              <FlatList 
                 data={attendanceHistory}
                 keyExtractor={item => item.id.toString()}
                 renderItem={({ item }) => {
                    const present = item.records.filter(r => r.status === 'Present').length;
                    const total = item.records.length;
                    return (
                       <View style={styles.historyCard}>
                          <View style={styles.historyDateBox}>
                             <Text style={styles.historyDay}>{new Date(item.date).getDate()}</Text>
                             <Text style={styles.historyMonth}>{new Date(item.date).toLocaleDateString('en-US', { month: 'short' })}</Text>
                          </View>
                          <View style={styles.historyInfo}>
                             <Text style={styles.historyDateText}>{new Date(item.date).toLocaleDateString('en-US', { weekday: 'long' })}</Text>
                             <Text style={styles.historyStatsText}>{present} Present • {total - present} Absent</Text>
                          </View>
                          <View style={styles.historyPill}>
                             <Text style={styles.historyPillText}>{((present/total)*100).toFixed(0)}%</Text>
                          </View>
                       </View>
                    );
                 }}
              />
           </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    backgroundColor: 'white',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  teacherInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 18,
  },
  welcomeText: {
    fontSize: 12,
    color: '#64748b',
  },
  teacherName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  logoutBtn: {
    padding: 8,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  tabText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  activeTabText: {
    color: '#00A3FF',
  },
  expiredOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  expiredContent: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
  },
  expiredIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  expiredTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 10,
  },
  expiredText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 16,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  datePickerPlaceholder: {
    backgroundColor: 'white',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  bulkActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  bulkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 8,
  },
  bulkBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  studentItem: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    elevation: 2,
  },
  studentInfo: {
    flex: 1,
  },
  studentNameText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  studentRollText: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  attendanceActions: {
    flexDirection: 'row',
    gap: 10,
  },
  statusBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusBtnText: {
    fontWeight: 'bold',
    color: '#64748b',
  },
  presentActive: {
    backgroundColor: '#10B981',
    borderColor: '#059669',
  },
  absentActive: {
    backgroundColor: '#EF4444',
    borderColor: '#DC2626',
  },
  activeStatusText: {
    color: 'white',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  addBtn: {
    backgroundColor: '#00A3FF',
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCard: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  listAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    gap: 15,
  },
  historyDateBox: {
    width: 50,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#f1f5f9',
    paddingRight: 15,
  },
  historyDay: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1e293b',
  },
  historyMonth: {
    fontSize: 11,
    color: '#00A3FF',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  historyInfo: {
    flex: 1,
  },
  historyDateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  historyStatsText: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  historyPill: {
    backgroundColor: '#00A3FF10',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  historyPillText: {
    color: '#00A3FF',
    fontWeight: '700',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  closeBtn: {
    fontSize: 24,
    color: '#64748b',
    padding: 5,
  },
  excelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00A3FF',
    borderStyle: 'dashed',
    marginBottom: 20,
  },
  excelBtnText: {
    color: '#00A3FF',
    fontWeight: '700',
    fontSize: 15,
  },
  excelHint: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 4,
  },
  separator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  sepLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  sepText: {
    marginHorizontal: 10,
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '700',
  },
  formInput: {
    backgroundColor: '#f1f5f9',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 16,
    color: '#1e293b',
  },
  percentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 45,
    alignItems: 'center',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '800',
  },
  studentListActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  parentPhoneText: {
    fontSize: 12,
    color: '#00A3FF',
    marginTop: 2,
    fontWeight: '500',
  },
  expiredOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  expiredContent: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  expiredIconBox: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 25,
  },
  expiredTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#1e293b',
    marginBottom: 12,
    textAlign: 'center',
  },
  expiredText: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  expiredLogoutLink: {
    marginTop: 15,
    padding: 10,
    alignSelf: 'center',
  },
  expiredLogoutText: {
    color: '#EF4444',
    fontWeight: '700',
    fontSize: 16,
  },
});

export default TeacherDashboardScreen;
