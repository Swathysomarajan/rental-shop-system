import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';

export default function SearchScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [rentalDate, setRentalDate] = useState('');
  const [activeChip, setActiveChip] = useState('Active');
  const [results, setResults] = useState([]);

  const executeSearch = async (qVal = query, chip = activeChip, dateVal = rentalDate) => {
    const params = {
      q: qVal.trim() || undefined,
      rental_date: dateVal.trim() || undefined,
      rental_status: chip === 'Active' || chip === 'Closed' ? chip : undefined,
      payment_status: chip === 'Pending' ? 'Pending' : undefined,
    };
    const res = await api.get('/rentals', { params });
    setResults(res.data);
  };

  useFocusEffect(useCallback(() => { executeSearch(query, activeChip, rentalDate); }, []));

  const selectChip = (chip) => {
    setActiveChip(chip);
    if (chip === 'Today') {
      const today = new Date().toISOString().split('T')[0];
      setRentalDate(today);
      executeSearch(query, 'All', today);
    } else {
      setRentalDate('');
      executeSearch(query, chip, '');
    }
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
            executeSearch(query, activeChip, rentalDate);
          } catch (err) {
            Alert.alert('Error', err.response?.data?.detail || 'Could not close rental');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchBarRow}>
        <Ionicons name="search" size={20} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Customer, Phone, Rental ID, Item..."
          value={query}
          onChangeText={(txt) => {
            setQuery(txt);
            executeSearch(txt, activeChip, rentalDate);
          }}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => { setQuery(''); executeSearch('', activeChip, rentalDate); }}>
            <Ionicons name="close-circle" size={20} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.chipRow}>
        {[
          { key: 'Active', label: 'Active' },
          { key: 'Pending', label: 'Unpaid' },
          { key: 'Today', label: 'Today' },
          { key: 'Closed', label: 'Closed' },
          { key: 'All', label: 'All' },
        ].map((c) => (
          <TouchableOpacity
            key={c.key}
            style={[styles.chip, activeChip === c.key && styles.chipActive]}
            onPress={() => selectChip(c.key)}
          >
            <Text style={activeChip === c.key ? styles.chipTextActive : styles.chipText}>{c.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id.toString()}
        ListEmptyComponent={<Text style={styles.empty}>No matching rentals</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMainRow}>
              <TouchableOpacity
                style={{ flex: 1, paddingRight: 10 }}
                onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.bold}>{item.customer_name}</Text>
                  <Text style={styles.codeBadge}>{item.rental_code}</Text>
                </View>
                <Text style={styles.sub}>{item.phone_number} • Date: {item.rental_date}</Text>
                <Text style={styles.amtLine}>
                  Total: ₹{item.total_amount}  |  Bal: ₹{item.balance_amount}
                </Text>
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
  searchBarRow: {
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
  chipRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  chip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 2,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  chipTextActive: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardMainRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  bold: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  codeBadge: { fontSize: 11, fontWeight: '700', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  sub: { fontSize: 13, color: '#475569', marginTop: 4 },
  amtLine: { fontSize: 13, fontWeight: '700', color: '#0F766E', marginTop: 4 },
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
