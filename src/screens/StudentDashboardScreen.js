import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList, ActivityIndicator, Alert, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, Calendar, TrendingUp, LogOut, ChevronLeft, CheckCircle2, XCircle, Clock, Info } from 'lucide-react-native';
import { supabase } from '../services/supabase';
import { useStudentData } from '../hooks/useStudentData';
import CustomButton from '../components/CustomButton';

const StudentDashboardScreen = ({ route, navigation }) => {
  const { studentId, role } = route.params || {};
  const { data: sData, isLoading: loading, isError, refetch } = useStudentData(studentId);
  const student = sData?.student || null;
  const attendance = sData?.attendance || [];
  const [isDarkMode, setIsDarkMode] = useState(false); // Can be linked to global theme later

  useEffect(() => {
    if (!studentId) {
      Alert.alert('Error', 'Invalid Session. Please login again.');
      navigation.replace('Landing');
    }
  }, [studentId]);

  const calculateStats = () => {
    if (attendance.length === 0) return { percentage: 0, present: 0, absent: 0 };
    const present = attendance.filter(r => r.status === 'Present').length;
    const percentage = ((present / attendance.length) * 100).toFixed(0);
    return { percentage, present, absent: attendance.length - present };
  };

  const handleLogout = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
  };

  const stats = calculateStats();

  if (loading && !student) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#00A3FF" />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.loaderContainer}>
        <Text style={{color: 'red'}}>Failed to load offline data. Reconnecting...</Text>
        <CustomButton title="Retry" onPress={refetch} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={24} color="#1e293b" />
          </TouchableOpacity>
          <View>
            <Text style={styles.welcomeText}>Student Account</Text>
            <Text style={styles.studentName}>{student?.name}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <LogOut size={20} color="#EF4444" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Stats Card */}
        <View style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <View>
              <Text style={styles.statsTitle}>Attendance Score</Text>
              <Text style={styles.statsSub}>{attendance.length} Total Days Tracked</Text>
            </View>
            <View style={[styles.percentageRing, { borderColor: parseInt(stats.percentage) >= 75 ? '#10B981' : '#F59E0B' }]}>
               <Text style={[styles.percentageText, { color: parseInt(stats.percentage) >= 75 ? '#10B981' : '#F59E0B' }]}>{stats.percentage}%</Text>
            </View>
          </View>

          <View style={styles.statsDivider} />

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={[styles.statIconBox, { backgroundColor: '#10B98115' }]}>
                <CheckCircle2 size={18} color="#10B981" />
              </View>
              <View>
                <Text style={styles.statVal}>{stats.present}</Text>
                <Text style={styles.statLabel}>Present</Text>
              </View>
            </View>
            <View style={styles.statItem}>
              <View style={[styles.statIconBox, { backgroundColor: '#EF444415' }]}>
                <XCircle size={18} color="#EF4444" />
              </View>
              <View>
                <Text style={styles.statVal}>{stats.absent}</Text>
                <Text style={styles.statLabel}>Absent</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Info Grid */}
        <View style={styles.infoGrid}>
           <View style={styles.infoCard}>
              <GraduationCap size={20} color="#00A3FF" />
              <Text style={styles.infoLabel}>Student ID</Text>
              <Text style={styles.infoVal}>{student?.studentId}</Text>
           </View>
           <View style={styles.infoCard}>
              <TrendingUp size={20} color="#6366F1" />
              <Text style={styles.infoLabel}>Roll No</Text>
              <Text style={styles.infoVal}>#{student?.rollNumber}</Text>
           </View>
        </View>

        {/* History List */}
        <View style={styles.historySection}>
           <View style={styles.historyHeader}>
              <Text style={styles.sectionTitle}>Attendance History</Text>
              <View style={styles.historyBadge}>
                 <Calendar size={12} color="#64748b" />
                 <Text style={styles.historyBadgeText}>Recent</Text>
              </View>
           </View>

           {attendance.length === 0 ? (
             <View style={styles.emptyState}>
                <Info size={40} color="#e2e8f0" />
                <Text style={styles.emptyText}>No attendance records found yet.</Text>
             </View>
           ) : (
             attendance.map((record, index) => (
                <View key={record.id} style={styles.recordItem}>
                   <View style={styles.recordDateBox}>
                      <Text style={styles.recordDay}>{new Date(record.date).getDate()}</Text>
                      <Text style={styles.recordMonth}>{new Date(record.date).toLocaleDateString('en-US', { month: 'short' })}</Text>
                   </View>
                   <View style={styles.recordInfo}>
                      <Text style={styles.recordDayName}>{new Date(record.date).toLocaleDateString('en-US', { weekday: 'long' })}</Text>
                      <View style={styles.recordMeta}>
                          <Clock size={12} color="#94a3b8" />
                          <Text style={styles.recordMetaText}>Session Date: {record.date}</Text>
                      </View>
                   </View>
                   <View style={[
                     styles.statusBadge, 
                     { backgroundColor: record.status === 'Present' ? '#10B98115' : '#EF444415' }
                   ]}>
                      <Text style={[
                        styles.statusBadgeText, 
                        { color: record.status === 'Present' ? '#10B981' : '#EF4444' }
                      ]}>{record.status}</Text>
                   </View>
                </View>
             ))
           )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    padding: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  welcomeText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  studentName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e293b',
  },
  logoutBtn: {
    padding: 10,
    backgroundColor: '#EF444410',
    borderRadius: 12,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  statsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
    marginBottom: 20,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statsTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
    marginBottom: 4,
  },
  statsSub: {
    fontSize: 12,
    color: '#94a3b8',
  },
  percentageRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff05',
  },
  percentageText: {
    fontSize: 16,
    fontWeight: '800',
  },
  statsDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 20,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: 'white',
  },
  statLabel: {
    fontSize: 11,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 30,
  },
  infoCard: {
    flex: 1,
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 8,
    fontWeight: '600',
  },
  infoVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 2,
  },
  historySection: {
    marginTop: 10,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e293b',
  },
  historyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  historyBadgeText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700',
  },
  recordItem: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  recordDateBox: {
    width: 50,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#f1f5f9',
    marginRight: 16,
    paddingRight: 12,
  },
  recordDay: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1e293b',
  },
  recordMonth: {
    fontSize: 11,
    color: '#00A3FF',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  recordInfo: {
    flex: 1,
  },
  recordDayName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
  },
  recordMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  recordMetaText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    marginTop: 12,
    color: '#94a3b8',
    fontSize: 14,
  }
});

export default StudentDashboardScreen;
