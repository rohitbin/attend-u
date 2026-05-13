import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Image, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, Mail, Lock, ArrowRight, CheckCircle } from 'lucide-react-native';
import CustomInput from '../components/CustomInput';
import CustomButton from '../components/CustomButton';
import { storeData } from '../utils/storage';
import { supabase } from '../services/supabase';

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Forgot Password State
  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const handleSendResetOTP = async () => {
    if (!resetEmail) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail);
      if (error) throw error;
      setResetStep(2);
      Alert.alert('Success', 'If the email exists, a recovery code has been sent.');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyResetOTP = async () => {
    if (!resetToken || !newPassword) {
      Alert.alert('Error', 'Please enter the code and your new password');
      return;
    }
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: resetEmail,
        token: resetToken,
        type: 'recovery',
      });
      if (error) throw error;

      // Automatically logged in after recovery verify, now update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });
      if (updateError) throw updateError;

      Alert.alert('Success', 'Your password has been reset! Please login with your new password.');
      await supabase.auth.signOut();
      setResetModalVisible(false);
      setResetStep(1);
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setResetLoading(false);
    }
  };

  const handleLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    
    try {
      // Step 1: Securely authenticate with Supabase Auth
      let { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: password,
      });

      let userAuthId = authData?.user?.id;

      // Auto-Activation Logic for newly invited users
      if (authError && authError.message.includes('Invalid login credentials')) {
        // Check if they exist in schools or teachers with null auth_id
        // We use .ilike for case-insensitive email matching
        const [{ data: schoolCheck }, { data: teacherCheck }] = await Promise.all([
           supabase.from('schools').select('*').ilike('email', normalizedEmail).is('auth_id', null),
           supabase.from('teachers').select('*').ilike('email', normalizedEmail).is('auth_id', null)
        ]);

        const invitedUser = (schoolCheck && schoolCheck.length > 0) ? schoolCheck[0] : (teacherCheck && teacherCheck.length > 0) ? teacherCheck[0] : null;

        if (invitedUser) {
           // Verify that the password entered matches the one the Admin set in the database
           if (invitedUser.password !== password) {
              throw new Error('Invalid login credentials');
           }

           // Auto-activate them!
           const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
             email: normalizedEmail,
             password,
           });
           
           if (signUpError) throw signUpError;
           
           userAuthId = signUpData.user?.id;
           if (!userAuthId) throw new Error('Activation failed: Could not get user ID');
           
           // Update the profile with the new auth_id using ilike for safety
           if (schoolCheck && schoolCheck.length > 0) {
              await supabase.from('schools').update({ auth_id: userAuthId }).ilike('email', normalizedEmail);
           } else {
              await supabase.from('teachers').update({ auth_id: userAuthId }).ilike('email', normalizedEmail);
           }
           
           // Clear the error since we successfully signed them up (and logged them in)
           authError = null;
        }
      }

      if (authError) throw authError;
      if (!userAuthId) throw new Error('Authentication failed: No user ID found');

      // Double-check: If they have an auth account but auth_id is still null in profile (rare case)
      // We try to auto-link it here before proceeding to role check
      const { data: teacherLinkCheck } = await supabase.from('teachers').select('id').ilike('email', normalizedEmail).is('auth_id', null);
      if (teacherLinkCheck && teacherLinkCheck.length > 0) {
          await supabase.from('teachers').update({ auth_id: userAuthId }).eq('id', teacherLinkCheck[0].id);
      }
      
      const { data: schoolLinkCheck } = await supabase.from('schools').select('id').ilike('email', normalizedEmail).is('auth_id', null);
      if (schoolLinkCheck && schoolLinkCheck.length > 0) {
          await supabase.from('schools').update({ auth_id: userAuthId }).eq('id', schoolLinkCheck[0].id);
      }

      // Step 2: Identify the user's role by checking profiles linked to this auth_id
      
      // Check for Super Admin
      const { data: admins, error: adminError } = await supabase
        .from('super_admins')
        .select('*')
        .eq('auth_id', userAuthId);

      if (!adminError && admins && admins.length > 0) {
        await storeData('adminUser', admins[0]);
        setLoading(false);
        navigation.reset({ index: 0, routes: [{ name: 'AdminDashboard' }] });
        return;
      }

      // Check for School Admin
      const { data: schools, error: schoolError } = await supabase
        .from('schools')
        .select('id, schoolName:school_name, email, logoUrl:logo_url')
        .eq('auth_id', userAuthId);

      if (!schoolError && schools && schools.length > 0) {
        await storeData('schoolUser', schools[0]);
        setLoading(false);
        navigation.reset({ index: 0, routes: [{ name: 'Dashboard' }] });
        return;
      }

      // Check for Teacher
      const { data: teachers, error: teacherError } = await supabase
        .from('teachers')
        .select('id, name, assignedClass:assigned_class, email, schoolId:school_id, schools(logo_url)')
        .eq('auth_id', userAuthId);

      if (!teacherError && teachers && teachers.length > 0) {
        const teacher = teachers[0];
        const schoolLogo = teacher.schools?.logo_url || '';
        delete teacher.schools;
        
        await storeData('teacherUser', { ...teacher, schoolLogo });
        setLoading(false);
        navigation.reset({ index: 0, routes: [{ name: 'TeacherDashboard' }] });
        return;
      }

      // If user is authenticated but not found in any profile table
      await supabase.auth.signOut();
      Alert.alert('Access Denied', 'Your account profile was not found. Please contact your administrator.');
    } catch (err) {
      console.error('Login failed:', err);
      Alert.alert('Login Error', err.message || 'Connection error. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter your email and create a password to activate.');
      return;
    }
    setLoading(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) throw authError;

      const userAuthId = authData.user?.id;
      if (!userAuthId) throw new Error('Failed to create account.');

      // Link the new Auth ID to a pre-existing School or Teacher profile
      const { data: schoolData } = await supabase.from('schools').update({ auth_id: userAuthId }).eq('email', email).is('auth_id', null).select();
      if (schoolData && schoolData.length > 0) {
         Alert.alert('Success', 'School account activated! You can now login.');
         await supabase.auth.signOut();
         setLoading(false);
         return;
      }
      
      const { data: teacherData } = await supabase.from('teachers').update({ auth_id: userAuthId }).eq('email', email).is('auth_id', null).select();
      if (teacherData && teacherData.length > 0) {
         Alert.alert('Success', 'Teacher account activated! You can now login.');
         await supabase.auth.signOut();
         setLoading(false);
         return;
      }

      // If email isn't found in profiles
      await supabase.auth.signOut();
      Alert.alert('Error', 'We could not find an invitation for this email. Please contact your administrator to be added first.');
    } catch (err) {
      Alert.alert('Activation Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Image 
              source={require('../../assets/logo.png')} 
              style={{ width: 80, height: 80, borderRadius: 20, marginBottom: 20 }} 
              resizeMode="contain" 
            />
            <Text style={styles.title}>Smart Attendance For Everyone.</Text>
            <Text style={styles.subtitle}>Manage student tracking, analytics, and reporting in one unified platform.</Text>
            
            <View style={styles.features}>
              <View style={styles.featureItem}>
                <CheckCircle size={16} color="#00A3FF" />
                <Text style={styles.featureText}>Real-time tracking</Text>
              </View>
              <View style={styles.featureItem}>
                <CheckCircle size={16} color="#00A3FF" />
                <Text style={styles.featureText}>Detailed analytics</Text>
              </View>
            </View>
          </View>

          <View style={styles.formContainer}>
            <Text style={styles.welcomeText}>Welcome Back!</Text>
            <Text style={styles.formSubtitle}>Please enter your credentials to login.</Text>

            <CustomInput 
              label="Email address"
              placeholder="john@school.com"
              value={email}
              onChangeText={setEmail}
              icon={Mail}
              keyboardType="email-address"
            />

            <CustomInput 
              label="Account password"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              icon={Lock}
              secureTextEntry
            />

            <View style={styles.formExtras}>
               <TouchableOpacity onPress={() => { setResetEmail(email); setResetModalVisible(true); }}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
               </TouchableOpacity>
            </View>

            <CustomButton 
              title={loading ? "Processing..." : "Proceed to Dashboard"}
              icon={ArrowRight}
              onPress={handleLogin}
              disabled={loading}
              style={styles.loginBtn}
            />

            <TouchableOpacity 
               style={[styles.backBtn, { marginTop: 15, paddingVertical: 10, backgroundColor: '#f1f5f9', borderRadius: 12 }]} 
               onPress={() => navigation.navigate('Landing', { openActivation: true })}
               disabled={loading}
            >
               <Text style={[styles.backBtnText, { color: '#00A3FF', fontWeight: 'bold' }]}>First time here? Activate Account</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.backBtn, { marginTop: 20 }]} onPress={() => navigation.navigate('Landing')}>
              <Text style={styles.backBtnText}>Back to Homepage</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={resetModalVisible}
        onRequestClose={() => { setResetModalVisible(false); setResetStep(1); }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Password</Text>
              <TouchableOpacity onPress={() => { setResetModalVisible(false); setResetStep(1); }}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={false}>
              {resetStep === 1 ? (
                <>
                  <Text style={styles.modalSubtitle}>Enter your email address to receive a recovery code.</Text>
                  <CustomInput 
                    label="Email Address"
                    placeholder="Enter your email"
                    value={resetEmail}
                    onChangeText={setResetEmail}
                    icon={Mail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  <CustomButton 
                    title={resetLoading ? "Sending..." : "Send Recovery Code"}
                    onPress={handleSendResetOTP}
                    disabled={resetLoading}
                    style={{ marginTop: 20 }}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.modalSubtitle}>Check your email for the recovery code.</Text>
                  <CustomInput 
                    label="6-Digit Recovery Code"
                    placeholder="123456"
                    value={resetToken}
                    onChangeText={setResetToken}
                    keyboardType="number-pad"
                  />
                  <CustomInput 
                    label="New Password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    icon={Lock}
                    secureTextEntry
                  />
                  <CustomButton 
                    title={resetLoading ? "Verifying..." : "Set New Password"}
                    onPress={handleVerifyResetOTP}
                    disabled={resetLoading}
                    style={{ marginTop: 20 }}
                  />
                  <TouchableOpacity onPress={() => setResetStep(1)} style={{ marginTop: 15, alignItems: 'center' }}>
                    <Text style={{ color: '#00A3FF', fontWeight: '500' }}>Didn't receive code? Try again.</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    padding: 30,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  logoBox: {
    width: 80,
    height: 80,
    backgroundColor: 'white',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  features: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 12,
    color: '#1e293b',
    fontWeight: '500',
  },
  formContainer: {
    padding: 24,
    marginTop: 10,
  },
  welcomeText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 24,
  },
  formExtras: {
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  forgotText: {
    color: '#00A3FF',
    fontSize: 14,
    fontWeight: '600',
  },
  loginBtn: {
    marginTop: 10,
    height: 56,
  },
  backBtn: {
    marginTop: 24,
    alignItems: 'center',
  },
  backBtnText: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: '500',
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
    marginBottom: 10,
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
  modalSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 20,
    lineHeight: 20,
  }
});

export default LoginScreen;
