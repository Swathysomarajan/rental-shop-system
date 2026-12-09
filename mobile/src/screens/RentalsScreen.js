import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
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
    };
    const res = await api.get('/rentals', { params });
    setRentals(res.data);
  };

  useFocusEffect(useCallback(() => { loadRentals(query, tab); }, [tab]));

  const onSearchChange = (text) => {
    setQuery(text);
    loadRentals(text, tab);
  };

  const handleCloseRental = (item) => {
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
            loadRentals(query, tab);
          } catch (err) {
            Alert.alert('Error', err.response?.data?.detail || 'Could not close rental');
          }
        },
      },
    ]);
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
        {['Active', 'Closed', 'All'].map((t) => (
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
          <View style={styles.card}>
            <View style={styles.cardMainRow}>
              <TouchableOpacity
                style={{ flex: 1, paddingRight: 10 }}
                onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.custName}>{item.customer_name}</Text>
                  <Text style={styles.codeBadge}>{item.rental_code}</Text>
                </View>

                <Text style={styles.sub}>{item.phone_number} • Date: {item.rental_date}</Text>

                <View style={styles.footerRow}>
                  <Text style={styles.amt}>Total: ₹{item.total_amount}</Text>
                  <Text style={[styles.bal, Number(item.balance_amount) > 0 && { color: '#B91C1C' }]}>
                    Bal: ₹{item.balance_amount}
                  </Text>
                </View>
              </TouchableOpacity>

              {item.rental_status === 'Active' ? (
                <TouchableOpacity style={styles.closeBtn} onPress={() => handleCloseRental(item)}>
                  <Text style={styles.closeBtnText}>Close</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.closedBadge}>
                  <Text style={styles.closedBadgeText}>Closed</Text>
                </View>
              )}
            </View>
          </View>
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
  pillText: { color: '#334155', fontWeight: '700', fontSize: 14 },
  pillTextActive: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardMainRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  custName: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  codeBadge: { fontSize: 11, fontWeight: '700', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  footerRow: { flexDirection: 'row', marginTop: 8 },
  amt: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginRight: 14 },
  bal: { fontSize: 14, fontWeight: '700', color: '#0F766E' },
  closeBtn: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  closeBtnText: { color: '#B91C1C', fontWeight: '800', fontSize: 13 },
  closedBadge: { backgroundColor: '#E2E8F0', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  closedBadgeText: { color: '#475569', fontWeight: '700', fontSize: 12 },
  empty: { textAlign: 'center', marginTop: 40, color: '#64748B', fontSize: 15 },
});
