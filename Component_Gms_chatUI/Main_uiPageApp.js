import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  Modal,
  TouchableWithoutFeedback,
  RefreshControl,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import io from 'socket.io-client';
import { Entypo, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

const Main_uiPageApp = () => {
  const [recentUsers, setRecentUsers] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [users, setUsers] = useState([]);
  const [stories, setStories] = useState([]);
  const [selectedStory, setSelectedStory] = useState(null);
  const [fullScreenImage, setFullScreenImage] = useState(null);
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [seenStories, setSeenStories] = useState([]);

  const navigation = useNavigation();
  const socketRef = useRef(null);

  // Pulse animation for unread badge
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    ).start();
  }, []);

  // 🔹 Load seen stories
  useEffect(() => {
    loadSeenStories();
  }, []);

  const loadSeenStories = async () => {
    try {
      const data = await AsyncStorage.getItem('seenStories');
      if (data) setSeenStories(JSON.parse(data));
    } catch (e) {
      console.log('load seen stories error', e);
    }
  };

  // 🔹 Socket for stories + chat
  useEffect(() => {
    socketRef.current = io('http://192.168.1.2:5000/');

    // STORY SOCKET
    socketRef.current.on('newStory', (newStory) => {
      setSeenStories((prev) => {
        const updated = prev.filter(id => id !== newStory.userId);
        AsyncStorage.setItem('seenStories', JSON.stringify(updated));
        return updated;
      });

      setStories((prev) => {
        const index = prev.findIndex(s => s.userId === newStory.userId);
        if (index !== -1) {
          const updated = [...prev];
          updated[index] = {
            ...updated[index],
            stories: [...updated[index].stories, ...newStory.stories],
          };
          return updated;
        }
        return [newStory, ...prev];
      });
    });

    // CHAT SOCKET
    socketRef.current.on("newMessage", (message) => {
      setUsers((prev) => {
        return prev.map(u => {
          if (u._id === message.senderId || u._id === message.receiverId) {
            const isForMe = message.receiverId === currentUser.id;

            return {
              ...u,
              isRecent: false,
              lastMessage: message.text,
              lastTime: message.createdAt,
              lastSenderId: message.senderId,
              seen: false, // VERY IMPORTANT
              unreadCount: isForMe
                ? (u.unreadCount || 0) + 1
                : u.unreadCount || 0,
            };
          }
          return u;
        });
      });
    });

    // MESSAGE SEEN SOCKET
    socketRef.current.on("messageSeen", ({ senderId, receiverId }) => {
      if (!currentUser) return;
      if (receiverId !== currentUser.id) return;

      setUsers(prev =>
        prev.map(u =>
          u._id === senderId
            ? { ...u, seen: true, unreadCount: 0 }
            : u
        )
      );
    });

    return () => socketRef.current.disconnect();
  }, [currentUser]);

  useEffect(() => {
    fetchCurrentUser();
    fetchUsers();
    fetchStories();
  }, []);

  const fetchCurrentUser = async () => {
    try {
      const token = await AsyncStorage.getItem('authtoken');
      const response = await fetch('http://192.168.1.2:5000/userdata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();
      if (data.status === 'ok') {
        setCurrentUser({
          id: data.data._id,
          name: data.data.name,
          profileImage: data.data.profileImage,
        });
      }
    } catch (e) {
      console.log("current user error", e);
    }
  };

  const fetchUsers = async () => {
    try {
      setRefreshing(true);
      const token = await AsyncStorage.getItem("authtoken");

      const recentRes = await fetch("http://192.168.1.2:5000/recent-chats", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const recentData = await recentRes.json();
      const recentUsersData = recentData.status === "ok" ? recentData.users : [];
      const recentIds = new Set(recentUsersData.map(u => u._id.toString()));

      const allRes = await fetch("http://192.168.1.2:5000/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const allData = await allRes.json();
      const newUsersData = allData.users.filter(u => !recentIds.has(u._id.toString()));

      const formattedRecent = recentUsersData.map(u => ({
        ...u,
        unreadCount: u.unreadCount || 0,
        seen: u.seen || false,
      }));

      const formattedSuggested = newUsersData.map(u => ({
        ...u,
        unreadCount: 0,
        seen: true,
      }));

      setRecentUsers(formattedRecent);
      setSuggestedUsers(formattedSuggested);

    } catch (e) {
      console.log("fetch users error", e);
    } finally {
      setRefreshing(false);
      setIsLoading(false);
    }
  };


  const fetchStories = async () => {
    try {
      const token = await AsyncStorage.getItem('authtoken');
      const response = await fetch('http://192.168.1.2:5000/stories', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (data.status === 'ok') setStories(data.stories);
    } catch (e) {
      console.log("stories error", e);
    }
  };

  const pickImage = async () => {
    try {
      if (!currentUser) return;

      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') return alert("Permission denied");

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
      });

      if (!result.canceled) uploadStory(result.assets[0]);
    } catch (e) {
      console.log("picker error", e);
    }
  };

  const uploadStory = async (file) => {
    try {
      if (!currentUser) return;

      const formData = new FormData();
      formData.append('userId', currentUser.id);
      formData.append('stories', {
        uri: file.uri,
        type: 'image/jpeg',
        name: `story_${Date.now()}.jpg`,
      });

      const token = await AsyncStorage.getItem('authtoken');

      const response = await fetch('http://192.168.1.2:5000/stories', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (data.status === 'ok') {
        await fetchStories();
        socketRef.current?.emit('newStory', {
          userId: currentUser.id,
          profileImage: currentUser.profileImage,
          name: currentUser.name,
          stories: data.stories,
        });
        alert("Story uploaded");
      }
    } catch (e) {
      console.log("upload error", e);
    }
  };

  const handleSelectUser = (user) => {
    AsyncStorage.setItem('recentUserId', user.id);

    // Reset unread count locally and mark as seen
    setUsers(prev =>
      prev.map(u =>
        u._id === user.id ? { ...u, unreadCount: 0, seen: true } : u
      )
    );

    // Emit messageSeen event to server
    socketRef.current?.emit("messageSeen", {
      senderId: user.id,
      receiverId: currentUser.id,
    });

    navigation.navigate('Chatuser', { selectedUser: user });
  };

  useEffect(() => {
    socketRef.current = io('http://192.168.1.2:5000/');

    socketRef.current.on("onlineUsers", (onlineUserIds) => {
      setUsers(prev =>
        prev.map(u => ({
          ...u,
          isOnline: onlineUserIds.includes(u._id),
        }))
      );
    });

    return () => socketRef.current.disconnect();
  }, []);

  const formatTime = (time) => {
    if (!time) return "";
    const date = new Date(time);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    return date.toLocaleDateString();
  };

  // ===== STORY =====
  const openStory = async (user) => {
    if (!user || !user.stories || user.stories.length === 0) return;
    setSelectedStory(user);
    setFullScreenImage(user.stories[0]);
    setStoryModalVisible(true);

    setSeenStories((prev) => {
      if (!prev.includes(user.userId)) {
        const updated = [...prev, user.userId];
        AsyncStorage.setItem('seenStories', JSON.stringify(updated));
        return updated;
      }
      return prev;
    });
  };

  const nextStory = () => {
    if (!selectedStory) return;
    const currentIndex = selectedStory.stories.indexOf(fullScreenImage);
    if (currentIndex < selectedStory.stories.length - 1) {
      setFullScreenImage(selectedStory.stories[currentIndex + 1]);
    } else {
      setStoryModalVisible(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const myStory = stories.find(s => s.userId === currentUser?.id);
  const hasNewMyStory = myStory && !seenStories.includes(currentUser?.id);
  const totalUnread = recentUsers.reduce(
    (sum, user) => sum + (user.unreadCount || 0),
    0
  );
  const renderUserItem = (item) => (
    <TouchableOpacity
      onPress={() =>
        handleSelectUser({
          id: item._id,
          name: item.name,
          profileImage: item.profileImage,
        })
      }
    >
      <View style={styles.userContainer}>
        <Image source={{ uri: item.profileImage }} style={styles.userImage} />
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.name}</Text>
          <Text style={styles.lastMessage}>{item.lastMessage || "Say Hi 👋"}</Text>
        </View>
        {item.unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.unreadCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );


  return (
    <View style={{ flex: 1, backgroundColor: '#c163f3ff' }}>
      <SafeAreaView>
        <View style={styles.header}>
          <View style={styles.profileWrapper}>
            <Image
              source={{ uri: currentUser?.profileImage }}
              style={[
                styles.profileImage,
                hasNewMyStory && { borderColor: '#25D366', borderWidth: 3 },
                !hasNewMyStory && { borderColor: '#ddd', borderWidth: 1 },
              ]}
            />
            <TouchableOpacity style={styles.plusButton} onPress={pickImage}>
              <Entypo name="plus" color="white" size={16} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={stories.filter(s => s.userId !== currentUser?.id)}
            extraData={[stories, seenStories]}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.userId}
            renderItem={({ item }) => {
              if (!item.stories || item.stories.length === 0) return null;
              const hasNewStory = !seenStories.includes(item.userId);
              return (
                <TouchableOpacity onPress={() => openStory(item)}>
                  <Image
                    source={{ uri: item.profileImage }}
                    style={[
                      styles.storyImage,
                      hasNewStory && { borderColor: '#25D366', borderWidth: 3 },
                      !hasNewStory && { borderColor: '#ddd', borderWidth: 1 },
                    ]}
                  />
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </SafeAreaView>

      <SafeAreaView style={styles.container}>
        {/* STORY MODAL */}
        <Modal visible={storyModalVisible} transparent animationType="fade">
          <TouchableWithoutFeedback onPress={nextStory}>
            <View style={styles.modalBackground}>
              {selectedStory && fullScreenImage && (
                <SafeAreaView>
                  <View style={styles.userInfoModal}>
                    <Image source={{ uri: selectedStory.profileImage }} style={styles.modalProfile} />
                    <Text style={styles.modalName}>{selectedStory.name}</Text>
                  </View>
                  <Image source={{ uri: fullScreenImage }} style={styles.fullImage} />
                </SafeAreaView>
              )}
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {/* USERS */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 13 }}>
          <Text style={{ fontSize: 22, fontWeight: 'bold', marginLeft: 15, marginBottom: 10, color: '#111', paddingLeft: 10 }}>
            Chated Users
          </Text>

          {totalUnread > 0 && (
            <View style={{ backgroundColor: '#b642f5', borderRadius: 20, padding: 4 }}>
              <Text style={{ color: 'white', padding: 5 }}>
                New Messages ({totalUnread})
              </Text>
            </View>
          )}
        </View>
        <View>
<FlatList
  data={recentUsers}
  keyExtractor={(item) => item._id}
  refreshControl={
    <RefreshControl refreshing={refreshing} onRefresh={fetchUsers} />
  }
  renderItem={({ item }) => renderUserItem(item)}
/>

{/* SUGGESTED USERS */}
{suggestedUsers.length > 0 && (
  <>
              <Text style={{ fontSize: 22, fontWeight: 'bold', marginLeft: 15, marginBottom: 10, color: '#111', paddingLeft: 10 }}>
            Suggestions 
          </Text>

<FlatList
  data={recentUsers}
  keyExtractor={(item) => item._id}
  refreshControl={
    <RefreshControl refreshing={refreshing} onRefresh={fetchUsers} />
  }
  renderItem={({ item }) => renderUserItem(item)}
  ListFooterComponent={
    suggestedUsers.length > 0 && (
      <>
 
        {suggestedUsers
          .filter(u => u._id !== currentUser?.id)
          .map(user => (
            <View key={user._id}>{renderUserItem(user)}</View>
          ))}
      </>
    )
  }
/>

  </>
)}


        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#3e4857ff' },
  container: { flex: 1, backgroundColor: '#e5e5e5ff', borderTopEndRadius: 50, borderTopStartRadius: 50, marginTop: 30 },

  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, backgroundColor: '#c163f3ff' },

  profileWrapper: { marginLeft: 10, marginRight: 12, position: 'relative' },
  profileImage: { width: 78, height: 78, borderRadius: 39, borderColor: '#ddd' },

  plusButton: { position: 'absolute', bottom: -4, right: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: '#1e90ff', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff', elevation: 3 },

  storyImage: { width: 68, height: 68, borderRadius: 34, marginLeft: 10 },



  leftUnreadWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#25D366', // green like WhatsApp
    borderRadius: 12,
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    backgroundColor: '#e5e5e5ff',
    marginHorizontal: 10,
    marginVertical: 6,
    borderRadius: 12,
  },

  leftUnreadWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12, // increase spacing from profile
    paddingHorizontal: 8, // more space for text
    paddingVertical: 3,
    backgroundColor: '#25D366',
    borderRadius: 15, // more rounded
    minWidth: 60, // ensures text fits
  },

  leftUnreadText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },


  userContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 15, backgroundColor: '#e5e5e5ff', marginHorizontal: 10, marginVertical: 6, borderRadius: 12, },
  userImage: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  userInfo: { flex: 1 },

  userName: { fontSize: 17, fontWeight: '600', color: '#111', paddingLeft: 10 },
  lastMessage: { color: '#555', marginTop: 2, paddingLeft: 10 },

  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ff3b30',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ff3b30',
    shadowOffset: { width: 0, height: 0 },
    elevation: 5,
  },
  unreadText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  modalBackground: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  fullImage: { width: '100%', height: '100%', resizeMode: 'contain' },

  userInfoModal: { position: 'absolute', top: 50, left: 15, flexDirection: 'row', alignItems: 'center', zIndex: 10, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  modalProfile: { width: 40, height: 40, borderRadius: 20, marginRight: 10, borderWidth: 1, borderColor: '#fff' },
  modalName: { color: 'white', fontSize: 16, fontWeight: '600' },
});

export default Main_uiPageApp;
