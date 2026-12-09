import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';

export default function RentalsScreen({ navigation }) {
  const [rentals, setRentals] = useState([]);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('Active');

  const loadRentals = async (searchText = query, selectedTab = tab) => {
    const params = {
      q: searchText.trim() || undefined,
      rental_status: selectedTab === 'Active' || selectedTab === 'Closed' ? selectedTab : undefined,
      overdue_only: selectedTab === 'Overdue' ? true : undefined,
    };
    const res = await api.get('/rentals', { params });
    setRentals(res.data);
  };

  useFocusEffect(useCallback(() => { loadRentals(query, tab); }, [tab]));

  const onSearchChange = (text) => {
    setQuery(text);
    loadRentals(text, tab);
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search Name, Phone, Rental ID, Item..."
          value={query}
          onChangeText={onSearchChange}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => onSearchChange('')}>
            <Ionicons name="close-circle" size={20} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterRow}>
        {['Active', 'Overdue', 'Closed', 'All'].map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.pill, tab === t && styles.pillActive]}
            onPress={() => setTab(t)}
          >
            <Text style={tab === t ? styles.pillTextActive : styles.pillText}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={rentals}
        keyExtractor={(item) => item.id.toString()}
        ListEmptyComponent={<Text style={styles.empty}>No rentals found</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.custName}>{item.customer_name}</Text>
              <Text style={styles.codeBadge}>{item.rental_code}</Text>
            </View>

            <Text style={styles.sub}>{item.phone_number} | Due: {item.expected_return_date}</Text>

            <View style={styles.footerRow}>
              <Text style={styles.amt}>Total: ₹{item.total_amount}</Text>
              <Text style={[styles.bal, Number(item.balance_amount) > 0 && { color: '#B91C1C' }]}>
                Bal: ₹{item.balance_amount}
              </Text>
              <Text style={item.return_status === 'Returned' ? styles.retOk : styles.retPending}>
                {item.return_status}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 10,
  },
  searchInput: { flex: 1, paddingVertical: 12, paddingHorizontal: 8, fontSize: 15, color: '#0F172A' },
  filterRow: { flexDirection: 'row', marginBottom: 10 },
  pill: { flex: 1, paddingVertical: 10, backgroundColor: '#FFFFFF', alignItems: 'center', marginHorizontal: 3, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  pillActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  pillText: { color: '#334155', fontWeight: '700', fontSize: 13 },
  pillTextActive: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  custName: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  codeBadge: { fontSize: 12, fontWeight: '700', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sub: { fontSize: 14, color: '#475569', marginTop: 4 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  amt: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  bal: { fontSize: 14, fontWeight: '700', color: '#0F766E' },
  retOk: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  retPending: { fontSize: 13, fontWeight: '700', color: '#B45309' },
  empty: { textAlign: 'center', marginTop: 40, color: '#64748B', fontSize: 15 },
});
