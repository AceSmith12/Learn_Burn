// app/index.js - COMPLETE FILE
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase.config';

export default function LearnBurn() {
  const [user, setUser] = useState(null);
  const [isStudying, setIsStudying] = useState(false);
  const [sessionTime, setSessionTime] = useState(0);
  const [studySessions, setStudySessions] = useState([]);
  const [weeklyGoal, setWeeklyGoal] = useState(10);
  const [showGoalInput, setShowGoalInput] = useState(false);
  const router = useRouter();

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadUserData(currentUser.uid);
        loadStudySessions(currentUser.uid);
      } else {
        // Use setTimeout to ensure router is mounted before navigating
        setTimeout(() => {
          router.replace('/login');
        }, 0);
      }
    });

    return unsubscribe;
  }, []);
  // Timer logic
  useEffect(() => {
    let interval;
    if (isStudying) {
      interval = setInterval(() => {
        setSessionTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isStudying]);

  // Load user data from Firestore
  const loadUserData = async (userId) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        setWeeklyGoal(userDoc.data().weeklyGoal || 10);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  // Load study sessions from Firestore (READ)
  const loadStudySessions = async (userId) => {
    try {
      const q = query(
        collection(db, 'studySessions'),
        where('userId', '==', userId)
      );
      const querySnapshot = await getDocs(q);
      const sessions = [];
      querySnapshot.forEach((doc) => {
        sessions.push({ id: doc.id, ...doc.data() });
      });
      setStudySessions(sessions);
    } catch (error) {
      console.error('Error loading sessions:', error);
    }
  };

  // Format seconds to HH:MM:SS
  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Start burn session
  const startSession = () => {
    setIsStudying(true);
  };

  // End burn session and save to Firebase (CREATE)
  const endSession = async () => {
    if (sessionTime > 0 && user) {
      try {
        const newSession = {
          userId: user.uid,
          date: new Date().toISOString().split('T')[0],
          duration: sessionTime,
          timestamp: Date.now(),
        };
        
        await addDoc(collection(db, 'studySessions'), newSession);
        await loadStudySessions(user.uid);
        
        Alert.alert('Success', '🔥 Burn session saved!');
      } catch (error) {
        Alert.alert('Error', 'Failed to save session');
        console.error(error);
      }
    }
    setIsStudying(false);
    setSessionTime(0);
  };

  // Update weekly goal (UPDATE)
  const updateWeeklyGoal = async (newGoal) => {
    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          weeklyGoal: newGoal,
        });
        setWeeklyGoal(newGoal);
        setShowGoalInput(false);
        Alert.alert('Success', 'Weekly goal updated!');
      } catch (error) {
        Alert.alert('Error', 'Failed to update goal');
        console.error(error);
      }
    }
  };

  // Delete session (DELETE) - example function
  const deleteSession = async (sessionId) => {
    try {
      await deleteDoc(doc(db, 'studySessions', sessionId));
      await loadStudySessions(user.uid);
      Alert.alert('Success', 'Session deleted');
    } catch (error) {
      Alert.alert('Error', 'Failed to delete session');
      console.error(error);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      Alert.alert('Error', 'Failed to logout');
    }
  };

  // Calculate weekly progress
  const getWeeklyProgress = () => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekSessions = studySessions.filter(s => s.timestamp > weekAgo);
    const totalHours = weekSessions.reduce((sum, s) => sum + s.duration, 0) / 3600;
    return totalHours.toFixed(1);
  };

  // Calculate current streak
  const getCurrentStreak = () => {
    if (studySessions.length === 0) return 0;
    const dates = [...new Set(studySessions.map(s => s.date))].sort().reverse();
    let streak = 0;
    
    for (let i = 0; i < dates.length; i++) {
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - i);
      const expected = expectedDate.toISOString().split('T')[0];
      if (dates[i] === expected) streak++;
      else break;
    }
    return streak;
  };

  // Get heatmap data for last 30 days (Burn Chart)
  const getHeatmapData = () => {
    const last30Days = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const dayTotal = studySessions
        .filter(s => s.date === dateStr)
        .reduce((sum, s) => sum + s.duration, 0);
      last30Days.push({ date: dateStr, hours: dayTotal / 3600 });
    }
    return last30Days;
  };

  // Get color intensity based on hours (fire theme)
  const getIntensityColor = (hours) => {
    if (hours === 0) return '#fef3c7'; // light yellow
    if (hours < 1) return '#fde68a'; // yellow
    if (hours < 2) return '#fbbf24'; // amber
    if (hours < 3) return '#f97316'; // orange
    return '#dc2626'; // red/fire
  };

  const weeklyProgress = parseFloat(getWeeklyProgress());
  const progressPercent = Math.min((weeklyProgress / weeklyGoal) * 100, 100);

  if (!user) {
    return null; // or loading screen
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Top Bar with Profile and Logout */}
        <View style={styles.topBar}>
          <TouchableOpacity 
            style={styles.profileButton} 
            onPress={() => router.push('/profile')}
          >
            <Text style={styles.profileButtonText}>👤 Profile</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.fireIcon}>🔥</Text>
          <Text style={styles.title}>LearnBurn</Text>
          <Text style={styles.subtitle}>Ignite Your Study Progress</Text>
        </View>

        {/* Timer Section - Burn Session */}
        <View style={styles.timerCard}>
          <Text style={styles.sessionLabel}>
            {isStudying ? '🔥 BURNING NOW' : '⏱️ Ready to Burn'}
          </Text>
          <Text style={styles.timerText}>{formatTime(sessionTime)}</Text>
          <TouchableOpacity
            onPress={isStudying ? endSession : startSession}
            style={[styles.button, isStudying ? styles.stopButton : styles.startButton]}
          >
            <Text style={styles.buttonText}>
              {isStudying ? '⏸ End Burn Session' : '🔥 Start Burn Session'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>🔥</Text>
            <Text style={styles.statValue}>{getCurrentStreak()}</Text>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>⚡</Text>
            <Text style={styles.statValue}>{getWeeklyProgress()}h</Text>
            <Text style={styles.statLabel}>This Week</Text>
          </View>
        </View>

        {/* Weekly Goal */}
        <View style={styles.goalCard}>
          <View style={styles.goalHeader}>
            <Text style={styles.goalTitle}>🎯 Weekly Burn Goal</Text>
            <TouchableOpacity onPress={() => setShowGoalInput(!showGoalInput)}>
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          </View>
          
          {showGoalInput ? (
            <View style={styles.inputRow}>
              <TextInput
                value={weeklyGoal.toString()}
                onChangeText={(text) => setWeeklyGoal(parseInt(text) || 10)}
                keyboardType="numeric"
                style={styles.input}
                placeholder="Hours"
              />
              <TouchableOpacity
                onPress={() => updateWeeklyGoal(weeklyGoal)}
                style={styles.setButton}
              >
                <Text style={styles.setButtonText}>Set</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.goalProgress}>
                {weeklyProgress} / {weeklyGoal} hours burned
              </Text>
              <View style={styles.progressBar}>
                <View
                  style={[styles.progressFill, { width: `${progressPercent}%` }]}
                />
              </View>
            </>
          )}
        </View>

        {/* Burn Chart (Heatmap) */}
        <View style={styles.heatmapCard}>
          <Text style={styles.heatmapTitle}>🔥 Burn Chart (Last 30 Days)</Text>
          <View style={styles.heatmapGrid}>
            {getHeatmapData().map((day, idx) => (
              <View
                key={idx}
                style={[
                  styles.heatmapCell,
                  { backgroundColor: getIntensityColor(day.hours) },
                ]}
              />
            ))}
          </View>
          <View style={styles.heatmapLegend}>
            <Text style={styles.legendText}>Less</Text>
            <View style={styles.legendColors}>
              <View style={[styles.legendCell, { backgroundColor: '#fef3c7' }]} />
              <View style={[styles.legendCell, { backgroundColor: '#fde68a' }]} />
              <View style={[styles.legendCell, { backgroundColor: '#fbbf24' }]} />
              <View style={[styles.legendCell, { backgroundColor: '#f97316' }]} />
              <View style={[styles.legendCell, { backgroundColor: '#dc2626' }]} />
            </View>
            <Text style={styles.legendText}>More</Text>
          </View>
        </View>

        {/* Motivational Message */}
        {getCurrentStreak() >= 7 && (
          <View style={styles.achievementCard}>
            <Text style={styles.achievementIcon}>🏆</Text>
            <Text style={styles.achievementText}>
              {getCurrentStreak()} Day Streak! You're on fire! 🔥
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff7ed', // warm orange tint
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  profileButton: {
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  profileButtonText: {
    color: '#ea580c',
    fontWeight: '600',
    fontSize: 14,
  },
  logoutButton: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  logoutText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  fireIcon: {
    fontSize: 50,
    marginBottom: 5,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#ea580c', // orange-600
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#9a3412', // orange-800
  },
  timerCard: {
    backgroundColor: 'white',
    borderRadius: 25,
    padding: 30,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#fed7aa', // orange-200
  },
  sessionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ea580c',
    marginBottom: 10,
    letterSpacing: 1,
  },
  timerText: {
    fontSize: 56,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 20,
  },
  button: {
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 30,
  },
  startButton: {
    backgroundColor: '#ea580c', // orange
  },
  stopButton: {
    backgroundColor: '#dc2626', // red
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ea580c',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  goalCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  editText: {
    color: '#ea580c',
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  setButton: {
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  setButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  goalProgress: {
    color: '#6b7280',
    marginBottom: 10,
  },
  progressBar: {
    height: 12,
    backgroundColor: '#fed7aa',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#ea580c',
  },
  heatmapCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 20,
  },
  heatmapTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 15,
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  heatmapCell: {
    width: 32,
    height: 32,
    borderRadius: 4,
  },
  heatmapLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
  },
  legendText: {
    fontSize: 11,
    color: '#6b7280',
  },
  legendColors: {
    flexDirection: 'row',
    gap: 3,
  },
  legendCell: {
    width: 15,
    height: 15,
    borderRadius: 2,
  },
  achievementCard: {
    backgroundColor: '#fef3c7',
    borderRadius: 15,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    borderWidth: 2,
    borderColor: '#fbbf24',
  },
  achievementIcon: {
    fontSize: 32,
  },
  achievementText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#92400e',
  },
});