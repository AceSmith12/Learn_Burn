// app/profile.js - ENHANCED WITH CRUD UTILITIES
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  TextInput,
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { signOut, updatePassword, deleteUser } from 'firebase/auth';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase.config';
import { 
  exportUserData, 
  getStudyStatistics,
  getTodaySessions,
  getMonthSessions,
  calculateTotalStudyTime 
} from '../utils/sessionUtils';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [stats, setStats] = useState(null);
  const [todayStats, setTodayStats] = useState(null);
  const [monthStats, setMonthStats] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      setUser(currentUser);
      loadUserProfile(currentUser.uid);
      loadAllStats(currentUser.uid);
    } else {
      // Use setTimeout to ensure router is mounted
      setTimeout(() => {
        router.replace('/login');
      }, 0);
    }
  }, []);

  const loadUserProfile = async (userId) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        setUserData(userDoc.data());
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  // Load all statistics using CRUD utilities
  const loadAllStats = async (userId) => {
    try {
      setLoading(true);
      
      // Get overall statistics
      const overallStats = await getStudyStatistics(userId);
      setStats(overallStats);
      
      // Get today's sessions
      const todaySessions = await getTodaySessions(userId);
      const todayTime = calculateTotalStudyTime(todaySessions);
      setTodayStats({
        sessions: todaySessions.length,
        time: todayTime.formatted,
      });
      
      // Get this month's sessions
      const monthSessions = await getMonthSessions(userId);
      const monthTime = calculateTotalStudyTime(monthSessions);
      setMonthStats({
        sessions: monthSessions.length,
        time: monthTime.formatted,
      });
      
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  // Export user data using CRUD utility
  const handleExportData = async () => {
    try {
      setLoading(true);
      const data = await exportUserData(user.uid);
      
      if (data) {
        // Format data as readable text
        const exportText = `
LearnBurn Data Export
Export Date: ${new Date(data.exportDate).toLocaleString()}

User Info:
- Email: ${data.user.email}
- Member Since: ${new Date(data.user.createdAt).toLocaleDateString()}
- Weekly Goal: ${data.user.weeklyGoal} hours

Statistics:
- Total Sessions: ${data.totalSessions}
- Total Study Time: ${data.totalStudyTime.formatted}

Sessions Data:
${data.sessions.map(s => `- ${s.date}: ${(s.duration / 60).toFixed(0)} minutes`).join('\n')}
        `;
        
        // Share or save the data
        await Share.share({
          message: exportText,
          title: 'LearnBurn Data Export',
        });
        
        Alert.alert('Success', `Exported ${data.totalSessions} sessions!`);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    try {
      await updatePassword(user, newPassword);
      Alert.alert('Success', 'Password updated successfully!');
      setNewPassword('');
      setShowPasswordChange(false);
    } catch (error) {
      if (error.code === 'auth/requires-recent-login') {
        Alert.alert('Error', 'Please logout and login again to change password');
      } else {
        Alert.alert('Error', error.message);
      }
    }
  };

  const handleDeleteAllSessions = async () => {
    Alert.alert(
      'Delete All Sessions',
      'Are you sure? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const q = query(
                collection(db, 'studySessions'),
                where('userId', '==', user.uid)
              );
              const querySnapshot = await getDocs(q);
              
              const deletePromises = [];
              querySnapshot.forEach((doc) => {
                deletePromises.push(deleteDoc(doc.ref));
              });
              
              await Promise.all(deletePromises);
              
              Alert.alert('Success', 'All sessions deleted');
              loadAllStats(user.uid);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete sessions');
            }
          },
        },
      ]
    );
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      'Delete Account',
      'Are you sure? This will permanently delete your account and all data.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            try {
              const q = query(
                collection(db, 'studySessions'),
                where('userId', '==', user.uid)
              );
              const sessionsSnapshot = await getDocs(q);
              
              const deletePromises = [];
              sessionsSnapshot.forEach((doc) => {
                deletePromises.push(deleteDoc(doc.ref));
              });
              
              deletePromises.push(deleteDoc(doc(db, 'users', user.uid)));
              
              await Promise.all(deletePromises);
              await deleteUser(user);
              
              router.replace('/login');
            } catch (error) {
              if (error.code === 'auth/requires-recent-login') {
                Alert.alert('Error', 'Please logout and login again to delete account');
              } else {
                Alert.alert('Error', 'Failed to delete account');
              }
            }
          },
        },
      ]
    );
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      Alert.alert('Error', 'Failed to logout');
    }
  };

  if (!user || !userData) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Back Button */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.profileIcon}>👤</Text>
          <Text style={styles.title}>Profile</Text>
        </View>

        {/* User Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email:</Text>
            <Text style={styles.infoValue}>{user.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Member Since:</Text>
            <Text style={styles.infoValue}>
              {new Date(userData.createdAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Weekly Goal:</Text>
            <Text style={styles.infoValue}>{userData.weeklyGoal} hours</Text>
          </View>
        </View>

        {/* Enhanced Statistics Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📊 Your Statistics</Text>
          
          {loading ? (
            <Text style={styles.loadingText}>Loading stats...</Text>
          ) : stats ? (
            <>
              {/* Today's Stats */}
              {todayStats && (
                <View style={styles.quickStatSection}>
                  <Text style={styles.quickStatLabel}>📅 Today</Text>
                  <View style={styles.quickStatRow}>
                    <Text style={styles.quickStatValue}>{todayStats.sessions} sessions</Text>
                    <Text style={styles.quickStatValue}>{todayStats.time}</Text>
                  </View>
                </View>
              )}

              {/* This Month's Stats */}
              {monthStats && (
                <View style={styles.quickStatSection}>
                  <Text style={styles.quickStatLabel}>📆 This Month</Text>
                  <View style={styles.quickStatRow}>
                    <Text style={styles.quickStatValue}>{monthStats.sessions} sessions</Text>
                    <Text style={styles.quickStatValue}>{monthStats.time}</Text>
                  </View>
                </View>
              )}

              {/* All-Time Stats */}
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.totalSessions}</Text>
                  <Text style={styles.statLabel}>Total Sessions</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.totalHours}h</Text>
                  <Text style={styles.statLabel}>Total Hours</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.averageSessionLength}m</Text>
                  <Text style={styles.statLabel}>Avg Session</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.longestSession}m</Text>
                  <Text style={styles.statLabel}>Longest Session</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.studyDays}</Text>
                  <Text style={styles.statLabel}>Study Days</Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={styles.noDataText}>No data available</Text>
          )}
        </View>

        {/* Export Data Button */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>💾 Export Your Data</Text>
          <Text style={styles.exportDescription}>
            Download all your study sessions and statistics
          </Text>
          <TouchableOpacity
            style={styles.exportButton}
            onPress={handleExportData}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Exporting...' : '📤 Export Data'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Change Password */}
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.cardHeader}
            onPress={() => setShowPasswordChange(!showPasswordChange)}
          >
            <Text style={styles.cardTitle}>🔒 Change Password</Text>
            <Text style={styles.toggleIcon}>
              {showPasswordChange ? '▼' : '▶'}
            </Text>
          </TouchableOpacity>
          
          {showPasswordChange && (
            <View style={styles.passwordSection}>
              <TextInput
                style={styles.input}
                placeholder="New Password (min 6 characters)"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleChangePassword}
              >
                <Text style={styles.buttonText}>Update Password</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Danger Zone */}
        <View style={[styles.card, styles.dangerCard]}>
          <Text style={styles.dangerTitle}>⚠️ Danger Zone</Text>
          
          <TouchableOpacity
            style={styles.warningButton}
            onPress={handleDeleteAllSessions}
          >
            <Text style={styles.buttonText}>Delete All Sessions</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dangerButton}
            onPress={handleDeleteAccount}
          >
            <Text style={styles.buttonText}>Delete Account Forever</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff7ed',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  backButton: {
    marginBottom: 20,
  },
  backText: {
    color: '#ea580c',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  profileIcon: {
    fontSize: 60,
    marginBottom: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ea580c',
  },
  card: {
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 15,
  },
  toggleIcon: {
    fontSize: 14,
    color: '#6b7280',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '600',
  },
  quickStatSection: {
    backgroundColor: '#fff7ed',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
  },
  quickStatLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ea580c',
    marginBottom: 8,
  },
  quickStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickStatValue: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statBox: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: '#fff7ed',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ea580c',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
  },
  loadingText: {
    color: '#6b7280',
    textAlign: 'center',
    paddingVertical: 20,
  },
  noDataText: {
    color: '#6b7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  exportDescription: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 15,
  },
  exportButton: {
    backgroundColor: '#6366f1',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  passwordSection: {
    marginTop: 10,
  },
  input: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  primaryButton: {
    backgroundColor: '#ea580c',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  dangerCard: {
    borderWidth: 2,
    borderColor: '#fecaca',
  },
  dangerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#dc2626',
    marginBottom: 15,
  },
  warningButton: {
    backgroundColor: '#f97316',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  dangerButton: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  logoutButton: {
    backgroundColor: '#6b7280',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 30,
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});