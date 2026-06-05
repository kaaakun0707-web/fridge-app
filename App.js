import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider } from './src/utils/AppContext';
import HomeScreen     from './src/screens/HomeScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();

const Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#0f0f0f',
    card: '#181818',
    text: '#f0f0f0',
    border: '#2a2a2a',
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <NavigationContainer theme={Theme}>
          <StatusBar style="light" />
          <Tab.Navigator
            screenOptions={{
              headerStyle:      { backgroundColor: '#181818' },
              headerTintColor:  '#f0f0f0',
              headerTitleStyle: { fontWeight: '700', fontSize: 17 },
              tabBarStyle: {
                backgroundColor: '#181818',
                borderTopColor: '#2a2a2a',
                height: Platform.OS === 'ios' ? 84 : 62,
                paddingBottom: Platform.OS === 'ios' ? 26 : 10,
              },
              tabBarActiveTintColor:   '#FF5252',
              tabBarInactiveTintColor: '#666',
            }}
          >
            <Tab.Screen
              name="Home"
              component={HomeScreen}
              options={{
                title: 'あんしん通報',
                tabBarLabel: '通報',
                tabBarIcon: ({ color, size }) => (
                  <Text style={{ fontSize: size, color }}>🆘</Text>
                ),
              }}
            />
            <Tab.Screen
              name="Settings"
              component={SettingsScreen}
              options={{
                title: '設定',
                tabBarLabel: '設定',
                tabBarIcon: ({ color, size }) => (
                  <Text style={{ fontSize: size, color }}>⚙️</Text>
                ),
              }}
            />
          </Tab.Navigator>
        </NavigationContainer>
      </AppProvider>
    </SafeAreaProvider>
  );
}
