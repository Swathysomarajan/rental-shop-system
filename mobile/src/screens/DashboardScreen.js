import React, { useState, useCallback, useContext } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';
import { AuthContext } from '../context/AuthContext';

export default function DashboardScreen({ navigation }) {
  const { user, logout } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [activeRentals, setActiveRentals] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = async () => {
    setRefreshing(true);
    try {
      const [dashRes, activeRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/rentals', { params: { rental_status: 'Active' } }),
      ]);
      setData(dashRes.data);
      setActiveRentals(activeRes.data.slice(0, 6));
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { loadDashboard(); }, []));

  const handleQuickClose = (item) => {
    const hasBalance = Number(item.balance_amount) > 0;
    const notReturned = item.return_status !== 'Returned';
    const notes = [];
    if (notReturned) notes.push('return all rented items to stock');
    if (hasBalance) notes.push(`mark ₹${item.balance_amount} balance as paid`);

    const msg = notes.length > 0
      ? `Close ${item.customer_name}'s rental? This will ${notes.join(' and ')}.`
      : `Close ${item.customer_name}'s rental?`;

    Alert.alert('Close Rental', msg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.post(`/rentals/${item.id}/quick-close`);
            loadDashboard();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.detail || 'Could not close rental');
          }
        },
      },
    ]);
  };

  if (!data) return null;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />}
    >
      <View style={styles.headerBar}>
        <Text style={styles.welcome}>Shop: {user?.full_name}</Text>
        <TouchableOpacity onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Primary Quick Actions */}
      <TouchableOpacity
        style={styles.primaryHeroBtn}
        onPress={() => navigation.navigate('New Rental')}
      >
        <Ionicons name="add-circle" size={28} color="#FFFFFF" />
        <Text style={styles.primaryHeroText}>NEW RENTAL</Text>
      </TouchableOpacity>

      <View style={styles.quickGrid}>
        <TouchableOpacity style={styles.quickTile} onPress={() => navigation.navigate('Rentals')}>
          <Ionicons name="receipt-outline" size={24} color="#0F766E" />
          <Text style={styles.quickTileText}>All Rentals</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickTile} onPress={() => navigation.navigate('Products')}>
          <Ionicons name="cube-outline" size={24} color="#0F766E" />
          <Text style={styles.quickTileText}>Stock</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickTile} onPress={() => navigation.navigate('Rentals')}>
          <Ionicons name="search-outline" size={24} color="#0F766E" />
          <Text style={styles.quickTileText}>Search</Text>
        </TouchableOpacity>
      </View>

      {/* Key Numbers */}
      <View style={styles.statsGrid}>
        <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('Rentals')}>
          <Text style={styles.statNum}>{data.total_active_rentals}</Text>
          <Text style={styles.statLbl}>Active Rentals</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('Rentals')}>
          <Text style={[styles.statNum, { color: '#B91C1C' }]}>{data.pending_payments}</Text>
          <Text style={styles.statLbl}>Pending Balance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('Products')}>
          <Text style={[styles.statNum, { color: '#0F766E' }]}>{data.available_quantity}</Text>
          <Text style={styles.statLbl}>Available Stock</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('Products')}>
          <Text style={[styles.statNum, { color: '#B45309' }]}>{data.currently_rented_quantity}</Text>
          <Text style={styles.statLbl}>Rented Out</Text>
        </TouchableOpacity>
      </View>

      {/* Direct Active Rentals List with Close Button */}
      <View style={styles.sectionBox}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Active Rentals ({data.total_active_rentals})</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Rentals')}>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>

        {activeRentals.length === 0 ? (
          <Text style={styles.emptyText}>No active rentals right now</Text>
        ) : (
          activeRentals.map((item) => (
            <View key={item.id} style={styles.rentalRow}>
              <TouchableOpacity
                style={{ flex: 1, paddingRight: 8 }}
                onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
              >
                <Text style={styles.custName}>{item.customer_name}</Text>
                <Text style={styles.sub}>
                  {item.phone_number} • {item.rental_date}
                </Text>
                <Text style={styles.amtLine}>
                  Total: ₹{item.total_amount}  |  Bal: ₹{item.balance_amount}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.closeBtn} onPress={() => handleQuickClose(item)}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 14 },
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, alignItems: 'center' },
  welcome: { fontSize: 15, fontWeight: '700', color: '#1E293B' },
  logoutText: { color: '#B91C1C', fontWeight: '700', fontSize: 14 },
  primaryHeroBtn: {
    backgroundColor: '#0F766E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  primaryHeroText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginLeft: 8 },
  quickGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  quickTile: {
    width: '31.5%',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  quickTileText: { color: '#0F172A', fontSize: 13, fontWeight: '700', marginTop: 4 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 6 },
  statBox: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNum: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  statLbl: { fontSize: 13, color: '#64748B', marginTop: 2, fontWeight: '600' },
  sectionBox: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 24, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  seeAllText: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  emptyText: { color: '#64748B', fontSize: 14, paddingVertical: 12 },
  rentalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingVertical: 10,
  },
  custName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  amtLine: { fontSize: 13, fontWeight: '700', color: '#0F766E', marginTop: 2 },
  closeBtn: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  closeBtnText: { color: '#B91C1C', fontWeight: '800', fontSize: 13 },
});
