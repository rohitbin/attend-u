import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LayoutDashboard, Users, Building2, PlusCircle, LogOut, GraduationCap, Mail, Lock, Trash2, Edit, Bell, Calendar, Phone } from 'lucide-react-native';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { getData, removeData } from '../utils/storage';
import { supabase } from '../services/supabase';
import { useAdminData } from '../hooks/useAdminData';
import CustomButton from '../components/CustomButton';
import CustomInput from '../components/CustomInput';

const AdminDashboardScreen = ({ navigation }) => {
  const queryClient = useQueryClient();
  const { data: adminData, isLoading: loading, isError, error, refetch } = useAdminData();
  const schools = adminData?.schools || [];
  const teachersCount = adminData?.teachersCount || 0;
  const studentsCount = adminData?.studentsCount || 0;
  
  const [currentView, setCurrentView] = useState('dashboard'); // 'dashboard' or 'manage-schools'
  const [editingId, setEditingId] = useState(null);
  
  // Calculate expiring schools (within 5 days)
  const expiringSchools = schools.filter(school => {
    if (!school.end_date) return false;
    const expiry = new Date(school.end_date);
    const today = new Date();
    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 5;
  });

  const handleShowNotifications = () => {
    if (expiringSchools.length === 0) {
      Alert.alert('Notifications', 'No schools are expiring in the next 5 days.');
      return;
    }
    
    const list = expiringSchools.map(s => 
      `• ${s.schoolName || s.school_name} (Expires: ${s.end_date})`
    ).join('\n\n');
    
    Alert.alert('Expiring Soon', `The following schools' registrations will end within 5 days:\n\n${list}`);
  };
  const [formData, setFormData] = useState({ 
    schoolName: '', 
    email: '', 
    password: '', 
    logoUrl: '',
    phoneNumber: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]
  });
  const [submitting, setSubmitting] = useState(false);
  
  const mutation = useMutation({
    mutationFn: async ({ id, payload, action }) => {
       if (action === 'delete') {
         const { error } = await supabase.from('schools').delete().eq('id', id);
         if (error) throw new Error(error.message);
       } else if (action === 'update') {
         const { error } = await supabase.from('schools').update(payload).eq('id', id);
         if (error) throw new Error(error.message);
       } else if (action === 'insert') {
         // Create an ephemeral client for school auth registration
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
           school_name: payload.school_name,
           email: payload.email,
           logo_url: payload.logo_url,
           phone_number: payload.phone_number,
           auth_id: userAuthId,
           start_date: payload.start_date,
           end_date: payload.end_date
         };

         const { error } = await supabase.from('schools').insert([dbPayload]);
         if (error) throw new Error(error.message);
       }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['adminOverview']);
      setSubmitting(false);
      setEditingId(null);
      setFormData({ 
        schoolName: '', 
        email: '', 
        password: '', 
        logoUrl: '',
        phoneNumber: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]
      });
      Alert.alert('Success', 'Action completed successfully');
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
    const data = await getData('adminUser');
    if (!data) navigation.replace('Login');
  };

  const handleSubmit = async () => {
    if (!formData.schoolName || !formData.email || !formData.password) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    setSubmitting(true);
    const payload = {
      school_name: formData.schoolName,
      email: formData.email,
      password: formData.password,
      logo_url: formData.logoUrl,
      phone_number: formData.phoneNumber,
      start_date: formData.startDate,
      end_date: formData.endDate
    };

    mutation.mutate({
      id: editingId,
      payload,
      action: editingId ? 'update' : 'insert'
    });
  };

  const handleDelete = (id) => {
    Alert.alert('Confirm Delete', 'Remove this institution?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: () => {
          mutation.mutate({ id, action: 'delete' });
        }
      }
    ]);
  };

  const handleEdit = (school) => {
    setFormData({
      schoolName: school.schoolName,
      email: school.email,
      password: school.password || '',
      logoUrl: school.logoUrl || '',
      phoneNumber: school.phone_number || '',
      startDate: school.start_date || new Date().toISOString().split('T')[0],
      endDate: school.end_date || new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]
    });
    setEditingId(school.id);
    setCurrentView('manage-schools');
  };

  const handleLogout = async () => {
    await removeData('adminUser');
    navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
  };

  if (loading && !schools.length) {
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
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.adminLogo}>
          <Image 
            source={require('../../assets/logo.png')} 
            style={{ width: 32, height: 32, borderRadius: 6 }} 
            resizeMode="contain" 
          />
          <Text style={styles.logoText}>AttendU <Text style={styles.subText}>Admin</Text></Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleShowNotifications} style={styles.iconBtn}>
            <Bell size={20} color="#1e293b" />
            {expiringSchools.length > 0 && <View style={styles.badge} />}
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <LogOut size={20} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, currentView === 'dashboard' ? styles.activeTab : null]}
          onPress={() => setCurrentView('dashboard')}
        >
          <LayoutDashboard size={20} color={currentView === 'dashboard' ? '#00A3FF' : '#64748b'} />
          <Text style={[styles.tabText, currentView === 'dashboard' ? styles.activeTabText : null]}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, currentView === 'manage-schools' ? styles.activeTab : null]}
          onPress={() => setCurrentView('manage-schools')}
        >
          <Building2 size={20} color={currentView === 'manage-schools' ? '#00A3FF' : '#64748b'} />
          <Text style={[styles.tabText, currentView === 'manage-schools' ? styles.activeTabText : null]}>Schools</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content}>
          {currentView === 'dashboard' ? (
            <>
              <View style={styles.welcomeBox}>
                <Text style={styles.welcomeTitle}>Admin Dashboard</Text>
                <Text style={styles.welcomeDesc}>Centralized management of your school ecosystem.</Text>
              </View>

              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { borderLeftColor: '#00A3FF' }]}>
                  <Building2 size={24} color="#00A3FF" />
                  <Text style={styles.statValue}>{schools.length}</Text>
                  <Text style={styles.statLabel}>Active Schools</Text>
                </View>
                <View style={[styles.statBox, { borderLeftColor: '#10B981' }]}>
                  <Users size={24} color="#10B981" />
                  <Text style={styles.statValue}>{studentsCount}</Text>
                  <Text style={styles.statLabel}>Total Students</Text>
                </View>
                <View style={[styles.statBox, { borderLeftColor: '#F59E0B' }]}>
                  <GraduationCap size={24} color="#F59E0B" />
                  <Text style={styles.statValue}>{teachersCount}</Text>
                  <Text style={styles.statLabel}>Total Teachers</Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.manageSection}>
              <View style={styles.formCard}>
                <Text style={styles.sectionTitle}>{editingId ? 'Edit Institution' : 'Register New School'}</Text>
                <CustomInput
                  label="School Name"
                  placeholder="e.g. Modern School"
                  value={formData.schoolName}
                  onChangeText={val => setFormData({ ...formData, schoolName: val })}
                  icon={Building2}
                />
                <CustomInput
                  label="Admin Email"
                  placeholder="school.admin@gmail.com"
                  value={formData.email}
                  onChangeText={val => setFormData({ ...formData, email: val })}
                  icon={Mail}
                  keyboardType="email-address"
                />
                <CustomInput
                  label="Password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChangeText={val => setFormData({ ...formData, password: val })}
                  icon={Lock}
                  secureTextEntry
                />
                <CustomInput
                  label="Phone Number"
                  placeholder="+91 00000 00000"
                  value={formData.phoneNumber}
                  onChangeText={val => setFormData({ ...formData, phoneNumber: val })}
                  icon={Phone}
                  keyboardType="phone-pad"
                />
                <CustomInput
                  label="School Logo URL (Optional)"
                  placeholder="https://..."
                  value={formData.logoUrl}
                  onChangeText={val => setFormData({ ...formData, logoUrl: val })}
                  icon={PlusCircle}
                />
                <View style={styles.dateRow}>
                   <View style={{ flex: 1 }}>
                     <CustomInput
                       label="Starting Date"
                       placeholder="YYYY-MM-DD"
                       value={formData.startDate}
                       onChangeText={val => setFormData({ ...formData, startDate: val })}
                       icon={Calendar}
                     />
                   </View>
                   <View style={{ width: 12 }} />
                   <View style={{ flex: 1 }}>
                     <CustomInput
                       label="Ending Date"
                       placeholder="YYYY-MM-DD"
                       value={formData.endDate}
                       onChangeText={val => setFormData({ ...formData, endDate: val })}
                       icon={Calendar}
                     />
                   </View>
                </View>
                <View style={styles.formActions}>
                  <CustomButton
                    title={submitting ? "Processing..." : (editingId ? "Update School" : "Register School")}
                    onPress={handleSubmit}
                    disabled={submitting}
                    style={{ flex: 1 }}
                  />
                  {editingId && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => { setEditingId(null); setFormData({ schoolName: '', email: '', password: '', logoUrl: '' }); }}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={styles.listSection}>
                <Text style={styles.sectionTitle}>Registered Institutions</Text>
                {schools.map(school => (
                  <View key={school.id} style={styles.schoolCard}>
                    <View style={styles.schoolBrand}>
                      {school.logoUrl ? (
                        <Image source={{ uri: school.logoUrl }} style={styles.schoolLogoImg} />
                      ) : (
                        <View style={styles.logoPlaceholder}><Building2 size={20} color="#64748b" /></View>
                      )}
                      <View>
                        <Text style={styles.schoolNameText}>{school.schoolName}</Text>
                        <Text style={styles.schoolEmailText}>{school.email}</Text>
                      </View>
                    </View>
                    <View style={styles.actionRow}>
                      <TouchableOpacity onPress={() => handleEdit(school)} style={styles.actionBtn}><Edit size={18} color="#00A3FF" /></TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(school.id)} style={styles.actionBtn}><Trash2 size={18} color="#EF4444" /></TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1,
    borderColor: 'white',
  },
  adminLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoIcon: {
    backgroundColor: '#1e293b',
    padding: 6,
    borderRadius: 8,
  },
  logoText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e293b',
  },
  subText: {
    fontSize: 12,
    color: '#00A3FF',
    fontWeight: 'normal',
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
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#00A3FF',
    paddingBottom: 8,
  },
  tabText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  activeTabText: {
    color: '#00A3FF',
  },
  content: {
    padding: 20,
  },
  welcomeBox: {
    marginBottom: 30,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
  },
  welcomeDesc: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 4,
  },
  statsGrid: {
    gap: 15,
  },
  statBox: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    elevation: 2,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 10,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  manageSection: {
    gap: 24,
  },
  formCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 20,
  },
  formActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelBtn: {
    paddingVertical: 14,
    paddingHorizontal: 15,
  },
  cancelBtnText: {
    color: '#EF4444',
    fontWeight: '600',
  },
  listSection: {
    gap: 12,
  },
  schoolCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  schoolBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  schoolLogoImg: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  logoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  schoolNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
  },
  schoolEmailText: {
    fontSize: 12,
    color: '#64748b',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    padding: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
  }
});

export default AdminDashboardScreen;
