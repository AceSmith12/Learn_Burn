// utils/sessionUtils.js
// Create this file in your project root or in a utils folder

import { 
  collection, 
  doc, 
  updateDoc, 
  query, 
  where, 
  getDocs,
  getDoc 
} from 'firebase/firestore';
import { db } from '../firebase.config';
import { Alert } from 'react-native';

// ============================================
// UPDATE - Edit a specific session
// ============================================
export const updateSession = async (sessionId, newDuration) => {
  try {
    await updateDoc(doc(db, 'studySessions', sessionId), {
      duration: newDuration,
      updatedAt: new Date().toISOString(),
    });
    Alert.alert('Success', 'Session updated!');
    return true;
  } catch (error) {
    console.error('Error updating session:', error);
    Alert.alert('Error', 'Failed to update session');
    return false;
  }
};

// ============================================
// READ - Get sessions by date range
// ============================================
export const getSessionsByDateRange = async (userId, startDate, endDate) => {
  try {
    const q = query(
      collection(db, 'studySessions'),
      where('userId', '==', userId),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );
    const querySnapshot = await getDocs(q);
    const sessions = [];
    querySnapshot.forEach((doc) => {
      sessions.push({ id: doc.id, ...doc.data() });
    });
    return sessions;
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return [];
  }
};

// ============================================
// READ - Get today's sessions
// ============================================
export const getTodaySessions = async (userId) => {
  const today = new Date().toISOString().split('T')[0];
  return await getSessionsByDateRange(userId, today, today);
};

// ============================================
// READ - Get this month's sessions
// ============================================
export const getMonthSessions = async (userId) => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString().split('T')[0];
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString().split('T')[0];
  
  return await getSessionsByDateRange(userId, startOfMonth, endOfMonth);
};

// ============================================
// READ - Calculate total study time
// ============================================
export const calculateTotalStudyTime = (sessions) => {
  const totalSeconds = sessions.reduce((sum, session) => sum + session.duration, 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  
  return {
    totalSeconds,
    totalHours: (totalSeconds / 3600).toFixed(2),
    formatted: `${hours}h ${minutes}m`
  };
};

// ============================================
// READ - Export all user data (for backup)
// ============================================
export const exportUserData = async (userId) => {
  try {
    // Get user data
    const userDoc = await getDoc(doc(db, 'users', userId));
    const userData = userDoc.exists() ? userDoc.data() : null;
    
    // Get all sessions
    const q = query(
      collection(db, 'studySessions'),
      where('userId', '==', userId)
    );
    const querySnapshot = await getDocs(q);
    const sessions = [];
    querySnapshot.forEach((doc) => {
      sessions.push({ id: doc.id, ...doc.data() });
    });
    
    const exportData = {
      user: userData,
      sessions: sessions,
      totalSessions: sessions.length,
      totalStudyTime: calculateTotalStudyTime(sessions),
      exportDate: new Date().toISOString(),
    };
    
    return exportData;
  } catch (error) {
    console.error('Error exporting data:', error);
    return null;
  }
};

// ============================================
// READ - Get study statistics
// ============================================
export const getStudyStatistics = async (userId) => {
  try {
    const q = query(
      collection(db, 'studySessions'),
      where('userId', '==', userId)
    );
    const querySnapshot = await getDocs(q);
    
    const sessions = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      // Ensure duration exists and is a number
      if (data.duration && typeof data.duration === 'number') {
        sessions.push(data);
      }
    });
    
    console.log('Total sessions found:', sessions.length);
    console.log('Sample session:', sessions[0]); // Debug: check session structure
    
    if (sessions.length === 0) {
      return {
        totalSessions: 0,
        totalHours: '0.0',
        averageSessionLength: '0',
        longestSession: '0',
        studyDays: 0,
      };
    }
    
    // Calculate total duration with safety checks
    const totalDuration = sessions.reduce((sum, s) => {
      const duration = Number(s.duration) || 0;
      return sum + duration;
    }, 0);
    
    console.log('Total duration (seconds):', totalDuration);
    
    const uniqueDates = new Set(sessions.map(s => s.date));
    const longestSession = Math.max(...sessions.map(s => Number(s.duration) || 0));
    
    return {
      totalSessions: sessions.length,
      totalHours: (totalDuration / 3600).toFixed(1),
      averageSessionLength: (totalDuration / sessions.length / 60).toFixed(0), // in minutes
      longestSession: (longestSession / 60).toFixed(0), // in minutes
      studyDays: uniqueDates.size,
    };
  } catch (error) {
    console.error('Error calculating statistics:', error);
    return {
      totalSessions: 0,
      totalHours: '0.0',
      averageSessionLength: '0',
      longestSession: '0',
      studyDays: 0,
    };
  }
};

// ============================================
// UPDATE - Update session date
// ============================================
export const updateSessionDate = async (sessionId, newDate) => {
  try {
    await updateDoc(doc(db, 'studySessions', sessionId), {
      date: newDate,
      updatedAt: new Date().toISOString(),
    });
    Alert.alert('Success', 'Session date updated!');
    return true;
  } catch (error) {
    console.error('Error updating session date:', error);
    Alert.alert('Error', 'Failed to update session date');
    return false;
  }
};