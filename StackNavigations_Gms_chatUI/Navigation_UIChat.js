import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { NavigationContainer } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, Entypo, AntDesign } from '@expo/vector-icons';

import Login_UserCredentials from '../Authentications_Gms_chatUI/Login_UserCredentials';
import New_UserCredentials from '../Authentications_Gms_chatUI/New_UserCredentials';

import Chat_uiPageApp_Users from '../Component_Gms_chatUI/Chat_uiPageApp_Users';
import Chat_uiPageApp_OtherUsers from '../Component_Gms_chatUI/Chat_uiPageApp_OtherUsers';
import Main_uiPageApp from '../Component_Gms_chatUI/Main_uiPageApp';
import Profile from '../Component_Gms_chatUI/Profile';

import axios from 'axios';
import Test_UserNotification from '../Component_Gms_chatUI/Test_UserNotification';
import SuggestionsFirends from '../Component_Gms_chatUI/AppUserSuggestions/SuggestionsFirends';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// Bottom Tab Navigation
const BottomTabNavigator = () => {
  const [profileImage, setProfileImage] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = async () => {
    try {
      const token = await AsyncStorage.getItem('authtoken');
      const response = await axios.post('https://chatapp-serveer.vercel.app//userdata', { token });
      setProfileImage(response.data.data.profileImage);
    } catch (error) {
      console.error('Error fetching user data:', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarLabel: () => null,
        tabBarIcon: ({ focused }) => {
          if (route.name === 'Home') {
            return (
              <Entypo
                name="home"
                size={28}
                color={focused ? '#000' : '#999'}
              />
            );
          }

          if (route.name === 'Profile') {
            return profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={[
                  styles.profileIcon,
                  { borderColor: focused ? '#000' : '#999' },
                ]}
              />
            ) : (
              <Ionicons
                name="person-circle-outline"
                size={32}
                color={focused ? '#000' : '#999'}
              />
            );
          }

          if (route.name === 'Test_UserNotification') {
            return (
              <Ionicons
                name="notifications-outline"
                size={26}
                color={focused ? '#000' : '#999'}
              />
            );
          }
   if (route.name === 'SuggestionsFirends') {
  return (
    <Ionicons
      name="person-add-outline"
      size={26}
      color={focused ? '#000' : '#999'}
    />
  );
}

        },
      })}
    >
      <Tab.Screen name="Home" component={Main_uiPageApp} />

      <Tab.Screen name="Profile" component={Profile} />
    </Tab.Navigator>
  );
};

// Stack Navigator
const StackNavigations_Gms_chatUI = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Login_UserCredentials"
        screenOptions={{ headerShown: true }}
      >
        <Stack.Screen name="Login_UserCredentials" component={Login_UserCredentials} />
        <Stack.Screen name="New_UserCredentials" component={New_UserCredentials} />
        <Stack.Screen name="Chatuser" component={Chat_uiPageApp_Users} />
        <Stack.Screen name="Chat_uiPageApp_OtherUsers" component={Chat_uiPageApp_OtherUsers} />
       
        <Stack.Screen
          options={{ headerShown: false }}
          name="Main"
          component={BottomTabNavigator}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    backgroundColor: 'white',
    height: 100,
    borderTopWidth: 0.5,
    borderTopColor: '#dcdcdc',
    elevation: 5,
  },
  profileIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    marginTop: 3,
  },
});

export default StackNavigations_Gms_chatUI;
