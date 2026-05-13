import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, StatusBar, Modal, TextInput, Alert, ActivityIndicator, Linking, Animated } from 'react-native';
import React, { useState, useEffect, useRef } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, ArrowRight, Users, Mail, ShieldCheck, X, MessageCircle, Building2, CreditCard, Smartphone, UserPlus, CheckCircle2, BarChart3, ChevronRight, Zap, Globe, Lock, Moon, Sun, PlusCircle, Star } from 'lucide-react-native';
import CustomButton from '../components/CustomButton';
import { supabase } from '../services/supabase';

const LandingScreen = ({ route, navigation }) => {
  const [activationVisible, setActivationVisible] = useState(false);
  const [instituteName, setInstituteName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedPlan, setSelectedPlan] = useState('1_MONTH');

  const [loading, setLoading] = useState(false);
  const [expandedStep, setExpandedStep] = useState(null);
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentLoading, setStudentLoading] = useState(false);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 20,
        friction: 7,
        useNativeDriver: true,
      })
    ]).start(() => {
      // Start floating loop after entrance
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -8,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    });
  }, []);

  useEffect(() => {
    if (route.params?.openActivation) {
      setActivationVisible(true);
      // Optional: Clear the param so it doesn't reopen on back navigation
      navigation.setParams({ openActivation: undefined });
    }
  }, [route.params?.openActivation]);

  const theme = {
    bg: isDarkMode ? '#0f172a' : '#f8fafc',
    text: isDarkMode ? '#f8fafc' : '#1e293b',
    subText: isDarkMode ? '#94a3b8' : '#64748b',
    card: isDarkMode ? '#1e293b' : 'white',
    border: isDarkMode ? '#334155' : '#e2e8f0'
  };



  const plans = [
    { id: '1_MONTH', title: 'Test Plan 1', price: '₹1', period: '/ Month' },
    { id: '2_QUARTER', title: 'Test Plan 2', price: '₹2', period: '/ 3 Months' },
    { id: '3_HALF', title: 'Test Plan 3', price: '₹3', period: '/ 6 Months' },
  ];

  const handleWhatsAppContact = () => {
    const whatsappNo = "+919415590278";
    const planDetails = plans.find(p => p.id === selectedPlan);
    const message = `Hello, I'm interested in AttendU Pro.\n\nInstitution: ${instituteName || 'Not Provided'}\nPhone: ${phoneNumber || 'Not Provided'}\nPlan: ${planDetails?.title} (${planDetails?.price})\nEmail: ${email}`;
    const url = `whatsapp://send?phone=${whatsappNo}&text=${encodeURIComponent(message)}`;

    Linking.canOpenURL(url).then(supported => {
      if (supported) {
        Linking.openURL(url);
      } else {
        const fallbackUrl = `https://wa.me/${whatsappNo.replace('+', '')}?text=${encodeURIComponent(message)}`;
        Linking.openURL(fallbackUrl);
      }
    }).catch(() => {
      Alert.alert('Error', 'Could not open WhatsApp. Please contact +91 9415590278');
    });
  };


  const handleStudentLogin = async () => {
    if (!studentId || !studentPhone) {
      Alert.alert('Required Fields', 'Please enter your Student ID and Parent Phone Number.');
      return;
    }

    setStudentLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('student_id', studentId)
        .eq('parent_phone', studentPhone);

      if (error) throw error;

      if (data && data.length > 0) {
        const student = data[0];
        // Navigate to StudentDashboard with student role and reset stack
        navigation.reset({
          index: 0,
          routes: [{ name: 'StudentDashboard', params: { studentId: student.id, role: 'student' } }],
        });
        // Clear fields on success
        setStudentId('');
        setStudentPhone('');
      } else {
        Alert.alert('Login Failed', 'Invalid Student ID or Parent Phone Number.');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Unable to login. Please check your internet connection.');
    } finally {
      setStudentLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} backgroundColor={theme.bg} />

      {/* Decorative Background Shapes */}
      <View style={[styles.bgCircle1, { backgroundColor: isDarkMode ? '#00A3FF10' : '#00A3FF05' }]} />
      <View style={[styles.bgCircle2, { backgroundColor: isDarkMode ? '#00A3FF08' : '#00A3FF03' }]} />

      {/* Navbar (Stable/Sticky) */}
      <View style={[styles.navbar, { backgroundColor: theme.bg }]}>
        <View style={styles.logoContainer}>
          <Image 
            source={require('../../assets/logo.png')} 
            style={{ width: 44, height: 44, borderRadius: 12, marginRight: 12 }} 
            resizeMode="contain" 
          />
          <View>
            <Text style={[styles.logoText, { color: theme.text }]}>AttendU</Text>
            <Text style={styles.logoSubtext}>Smart School Pro</Text>
          </View>
        </View>
        <View style={styles.navActions}>
          <TouchableOpacity
            style={[styles.themeBtn, { backgroundColor: isDarkMode ? '#334155' : '#f1f5f9' }]}
            onPress={() => setIsDarkMode(!isDarkMode)}
          >
            {isDarkMode ? <Sun size={20} color="#F59E0B" /> : <Moon size={20} color="#1e293b" />}
          </TouchableOpacity>
          <TouchableOpacity style={styles.loginBtn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginBtnText}>Login</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.bg }]} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={[styles.badge, { backgroundColor: isDarkMode ? '#00A3FF20' : '#00A3FF10' }]}>
            <Text style={styles.badgeText}>Smart Attendance For Everyone.</Text>
          </View>

          <Animated.Text
            style={[
              styles.heroTitle,
              {
                color: theme.text,
                opacity: fadeAnim,
                transform: [
                  { translateY: slideAnim },
                  { translateY: floatAnim }
                ]
              }
            ]}
          >
            Manage Your School <Animated.Text style={[styles.blueText, { color: '#00A3FF' }]}>Like A Pro.</Animated.Text>
          </Animated.Text>

          <Text style={[styles.heroDesc, { color: theme.subText }]}>
            Modern, AI-enhanced attendance management for students, teachers, and administrators.
            Scalable to 10,000+ students.
          </Text>

          {/* Student Login Quick Form - Enhanced */}
          <View style={[styles.studentLoginForm, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.studentFormHeader}>
              <View style={styles.studentIconRing}>
                <Smartphone size={16} color="#00A3FF" />
              </View>
              <View>
                <Text style={[styles.studentFormTitle, { color: theme.text }]}>Student Login</Text>
                <Text style={styles.studentFormSub}>Login with Parent Phone</Text>
              </View>
            </View>
            <View style={styles.studentFormRow}>
              <View style={[styles.studentInputWrapper, { backgroundColor: isDarkMode ? '#1e293b' : '#f1f5f9' }]}>
                <GraduationCap size={16} color={isDarkMode ? '#64748b' : '#94a3b8'} style={{ marginRight: 8 }} />
                <TextInput
                  placeholder="Student ID"
                  placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                  style={[styles.studentInput, { color: theme.text }]}
                  value={studentId}
                  onChangeText={setStudentId}
                  keyboardType="number-pad"
                />
              </View>
              <View style={[styles.studentInputWrapper, { backgroundColor: isDarkMode ? '#1e293b' : '#f1f5f9' }]}>
                <Users size={16} color={isDarkMode ? '#64748b' : '#94a3b8'} style={{ marginRight: 8 }} />
                <TextInput
                  placeholder="Parent Phone"
                  placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                  style={[styles.studentInput, { color: theme.text }]}
                  value={studentPhone}
                  onChangeText={setStudentPhone}
                  keyboardType="phone-pad"
                />
              </View>
              <TouchableOpacity
                style={[styles.studentSubmitBtn, { opacity: studentLoading ? 0.7 : 1 }]}
                onPress={handleStudentLogin}
                disabled={studentLoading}
              >
                {studentLoading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <ArrowRight size={20} color="white" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.userGroup}>
            <View style={[styles.avatar, { zIndex: 3 }]}><Users size={16} color="white" /></View>
            <View style={[styles.avatar, { zIndex: 2, marginLeft: -10 }]}><Users size={16} color="white" /></View>
            <View style={[styles.avatar, { zIndex: 1, marginLeft: -10 }]}><Users size={16} color="white" /></View>
            <View style={[styles.avatarMore, { marginLeft: -10 }]}><Text style={styles.avatarMoreText}>+5K</Text></View>
            <Text style={[styles.userTrustText, { color: theme.subText }]}>Trusted by 1,000+ Admins</Text>
          </View>
        </View>

        {/* Stats Section */}
        <View style={[styles.statsContainer, { backgroundColor: theme.card }]}>
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.text }]}>500+</Text>
            <Text style={styles.statLabel}>Schools</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.text }]}>10k+</Text>
            <Text style={styles.statLabel}>Students</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: theme.text }]}>99%</Text>
            <Text style={styles.statLabel}>Uptime</Text>
          </View>
        </View>

        {/* CTA Card */}
        <View style={styles.ctaCard}>
          <View style={styles.ctaIcon}>
            <GraduationCap size={30} color="#00A3FF" />
          </View>
          <Text style={styles.ctaTitle}>Ready to modernize your <Text style={styles.blueText}>entire</Text> school?</Text>
          <Text style={styles.ctaDesc}>Step into the future of campus management with our AI-powered ecosystem.</Text>

          <CustomButton
            title="Activate Now"
            type="primary"
            onPress={() => setActivationVisible(true)}
            style={styles.ctaBtn}
          />
        </View>

        {/* Features Grid */}
        <View style={styles.featuresSection}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Built for <Text style={styles.blueText}>Modern</Text> Education</Text>

          <View style={styles.featuresGrid}>
            {[
              { title: 'Cloud Sync', desc: 'Access data anywhere, anytime.', icon: Globe, color: '#6366F1' },
              { title: 'Secure', desc: 'End-to-end data encryption.', icon: Lock, color: '#10B981' },
              { title: 'No Hardware', desc: 'Purely mobile-based setup.', icon: Smartphone, color: '#F59E0B' },
              { title: 'Real-time', desc: 'Instant parent notifications.', icon: Zap, color: '#EF4444' }
            ].map((feature, idx) => (
              <View key={idx} style={[styles.featureItem, { backgroundColor: theme.card }]}>
                <View style={[styles.featureIcon, { backgroundColor: feature.color + '15' }]}>
                  <feature.icon size={20} color={feature.color} />
                </View>
                <Text style={[styles.featureTitle, { color: theme.text }]}>{feature.title}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* How it Works Section */}
        <View style={styles.howItWorksSection}>
          <Text style={styles.sectionBadge}>Simple Workflow</Text>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>How AttendU <Text style={styles.blueText}>Works</Text></Text>

          <View style={styles.stepsGrid}>
            {[
              {
                title: 'Activation',
                desc: 'Register your school and pick a plan.',
                longDesc: 'Our team verifies your institution within 24 hours. You get full access to the cloud dashboard and teacher apps immediately after activation.',
                icon: Building2,
                color: '#00A3FF'
              },
              {
                title: 'Setup Faculty',
                desc: 'Add teachers and assign classes.',
                longDesc: 'Use our bulk import tool or add staff manually. Each teacher gets unique credentials to manage their specific assigned classes and students.',
                icon: UserPlus,
                color: '#25D366'
              },
              {
                title: 'Track Daily',
                desc: 'Teachers mark attendance in seconds.',
                longDesc: 'Our smart algorithm prevents duplicate entries and allows for notes on student absences. Data is synced in real-time with the admin portal.',
                icon: CheckCircle2,
                color: '#F59E0B'
              },
              {
                title: 'Insights',
                desc: 'Get AI-driven reports & analytics.',
                longDesc: 'Generate PDF reports for parents, track attendance trends over months, and identify irregular students automatically with our analytics engine.',
                icon: BarChart3,
                color: '#EF4444'
              }
            ].map((step, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.stepCard, { backgroundColor: theme.card }, expandedStep === idx && { borderColor: '#00A3FF40' }]}
                onPress={() => setExpandedStep(expandedStep === idx ? null : idx)}
                activeOpacity={0.7}
              >
                <View style={styles.stepHeader}>
                  <View style={[styles.stepIconBox, { backgroundColor: step.color + '15' }]}>
                    <step.icon size={22} color={step.color} />
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={[styles.stepTitle, { color: theme.text }]}>{step.title}</Text>
                    <Text style={[styles.stepDesc, { color: theme.subText }]}>{step.desc}</Text>
                  </View>
                  <ChevronRight
                    size={16}
                    color={theme.border}
                    style={{ transform: [{ rotate: expandedStep === idx ? '90deg' : '0deg' }] }}
                  />
                </View>
                {expandedStep === idx && (
                  <View style={styles.stepDetailArea}>
                    <View style={[styles.detailDivider, { backgroundColor: theme.border }]} />
                    <Text style={[styles.stepLongDesc, { color: theme.subText }]}>{step.longDesc}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* FAQ Section */}
        <View style={styles.faqSection}>
          <Text style={styles.sectionBadge}>Got Questions?</Text>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Frequently Asked <Text style={styles.blueText}>Questions</Text></Text>

          <View style={styles.faqList}>
            {[
              { q: "Is it secure?", a: "Yes, we use military-grade encryption to ensure your student data remains private and secure." },
              { q: "Does it work offline?", a: "Attendance can be marked offline and will automatically sync once your device connects to the internet." },
              { q: "Can I import students?", a: "Absolutely! Our dashboard supports Excel and CSV imports for quick school setup." },
              { q: "Is there a free trial?", a: "We offer tailored demo accounts for schools to try out all Pro features before committing." }
            ].map((faq, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.faqItem, { backgroundColor: theme.card }, expandedFaq === idx && { borderColor: '#00A3FF' }]}
                onPress={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
              >
                <View style={styles.faqHeader}>
                  <Text style={[styles.faqQuestion, { color: theme.text }]}>{faq.q}</Text>
                  <PlusCircle size={18} color={expandedFaq === idx ? '#00A3FF' : theme.subText} style={{ transform: [{ rotate: expandedFaq === idx ? '45deg' : '0deg' }] }} />
                </View>
                {expandedFaq === idx && (
                  <Text style={[styles.faqAnswer, { color: theme.subText }]}>{faq.a}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerLogo}>AttendU</Text>
          <Text style={styles.footerSub}>The next-generation attendance platform.</Text>
          <View style={styles.footerDivider} />
          <Text style={styles.copyright}>© 2026 AttendU. All rights reserved.</Text>
        </View>

        {/* Activation Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={activationVisible}
          onRequestClose={() => setActivationVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalIconBox}>
                  <MessageCircle size={24} color="#00A3FF" />
                </View>
                <TouchableOpacity onPress={() => setActivationVisible(false)} style={styles.closeModalBtn}>
                  <X size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <Text style={[styles.modalTitle, { color: theme.text }]}>System Activation</Text>
              <Text style={[styles.modalDesc, { color: theme.subText }]}>
                Complete the details below to request activation. Our team will contact you on WhatsApp.
              </Text>

              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Institute Name</Text>
                  <View style={styles.inputWrapper}>
                    <Building2 size={18} color="#94a3b8" style={styles.inputIcon} />
                    <TextInput
                      placeholder="e.g. St. Xavier High School"
                      placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                      style={[styles.modalInput, { color: theme.text }]}
                      value={instituteName}
                      onChangeText={setInstituteName}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Phone Number</Text>
                  <View style={styles.inputWrapper}>
                    <Smartphone size={18} color="#94a3b8" style={styles.inputIcon} />
                    <TextInput
                      placeholder="e.g. +91 99999 99999"
                      placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                      style={[styles.modalInput, { color: theme.text }]}
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Gmail Address</Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={18} color="#94a3b8" style={styles.inputIcon} />
                    <TextInput
                      placeholder="your.email@gmail.com"
                      placeholderTextColor={isDarkMode ? '#64748b' : '#94a3b8'}
                      style={[styles.modalInput, { color: theme.text }]}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Select Your Plan</Text>
                  {plans.map((plan) => (
                    <TouchableOpacity
                      key={plan.id}
                      style={[
                        styles.planCard,
                        selectedPlan === plan.id && styles.planCardActive
                      ]}
                      onPress={() => setSelectedPlan(plan.id)}
                    >
                      <View style={styles.planInfo}>
                        <Text style={[styles.planTitle, selectedPlan === plan.id && styles.planTextActive]}>{plan.title}</Text>
                        <View style={styles.priceRow}>
                          <Text style={[styles.planPrice, selectedPlan === plan.id && styles.planTextActive]}>{plan.price}</Text>
                          <Text style={[styles.planPeriod, selectedPlan === plan.id && styles.planTextActive]}>{plan.period}</Text>
                        </View>
                      </View>
                      <View style={[styles.radio, selectedPlan === plan.id && styles.radioActive]}>
                        {selectedPlan === plan.id && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>





                <TouchableOpacity
                  style={styles.whatsappBtn}
                  onPress={handleWhatsAppContact}
                >
                  <MessageCircle size={20} color="#25D366" />
                  <Text style={styles.whatsappBtnText}>Connect via WhatsApp</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#f8fafc',
  },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent', // Will be updated if needed
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoIcon: {
    width: 40,
    height: 40,
    backgroundColor: '#00A3FF15',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  logoText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  logoSubtext: {
    fontSize: 10,
    color: '#00A3FF',
    fontWeight: '600',
    marginTop: -4,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loginBtnText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  heroSection: {
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 40,
  },
  badge: {
    backgroundColor: '#00A3FF10',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 20,
  },
  badgeText: {
    color: '#00A3FF',
    fontSize: 12,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: '#1e293b',
    lineHeight: 44,
    marginBottom: 16,
  },
  blueText: {
    color: '#00A3FF',
  },
  heroDesc: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 24,
    marginBottom: 24,
  },
  mainBtn: {
    width: '100%',
    height: 56,
  },
  userGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    borderWidth: 2,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMore: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    borderWidth: 2,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMoreText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  ctaCard: {
    marginHorizontal: 20,
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  ctaIcon: {
    width: 60,
    height: 60,
    backgroundColor: 'white',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  ctaTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
    textAlign: 'center',
    marginBottom: 12,
  },
  ctaDesc: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  ctaBtn: {
    width: '100%',
  },
  howItWorksSection: {
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 40,
  },
  sectionBadge: {
    color: '#00A3FF',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 24,
  },
  stepsGrid: {
    gap: 12,
  },
  stepCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  stepCardExpanded: {
    borderColor: '#00A3FF10',
    shadowOpacity: 0.1,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 2,
  },
  stepDesc: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  stepDetailArea: {
    marginTop: 15,
  },
  detailDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginBottom: 12,
  },
  stepLongDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  bgCircle1: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#00A3FF05',
    zIndex: -1,
  },
  bgCircle2: {
    position: 'absolute',
    top: 200,
    left: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#00A3FF03',
    zIndex: -1,
  },
  userTrustText: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 10,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    paddingVertical: 20,
    backgroundColor: 'white',
    marginHorizontal: 20,
    borderRadius: 24,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1e293b',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: '#f1f5f9',
    alignSelf: 'center',
  },
  ctaGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1e293b',
    borderRadius: 24,
  },
  whiteText: {
    color: 'white',
  },
  featuresSection: {
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  featureItem: {
    width: '48%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  featureTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalIconBox: {
    width: 56,
    height: 56,
    backgroundColor: '#f1f5f9',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeModalBtn: {
    padding: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  modalDesc: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 15,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 12,
  },
  modalInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1e293b',
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 15,
    padding: 16,
    marginBottom: 10,
  },
  planCardActive: {
    backgroundColor: '#00A3FF08',
    borderColor: '#00A3FF',
  },
  planInfo: {
    flex: 1,
  },
  planTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  planPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1e293b',
  },
  planPeriod: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 4,
  },
  planTextActive: {
    color: '#00A3FF',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: '#00A3FF',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#00A3FF',
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25D36610',
    paddingVertical: 14,
    borderRadius: 15,
    marginTop: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#25D36630',
  },
  whatsappBtnText: {
    color: '#25D366',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 8,
  },
  paymentContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  paymentOption: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  paymentOptionActive: {
    backgroundColor: '#00A3FF08',
    borderColor: '#00A3FF',
  },
  paymentRadio: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentRadioActive: {
    borderColor: '#00A3FF',
  },
  paymentRadioInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00A3FF',
  },
  paymentLogo: {
    width: 40,
    height: 24,
    marginBottom: 4,
  },
  paymentText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textAlign: 'center',
  },
  paymentTextActive: {
    color: '#00A3FF',
  },
  faqSection: {
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  faqList: {
    gap: 12,
  },
  faqItem: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    marginRight: 10,
  },
  faqAnswer: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },
  footer: {
    paddingTop: 40,
    paddingHorizontal: 30,
    paddingBottom: 60, // Extra padding for safe area / screen bottom
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: 20,
  },
  footerLogo: {
    fontSize: 22,
    fontWeight: '800',
    color: 'white',
    marginBottom: 8,
  },
  footerText: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
    maxWidth: '80%',
  },
  footerDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#334155',
    marginBottom: 20,
  },
  copyright: {
    fontSize: 10,
    color: '#64748b',
  },
  studentLoginForm: {
    marginTop: 24,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 15,
    elevation: 4,
  },
  studentFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  studentIconRing: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#00A3FF15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentFormTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  studentFormSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  studentFormRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  studentInputWrapper: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  studentInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 8,
  },
  studentSubmitBtn: {
    width: 48,
    height: 48,
    backgroundColor: '#00A3FF',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00A3FF',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  }
});

export default LandingScreen;
