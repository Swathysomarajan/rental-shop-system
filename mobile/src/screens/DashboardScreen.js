import React, { useState, useCallback, useContext } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';
import { AuthContext } from '../context/AuthContext';

export default function DashboardScreen({ navigation }) {
  const { user, logout } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = async () => {
    setRefreshing(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { loadDashboard(); }, []));

  if (!data) return null;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />}
    >
      <View style={styles.headerBar}>
        <Text style={styles.welcome}>Staff: {user?.full_name}</Text>
        <TouchableOpacity onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.bigActionBtn, { backgroundColor: '#0F766E' }]}
          onPress={() => navigation.navigate('New Rental')}
        >
          <Ionicons name="add-circle-outline" size={28} color="#FFFFFF" />
          <Text style={styles.bigActionText}>New Rental</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.bigActionBtn, { backgroundColor: '#1E293B' }]}
          onPress={() => navigation.navigate('Rentals')}
        >
          <Ionicons name="search-outline" size={26} color="#FFFFFF" />
          <Text style={styles.bigActionText}>Search Rentals</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{data.total_active_rentals}</Text>
          <Text style={styles.statLbl}>Active Rentals</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statNum, { color: '#B91C1C' }]}>{data.overdue_rentals}</Text>
          <Text style={styles.statLbl}>Overdue</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statNum, { color: '#0F766E' }]}>{data.available_quantity}</Text>
          <Text style={styles.statLbl}>Available Stock</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statNum, { color: '#B45309' }]}>{data.currently_rented_quantity}</Text>
          <Text style={styles.statLbl}>Rented Out</Text>
        </View>
      </View>

      {data.overdue_list.length > 0 && (
        <View style={styles.alertBox}>
          <Text style={[styles.alertHeader, { color: '#B91C1C' }]}>
            Overdue Returns ({data.overdue_list.length})
          </Text>
          {data.overdue_list.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.alertRow}
              onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
            >
              <View>
                <Text style={styles.custName}>{item.customer_name}</Text>
                <Text style={styles.sub}>{item.phone_number} | Due: {item.expected_return_date}</Text>
              </View>
              <Text style={styles.balText}>Bal: ₹{item.balance_amount}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {data.due_today_list.length > 0 && (
        <View style={styles.alertBox}>
          <Text style={[styles.alertHeader, { color: '#B45309' }]}>
            Due Today ({data.due_today_list.length})
          </Text>
          {data.due_today_list.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.alertRow}
              onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
            >
              <View>
                <Text style={styles.custName}>{item.customer_name}</Text>
                <Text style={styles.sub}>{item.phone_number}</Text>
              </View>
              <Text style={styles.balText}>Bal: ₹{item.balance_amount}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 14 },
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14, alignItems: 'center' },
  welcome: { fontSize: 15, fontWeight: '700', color: '#1E293B' },
  logoutText: { color: '#B91C1C', fontWeight: '700', fontSize: 14 },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  bigActionBtn: {
    width: '48%',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigActionText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 6 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 10 },
  statBox: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNum: { fontSize: 26, fontWeight: '800', color: '#0F172A' },
  statLbl: { fontSize: 13, color: '#64748B', marginTop: 4, fontWeight: '600' },
  alertBox: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  alertHeader: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  alertRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingVertical: 10,
  },
  custName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  sub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  balText: { fontSize: 14, fontWeight: '700', color: '#0F766E' },
});
