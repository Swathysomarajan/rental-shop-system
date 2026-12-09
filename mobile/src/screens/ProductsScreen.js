import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, Modal, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

export default function ProductsScreen({ navigation }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [totalQty, setTotalQty] = useState('');

  const fetchProducts = async (query = search) => {
    const res = await api.get('/products', { params: { search: query || undefined } });
    setProducts(res.data);
  };

  useFocusEffect(useCallback(() => { fetchProducts(); }, []));

  const handleAddProduct = async () => {
    if (!name.trim() || !totalQty) {
      Alert.alert('Required', 'Enter item name and quantity');
      return;
    }
    try {
      await api.post('/products', { name: name.trim(), total_quantity: parseInt(totalQty, 10) });
      setModalVisible(false);
      setName('');
      setTotalQty('');
      fetchProducts();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.detail || 'Failed to add item');
    }
  };

  const quickAdjustStock = async (product, delta) => {
    try {
      await api.put(`/products/${product.id}`, {
        stock_adjustment: delta,
        adjustment_notes: delta > 0 ? 'Quick stock added' : 'Quick stock reduced',
      });
      fetchProducts();
    } catch (err) {
      Alert.alert('Cannot Reduce', err.response?.data?.detail || 'Stock update failed');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search item..."
          value={search}
          onChangeText={(txt) => { setSearch(txt); fetchProducts(txt); }}
        />
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Text style={styles.addBtnText}>New Item</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <TouchableOpacity onPress={() => navigation.navigate('ProductHistory', { productId: item.id })}>
                <Text style={styles.prodTitle}>{item.name}</Text>
                <Text style={styles.sub}>Total: {item.total_quantity}  |  Rented: {item.rented_quantity}</Text>
              </TouchableOpacity>

              <View style={styles.availBox}>
                <Text style={styles.availNum}>{item.available_quantity}</Text>
                <Text style={styles.availLbl}>Available</Text>
              </View>
            </View>

            <View style={styles.quickStockRow}>
              <Text style={styles.sub}>Adjust Total Stock:</Text>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => quickAdjustStock(item, -1)}>
                  <Text style={styles.qtyBtnText}>-1</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.qtyBtn, { marginLeft: 8 }]} onPress={() => quickAdjustStock(item, 1)}>
                  <Text style={styles.qtyBtnText}>+1</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add New Rental Item</Text>
            <TextInput style={styles.input} placeholder="Item Name *" value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Total Quantity *" keyboardType="numeric" value={totalQty} onChangeText={setTotalQty} />
            <View style={styles.rowBetween}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}><Text>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddProduct}><Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Save Item</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 12 },
  topRow: { flexDirection: 'row', marginBottom: 10 },
  searchInput: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#CBD5E1', fontSize: 15, color: '#0F172A' },
  addBtn: { backgroundColor: '#0F766E', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 10, marginLeft: 8 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  prodTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 13, color: '#64748B', marginTop: 3 },
  availBox: { backgroundColor: '#CCFBF1', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  availNum: { fontSize: 20, fontWeight: '800', color: '#0F766E' },
  availLbl: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  quickStockRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  qtyBtn: { backgroundColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  qtyBtnText: { fontWeight: '800', fontSize: 15, color: '#0F172A' },
  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, color: '#0F766E' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16, color: '#0F172A' },
  cancelBtn: { padding: 12 },
  saveBtn: { backgroundColor: '#0F766E', padding: 12, borderRadius: 8 },
});
