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

  // Fetch current user
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const token = await AsyncStorage.getItem('authtoken');
        if (token) {
          const res = await fetch('http://192.168.1.2:5000/userdata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          });
          const data = await res.json();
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

  // Initialize socket
  useEffect(() => {
    if (!currentUser || !selectedUser) return;

    socketRef.current = io('http://192.168.1.2:5000/');
    socketRef.current.emit('userOnline', currentUser.id);

    // Incoming messages
    socketRef.current.on('message', (data) => {
      setMessages(prev => [...prev, data]);
    });

    // Messages seen updates
 socketRef.current.on('messageSeen', ({ senderId, receiverId }) => {
  setMessages(prev =>
    prev.map(msg =>
      msg.senderId === currentUser.id && msg.receiverId === senderId
        ? { ...msg, seen: true }
        : msg
    )
  );
});


    return () => socketRef.current.disconnect();
  }, [currentUser, selectedUser]);

  // Fetch messages
  useEffect(() => {
    if (!currentUser || !selectedUser) return;
    const fetchMessages = async () => {
      try {
        const token = await AsyncStorage.getItem('authtoken');
        const res = await fetch(
          `http://192.168.1.2:5000/messages?receiverId=${selectedUser.id}`,
          { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();
        if (data.messages) setMessages(data.messages);
      } catch (error) {
        console.error('Error fetching messages:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [currentUser, selectedUser]);

  // Mark unseen messages as seen
  useEffect(() => {
    if (!currentUser || !selectedUser || !socketRef.current) return;

    const unseen = messages.filter(msg => msg.senderId === selectedUser.id && !msg.seen);
    if (!unseen.length) return;

    (async () => {
      try {
        const token = await AsyncStorage.getItem('authtoken');
        await fetch('http://192.168.1.2:5000/mark-seen', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ senderId: selectedUser.id, receiverId: currentUser.id }),
        });

        setMessages(prev =>
          prev.map(msg =>
            msg.senderId === selectedUser.id ? { ...msg, seen: true } : msg
          )
        );

        socketRef.current.emit('messageSeen', {
          senderId: selectedUser.id,
          receiverId: currentUser.id,
        });
      } catch (err) {
        console.error('Error marking seen:', err);
      }
    })();
  }, [messages, currentUser, selectedUser]);

  // Update header
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: '',
      headerLeft: () => (
        <View style={{ flexDirection: 'row', alignSelf: 'center' }}>
          <TouchableOpacity onPress={() => navigation.navigate('Main', { user: selectedUser })} style={{ marginRight: 10 }}>
            <Ionicons name="return-down-back" size={30} style={{ marginTop: 9, marginLeft: 10 }} color="black" />
          </TouchableOpacity>
          <Image style={{ width: 45, height: 45, borderRadius: 40 }} source={{ uri: selectedUser.profileImage }} />
          <View>
            <TouchableOpacity onPress={() =>
              navigation.navigate('Chat_uiPageApp_OtherUsers', { ...selectedUser, lastOnline })}>
              <Text style={{ fontWeight: 'bold', fontSize: 18, marginTop: 1, marginLeft: 10 }}>{selectedUser.name}</Text>
              <Text style={{ fontSize: 14, color: 'green', marginLeft: 10, marginBottom: 10 }}>
                {lastOnline ? `Last online: ${lastOnline}` : 'Online'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ),
    });
  }, [selectedUser, lastOnline]);

  // Scroll to bottom
  useEffect(() => {
    if (messages.length > 0 && flatListRef.current) {
      flatListRef.current.scrollToEnd({ animated: true });
    }
  }, [messages]);

  // Pick image
  const pickImage = async (source) => {
    try {
      const permissionResult =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) return alert(`Permission denied for ${source}!`);

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.5, maxWidth: 800, maxHeight: 800 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.5, maxWidth: 800, maxHeight: 800 });

      if (!result.canceled) setImage(result.assets[0].uri);
    } catch (err) {
      console.error('Image picker error:', err);
      alert('Failed to open camera/gallery');
    }
  };

  // Send message
  const sendMessage = async () => {
    if (!message.trim() && !image) return;

    const formData = new FormData();
    formData.append('senderId', currentUser.id);
    formData.append('receiverId', selectedUser.id);
    formData.append('message', message);
    if (image) {
      const filename = image.split('/').pop();
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';
      formData.append('image', { uri: Platform.OS === 'android' ? image : image.replace('file://', ''), name: filename, type });
    }

    try {
      const token = await AsyncStorage.getItem('authtoken');
      const res = await fetch('http://192.168.1.2:5000/sendMessageWithImage', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData });
      const data = await res.json();
      if (data.status === 'ok') {
        setMessage('');
        setImage(null);
      } else console.error('Send message failed:', data.message);
    } catch (err) {
      console.error('Send message error:', err);
    }
  };

  // Delete message
  const deleteMessage = async (messageId) => {
    try {
      const token = await AsyncStorage.getItem('authtoken');
      const res = await fetch(`http://192.168.1.2:5000/messages/${messageId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.status === 'ok') setMessages(prev => prev.filter(msg => msg._id !== messageId));
      closeDeleteModal();
    } catch (err) {
      console.error('Delete message error:', err);
      closeDeleteModal();
    }
  };

  // Fetch last online
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch(`http://192.168.1.2:5000/user/${selectedUser.id}`);
        const data = await res.json();
        setLastOnline(data.lastOnline ? moment(data.lastOnline).fromNow() : 'Online');
      } catch (err) {
        console.error('Fetch status error:', err);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [selectedUser]);

  const openDeleteModal = (msg) => { setSelectedMessage(msg); deleteModalRef.current?.open(); };
  const closeDeleteModal = () => deleteModalRef.current?.close();

  const renderMessage = ({ item }) => {
    const isCurrentUser = item.senderId === currentUser.id;
    return (
      <View style={[styles.messageContainer, isCurrentUser ? styles.currentUserContainer : styles.otherUserContainer]}>
        {!isCurrentUser && <Image source={{ uri: item.profileImage || 'default.jpg' }} style={styles.profileImage} />}
        <TouchableOpacity onLongPress={() => openDeleteModal(item)} style={[styles.messageBubble, isCurrentUser ? styles.currentUserBubble : styles.otherUserBubble]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {item.imageUri && <Image source={{ uri: item.imageUri }} style={{ height: 200, width: 200 }} />}
            {item.message && <Text style={styles.messageText}>{item.message}</Text>}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
            <Text style={{ color: 'black', fontSize: 12 }}>{moment(item.timestamp).format('h:mm A')}</Text>
            {isCurrentUser && <Text style={{ color: item.seen ? 'green' : 'gray', fontSize: 12 }}>{item.seen ? 'Seen' : 'Sent'}</Text>}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#007bff" /></View>;

  return (
    <View style={styles.container}>
      {messages.length === 0 ? (
        <View style={styles.emptyMessageContainer}><Text style={styles.emptyMessageText}>No chats yet! Start the conversation</Text></View>
      ) : (
        <FlatList data={messages} ref={flatListRef} keyExtractor={item => item._id} renderItem={renderMessage} onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })} onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })} style={{ flex: 1 }} />
      )}

      {image && (
        <View style={styles.imagePreviewContainer}>
          <Image source={{ uri: image }} style={styles.imagePreview} />
          <TouchableOpacity onPress={() => setImage(null)} style={styles.closeButton}><MaterialCommunityIcons name="close" size={24} color="white" /></TouchableOpacity>
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput style={styles.input} placeholder="Type a message..." value={message} onChangeText={setMessage} />
        <TouchableOpacity onPress={() => pickImage('gallery')} style={styles.camera}><MaterialCommunityIcons name="image" size={24} color="white" /></TouchableOpacity>
        <TouchableOpacity onPress={() => pickImage('camera')} style={styles.camera}><MaterialCommunityIcons name="camera" size={24} color="white" /></TouchableOpacity>
        <TouchableOpacity onPress={sendMessage} style={styles.sendButton}><MaterialCommunityIcons name="send" size={24} color="white" /></TouchableOpacity>
      </View>

      <Modalize ref={deleteModalRef} snapPoint={180} adjustToContentHeight handleStyle={{ backgroundColor: '#ccc', width: 80, alignSelf: 'center' }}>
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 20 }}>Are you sure you want to delete this message?</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '60%' }}>
            <Button title="Delete" color="red" onPress={() => { deleteMessage(selectedMessage._id); closeDeleteModal(); }} />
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
