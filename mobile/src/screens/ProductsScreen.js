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
  const [stockInputs, setStockInputs] = useState({});

  const fetchProducts = async (query = search) => {
    const res = await api.get('/products', { params: { search: query || undefined } });
    setProducts(res.data);
    const initialInputs = {};
    res.data.forEach((p) => {
      initialInputs[p.id] = String(p.total_quantity);
    });
    setStockInputs(initialInputs);
  };

  useFocusEffect(useCallback(() => { fetchProducts(); }, []));

  const handleAddProduct = async () => {
    const parsedQty = parseInt(totalQty, 10);
    if (!name.trim() || isNaN(parsedQty) || parsedQty < 0) {
      Alert.alert('Invalid Input', 'Enter a valid item name and quantity');
      return;
    }
    try {
      await api.post('/products', { name: name.trim(), total_quantity: parsedQty });
      setModalVisible(false);
      setName('');
      setTotalQty('');
      fetchProducts();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.detail || 'Failed to add item');
    }
  };

  const handleUpdateTotalStock = async (product) => {
    const raw = stockInputs[product.id];
    const newTotal = parseInt(raw, 10);

    if (isNaN(newTotal) || newTotal < 0) {
      Alert.alert('Invalid Quantity', 'Enter a valid number (0 or more)');
      return;
    }
    if (newTotal < product.rented_quantity) {
      Alert.alert(
        'Cannot Reduce',
        `${product.rented_quantity} units are currently rented out. Total stock cannot be less than ${product.rented_quantity}.`
      );
      return;
    }

    const delta = newTotal - product.total_quantity;
    if (delta === 0) return;

    try {
      await api.put(`/products/${product.id}`, {
        stock_adjustment: delta,
        adjustment_notes: `Total stock updated from ${product.total_quantity} to ${newTotal}`,
      });
      fetchProducts();
    } catch (err) {
      Alert.alert('Update Failed', err.response?.data?.detail || 'Could not update stock');
    }
  };

  const handleRemoveProduct = (product) => {
    if (product.rented_quantity > 0) {
      Alert.alert(
        'Item Currently Rented',
        `Cannot remove "${product.name}" while ${product.rented_quantity} units are still out on rent.`
      );
      return;
    }

    Alert.alert(
      'Remove Item',
      `Remove "${product.name}" from stock list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              if (product.has_rentals) {
                await api.put(`/products/${product.id}`, { is_active: false });
              } else {
                await api.delete(`/products/${product.id}`);
              }
              fetchProducts();
            } catch (err) {
              Alert.alert('Remove Failed', err.response?.data?.detail || 'Could not remove item');
            }
          },
        },
      ]
    );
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
        renderItem={({ item }) => {
          const currentInput = stockInputs[item.id] ?? String(item.total_quantity);
          const isModified = currentInput !== String(item.total_quantity);

          return (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <TouchableOpacity
                  style={{ flex: 1, paddingRight: 8 }}
                  onPress={() => navigation.navigate('ProductHistory', { productId: item.id })}
                >
                  <Text style={styles.prodTitle}>{item.name}</Text>
                  <Text style={styles.sub}>Total: {item.total_quantity}  |  Rented: {item.rented_quantity}</Text>
                </TouchableOpacity>

                <View style={styles.availBox}>
                  <Text style={styles.availNum}>{item.available_quantity}</Text>
                  <Text style={styles.availLbl}>Available</Text>
                </View>
              </View>

              <View style={styles.quickStockRow}>
                <View style={styles.stockEditGroup}>
                  <Text style={styles.sub}>Total Stock:</Text>
                  <TextInput
                    style={styles.qtyInput}
                    keyboardType="numeric"
                    value={currentInput}
                    onChangeText={(val) =>
                      setStockInputs((prev) => ({ ...prev, [item.id]: val.replace(/[^0-9]/g, '') }))
                    }
                  />
                  <TouchableOpacity
                    style={[styles.updateBtn, !isModified && styles.updateBtnDisabled]}
                    disabled={!isModified}
                    onPress={() => handleUpdateTotalStock(item)}
                  >
                    <Text style={styles.updateBtnText}>Update</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemoveProduct(item)}>
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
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
  sub: { fontSize: 13, color: '#64748B', marginTop: 2 },
  availBox: { backgroundColor: '#CCFBF1', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  availNum: { fontSize: 20, fontWeight: '800', color: '#0F766E' },
  availLbl: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  quickStockRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  stockEditGroup: { flexDirection: 'row', alignItems: 'center' },
  qtyInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    width: 64,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginLeft: 8,
    backgroundColor: '#F8FAFC',
  },
  updateBtn: { backgroundColor: '#0F766E', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, marginLeft: 8 },
  updateBtnDisabled: { backgroundColor: '#94A3B8' },
  updateBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  removeBtn: { backgroundColor: '#FEE2E2', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  removeBtnText: { color: '#B91C1C', fontWeight: '700', fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, color: '#0F766E' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 16, color: '#0F172A' },
  cancelBtn: { padding: 12 },
  saveBtn: { backgroundColor: '#0F766E', padding: 12, borderRadius: 8 },
});
