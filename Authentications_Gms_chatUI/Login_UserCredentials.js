import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  SafeAreaView,
  ScrollView,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

export default function Login_UserCredentials() {
  const navigation = useNavigation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const token = await AsyncStorage.getItem('authtoken');

        if (token) {
          navigation.reset({
            index: 0,
            routes: [{ name: 'Main' }],
          });
        } else {
          setIsLoading(false);
        }
      } catch (error) {
        console.log(error);
        setIsLoading(false);
      }
    };

    checkLoginStatus();

    const backAction = () => {
      BackHandler.exitApp();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction
    );

    return () => backHandler.remove();
  }, []);

  const loginHandle = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }

    try {
      const response = await axios.post('https://chatapp-serveer.vercel.app/login', {
        email,
        password,
      });

      console.log('Login response:', response.data);

      if (!response.data.user) {
        throw new Error('User not found in response');
      }

      await AsyncStorage.setItem('authtoken', response.data.token);
      await AsyncStorage.setItem('userId', response.data.user.id);

      navigation.reset({
        index: 0,
        routes: [{ name: 'Main' }],
      });
    } catch (error) {
      console.log('Login failed:', error);
      Alert.alert(
        'Login failed',
        error.response?.data?.error || 'Invalid email or password'
      );
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
      >
        <Text>Loading...</Text>
      </SafeAreaView>
    );
  }

  return (
    <ScrollView>
      <SafeAreaView
        style={{ flex: 1, backgroundColor: 'whitesmoke', alignItems: 'center' }}
      >
        <KeyboardAvoidingView behavior="padding" style={{ width: '100%' }}>
          <View style={{ marginTop: 40 }}>
            <Text
              style={{
                fontSize: 40,
                fontWeight: 'bold',
                color: 'black',
                textAlign: 'center',
              }}
            >
              Welcome There
            </Text>
            <Text
              style={{
                fontSize: 18,
                fontWeight: 'bold',
                color: 'grey',
                textAlign: 'center',
                marginTop: 20,
              }}
            >
              Login to Your account
            </Text>
          </View>

          <View style={{ marginVertical: 10 }}>
            <View
              style={{
                backgroundColor: '#E0E0E0',
                alignItems: 'center',
                borderRadius: 7,
                marginTop: 30,
                width: '70%',
                alignSelf: 'center',
              }}
            >
              <TextInput
                value={email}
                onChangeText={(text) => setEmail(text)}
                style={{ width: 300, textAlign: 'center', paddingVertical: 10 }}
                placeholder="Enter your Email"
                keyboardType="email-address"
              />
            </View>

            <View
              style={{
                backgroundColor: '#E0E0E0',
                alignItems: 'center',
                borderRadius: 7,
                marginTop: 30,
                width: '70%',
                alignSelf: 'center',
              }}
            >
              <TextInput
                value={password}
                onChangeText={(text) => setPassword(text)}
                secureTextEntry
                style={{ width: 300, textAlign: 'center', paddingVertical: 10 }}
                placeholder="Enter your Password"
              />
            </View>

            <View
              style={{
                marginTop: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-around',
              }}
            >
              <Text>Keep me logged in</Text>
              <Pressable>
                <Text style={{ color: 'black' }}>Forgot Password?</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ marginTop: 40 }}>
            <Pressable onPress={loginHandle} disabled={!email || !password}>
              <Text
                style={{
                  width: 200,
                  backgroundColor: 'rgb(99, 247, 134)',
                  marginLeft: 'auto',
                  marginRight: 'auto',
                  padding: 10,
                  textAlign: 'center',
                  color: 'white',
                  borderRadius: 5,
                }}
              >
                Login
              </Text>
            </Pressable>

            <View style={{ marginTop: 14, alignItems: 'center' }}>
              <Text
                onPress={() => navigation.navigate('New_UserCredentials')}
                style={{ fontSize: 17 }}
              >
                Don't have an account? Sign up
              </Text>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScrollView>
  );
}
