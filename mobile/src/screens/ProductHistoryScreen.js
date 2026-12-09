import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import api from '../api/client';

export default function ProductHistoryScreen({ route }) {
  const { productId } = route.params;
  const [product, setProduct] = useState(null);

  useEffect(() => {
    api.get(`/products/${productId}`).then((res) => setProduct(res.data));
  }, [productId]);

  if (!product) return null;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{product.name} ({product.product_code})</Text>
        <Text>Total: {product.total_quantity} | Available: {product.available_quantity} | Rented: {product.rented_quantity}</Text>
      </View>

      <Text style={styles.sectionHeader}>Stock Movement History</Text>
      {product.stock_movements.map((m) => (
        <View key={m.id} style={styles.rowCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.bold}>{m.movement_type} ({m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change})</Text>
            <Text style={styles.sub}>{new Date(m.created_at).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.sub}>Ref: {m.reference || '-'} | {m.notes || ''}</Text>
        </View>
      ))}

      <Text style={styles.sectionHeader}>Rental History</Text>
      {product.rental_history.map((h, idx) => (
        <View key={idx} style={styles.rowCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.bold}>{h.rental_code} - {h.customer_name}</Text>
            <Text style={styles.sub}>{h.rental_status}</Text>
          </View>
          <Text style={styles.sub}>Qty: {h.quantity} | Returned: {h.returned_quantity} | Rate: {h.rental_rate}</Text>
          <Text style={styles.sub}>{h.rental_date} to {h.expected_return_date}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', padding: 12 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  sectionHeader: { fontSize: 16, fontWeight: '700', marginVertical: 8, color: '#1E3A8A' },
  rowCard: { backgroundColor: '#fff', padding: 10, borderRadius: 8, marginBottom: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontWeight: '700' },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },
});
