import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  ActivityIndicator,
  Button,
  Platform,
} from 'react-native';
import io from 'socket.io-client';
import { useNavigation } from '@react-navigation/native';
import moment from 'moment';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Modalize } from 'react-native-modalize';

const Chat_uiPageApp_Users = ({ route }) => {
  const { selectedUser } = route.params;
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [image, setImage] = useState(null);
  const [lastOnline, setLastOnline] = useState(null);

  const flatListRef = useRef(null);
  const socketRef = useRef(null);
  const deleteModalRef = useRef(null);
  const navigation = useNavigation();

  // Fetch current user data
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const token = await AsyncStorage.getItem('authtoken');
        if (token) {
          const response = await fetch('https://chatapp-serveer.vercel.app/userdata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          });
          const data = await response.json();
          if (data.status === 'ok') {
            setCurrentUser({ id: data.data._id, name: data.data.name });
          }
        }
      } catch (error) {
        console.error('Error fetching user:', error);
      }
    };
    fetchCurrentUser();
  }, []);

  // Initialize socket and fetch messages
  useEffect(() => {
    if (currentUser && selectedUser) {
      socketRef.current = io('https://chatapp-serveer.vercel.app/');
      socketRef.current.emit('userOnline', currentUser.id);

      const fetchMessages = async () => {
        try {
          const token = await AsyncStorage.getItem('authtoken');
          const response = await fetch(
            `https://chatapp-serveer.vercel.app/messages?receiverId=${selectedUser.id}`,
            {
              method: 'GET',
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const data = await response.json();
          if (data.messages) setMessages(data.messages);
        } catch (error) {
          console.error('Error fetching messages:', error);
        } finally {
          setLoading(false);
        }
      };

      fetchMessages();

      socketRef.current.on('message', (data) => {
        setMessages((prevMessages) => [...prevMessages, data]);
      });

      return () => {
        socketRef.current.disconnect();
      };
    }
  }, [currentUser, selectedUser]);

  // Update navigation header with last online status
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: '',
      headerLeft: () => (
        <View style={{ flexDirection: 'row', alignSelf: 'center' }}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Main', { user: selectedUser })}
            style={{ marginRight: 10 }}
          >
            <Ionicons
              name="return-down-back"
              size={30}
              style={{ marginTop: 9, marginLeft: 10 }}
              color="black"
            />
          </TouchableOpacity>
          <Image
            style={{ width: 45, height: 45, borderRadius: 40 }}
            source={{ uri: selectedUser.profileImage }}
          />
          <View>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('Chat_uiPageApp_OtherUsers', {
                  id: selectedUser.id,
                  name: selectedUser.name,
                  profileImage: selectedUser.profileImage,
                  profession: selectedUser.profession,
                  imageUri: selectedUser.imageUri,
                  selectedUser: selectedUser,
                  lastOnline: lastOnline,
                })
              }
            >
              <Text style={{ fontWeight: 'bold', fontSize: 18, marginTop: 1, marginLeft: 10 }}>
                {selectedUser.name}
              </Text>
              <Text style={{ fontSize: 14, color: 'green', marginLeft: 10, marginBottom: 10 }}>
                {lastOnline ? `Last online: ${lastOnline}` : 'Online'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ),
    });
  }, [selectedUser, lastOnline]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0 && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  // Pick image from camera or gallery
  const pickImage = async (source) => {
    try {
      let permissionResult;
      if (source === 'camera') {
        permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      } else {
        permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      }

      if (!permissionResult.granted) {
        return alert(`Permission denied! You need to allow ${source} access to continue.`);
      }

      let result;
      if (source === 'camera') {
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.5,
          maxWidth: 800,
          maxHeight: 800,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.5,
          maxWidth: 800,
          maxHeight: 800,
        });
      }

      if (!result.canceled) {
        setImage(result.assets[0].uri);
      }
    } catch (error) {
      console.log('ImagePicker error:', error);
      alert('Something went wrong while opening the camera/gallery');
    }
  };

  // Send message with optional image
  const sendMessage = async () => {
    if (!message.trim() && !image) return;

    const formData = new FormData();
    formData.append('senderId', currentUser.id);
    formData.append('receiverId', selectedUser.id);
    formData.append('message', message);

    if (image) {
      const filename = image.split('/').pop();
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : `image/jpeg`;

      formData.append('image', {
        uri: Platform.OS === 'android' ? image : image.replace('file://', ''),
        name: filename,
        type,
      });
    }

    try {
      const token = await AsyncStorage.getItem('authtoken');
      const response = await fetch('https://chatapp-serveer.vercel.app/sendMessageWithImage', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (data.status === 'ok') {
        setMessage('');
        setImage(null);
      } else {
        console.error('Failed to send message:', data.message);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  // Delete message
  const deleteMessage = async (messageId) => {
    try {
      const token = await AsyncStorage.getItem('authtoken');
      const response = await fetch(`https://chatapp-serveer.vercel.app/messages/${messageId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.status === 'ok') {
        setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
        closeDeleteModal();
      } else {
        console.error('Failed to delete message:', data.message);
      }
    } catch (error) {
      console.error('Error deleting message:', error);
      closeDeleteModal();
    }
  };

  // Fetch last online status
  useEffect(() => {
    const fetchUserStatus = async () => {
      try {
        const response = await fetch(`https://chatapp-serveer.vercel.app/user/${selectedUser.id}`);
        const data = await response.json();
        setLastOnline(data.lastOnline ? moment(data.lastOnline).fromNow() : 'Online');
      } catch (error) {
        console.error('Error fetching user status:', error);
      }
    };
    fetchUserStatus();
    const interval = setInterval(fetchUserStatus, 5000);
    return () => clearInterval(interval);
  }, [selectedUser]);

  // Open & close delete modal
  const openDeleteModal = (message) => {
    setSelectedMessage(message);
    deleteModalRef.current?.open();
  };
  const closeDeleteModal = () => {
    deleteModalRef.current?.close();
  };

  // Render message
  const renderMessage = ({ item }) => {
    const isCurrentUser = item.senderId === currentUser.id;
    return (
      <View
        style={[
          styles.messageContainer,
          isCurrentUser ? styles.currentUserContainer : styles.otherUserContainer,
        ]}
      >
        {!isCurrentUser && (
          <Image source={{ uri: item.profileImage || 'default.jpg' }} style={styles.profileImage} />
        )}
        <TouchableOpacity
          onLongPress={() => openDeleteModal(item)}
          style={[styles.messageBubble, isCurrentUser ? styles.currentUserBubble : styles.otherUserBubble]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {item.imageUri && <Image source={{ uri: item.imageUri }} style={{ height: 200, width: 200 }} />}
            {item.message && <Text style={styles.messageText}>{item.message}</Text>}
          </View>
          <Text style={{ color: 'black', marginTop: 10, marginBottom: 1 }}>
            {moment(item.timestamp).format('h:mm A')}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007bff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {messages.length === 0 ? (
        <View style={styles.emptyMessageContainer}>
          <Text style={styles.emptyMessageText}>No chats yet! Start the conversation</Text>
        </View>
      ) : (
        <FlatList
          data={messages}
          ref={flatListRef}
          keyExtractor={(item) => item._id}
          renderItem={renderMessage}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
          style={{ flex: 1 }}
        />
      )}

      {image && (
        <View style={styles.imagePreviewContainer}>
          <Image source={{ uri: image }} style={styles.imagePreview} />
          <TouchableOpacity onPress={() => setImage(null)} style={styles.closeButton}>
            <MaterialCommunityIcons name="close" size={24} color="white" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          value={message}
          onChangeText={setMessage}
        />

        <TouchableOpacity onPress={() => pickImage('gallery')} style={styles.camera}>
          <MaterialCommunityIcons name="image" size={24} color="white" />
        </TouchableOpacity>

        <TouchableOpacity onPress={() => pickImage('camera')} style={styles.camera}>
          <MaterialCommunityIcons name="camera" size={24} color="white" />
        </TouchableOpacity>

        <TouchableOpacity onPress={sendMessage} style={styles.sendButton}>
          <MaterialCommunityIcons name="send" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Modalize Delete Modal */}
      <Modalize
        ref={deleteModalRef}
        snapPoint={180}
        modalHeight={250}
        adjustToContentHeight={true}
        handleStyle={{ backgroundColor: '#ccc', width: 80, alignSelf: 'center' }}
      >
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 20 }}>
            Are you sure you want to delete this message?
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '60%' }}>
            <Button
              title="Delete"
              color="red"
              onPress={() => {
                deleteMessage(selectedMessage._id);
                closeDeleteModal();
              }}
            />
            <Button title="Cancel" onPress={closeDeleteModal} />
          </View>
        </View>
      </Modalize>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7f7' },
  messageContainer: { margin: 4, flexDirection: 'row', marginBottom: 2, marginRight: 10, marginTop: 10 },
  currentUserContainer: { justifyContent: 'flex-end' },
  otherUserContainer: { justifyContent: 'flex-start' },
  profileImage: { width: 35, height: 35, borderRadius: 20, marginRight: 10 },
  messageBubble: { maxWidth: '70%', padding: 10, marginBottom: 5 },
  currentUserBubble: { backgroundColor: '#81a4d9ff', width: 300, marginTop: 20, borderTopEndRadius: 20, borderBottomLeftRadius: 20 },
  otherUserBubble: { backgroundColor: '#e1e1e1', color: 'black' },
  messageText: { fontSize: 16, marginTop: 10 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', padding: 25, backgroundColor: '#fff' },
  input: { flex: 1, borderRadius: 15, borderWidth: 1, borderColor: '#ddd', padding: 10, marginTop: -20 },
  sendButton: { marginLeft: 10, backgroundColor: '#007bff', borderRadius: 20, padding: 10, marginTop: -20 },
  camera: { marginLeft: 10, backgroundColor: '#007bff', borderRadius: 20, padding: 10, marginTop: -20 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyMessageContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyMessageText: { fontSize: 28, color: '#999', fontStyle: 'italic', textAlign: 'center' },
  imagePreviewContainer: { position: 'relative', marginBottom: 10, marginLeft: 10 },
  imagePreview: { height: 160, width: 200, borderRadius: 10, backgroundColor: '#b2b8c2', padding: 4 },
  closeButton: { position: 'absolute', top: 5, left: 160, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 5 },
});

export default Chat_uiPageApp_Users;
