import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';

const CustomButton = ({ title, onPress, type = 'primary', style, textStyle, icon: Icon, disabled }) => {
  return (
    <TouchableOpacity 
      style={[
        styles.button, 
        styles[type], 
        disabled ? styles.disabled : null,
        style
      ]} 
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={[styles.text, styles[`${type}Text`], textStyle]}>{title}</Text>
      {Icon && <Icon size={20} color={type === 'primary' ? 'white' : '#00A3FF'} style={styles.icon} />}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  primary: {
    backgroundColor: '#00A3FF',
  },
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#00A3FF',
  },
  outline: {
     backgroundColor: 'transparent',
     borderWidth: 1,
     borderColor: '#e2e8f0',
  },
  danger: {
    backgroundColor: '#EF4444',
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
  primaryText: {
    color: 'white',
  },
  secondaryText: {
    color: '#00A3FF',
  },
  outlineText: {
    color: '#64748b',
  },
  dangerText: {
    color: 'white',
  },
  disabled: {
    opacity: 0.5,
  },
  icon: {
    marginLeft: 8,
  }
});

export default CustomButton;
