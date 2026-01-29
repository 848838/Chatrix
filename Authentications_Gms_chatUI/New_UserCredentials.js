import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage"; // Import AsyncStorage
import axios from "axios";

const New_UserCredentials = ({ navigation }) => {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [profileImage, setProfileImage] = useState("");

    const handleSignup = async () => {
        if (!name || !email || !password) {
            Alert.alert("Error", "Please fill all required fields.");
            return;
        }
    
        try {
            console.log("Sending request to backend...");
            const response = await axios.post("https://chatapp-serveer.vercel.app/signup", {
                name,
                email,
                password,
                profileImage,
            });
    
            console.log("Response Data:", response.data);
    
            const { token, user } = response.data;
    
            await AsyncStorage.setItem("authtoken", token);
            await AsyncStorage.setItem("user", JSON.stringify(user));
    
            Alert.alert("Success", "Signup successful!");
            navigation.replace("Main"); 
        } catch (error) {
            console.error("Signup Error:", error.response?.data);
            Alert.alert("Error", error.response?.data?.message || "Signup failed");
        }
    };
    

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Sign Up</Text>

            <TextInput 
                style={styles.input} 
                placeholder="Name" 
                value={name} 
                onChangeText={setName} 
            />
            <TextInput 
                style={styles.input} 
                placeholder="Email" 
                value={email} 
                onChangeText={setEmail} 
                keyboardType="email-address"
            />
            <TextInput 
                style={styles.input} 
                placeholder="Password" 
                value={password} 
                onChangeText={setPassword} 
                secureTextEntry 
            />
            <TextInput 
                style={styles.input} 
                placeholder="Profile Image URL (optional)" 
                value={profileImage} 
                onChangeText={setProfileImage} 
            />

            <TouchableOpacity style={styles.button} onPress={handleSignup}>
                <Text style={styles.buttonText}>Sign Up</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
        backgroundColor: "#fff",
    },
    title: {
        fontSize: 24,
        fontWeight: "bold",
        marginBottom: 20,
    },
    input: {
        width: "100%",
        height: 50,
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        paddingHorizontal: 15,
        marginBottom: 10,
    },
    button: {
        backgroundColor: "#007BFF",
        padding: 15,
        borderRadius: 8,
        width: "100%",
        alignItems: "center",
    },
    buttonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
    },
});

export default New_UserCredentials;