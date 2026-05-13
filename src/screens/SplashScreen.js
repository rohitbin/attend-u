import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Image, StatusBar } from 'react-native';

const { width, height } = Dimensions.get('window');

const SplashScreen = ({ navigation }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const textFadeAnim = useRef(new Animated.Value(0)).current;
  const textSlideAnim = useRef(new Animated.Value(20)).current;
  const zoomAnim = useRef(new Animated.Value(1)).current;
  const screenFadeOut = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Phase 1: Logo and Text appears
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          useNativeDriver: true,
        }),
      ]),
      // Phase 2: Slogan fades in and slides up
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(textFadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(textSlideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
      // Phase 3: Hold for a moment
      Animated.delay(1500),
      // Phase 4: Zoom in towards screen and fade out the whole screen
      Animated.parallel([
        Animated.timing(zoomAnim, {
          toValue: 12,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(screenFadeOut, {
          toValue: 0,
          duration: 600,
          delay: 200,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      navigation.replace('Landing');
    });
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <Animated.View style={[styles.content, { opacity: screenFadeOut }]}>
        <Animated.View style={{ 
          transform: [
            { scale: scaleAnim },
            { scale: zoomAnim }
          ],
          opacity: fadeAnim 
        }}>
          <Image 
            source={require('../../assets/logo.png')} 
            style={styles.logo} 
            resizeMode="contain" 
          />
        </Animated.View>

        <Animated.View style={[
          styles.textContainer, 
          { 
            opacity: textFadeAnim,
            transform: [{ translateY: textSlideAnim }]
          }
        ]}>
          <Text style={styles.brandName}>AttendU</Text>
          <Text style={styles.tagline}>Revolutionizing School Attendance</Text>
          <View style={styles.indicator} />
          <Text style={styles.description}>Smart • Secure • Seamless</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a', // Dark theme for premium splash
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 24,
  },
  textContainer: {
    marginTop: 40,
    alignItems: 'center',
  },
  brandName: {
    fontSize: 32,
    fontWeight: '800',
    color: '#f8fafc',
    letterSpacing: 1,
  },
  tagline: {
    fontSize: 16,
    color: '#00A3FF',
    marginTop: 8,
    fontWeight: '600',
  },
  indicator: {
    height: 3,
    width: 40,
    backgroundColor: '#334155',
    borderRadius: 2,
    marginVertical: 15,
  },
  description: {
    fontSize: 12,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 2,
  }
});

export default SplashScreen;
