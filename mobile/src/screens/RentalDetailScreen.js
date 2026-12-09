import React, { useState, useCallback } from 'react';
import { ScrollView, View, Text, TextInput, TouchableOpacity, Modal, StyleSheet, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';

export default function RentalDetailScreen({ route }) {
  const { rentalId } = route.params;
  const [rental, setRental] = useState(null);
  const [activeProducts, setActiveProducts] = useState([]);
  const [busyAction, setBusyAction] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');

  const [editModal, setEditModal] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [editError, setEditError] = useState('');

  const loadDetail = async () => {
    const res = await api.get(`/rentals/${rentalId}`);
    setRental(res.data);
  };

  useFocusEffect(useCallback(() => { loadDetail(); }, [rentalId]));

  const handleReturnComplete = async () => {
    if (busyAction) return;
    setBusyAction(true);
    setBannerMessage('');
    try {
      const res = await api.post(`/rentals/${rentalId}/complete-return`);
      setRental(res.data);
      setBannerMessage(
        res.data.rental_status === 'Closed'
          ? 'Items Returned & Rental Closed'
          : 'Items Successfully Returned'
      );
    } catch (err) {
      Alert.alert('Info', err.response?.data?.detail || 'Return failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePaymentCompleted = async () => {
    if (busyAction) return;
    setBusyAction(true);
    setBannerMessage('');
    try {
      const res = await api.post(`/rentals/${rentalId}/complete-payment`);
      setRental(res.data);
      setBannerMessage(
        res.data.rental_status === 'Closed'
          ? 'Payment Completed & Rental Closed'
          : 'Payment Completed'
      );
    } catch (err) {
      Alert.alert('Info', err.response?.data?.detail || 'Payment failed');
    } finally {
      setBusyAction(false);
    }
  };

  const openEditModal = async () => {
    const prodRes = await api.get('/products');
    setActiveProducts(prodRes.data);
    setEditError('');
    setEditForm({
      customer_name: rental.customer_name,
      phone_number: rental.phone_number,
      address: rental.address,
      rental_date: rental.rental_date,
      expected_return_date: rental.expected_return_date,
      total_amount: String(rental.total_amount),
      amount_paid: String(rental.amount_paid),
      items: rental.items.map((i) => ({
        product_id: i.product_id,
        quantity: String(i.quantity),
        rental_rate: String(i.rental_rate),
      })),
    });
    setEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editForm.customer_name.trim()) {
      setEditError('Customer Name is required');
      return;
    }
    const cleanPhone = (editForm.phone_number || '').replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setEditError('Enter a valid 10-digit mobile number');
      return;
    }

    try {
      const res = await api.put(`/rentals/${rentalId}`, {
        customer_name: editForm.customer_name.trim(),
        phone_number: cleanPhone,
        address: editForm.address.trim() || 'Local Customer',
        rental_date: editForm.rental_date,
        expected_return_date: editForm.expected_return_date,
        total_amount: parseFloat(editForm.total_amount || '0'),
        amount_paid: parseFloat(editForm.amount_paid || '0'),
        items: editForm.items.map((i) => ({
          product_id: i.product_id,
          quantity: parseInt(i.quantity, 10),
          rental_rate: parseFloat(i.rental_rate),
        })),
      });
      setRental(res.data);
      setEditModal(false);
      setEditError('');
      setBannerMessage('Rental Updated');
    } catch (err) {
      const detail = err.response?.data?.detail;
      setEditError(Array.isArray(detail) ? detail[0]?.msg : (detail || 'Could not update rental'));
    }
  };

  if (!rental) return null;
  const isClosed = rental.rental_status === 'Closed';
  const isReturned = rental.return_status === 'Returned';
  const isPaid = Number(rental.balance_amount) <= 0;

  return (
    <ScrollView style={styles.container}>
      {bannerMessage !== '' && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{bannerMessage}</Text>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.codeBadge}>{rental.rental_code}</Text>
          <View style={[styles.statusPill, isClosed ? styles.closedPill : styles.activePill]}>
            <Text style={isClosed ? styles.closedText : styles.activeText}>
              {isClosed ? 'CLOSED' : 'ACTIVE'}
            </Text>
          </View>
        </View>

        <Text style={styles.custName}>{rental.customer_name}</Text>
        <Text style={styles.phoneText}>{rental.phone_number}</Text>
        {rental.address ? <Text style={styles.subText}>{rental.address}</Text> : null}

        <View style={styles.dateStrip}>
          <View>
            <Text style={styles.dateLabel}>Rented On</Text>
            <Text style={styles.dateVal}>{rental.rental_date}</Text>
          </View>
          <Text style={styles.dateArrow}>to</Text>
          <View>
            <Text style={styles.dateLabel}>Return Date</Text>
            <Text style={styles.dateVal}>{rental.expected_return_date}</Text>
          </View>
        </View>
      </View>

      {!isClosed && (
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={[styles.bigBtn, styles.returnBtn, isReturned && styles.completedBtn]}
            disabled={isReturned || busyAction}
            onPress={handleReturnComplete}
          >
            <Text style={styles.bigBtnText}>
              {isReturned ? 'Return Completed' : 'Return Complete'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.bigBtn, styles.payBtn, isPaid && styles.completedBtn]}
            disabled={isPaid || busyAction}
            onPress={handlePaymentCompleted}
          >
            <Text style={styles.bigBtnText}>
              {isPaid ? 'Payment Completed' : `Payment Completed (₹${rental.balance_amount})`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.editBtn} onPress={openEditModal}>
            <Text style={styles.editBtnText}>Edit Details / Amount</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeader}>Items</Text>
          <Text style={[styles.tagText, { color: isReturned ? '#0F766E' : '#B45309' }]}>
            {rental.return_status}
          </Text>
        </View>

        {rental.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.product_name}</Text>
              <Text style={styles.subText}>Qty: {item.quantity} × ₹{item.rental_rate}</Text>
            </View>
            <Text style={styles.itemAmt}>₹{item.item_amount}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeader}>Payment</Text>
          <Text style={[styles.tagText, { color: isPaid ? '#0F766E' : '#B91C1C' }]}>
            {rental.payment_status}
          </Text>
        </View>

        <View style={styles.payRow}>
          <Text style={styles.payLabel}>Total Amount</Text>
          <Text style={styles.payVal}>₹{rental.total_amount}</Text>
        </View>
        <View style={styles.payRow}>
          <Text style={styles.payLabel}>Advance / Paid</Text>
          <Text style={styles.payVal}>₹{rental.amount_paid}</Text>
        </View>
        <View style={[styles.payRow, styles.balanceRow]}>
          <Text style={styles.balanceLabel}>Balance Due</Text>
          <Text style={[styles.balanceVal, { color: isPaid ? '#0F766E' : '#B91C1C' }]}>
            ₹{rental.balance_amount}
          </Text>
        </View>
      </View>

      <Modal visible={editModal} transparent animationType="slide">
        <View style={styles.modalBg}>
          <ScrollView style={styles.modalCard} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Edit Rental</Text>

            {editError !== '' && (
              <View style={styles.editErrorBox}>
                <Text style={styles.editErrorText}>{editError}</Text>
              </View>
            )}

            {editForm && (
              <>
                <Text style={styles.label}>Customer Name</Text>
                <TextInput
                  style={styles.input}
                  value={editForm.customer_name}
                  onChangeText={(v) => {
                    setEditForm({ ...editForm, customer_name: v });
                    setEditError('');
                  }}
                />
                <Text style={styles.label}>Phone Number (10 digits)</Text>
                <TextInput
                  style={[styles.input, editError.toLowerCase().includes('phone') && styles.inputError]}
                  keyboardType="number-pad"
                  maxLength={10}
                  value={editForm.phone_number}
                  onChangeText={(v) => {
                    setEditForm({ ...editForm, phone_number: v.replace(/\D/g, '') });
                    setEditError('');
                  }}
                />
                <Text style={styles.label}>Place / Address</Text>
                <TextInput
                  style={styles.input}
                  value={editForm.address}
                  onChangeText={(v) => setEditForm({ ...editForm, address: v })}
                />

                <View style={styles.rowBetween}>
                  <View style={{ width: '48%' }}>
                    <Text style={styles.label}>Rental Date</Text>
                    <TextInput
                      style={styles.input}
                      value={editForm.rental_date}
                      onChangeText={(v) => setEditForm({ ...editForm, rental_date: v })}
                    />
                  </View>
                  <View style={{ width: '48%' }}>
                    <Text style={styles.label}>Return Date</Text>
                    <TextInput
                      style={styles.input}
                      value={editForm.expected_return_date}
                      onChangeText={(v) => setEditForm({ ...editForm, expected_return_date: v })}
                    />
                  </View>
                </View>

                {editForm.items.map((it, idx) => {
                  const prod = activeProducts.find((p) => p.id === it.product_id);
                  return (
                    <View key={idx} style={styles.editItemBox}>
                      <Text style={styles.itemName}>{prod ? prod.name : `Item #${it.product_id}`}</Text>
                      <View style={[styles.rowBetween, { marginTop: 6 }]}>
                        <View style={{ width: '48%' }}>
                          <Text style={styles.label}>Quantity</Text>
                          <TextInput
                            style={[styles.input, { marginBottom: 0 }]}
                            keyboardType="numeric"
                            value={it.quantity}
                            onChangeText={(v) => {
                              const next = [...editForm.items];
                              next[idx].quantity = v.replace(/\D/g, '');
                              const recalculatedTotal = next.reduce(
                                (acc, row) => acc + (parseFloat(row.quantity) || 0) * (parseFloat(row.rental_rate) || 0),
                                0
                              );
                              setEditForm({ ...editForm, items: next, total_amount: String(recalculatedTotal) });
                            }}
                          />
                        </View>
                        <View style={{ width: '48%' }}>
                          <Text style={styles.label}>Rate (₹)</Text>
                          <TextInput
                            style={[styles.input, { marginBottom: 0 }]}
                            keyboardType="decimal-pad"
                            value={it.rental_rate}
                            onChangeText={(v) => {
                              const next = [...editForm.items];
                              next[idx].rental_rate = v;
                              const recalculatedTotal = next.reduce(
                                (acc, row) => acc + (parseFloat(row.quantity) || 0) * (parseFloat(row.rental_rate) || 0),
                                0
                              );
                              setEditForm({ ...editForm, items: next, total_amount: String(recalculatedTotal) });
                            }}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}

                <View style={styles.rowBetween}>
                  <View style={{ width: '48%' }}>
                    <Text style={styles.label}>Total Amount (₹)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="decimal-pad"
                      value={editForm.total_amount}
                      onChangeText={(v) => setEditForm({ ...editForm, total_amount: v })}
                    />
                  </View>
                  <View style={{ width: '48%' }}>
                    <Text style={styles.label}>Advance / Paid (₹)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="decimal-pad"
                      value={editForm.amount_paid}
                      onChangeText={(v) => setEditForm({ ...editForm, amount_paid: v })}
                    />
                  </View>
                </View>

                <View style={[styles.rowBetween, { marginTop: 10, marginBottom: 24 }]}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModal(false)}>
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveEditBtn} onPress={handleSaveEdit}>
                    <Text style={styles.saveEditText}>Save Changes</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 14 },
  banner: {
    backgroundColor: '#CCFBF1',
    borderWidth: 1,
    borderColor: '#5EEAD4',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    alignItems: 'center',
  },
  bannerText: { color: '#0F766E', fontWeight: '800', fontSize: 15 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  codeBadge: { fontSize: 13, fontWeight: '800', color: '#0F766E', backgroundColor: '#CCFBF1', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  activePill: { backgroundColor: '#CCFBF1' },
  closedPill: { backgroundColor: '#E2E8F0' },
  activeText: { color: '#0F766E', fontWeight: '800', fontSize: 12 },
  closedText: { color: '#475569', fontWeight: '800', fontSize: 12 },
  custName: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginTop: 10 },
  phoneText: { fontSize: 16, fontWeight: '600', color: '#334155', marginTop: 2 },
  subText: { fontSize: 14, color: '#64748B', marginTop: 2 },
  dateStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dateLabel: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  dateVal: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  dateArrow: { fontSize: 13, color: '#64748B', fontWeight: '700' },
  actionSection: { marginBottom: 14, gap: 10 },
  bigBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
  },
  returnBtn: { backgroundColor: '#1E293B' },
  payBtn: { backgroundColor: '#0F766E' },
  completedBtn: { backgroundColor: '#94A3B8' },
  bigBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
  editBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0F766E',
    paddingVertical: 13,
    borderRadius: 12,
  },
  editBtnText: { color: '#0F766E', fontWeight: '800', fontSize: 15 },
  sectionHeader: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  tagText: { fontSize: 13, fontWeight: '800' },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingVertical: 10,
    marginTop: 8,
  },
  itemName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  itemAmt: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  payLabel: { fontSize: 15, color: '#475569', fontWeight: '600' },
  payVal: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  balanceRow: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10, marginTop: 10 },
  balanceLabel: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  balanceVal: { fontSize: 20, fontWeight: '800' },
  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 14 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18, maxHeight: '90%' },
  modalTitle: { fontSize: 19, fontWeight: '800', color: '#0F766E', marginBottom: 12 },
  editErrorBox: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#DC2626', padding: 10, borderRadius: 8, marginBottom: 10 },
  editErrorText: { color: '#B91C1C', fontWeight: '700', fontSize: 13 },
  editItemBox: { backgroundColor: '#F8FAFC', padding: 10, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 11, marginBottom: 10, fontSize: 16, backgroundColor: '#FFFFFF', color: '#0F172A' },
  inputError: { borderColor: '#DC2626', borderWidth: 2, backgroundColor: '#FEF2F2' },
  cancelBtn: { paddingVertical: 12, paddingHorizontal: 18 },
  cancelText: { fontSize: 16, fontWeight: '700', color: '#64748B' },
  saveEditBtn: { backgroundColor: '#0F766E', paddingVertical: 13, paddingHorizontal: 22, borderRadius: 10 },
  saveEditText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
