import React, { useState, useEffect } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, ActivityIndicator, 
  Alert, SafeAreaView, StyleSheet, LogBox, FlatList, 
  KeyboardAvoidingView, Platform, Image, StatusBar
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

// FIREBASE SDK
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
// DÙNG REALTIME DATABASE
import { getDatabase, ref, push, onValue, set, serverTimestamp, update } from "firebase/database";

// CONFIG (databaseURL)
const firebaseConfig = {
  apiKey: "AIzaSyBU0eFxITkcTA7jTWFDR3OF-KD5AHCx0PI",
  authDomain: "chatappexpo-16dc4.firebaseapp.com",
  databaseURL: "https://chatappexpo-16dc4-default-rtdb.firebaseio.com",
  projectId: "chatappexpo-16dc4",
  storageBucket: "chatappexpo-16dc4.firebasestorage.app",
  messagingSenderId: "410189433396",
  appId: "1:410189433396:web:c4c8f257e9d9cb1d425861"
};

// Init Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app); // Dùng Realtime Database

LogBox.ignoreAllLogs();

interface Message {
  id: string;
  text: string;
  createdAt: number; // Realtime DB dùng timestamp dạng số
  userId: string;
  userEmail: string;
  image?: string | null;
}

interface UserData {
  uid: string;
  email: string;
  isOnline: boolean;
}

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'userList' | 'chat'>('userList');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Cập nhật trạng thái Online vào Realtime DB
        try {
          const userRef = ref(db, 'users/' + u.uid);
          update(userRef, {
            email: u.email,
            isOnline: true,
            lastSeen: Date.now()
          });
        } catch(e) { console.log("Lỗi DB", e); }
      }
    });
    return unsubscribe;
  }, []);

  if (loading) return <ActivityIndicator size="large" style={{flex:1, justifyContent:'center'}} />;
  if (!user) return <LoginScreen />;
  if (view === 'chat') return <ChatScreen user={user} onBack={() => setView('userList')} />;
  return <UserListScreen user={user} onJoinChat={() => setView('chat')} />;
}

const showAlert = (title: string, msg: string) => {
  if (Platform.OS === 'web') window.alert(`${title}: ${msg}`);
  else Alert.alert(title, msg);
};

// LOGIN 
const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    setIsLoading(true);
    try { await signInWithEmailAndPassword(auth, email, password); } 
    catch (error: any) { showAlert("Lỗi", error.message); } 
    finally { setIsLoading(false); }
  };

  const handleRegister = async () => {
    if (password.length < 6) return showAlert("Lỗi", "Mật khẩu ngắn quá!");
    setIsLoading(true);
    try { 
      await createUserWithEmailAndPassword(auth, email, password);
      showAlert("Thành công", "Đăng ký xong!");
    } catch (error: any) { showAlert("Lỗi", error.message); } 
    finally { setIsLoading(false); }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Text style={styles.title}>CHAT (REALTIME DB)</Text>
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none"/>
      <TextInput style={styles.input} placeholder="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry/>
      {isLoading ? <ActivityIndicator color="blue" /> : (
        <>
          <TouchableOpacity style={styles.btn} onPress={handleLogin}><Text style={styles.btnText}>Đăng nhập</Text></TouchableOpacity>
          <TouchableOpacity style={[styles.btn, {backgroundColor: '#28a745', marginTop: 10}]} onPress={handleRegister}><Text style={styles.btnText}>Đăng ký</Text></TouchableOpacity>
        </>
      )}
    </View>
  );
};

// --- USER LIST ---
const UserListScreen = ({ user, onJoinChat }: { user: FirebaseUser, onJoinChat: () => void }) => {
  const [users, setUsers] = useState<UserData[]>([]);

  useEffect(() => {
    const usersRef = ref(db, 'users');
    const unsubscribe = onValue(usersRef, (snapshot) => {
      const data = snapshot.val();
      const userList: UserData[] = [];
      if (data) {
        Object.keys(data).forEach((key) => {
          if (key !== user.uid) {
            userList.push({ uid: key, ...data[key] });
          }
        });
      }
      setUsers(userList);
    });
    return () => unsubscribe(); // Cleanup listener
  }, []);

  const handleLogout = async () => {
    // Set Offline
    const userRef = ref(db, 'users/' + user.uid);
    update(userRef, { isOnline: false });
    await signOut(auth);
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: '#f5f5f5'}}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Danh sách User</Text>
        <TouchableOpacity onPress={handleLogout}><Text style={{color: 'red'}}>Thoát</Text></TouchableOpacity>
      </View>
      <View style={{padding:15}}>
        <Text>Xin chào: {user.email}</Text>
        <TouchableOpacity style={styles.joinBtn} onPress={onJoinChat}><Text style={{color:'white', fontWeight:'bold'}}>💬 Vào Chat Chung</Text></TouchableOpacity>
      </View>
      <FlatList
        data={users}
        keyExtractor={item => item.uid}
        renderItem={({item}) => (
          <View style={styles.userItem}>
            <Text style={{fontWeight:'bold', fontSize: 16}}>{item.email?.charAt(0).toUpperCase()}</Text>
            <View style={{marginLeft: 10}}>
               <Text>{item.email}</Text>
               <Text style={{color: item.isOnline ? 'green' : 'gray', fontSize: 12}}>{item.isOnline ? '● Online' : '○ Offline'}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={{textAlign:'center', marginTop: 20}}>Chưa có ai online. Hãy thử đăng nhập thêm 1 nick khác.</Text>}
      />
    </SafeAreaView>
  );
};

