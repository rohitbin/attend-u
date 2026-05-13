# AttendX Mobile (Expo)

This is the React Native mobile application version of the AttendX Attendance System.

## Features
- **Landing Page**: Modern hero section with navigation to portal.
- **Unified Login**: Authentication for Schools, Teachers, and Super Admins.
- **School Dashboard**: Real-time stats, teacher management, and student roster.
- **Teacher Dashboard**: Daily attendance marking (Present/Absent), bulk actions, and historical records.
- **Local Storage**: Persists sessions using AsyncStorage.
- **API Integration**: Connects to the centralized backend via Axios.

## Prerequisites
- Node.js installed on your machine.
- Expo Go app on your physical device or an Android/iOS emulator.
- The AttendX Backend server running (usually on port 5000).

## Installation

1. Navigate to the mobile directory:
   ```bash
   cd mobile
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure API URL:
   Open `src/services/api.js` and replace `10.0.2.2` with your machine's local IP address if running on a physical device.

4. Start the Expo server:
   ```bash
   npx expo start
   ```

5. Scan the QR code with your Expo Go app or press `a` for Android / `i` for iOS emulator.

## Tech Stack
- **Framework**: React Native with Expo
- **Navigation**: React Navigation (Native Stack)
- **Icons**: Lucide-React-Native
- **State Management**: React Hooks (useState, useEffect)
- **Storage**: @react-native-async-storage/async-storage
- **Networking**: Axios

## Development Notes
- All HTML elements have been replaced with React Native primitives (`View`, `Text`, `TouchableOpacity`, `FlatList`).
- CSS has been converted to `StyleSheet` with shared design tokens.
- `localStorage` has been replaced with a custom `AsyncStorage` utility.
- Routes from `react-router-dom` have been mapped to `Stack.Screen` names.
