import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, FlatList, TextInput, Alert, Modal, Platform, Linking } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LayoutDashboard, Users, UserCheck, UserX, TrendingUp, Bell, Search, LogOut, UserPlus, Trash2, PlusCircle, GraduationCap, Calendar, AlertCircle } from 'lucide-react-native';
import { getData, removeData } from '../utils/storage';
import { supabase } from '../services/supabase';
import CustomButton from '../components/CustomButton';
import CustomInput from '../components/CustomInput';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FileDown } from 'lucide-react-native';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { useSchoolData } from '../hooks/useSchoolData';

const DashboardScreen = ({ navigation }) => {
  const [currentView, setCurrentView] = useState('overview'); // 'overview', 'teachers', 'students'
  const [schoolData, setSchoolData] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('all');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [teacherPickerVisible, setTeacherPickerVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [teacherForm, setTeacherForm] = useState({ name: '', assignedClass: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const queryClient = useQueryClient();
  const { data: qData, isLoading: loading, isError, refetch } = useSchoolData(schoolData?.id);
  const teachers = qData?.teachers || [];
  const students = qData?.students || [];
  const attendance = qData?.attendance || [];
  const isExpired = qData?.endDate && new Date(qData.endDate).setHours(23, 59, 59, 999) < Date.now();

  const mutation = useMutation({
    mutationFn: async ({ payload, action, id }) => {
       if (action === 'insert') {
          // Create an ephemeral client to sign up the teacher without affecting the admin session
          const { createClient } = require('@supabase/supabase-js');
          const { supabaseUrl, supabaseAnonKey } = require('../services/supabase');
          
          const tempClient = createClient(supabaseUrl, supabaseAnonKey, {
            auth: { persistSession: false }
          });

          // 1. Register in Supabase Auth
          const { data: authData, error: authError } = await tempClient.auth.signUp({
            email: payload.email,
            password: payload.password
          });

          if (authError) throw new Error(authError.message);
          const userAuthId = authData.user?.id;

          // 2. Insert into database with UID but WITHOUT plain password
          const dbPayload = {
            name: payload.name,
            assigned_class: payload.assigned_class,
            email: payload.email,
            school_id: payload.school_id,
            auth_id: userAuthId
          };

          const { error } = await supabase.from('teachers').insert([dbPayload]);
          if (error) throw new Error(error.message);
       } else if (action === 'delete') {
          const { error } = await supabase.from('teachers').delete().eq('id', id);
          if (error) throw new Error(error.message);
       }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['schoolOverview', schoolData?.id]);
      setSubmitting(false);
      setTeacherForm({ name: '', assignedClass: '', email: '', password: '' });
      setModalVisible(false);
    },
    onError: (error) => {
      setSubmitting(false);
      Alert.alert('Error', error.message);
    }
  });

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    const data = await getData('schoolUser');
    if (data) {
      setSchoolData(data);
    } else {
      navigation.replace('Login');
    }
  };

  const handleLogout = async () => {
    await removeData('schoolUser');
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
      'Are you sure you want to delete your school account? This will permanently remove all your teachers, students, and attendance data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete Everything', 
          style: 'destructive', 
          onPress: async () => {
            try {
              setSubmitting(true);
              // 1. Remove from database (RLS should allow this if owner)
              const { error } = await supabase.from('schools').delete().eq('id', schoolData.id);
              if (error) throw error;
              
              // 2. Clear local data and logout
              await removeData('schoolUser');
              await supabase.auth.signOut();
              navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
              Alert.alert('Account Deleted', 'Your account and all associated data have been removed.');
            } catch (err) {
              Alert.alert('Error', 'Failed to delete account. Please contact support.');
            } finally {
              setSubmitting(false);
            }
          }
        }
      ]
    );
  };
  
  const handleAddTeacher = async () => {
    if (!teacherForm.name || !teacherForm.email || !teacherForm.password || !teacherForm.assignedClass) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    
    setSubmitting(true);
    mutation.mutate({
      action: 'insert',
      payload: {
         name: teacherForm.name,
         assigned_class: teacherForm.assignedClass,
         email: teacherForm.email,
         password: teacherForm.password,
         school_id: schoolData.id
      }
    });
  };

  const generateAbsenteePDF = async () => {
    if (teachers.length === 0) {
      Alert.alert('No Data', 'No teachers records found to generate report.');
      return;
    }

    setDownloading(true);
    try {
      let html = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
              body { font-family: 'Helvetica Neue', 'Helvetica', 'Arial', sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
              .header { text-align: center; border-bottom: 2px solid #00A3FF; padding-bottom: 20px; margin-bottom: 30px; }
              .school-name { font-size: 28px; font-weight: 800; color: #1e293b; margin: 0; }
              .report-title { font-size: 18px; color: #00A3FF; font-weight: 600; margin: 5px 0 0 0; text-transform: uppercase; letter-spacing: 1px; }
              .date-info { color: #64748b; font-size: 14px; margin-top: 5px; }
              
              .teacher-section { margin-bottom: 30px; page-break-inside: avoid; }
              .teacher-header { background-color: #f1f5f9; padding: 12px 15px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; border-left: 4px solid #00A3FF; }
              .teacher-info { font-weight: bold; font-size: 18px; color: #1e293b; }
              .class-badge { background-color: #00A3FF; color: white; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 700; margin-left: 10px; }
              
              .absent-container { margin-top: 15px; padding-left: 10px; }
              .absent-heading { font-size: 14px; font-weight: 700; color: #ef4444; margin-bottom: 10px; border-bottom: 1px solid #fee2e2; padding-bottom: 5px; }
              
              .student-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
              .student-item { font-size: 13px; color: #334155; padding: 6px 0; border-bottom: 1px solid #f1f5f9; }
              .roll-no { font-weight: 700; color: #64748b; margin-right: 8px; }
              
              .no-absentees { color: #10B981; font-style: italic; font-size: 14px; background: #ecfdf5; padding: 10px; border-radius: 6px; }
              .not-marked { color: #94a3b8; font-style: italic; font-size: 14px; background: #f8fafc; padding: 10px; border-radius: 6px; }
              
              .summary-box { background-color: #1e293b; color: white; padding: 20px; border-radius: 12px; margin-bottom: 30px; display: flex; justify-content: space-around; }
              .summary-item { text-align: center; }
              .summary-val { font-size: 20px; font-weight: 800; display: block; }
              .summary-lbl { font-size: 10px; text-transform: uppercase; color: #94a3b8; }
              
              .footer { margin-top: 50px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1 class="school-name">${schoolData.schoolName || 'AttendU Academy'}</h1>
              <p class="report-title">Daily Absentee Report</p>
              <p class="date-info">Date: ${selectedDate}</p>
            </div>

            <div class="summary-box">
               <div class="summary-item">
                  <span class="summary-val">${teachers.length}</span>
                  <span class="summary-lbl">Teachers</span>
               </div>
               <div class="summary-item">
                  <span class="summary-val">${presentCount}</span>
                  <span class="summary-lbl">Present</span>
               </div>
               <div class="summary-item">
                  <span class="summary-val">${absentCount}</span>
                  <span class="summary-lbl">Absent</span>
               </div>
            </div>
      `;

      teachers.forEach(teacher => {
        const teacherAttendance = attendance.filter(a => a.date === selectedDate && a.teacherId === teacher.id);
        const latestRecord = teacherAttendance.sort((a,b) => b.id - a.id)[0];
        const absentStudents = latestRecord 
          ? latestRecord.records
              .filter(r => r.status === 'Absent')
              .map(r => students.find(s => s.id === r.studentId))
              .filter(s => s)
          : [];

        html += `
          <div class="teacher-section">
            <div class="teacher-header">
              <div class="teacher-info">${teacher.name} <span class="class-badge">${teacher.assignedClass}</span></div>
            </div>
            <div class="absent-container">
        `;

        if (absentStudents.length > 0) {
          html += `
            <div class="absent-heading">Absent Students (${absentStudents.length})</div>
            <div class="student-grid">
          `;
          absentStudents.forEach(s => {
            html += `<div class="student-item"><span class="roll-no">#${s.rollNumber}</span> ${s.name}</div>`;
          });
          html += `</div>`;
        } else if (!latestRecord) {
          html += `<div class="not-marked">Attendance not marked for today</div>`;
        } else {
          html += `<div class="no-absentees">Perfect Attendance! No students absent today.</div>`;
        }

        html += `</div></div>`;
      });

      html += `
            <div class="footer">
              This is a computer-generated report from AttendU Pro System.<br/>
              Generated on ${new Date().toLocaleString()}
            </div>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not generate PDF: ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  const deleteTeacher = (id) => {
    Alert.alert('Remove Teacher', 'Are you sure you want to remove this teacher?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
         mutation.mutate({ action: 'delete', id });
      }}
    ]);
  };

  // Stats calculation
  const teacherIds = teachers.map(t => t.id);
  const schoolAttendance = attendance.filter(a => teacherIds.includes(a.teacherId));
  const todayRecords = schoolAttendance.filter(a => a.date === selectedDate);
  
  let presentCount = 0;
  let absentCount = 0;
  
  const latestRecordsByTeacher = {};
  todayRecords.forEach(entry => {
    if (!latestRecordsByTeacher[entry.teacherId] || entry.id > latestRecordsByTeacher[entry.teacherId].id) {
       latestRecordsByTeacher[entry.teacherId] = entry;
    }
  });

  Object.values(latestRecordsByTeacher).forEach(entry => {
    entry.records.forEach(r => {
      if (r.status === 'Present') presentCount++;
      else if (r.status === 'Absent') absentCount++;
    });
  });

  const getStudentStatus = (id, tId) => {
    const records = schoolAttendance.filter(a => a.date === selectedDate && a.teacherId === tId);
    if (records.length === 0) return 'Not Marked';
    const latest = records.sort((a,b) => b.id - a.id)[0];
    const rec = latest.records.find(r => r.studentId === id);
    return rec ? rec.status : 'Not Marked';
  };

  const getStudentPercentage = (id) => {
    const studentRecords = attendance.filter(a => a.records.some(r => r.studentId === id));
    if (studentRecords.length === 0) return '0%';
    let presentCount = 0;
    studentRecords.forEach(a => {
      const rec = a.records.find(r => r.studentId === id);
      if (rec && rec.status === 'Present') presentCount++;
    });
    return ((presentCount / studentRecords.length) * 100).toFixed(0) + '%';
  };

  const renderStatCard = (label, value, icon, color) => (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: color + '15' }]}>
        {icon}
      </View>
      <View>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );

  if (loading && !teachers.length) {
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
              <Calendar size={40} color="#EF4444" />
            </View>
            <Text style={styles.expiredTitle}>Subscription Ended</Text>
            <Text style={styles.expiredText}>
              Your school's registration has expired on {qData?.endDate}. 
              Please contact the system administrator to renew your access.
            </Text>
            
            <View style={{ width: '100%', gap: 10 }}>
              <CustomButton 
                title="Contact via WhatsApp" 
                onPress={handleContactWhatsApp} 
                style={{ backgroundColor: '#25D366' }}
              />
              <CustomButton 
                title="Contact via Email" 
                onPress={handleContactEmail} 
                style={{ backgroundColor: '#1e293b' }}
              />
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

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInfo}>
           <View style={styles.profileBox}>
              {schoolData.logoUrl ? (
                <Image source={{ uri: schoolData.logoUrl }} style={styles.profileImg} />
              ) : (
                <Text style={styles.profilePlaceholder}>SA</Text>
              )}
           </View>
            <View style={{ flex: 1 }}>
               <Text style={styles.welcomeText}>Hello, Admin</Text>
               <Text style={styles.schoolName} numberOfLines={1}>{schoolData.schoolName || 'School Name'}</Text>
            </View>
        </View>
         <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconBtn}><Bell size={20} color="#1e293b" /></TouchableOpacity>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
              <LogOut size={20} color="#EF4444" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDeleteAccount} style={[styles.logoutBtn, { marginLeft: 5 }]}>
              <Trash2 size={20} color="#94a3b8" />
            </TouchableOpacity>
         </View>
      </View>

      {/* View Switcher Tabs */}
      <View style={styles.tabContainer}>
         <TouchableOpacity 
            style={[styles.tab, currentView === 'overview' ? styles.activeTab : null]} 
            onPress={() => setCurrentView('overview')}
         >
            <LayoutDashboard size={18} color={currentView === 'overview' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'overview' && styles.activeTabText]}>Overview</Text>
         </TouchableOpacity>
         <TouchableOpacity 
            style={[styles.tab, currentView === 'teachers' ? styles.activeTab : null]} 
            onPress={() => setCurrentView('teachers')}
         >
            <UserPlus size={18} color={currentView === 'teachers' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'teachers' && styles.activeTabText]}>Teachers</Text>
         </TouchableOpacity>
         <TouchableOpacity 
            style={[styles.tab, currentView === 'students' ? styles.activeTab : null]} 
            onPress={() => setCurrentView('students')}
         >
            <Users size={18} color={currentView === 'students' ? '#00A3FF' : '#64748b'} />
            <Text style={[styles.tabText, currentView === 'students' && styles.activeTabText]}>Students</Text>
         </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {currentView === 'overview' && (
          <>
            <View style={styles.statsGrid}>
              <View style={styles.statsRow}>
                {renderStatCard('Total Students', students.length, <Users size={20} color="#00A3FF" />, '#00A3FF')}
                {renderStatCard('Total Teachers', teachers.length, <UserCheck size={20} color="#25D366" />, '#25D366')}
              </View>
              <View style={styles.statsRow}>
                {renderStatCard('Present Today', presentCount, <UserCheck size={20} color="#10B981" />, '#10B981')}
                {renderStatCard('Absent Today', absentCount, <UserX size={20} color="#EF4444" />, '#EF4444')}
              </View>
            </View>

            <View style={styles.recentActivity}>
               <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recent Attendance</Text>
                  <TouchableOpacity 
                    style={[styles.downloadBtn, downloading && { opacity: 0.6 }]} 
                    onPress={generateAbsenteePDF}
                    disabled={downloading}
                  >
                    <FileDown size={16} color="white" />
                    <Text style={styles.downloadBtnText}>{downloading ? 'Preparing...' : 'Absentee PDF'}</Text>
                  </TouchableOpacity>
               </View>
               {schoolAttendance.slice(0, 5).map((record, i) => (
                  <View key={i} style={styles.activityItem}>
                     <View style={styles.activityDot} />
                     <View>
                        <Text style={styles.activityText}>Attendance marked for {record.date}</Text>
                        <Text style={styles.activityTime}>By Teacher: {teachers.find(t => t.id === record.teacherId)?.name || 'Unknown'}</Text>
                     </View>
                  </View>
               ))}
               {schoolAttendance.length === 0 && (
                 <Text style={styles.emptyText}>No attendance records found.</Text>
               )}
            </View>
          </>
        )}

        {currentView === 'teachers' && (
           <View style={styles.manageSection}>
              <Text style={styles.sectionTitle}>Faculty Roster</Text>
              {teachers.map(t => (
                 <View key={t.id} style={styles.listCard}>
                    <View style={styles.listAvatar}><Text style={styles.avatarText}>{t.name[0]}</Text></View>
                    <View style={styles.listInfo}>
                       <Text style={styles.itemName}>{t.name}</Text>
                       <Text style={styles.itemSub}>{t.assignedClass} • {t.email}</Text>
                    </View>
                     <TouchableOpacity onPress={() => deleteTeacher(t.id)}>
                        <Trash2 size={20} color="#EF4444" />
                     </TouchableOpacity>
                  </View>
               ))}
               <CustomButton 
                  title="Add New Teacher" 
                  icon={PlusCircle} 
                  type="secondary" 
                  onPress={() => setModalVisible(true)} 
               />
               
               <Modal
                  animationType="slide"
                  transparent={true}
                  visible={modalVisible}
                  onRequestClose={() => setModalVisible(false)}
               >
                  <View style={styles.modalOverlay}>
                     <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                           <Text style={styles.modalTitle}>Register New Teacher</Text>
                           <TouchableOpacity onPress={() => setModalVisible(false)}><Text style={styles.closeBtn}>✕</Text></TouchableOpacity>
                        </View>
                        
                        <ScrollView>
                           <CustomInput 
                              label="Full Name"
                              placeholder="e.g. John Doe"
                              value={teacherForm.name}
                              onChangeText={val => setTeacherForm({...teacherForm, name: val})}
                           />
                           <CustomInput 
                              label="Assigned Class"
                              placeholder="e.g. 10th A"
                              value={teacherForm.assignedClass}
                              onChangeText={val => setTeacherForm({...teacherForm, assignedClass: val})}
                           />
                           <CustomInput 
                              label="Email Address"
                              placeholder="teacher@school.com"
                              value={teacherForm.email}
                              onChangeText={val => setTeacherForm({...teacherForm, email: val})}
                              keyboardType="email-address"
                           />
                           <CustomInput 
                              label="Password"
                              placeholder="••••••••"
                              value={teacherForm.password}
                              onChangeText={val => setTeacherForm({...teacherForm, password: val})}
                              secureTextEntry
                           />
                           
                           <CustomButton 
                              title={submitting ? "Registering..." : "Register Teacher"} 
                              onPress={handleAddTeacher}
                              disabled={submitting}
                              style={{ marginTop: 20 }}
                           />
                        </ScrollView>
                     </View>
                  </View>
               </Modal>
            </View>
        )}

        {currentView === 'students' && (
           <View style={styles.manageSection}>
              <View style={styles.adminFilters}>
                 <TouchableOpacity style={styles.filterBtn} onPress={() => setTeacherPickerVisible(true)}>
                    <GraduationCap size={16} color="#00A3FF" />
                    <Text style={styles.filterBtnText}>
                       {selectedTeacherId === 'all' ? 'All Classes' : teachers.find(t => t.id === selectedTeacherId)?.name || 'Class'}
                    </Text>
                 </TouchableOpacity>
                 <TouchableOpacity style={styles.filterBtn} onPress={() => setShowDatePicker(true)}>
                    <Calendar size={16} color="#00A3FF" />
                    <Text style={styles.filterBtnText}>{selectedDate}</Text>
                 </TouchableOpacity>
              </View>

              {showDatePicker && (
                 <DateTimePicker
                   value={new Date(selectedDate)}
                   mode="date"
                   display="default"
                   onChange={(e, date) => {
                     setShowDatePicker(Platform.OS === 'ios');
                     if (date) setSelectedDate(date.toISOString().split('T')[0]);
                   }}
                 />
              )}

              <View style={styles.searchBar}>
                 <Search size={18} color="#64748b" />
                 <TextInput 
                    placeholder="Search students..." 
                    style={styles.searchInput} 
                    value={searchTerm}
                    onChangeText={setSearchTerm}
                 />
              </View>
              
              {students
                .filter(s => {
                   const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase());
                   const matchesTeacher = selectedTeacherId === 'all' || s.teacherId === selectedTeacherId;
                   return matchesSearch && matchesTeacher;
                })
                .map(s => {
                 const status = getStudentStatus(s.id, s.teacherId);
                 const percentage = getStudentPercentage(s.id);
                 const percentNum = parseInt(percentage);
                 const statusColor = status === 'Present' ? '#10B981' : status === 'Absent' ? '#EF4444' : '#64748b';
                 const percentColor = percentNum >= 75 ? '#10B981' : percentNum >= 50 ? '#F59E0B' : '#EF4444';

                 return (
                   <View key={s.id} style={styles.listCard}>
                       <View style={styles.listAvatar}><Text style={styles.avatarText}>{s.name[0]}</Text></View>
                       <View style={styles.listInfo}>
                          <Text style={styles.itemName}>{s.name}</Text>
                          <Text style={styles.itemSub}>Roll: #{s.rollNumber} • {teachers.find(t => t.id === s.teacherId)?.assignedClass || 'N/A'}</Text>
                          <Text style={styles.parentPhoneText}>Parent: {s.parentPhone || 'N/A'}</Text>
                       </View>
                       <View style={styles.attendanceInfo}>
                          <View style={[styles.statusPill, { backgroundColor: statusColor + '15' }]}>
                             <Text style={[styles.statusText, { color: statusColor }]}>{status}</Text>
                          </View>
                          <View style={[styles.percentBadge, { backgroundColor: percentColor + '15' }]}>
                             <Text style={[styles.percentText, { color: percentColor }]}>{percentage} Total</Text>
                          </View>
                       </View>
                   </View>
                 );
                })}

              <Modal visible={teacherPickerVisible} transparent animationType="fade">
                 <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                       <Text style={styles.modalTitle}>Filter by Teacher</Text>
                       <ScrollView>
                          <TouchableOpacity 
                             style={styles.pickerItem} 
                             onPress={() => {setSelectedTeacherId('all'); setTeacherPickerVisible(false);}}
                          >
                             <Text style={[styles.pickerText, selectedTeacherId === 'all' && styles.activePickerText]}>All Classes / Teachers</Text>
                          </TouchableOpacity>
                          {teachers.map(t => (
                             <TouchableOpacity 
                                key={t.id} 
                                style={styles.pickerItem} 
                                onPress={() => {setSelectedTeacherId(t.id); setTeacherPickerVisible(false);}}
                             >
                                <Text style={[styles.pickerText, selectedTeacherId === t.id && styles.activePickerText]}>{t.name} ({t.assignedClass})</Text>
                             </TouchableOpacity>
                          ))}
                       </ScrollView>
                       <CustomButton title="Close" onPress={() => setTeacherPickerVisible(false)} type="secondary" />
                    </View>
                 </View>
              </Modal>
           </View>
        )}
      </ScrollView>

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
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    alignItems: 'center',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  profileBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#00A3FF10',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileImg: {
    width: '100%',
    height: '100%',
  },
  profilePlaceholder: {
    color: '#00A3FF',
    fontWeight: 'bold',
  },
  welcomeText: {
    fontSize: 12,
    color: '#64748b',
  },
  schoolName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
    borderRadius: 10,
  },
  activeTab: {
    backgroundColor: '#00A3FF10',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  activeTabText: {
    color: '#00A3FF',
  },
  content: {
    padding: 20,
  },
  statsGrid: {
    gap: 15,
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 15,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#00A3FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  downloadBtnText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  recentActivity: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 20,
  },
  activityItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    alignItems: 'center',
  },
  activityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00A3FF',
  },
  activityText: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '500',
  },
  activityTime: {
    fontSize: 12,
    color: '#94a3b8',
  },
  manageSection: {
    gap: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 44,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  listCard: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  listAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: 'white',
    fontWeight: 'bold',
  },
  listInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  itemSub: {
    fontSize: 12,
    color: '#64748b',
  },
  statusPill: {
    backgroundColor: '#10B98115',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    color: '#10B981',
    fontWeight: '700',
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
  adminFilters: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  filterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  pickerItem: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  pickerText: {
    fontSize: 15,
    color: '#64748b',
  },
  activePickerText: {
    color: '#00A3FF',
    fontWeight: '700',
  },
  attendanceInfo: {
    alignItems: 'flex-end',
    gap: 4,
  },
  percentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  percentText: {
    fontSize: 10,
    fontWeight: '800',
  },
  parentPhoneText: {
    fontSize: 11,
    color: '#00A3FF',
    marginTop: 2,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: 10,
    fontStyle: 'italic',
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
  },
  expiredLogoutText: {
    color: '#EF4444',
    fontWeight: '700',
    fontSize: 16,
  },
});

export default DashboardScreen;
