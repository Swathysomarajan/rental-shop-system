import React, { useState, useCallback, useRef } from 'react';
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';

export default function NewRentalScreen({ navigation }) {
  const todayStr = new Date().toISOString().split('T')[0];
  const scrollRef = useRef(null);

  const [activeProducts, setActiveProducts] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [address, setAddress] = useState('');

  const [rentalDate, setRentalDate] = useState(todayStr);
  const [expectedReturnDate, setExpectedReturnDate] = useState(todayStr);
  const [pickerTarget, setPickerTarget] = useState(null);

  const [items, setItems] = useState([
    { product_id: null, searchText: '', showDropdown: false, quantity: '1', rental_rate: '' },
  ]);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [errors, setErrors] = useState({});

  useFocusEffect(
    useCallback(() => {
      api.get('/products', { params: { active_only: true } }).then((res) => setActiveProducts(res.data));
    }, [])
  );

  const clearFieldError = (key) => {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const onDatePicked = (event, selectedDate) => {
    const target = pickerTarget;
    if (Platform.OS === 'android') setPickerTarget(null);
    if (event.type === 'dismissed' || !selectedDate) return;

    const formatted = selectedDate.toISOString().split('T')[0];
    if (target === 'rental') {
      setRentalDate(formatted);
      clearFieldError('rentalDate');
    }
    if (target === 'return') {
      setExpectedReturnDate(formatted);
      clearFieldError('expectedReturnDate');
    }
  };

  const addProductRow = () => {
    setItems([
      ...items,
      { product_id: null, searchText: '', showDropdown: false, quantity: '1', rental_rate: '' },
    ]);
  };

  const removeProductRow = (index) => {
    if (items.length === 1) return;
    setItems(items.filter((_, idx) => idx !== index));
    setErrors({});
    setErrorMsg('');
  };

  const updateItem = (index, changes) => {
    const updated = [...items];
    updated[index] = { ...updated[index], ...changes };
    setItems(updated);
  };

  const changeQty = (index, delta) => {
    const current = parseInt(items[index].quantity, 10) || 0;
    const next = Math.max(1, current + delta);
    updateItem(index, { quantity: String(next) });
    clearFieldError(`item_${index}_qty`);
  };

  const totalAmount = items.reduce((sum, item) => {
    const qty = parseFloat(item.quantity) || 0;
    const rate = parseFloat(item.rental_rate) || 0;
    return sum + qty * rate;
  }, 0);

  const advance = parseFloat(advanceAmount) || 0;
  const balance = totalAmount - advance;

  const validateForm = () => {
    const newErrors = {};
    const missingLabels = [];

    if (!customerName.trim()) {
      newErrors.customerName = true;
      missingLabels.push('Customer Name');
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (!cleanPhone) {
      newErrors.phoneNumber = 'Phone Number is required';
      missingLabels.push('Phone Number');
    } else if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      newErrors.phoneNumber = 'Enter a valid 10-digit mobile number';
      missingLabels.push('Valid 10-digit Phone Number');
    }

    if (!rentalDate.trim()) {
      newErrors.rentalDate = true;
      missingLabels.push('Rental Date');
    }
    if (!expectedReturnDate.trim()) {
      newErrors.expectedReturnDate = true;
      missingLabels.push('Return Date');
    }

    items.forEach((item, idx) => {
      if (!item.product_id) {
        newErrors[`item_${idx}_product`] = true;
        missingLabels.push(`Item ${idx + 1} Product`);
      }
      if (!item.quantity || parseInt(item.quantity, 10) <= 0) {
        newErrors[`item_${idx}_qty`] = true;
        missingLabels.push(`Item ${idx + 1} Quantity`);
      }
      if (item.rental_rate === '' || isNaN(parseFloat(item.rental_rate))) {
        newErrors[`item_${idx}_rate`] = true;
        missingLabels.push(`Item ${idx + 1} Rate`);
      }
    });

    setErrors(newErrors);

    if (missingLabels.length > 0) {
      setErrorMsg(`Please check: ${missingLabels.join(', ')}`);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return false;
    }

    setErrorMsg('');
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        customer_name: customerName.trim(),
        phone_number: phoneNumber.replace(/\D/g, ''),
        address: address.trim() || 'Local Customer',
        rental_date: rentalDate,
        expected_return_date: expectedReturnDate,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: parseInt(i.quantity, 10),
          rental_rate: parseFloat(i.rental_rate),
        })),
        advance_amount: advance,
      };
      await api.post('/rentals', payload);
      setCustomerName('');
      setPhoneNumber('');
      setAddress('');
      setItems([{ product_id: null, searchText: '', showDropdown: false, quantity: '1', rental_rate: '' }]);
      setAdvanceAmount('');
      setErrors({});
      setErrorMsg('');
      navigation.navigate('Rentals');
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail[0]?.msg : (detail || 'Could not save rental');
      setErrorMsg(msg);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView ref={scrollRef} style={styles.container} keyboardShouldPersistTaps="handled">
      {errorMsg !== '' && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={22} color="#B91C1C" />
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
        </View>
      )}

      {/* 1. Customer */}
      <View style={styles.card}>
        <Text style={styles.stepTitle}>1. Customer</Text>

        <TextInput
          style={[styles.input, errors.customerName && styles.inputError]}
          placeholder="Customer Name *"
          placeholderTextColor={errors.customerName ? '#DC2626' : '#94A3B8'}
          value={customerName}
          onChangeText={(v) => {
            setCustomerName(v);
            clearFieldError('customerName');
          }}
        />
        {errors.customerName && <Text style={styles.fieldHint}>Customer Name is required</Text>}

        <TextInput
          style={[styles.input, errors.phoneNumber && styles.inputError]}
          placeholder="Phone Number (10 digits) *"
          placeholderTextColor={errors.phoneNumber ? '#DC2626' : '#94A3B8'}
          keyboardType="number-pad"
          maxLength={10}
          value={phoneNumber}
          onChangeText={(v) => {
            const digitsOnly = v.replace(/\D/g, '');
            setPhoneNumber(digitsOnly);
            clearFieldError('phoneNumber');
          }}
        />
        {errors.phoneNumber && <Text style={styles.fieldHint}>{errors.phoneNumber}</Text>}

        <TextInput
          style={styles.input}
          placeholder="Place / Address"
          placeholderTextColor="#94A3B8"
          value={address}
          onChangeText={setAddress}
        />
      </View>

      {/* 2. Dates */}
      <View style={styles.card}>
        <Text style={styles.stepTitle}>2. Dates</Text>
        <View style={styles.rowBetween}>
          <View style={{ width: '48%' }}>
            <Text style={styles.label}>Rental Date</Text>
            <View style={[styles.dateInputRow, errors.rentalDate && styles.inputError]}>
              <TextInput
                style={styles.dateText}
                placeholder="YYYY-MM-DD"
                value={rentalDate}
                onChangeText={(v) => {
                  setRentalDate(v);
                  clearFieldError('rentalDate');
                }}
              />
              <TouchableOpacity style={styles.calBtn} onPress={() => setPickerTarget('rental')}>
                <Ionicons name="calendar" size={22} color="#0F766E" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ width: '48%' }}>
            <Text style={styles.label}>Return Date</Text>
            <View style={[styles.dateInputRow, errors.expectedReturnDate && styles.inputError]}>
              <TextInput
                style={styles.dateText}
                placeholder="YYYY-MM-DD"
                value={expectedReturnDate}
                onChangeText={(v) => {
                  setExpectedReturnDate(v);
                  clearFieldError('expectedReturnDate');
                }}
              />
              <TouchableOpacity style={styles.calBtn} onPress={() => setPickerTarget('return')}>
                <Ionicons name="calendar" size={22} color="#0F766E" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {pickerTarget && (
          <DateTimePicker
            value={new Date((pickerTarget === 'rental' ? rentalDate : expectedReturnDate) || todayStr)}
            mode="date"
            display="default"
            onChange={onDatePicked}
          />
        )}
      </View>

      {/* 3. Select Items */}
      <View style={styles.card}>
        <Text style={styles.stepTitle}>3. Select Items</Text>
        {items.map((item, idx) => {
          const prodErr = errors[`item_${idx}_product`];
          const qtyErr = errors[`item_${idx}_qty`];
          const rateErr = errors[`item_${idx}_rate`];

          const filteredProducts = activeProducts.filter(
            (p) =>
              p.name.toLowerCase().includes(item.searchText.toLowerCase()) ||
              p.product_code.toLowerCase().includes(item.searchText.toLowerCase())
          );

          return (
            <View key={idx} style={styles.itemBox}>
              <View style={styles.rowBetween}>
                <Text style={styles.bold}>Item {idx + 1}</Text>
                {items.length > 1 && (
                  <TouchableOpacity onPress={() => removeProductRow(idx)}>
                    <Text style={{ color: '#B91C1C', fontWeight: '700' }}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={[styles.dropdownTrigger, prodErr && styles.inputError]}>
                <TextInput
                  style={styles.dropdownInput}
                  placeholder="Type or select item *"
                  placeholderTextColor={prodErr ? '#DC2626' : '#94A3B8'}
                  value={item.searchText}
                  onFocus={() => updateItem(idx, { showDropdown: true })}
                  onChangeText={(txt) => {
                    updateItem(idx, { searchText: txt, product_id: null, showDropdown: true });
                    clearFieldError(`item_${idx}_product`);
                  }}
                />
                <TouchableOpacity
                  style={styles.dropdownArrow}
                  onPress={() => updateItem(idx, { showDropdown: !item.showDropdown })}
                >
                  <Ionicons name={item.showDropdown ? 'chevron-up' : 'chevron-down'} size={22} color="#334155" />
                </TouchableOpacity>
              </View>
              {prodErr && <Text style={styles.fieldHint}>Select a valid item from the list</Text>}

              {item.showDropdown && (
                <View style={styles.dropdownList}>
                  {filteredProducts.length === 0 ? (
                    <Text style={styles.noMatch}>No matching items</Text>
                  ) : (
                    filteredProducts.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={styles.dropdownOption}
                        onPress={() => {
                          updateItem(idx, {
                            product_id: p.id,
                            searchText: p.name,
                            showDropdown: false,
                          });
                          clearFieldError(`item_${idx}_product`);
                        }}
                      >
                        <Text style={styles.optName}>{p.name}</Text>
                        <Text style={styles.optAvail}>Avail: {p.available_quantity}</Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              )}

              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <View style={{ width: '52%' }}>
                  <Text style={styles.label}>Quantity</Text>
                  <View style={[styles.qtyStepper, qtyErr && styles.inputError]}>
                    <TouchableOpacity style={styles.stepBtn} onPress={() => changeQty(idx, -1)}>
                      <Text style={styles.stepBtnText}>-</Text>
                    </TouchableOpacity>
                    <TextInput
                      style={styles.qtyManualInput}
                      keyboardType="numeric"
                      value={item.quantity}
                      onChangeText={(val) => {
                        updateItem(idx, { quantity: val.replace(/\D/g, '') });
                        clearFieldError(`item_${idx}_qty`);
                      }}
                    />
                    <TouchableOpacity style={styles.stepBtn} onPress={() => changeQty(idx, 1)}>
                      <Text style={styles.stepBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                  {qtyErr && <Text style={styles.fieldHint}>Enter valid qty</Text>}
                </View>

                <View style={{ width: '44%' }}>
                  <Text style={styles.label}>Rate (₹) *</Text>
                  <TextInput
                    style={[styles.input, { marginBottom: 0 }, rateErr && styles.inputError]}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={rateErr ? '#DC2626' : '#94A3B8'}
                    value={item.rental_rate}
                    onChangeText={(val) => {
                      updateItem(idx, { rental_rate: val });
                      clearFieldError(`item_${idx}_rate`);
                    }}
                  />
                  {rateErr && <Text style={styles.fieldHint}>Rate required</Text>}
                </View>
              </View>
            </View>
          );
        })}

        <TouchableOpacity style={styles.addMoreBtn} onPress={addProductRow}>
          <Text style={styles.addMoreText}>Add Another Item</Text>
        </TouchableOpacity>
      </View>

      {/* 4. Payment */}
      <View style={styles.card}>
        <Text style={styles.stepTitle}>4. Payment</Text>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total Amount:</Text>
          <Text style={styles.totalVal}>₹{totalAmount.toFixed(0)}</Text>
        </View>
        <Text style={styles.label}>Advance Paid (₹)</Text>
        <TextInput
          style={styles.input}
          keyboardType="decimal-pad"
          placeholder="0"
          value={advanceAmount}
          onChangeText={setAdvanceAmount}
        />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Balance:</Text>
          <Text style={[styles.totalVal, { color: '#B91C1C' }]}>₹{balance.toFixed(0)}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.saveBtn} onPress={handleSubmit} disabled={submitting}>
        <Text style={styles.saveBtnText}>{submitting ? 'Saving...' : 'SAVE RENTAL'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 12 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorBannerText: { color: '#B91C1C', fontWeight: '700', fontSize: 14, marginLeft: 8, flex: 1 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  stepTitle: { fontSize: 17, fontWeight: '800', color: '#0F766E', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
  },
  inputError: {
    borderColor: '#DC2626',
    borderWidth: 2,
    backgroundColor: '#FEF2F2',
  },
  fieldHint: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
    marginTop: -6,
    marginBottom: 8,
  },
  dateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  dateText: { flex: 1, padding: 11, fontSize: 14, color: '#0F172A' },
  calBtn: { paddingHorizontal: 10, paddingVertical: 10 },
  itemBox: { backgroundColor: '#F8FAFC', padding: 10, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bold: { fontWeight: '700', fontSize: 14, color: '#1E293B' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    marginTop: 6,
    marginBottom: 8,
  },
  dropdownInput: { flex: 1, padding: 11, fontSize: 15, color: '#0F172A' },
  dropdownArrow: { paddingHorizontal: 12, paddingVertical: 10 },
  dropdownList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    marginTop: 2,
    marginBottom: 8,
    maxHeight: 180,
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  optName: { fontSize: 15, fontWeight: '600', color: '#0F172A' },
  optAvail: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  noMatch: { padding: 12, color: '#64748B', textAlign: 'center' },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    marginBottom: 8,
  },
  stepBtn: { backgroundColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 11 },
  stepBtnText: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  qtyManualInput: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', paddingVertical: 8, color: '#0F172A' },
  addMoreBtn: { borderWidth: 1.5, borderColor: '#0F766E', padding: 12, borderRadius: 10, alignItems: 'center' },
  addMoreText: { color: '#0F766E', fontWeight: '700', fontSize: 15 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  totalLabel: { fontSize: 16, fontWeight: '700', color: '#334155' },
  totalVal: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  saveBtn: { backgroundColor: '#0F766E', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 30 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
});