// CHAT SCREEN
const ChatScreen = ({ user, onBack }: { user: FirebaseUser, onBack: () => void }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    const chatRef = ref(db, 'chats');
    // Lắng nghe dữ liệu thay đổi
    const unsubscribe = onValue(chatRef, (snapshot) => {
      const data = snapshot.val();
      const msgs: Message[] = [];
      if (data) {
        Object.keys(data).forEach(key => {
            msgs.push({ id: key, ...data[key] });
        });
      }
      // Sắp xếp tin nhắn mới nhất ở dưới
      msgs.sort((a, b) => b.createdAt - a.createdAt); 
      setMessages(msgs);
    });
    return () => unsubscribe();
  }, []);

  const sendMessage = async () => {
    if (!inputText.trim()) return;
    const chatRef = ref(db, 'chats');
    const newMsgRef = push(chatRef); // Tạo ID mới
    await set(newMsgRef, {
      text: inputText,
      createdAt: serverTimestamp(),
      userId: user.uid,
      userEmail: user.email,
      image: null
    });
    setInputText('');
  };

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5, base64: true });
    if (!result.canceled && result.assets) {
      const base64Img = `data:image/jpeg;base64,${result.assets[0].base64}`;
      const chatRef = ref(db, 'chats');
      const newMsgRef = push(chatRef);
      await set(newMsgRef, {
        text: '', createdAt: serverTimestamp(), userId: user.uid, userEmail: user.email, image: base64Img
      });
    }
  };

  const renderItem = ({ item }: { item: Message }) => {
    const isMe = item.userId === user.uid;
    return (
      <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
        <View style={[styles.bubble, isMe ? styles.bubbleRight : styles.bubbleLeft]}>
          {!isMe && <Text style={styles.username}>{item.userEmail}</Text>}
          {item.image ? (
            <Image source={{ uri: item.image }} style={{ width: 150, height: 150, borderRadius: 10 }} />
          ) : (
            <Text style={isMe ? styles.textRight : styles.textLeft}>{item.text}</Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: '#fff'}}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}><Text style={{color: 'blue'}}>⬅ Về</Text></TouchableOpacity>
        <Text style={styles.headerTitle}>Phòng Chat</Text>
        <View style={{width:30}}/>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{flex:1}}>
        <FlatList data={messages} renderItem={renderItem} keyExtractor={item => item.id} inverted contentContainerStyle={{ padding: 10 }} />
        <View style={styles.inputBar}>
          <TouchableOpacity onPress={pickImage}><Text style={{fontSize: 24, marginRight:10}}>📷</Text></TouchableOpacity>
          <TextInput style={styles.textBox} value={inputText} onChangeText={setInputText} placeholder="Chat..." />
          <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}><Text style={{color:'white'}}>Gửi</Text></TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20 },
  input: { borderWidth: 1, borderColor: '#ccc', padding: 12, marginBottom: 15, borderRadius: 8 },
  btn: { backgroundColor: '#007bff', padding: 15, borderRadius: 8, alignItems: 'center' },
  btnText: { color: 'white', fontWeight: 'bold' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 30, textAlign: 'center' },
  header: { padding: 15, backgroundColor: 'white', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderColor: '#eee', marginTop: Platform.OS === 'android' ? 30 : 0 },
  headerTitle: { fontWeight: 'bold', fontSize: 18 },
  joinBtn: { backgroundColor: '#6200ee', padding: 15, borderRadius: 10, alignItems: 'center', marginVertical: 10 },
  userItem: { flexDirection: 'row', padding: 15, backgroundColor: 'white', marginBottom: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#eee' },
  msgRow: { flexDirection: 'row', marginVertical: 5 },
  msgRowRight: { justifyContent: 'flex-end' },
  msgRowLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', padding: 10, borderRadius: 15 },
  bubbleRight: { backgroundColor: '#0084ff' },
  bubbleLeft: { backgroundColor: '#f0f0f0' },
  textRight: { color: 'white' },
  textLeft: { color: 'black' },
  username: { fontSize: 10, color: '#888', marginBottom: 4 },
  inputBar: { flexDirection: 'row', padding: 10, alignItems: 'center', borderTopWidth: 1, borderColor: '#eee' },
  textBox: { flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 20, paddingHorizontal: 15, height: 40, marginRight: 10 },
  sendBtn: { backgroundColor: '#0084ff', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 20 }
});