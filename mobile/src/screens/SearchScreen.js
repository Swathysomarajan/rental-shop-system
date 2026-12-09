import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import api from '../api/client';

export default function SearchScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [rentalDate, setRentalDate] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [month, setMonth] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [rentalStatus, setRentalStatus] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [results, setResults] = useState([]);

  const executeSearch = async (overrides = {}) => {
    const params = {
      q: query || undefined,
      rental_date: rentalDate || undefined,
      expected_return_date: expectedReturnDate || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      month: month ? parseInt(month, 10) : undefined,
      payment_status: paymentStatus || undefined,
      rental_status: rentalStatus || undefined,
      overdue_only: overdueOnly || undefined,
      ...overrides,
    };
    const res = await api.get('/rentals', { params });
    setResults(res.data);
  };

  const filterToday = () => {
    const today = new Date().toISOString().split('T')[0];
    setRentalDate(today);
    executeSearch({ rental_date: today });
  };

  const clearFilters = () => {
    setQuery('');
    setRentalDate('');
    setExpectedReturnDate('');
    setStartDate('');
    setEndDate('');
    setMonth('');
    setPaymentStatus('');
    setRentalStatus('');
    setOverdueOnly(false);
    setResults([]);
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchBar}
        placeholder="Search Customer, Phone, Rental ID, Product Name/Code..."
        value={query}
        onChangeText={setQuery}
      />

      <View style={styles.quickRow}>
        <TouchableOpacity style={styles.quickBtn} onPress={filterToday}><Text style={styles.quickText}>Created Today</Text></TouchableOpacity>
        <TouchableOpacity
          style={[styles.quickBtn, overdueOnly && styles.quickBtnActive]}
          onPress={() => {
            const next = !overdueOnly;
            setOverdueOnly(next);
            executeSearch({ overdue_only: next || undefined });
          }}
        >
          <Text style={overdueOnly ? styles.quickTextActive : styles.quickText}>Overdue</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickBtn} onPress={clearFilters}><Text style={styles.quickText}>Reset</Text></TouchableOpacity>
      </View>

      <View style={styles.rowBetween}>
        <TextInput style={[styles.smallInput, { width: '48%' }]} placeholder="Rental Date (YYYY-MM-DD)" value={rentalDate} onChangeText={setRentalDate} />
        <TextInput style={[styles.smallInput, { width: '48%' }]} placeholder="Return Date (YYYY-MM-DD)" value={expectedReturnDate} onChangeText={setExpectedReturnDate} />
      </View>

      <View style={styles.rowBetween}>
        <TextInput style={[styles.smallInput, { width: '32%' }]} placeholder="From Date" value={startDate} onChangeText={setStartDate} />
        <TextInput style={[styles.smallInput, { width: '32%' }]} placeholder="To Date" value={endDate} onChangeText={setEndDate} />
        <TextInput style={[styles.smallInput, { width: '32%' }]} placeholder="Month (1-12)" keyboardType="numeric" value={month} onChangeText={setMonth} />
      </View>

      <View style={styles.rowBetween}>
        <TextInput style={[styles.smallInput, { width: '48%' }]} placeholder="Pay Status (Pending/Fully Paid)" value={paymentStatus} onChangeText={setPaymentStatus} />
        <TextInput style={[styles.smallInput, { width: '48%' }]} placeholder="Rental Status (Active/Closed)" value={rentalStatus} onChangeText={setRentalStatus} />
      </View>

      <TouchableOpacity style={styles.searchBtn} onPress={() => executeSearch()}>
        <Text style={styles.searchBtnText}>Search Rentals</Text>
      </TouchableOpacity>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('RentalDetail', { rentalId: item.id })}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.bold}>{item.rental_code} • {item.customer_name}</Text>
              <Text style={styles.sub}>{item.rental_status}</Text>
            </View>
            <Text style={styles.sub}>{item.phone_number} | {item.rental_date} → {item.expected_return_date}</Text>
            <Text style={styles.sub}>Amount: {item.total_amount} | {item.payment_status} | {item.return_status}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', padding: 12 },
  searchBar: { backgroundColor: '#fff', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#CBD5E1', marginBottom: 8 },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  quickBtn: { flex: 1, backgroundColor: '#fff', padding: 8, borderRadius: 6, alignItems: 'center', marginHorizontal: 3, borderWidth: 1, borderColor: '#CBD5E1' },
  quickBtnActive: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  quickText: { fontSize: 12, fontWeight: '600', color: '#1E293B' },
  quickTextActive: { fontSize: 12, fontWeight: '700', color: '#fff' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  smallInput: { backgroundColor: '#fff', borderRadius: 6, padding: 8, borderWidth: 1, borderColor: '#CBD5E1', fontSize: 12 },
  searchBtn: { backgroundColor: '#1E3A8A', padding: 12, borderRadius: 8, alignItems: 'center', marginBottom: 10 },
  searchBtnText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8 },
  bold: { fontWeight: '700', color: '#0F172A' },
  sub: { fontSize: 12, color: '#475569', marginTop: 2 },
});
