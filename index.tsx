import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Modal, TextInput, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';

const MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const DAYS = ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];

type Entry = {
  id: string;
  type: 'gelir' | 'gider';
  amount: number;
  desc: string;
  time: string;
};

type DayData = {
  entries: Entry[];
};

function getStorageKey(year: number, month: number, day: number) {
  return `otoykama_${year}_${month}_${day}`;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  // Monday-based
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export default function HomeScreen() {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [monthSummary, setMonthSummary] = useState<Record<number, { gelir: number; gider: number }>>({});
  const [dayData, setDayData] = useState<DayData>({ entries: [] });
  const [modalVisible, setModalVisible] = useState(false);
  const [entryType, setEntryType] = useState<'gelir' | 'gider'>('gelir');
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [detailVisible, setDetailVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadMonthSummary();
    }, [currentYear, currentMonth])
  );

  useEffect(() => {
    loadDayData();
  }, [selectedDay, currentMonth, currentYear]);

  const loadMonthSummary = async () => {
    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const summary: Record<number, { gelir: number; gider: number }> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      try {
        const raw = await AsyncStorage.getItem(getStorageKey(currentYear, currentMonth, d));
        if (raw) {
          const data: DayData = JSON.parse(raw);
          let gelir = 0, gider = 0;
          data.entries.forEach(e => {
            if (e.type === 'gelir') gelir += e.amount;
            else gider += e.amount;
          });
          if (gelir > 0 || gider > 0) summary[d] = { gelir, gider };
        }
      } catch {}
    }
    setMonthSummary(summary);
  };

  const loadDayData = async () => {
    try {
      const raw = await AsyncStorage.getItem(getStorageKey(currentYear, currentMonth, selectedDay));
      if (raw) setDayData(JSON.parse(raw));
      else setDayData({ entries: [] });
    } catch {}
  };

  const saveEntry = async () => {
    const numAmount = parseFloat(amount.replace(',', '.'));
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Hata', 'Geçerli bir tutar girin!');
      return;
    }
    const entry: Entry = {
      id: Date.now().toString(),
      type: entryType,
      amount: numAmount,
      desc: desc.trim() || (entryType === 'gelir' ? 'Yıkama geliri' : 'Gider'),
      time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    };
    const newData: DayData = { entries: [...dayData.entries, entry] };
    await AsyncStorage.setItem(getStorageKey(currentYear, currentMonth, selectedDay), JSON.stringify(newData));
    setDayData(newData);
    loadMonthSummary();
    setAmount('');
    setDesc('');
    setModalVisible(false);
  };

  const deleteEntry = async (id: string) => {
    Alert.alert('Sil', 'Bu kaydı silmek istiyor musunuz?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil', style: 'destructive', onPress: async () => {
          const newEntries = dayData.entries.filter(e => e.id !== id);
          const newData = { entries: newEntries };
          await AsyncStorage.setItem(getStorageKey(currentYear, currentMonth, selectedDay), JSON.stringify(newData));
          setDayData(newData);
          loadMonthSummary();
        }
      }
    ]);
  };

  const prevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1); }
    else setCurrentMonth(m => m - 1);
    setSelectedDay(1);
  };

  const nextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1); }
    else setCurrentMonth(m => m + 1);
    setSelectedDay(1);
  };

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
  const calendarCells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  // pad to complete rows
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  const dayGelir = dayData.entries.filter(e => e.type === 'gelir').reduce((s, e) => s + e.amount, 0);
  const dayGider = dayData.entries.filter(e => e.type === 'gider').reduce((s, e) => s + e.amount, 0);
  const dayNet = dayGelir - dayGider;

  const monthGelir = Object.values(monthSummary).reduce((s, v) => s + v.gelir, 0);
  const monthGider = Object.values(monthSummary).reduce((s, v) => s + v.gider, 0);

  const isToday = (d: number) => d === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🚗 Oto Yıkama Ajanda</Text>
        <TouchableOpacity onPress={() => setDetailVisible(true)} style={styles.summaryBtn}>
          <Text style={styles.summaryBtnText}>📊 Özet</Text>
        </TouchableOpacity>
      </View>

      {/* Month Navigator */}
      <View style={styles.monthNav}>
        <TouchableOpacity onPress={prevMonth} style={styles.navBtn}>
          <Text style={styles.navBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.monthTitle}>{MONTHS[currentMonth]} {currentYear}</Text>
        <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
          <Text style={styles.navBtnText}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Month totals */}
      <View style={styles.monthTotals}>
        <View style={styles.totalChip}>
          <Text style={styles.totalLabel}>Aylık Gelir</Text>
          <Text style={[styles.totalValue, { color: '#4ade80' }]}>+{monthGelir.toLocaleString('tr-TR')} ₺</Text>
        </View>
        <View style={styles.totalChip}>
          <Text style={styles.totalLabel}>Aylık Gider</Text>
          <Text style={[styles.totalValue, { color: '#f87171' }]}>-{monthGider.toLocaleString('tr-TR')} ₺</Text>
        </View>
        <View style={styles.totalChip}>
          <Text style={styles.totalLabel}>Net</Text>
          <Text style={[styles.totalValue, { color: monthGelir - monthGider >= 0 ? '#4ade80' : '#f87171' }]}>
            {(monthGelir - monthGider).toLocaleString('tr-TR')} ₺
          </Text>
        </View>
      </View>

      {/* Calendar */}
      <View style={styles.calendar}>
        {/* Day headers */}
        <View style={styles.calRow}>
          {DAYS.map(d => (
            <View key={d} style={styles.calHeaderCell}>
              <Text style={styles.calHeaderText}>{d}</Text>
            </View>
          ))}
        </View>
        {/* Day cells */}
        {Array.from({ length: calendarCells.length / 7 }).map((_, rowIdx) => (
          <View key={rowIdx} style={styles.calRow}>
            {calendarCells.slice(rowIdx * 7, rowIdx * 7 + 7).map((day, colIdx) => {
              const summary = day ? monthSummary[day] : null;
              const isSelected = day === selectedDay;
              const todayCell = day ? isToday(day) : false;
              return (
                <TouchableOpacity
                  key={colIdx}
                  style={[
                    styles.calCell,
                    isSelected && styles.calCellSelected,
                    todayCell && !isSelected && styles.calCellToday,
                  ]}
                  onPress={() => day && setSelectedDay(day)}
                  disabled={!day}
                >
                  {day ? (
                    <>
                      <Text style={[styles.calDayNum, isSelected && styles.calDayNumSelected]}>
                        {day}
                      </Text>
                      {summary && (
                        <View style={styles.dotRow}>
                          {summary.gelir > 0 && <View style={[styles.dot, { backgroundColor: '#4ade80' }]} />}
                          {summary.gider > 0 && <View style={[styles.dot, { backgroundColor: '#f87171' }]} />}
                        </View>
                      )}
                    </>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Selected day panel */}
      <View style={styles.dayPanel}>
        <View style={styles.dayPanelHeader}>
          <Text style={styles.dayPanelTitle}>
            {selectedDay} {MONTHS[currentMonth]} — Günlük Özet
          </Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
            <Text style={styles.addBtnText}>+ Ekle</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.dayStats}>
          <View style={styles.dayStat}>
            <Text style={styles.dayStatLabel}>Gelir</Text>
            <Text style={[styles.dayStatValue, { color: '#4ade80' }]}>+{dayGelir.toLocaleString('tr-TR')} ₺</Text>
          </View>
          <View style={styles.dayStatDivider} />
          <View style={styles.dayStat}>
            <Text style={styles.dayStatLabel}>Gider</Text>
            <Text style={[styles.dayStatValue, { color: '#f87171' }]}>-{dayGider.toLocaleString('tr-TR')} ₺</Text>
          </View>
          <View style={styles.dayStatDivider} />
          <View style={styles.dayStat}>
            <Text style={styles.dayStatLabel}>Net</Text>
            <Text style={[styles.dayStatValue, { color: dayNet >= 0 ? '#4ade80' : '#f87171' }]}>
              {dayNet.toLocaleString('tr-TR')} ₺
            </Text>
          </View>
        </View>

        <ScrollView style={styles.entriesList} showsVerticalScrollIndicator={false}>
          {dayData.entries.length === 0 ? (
            <Text style={styles.emptyText}>Henüz kayıt yok. "+ Ekle" ile başlayın.</Text>
          ) : (
            dayData.entries.map(entry => (
              <TouchableOpacity
                key={entry.id}
                style={styles.entryRow}
                onLongPress={() => deleteEntry(entry.id)}
              >
                <View style={[styles.entryBadge, { backgroundColor: entry.type === 'gelir' ? '#052e16' : '#2d0a0a' }]}>
                  <Text style={{ color: entry.type === 'gelir' ? '#4ade80' : '#f87171', fontSize: 11, fontWeight: '700' }}>
                    {entry.type === 'gelir' ? 'GELİR' : 'GİDER'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entryDesc}>{entry.desc}</Text>
                  <Text style={styles.entryTime}>{entry.time}</Text>
                </View>
                <Text style={[styles.entryAmount, { color: entry.type === 'gelir' ? '#4ade80' : '#f87171' }]}>
                  {entry.type === 'gelir' ? '+' : '-'}{entry.amount.toLocaleString('tr-TR')} ₺
                </Text>
              </TouchableOpacity>
            ))
          )}
          <Text style={styles.deleteHint}>Silmek için kayda uzun basın</Text>
        </ScrollView>
      </View>

      {/* Add Entry Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Yeni Kayıt</Text>
            <Text style={styles.modalDate}>{selectedDay} {MONTHS[currentMonth]} {currentYear}</Text>

            {/* Type selector */}
            <View style={styles.typeSelector}>
              <TouchableOpacity
                style={[styles.typeBtn, entryType === 'gelir' && styles.typeBtnGelir]}
                onPress={() => setEntryType('gelir')}
              >
                <Text style={[styles.typeBtnText, entryType === 'gelir' && { color: '#4ade80' }]}>💰 Gelir</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeBtn, entryType === 'gider' && styles.typeBtnGider]}
                onPress={() => setEntryType('gider')}
              >
                <Text style={[styles.typeBtnText, entryType === 'gider' && { color: '#f87171' }]}>💸 Gider</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Tutar (₺)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0,00"
              placeholderTextColor="#475569"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              autoFocus
            />

            <Text style={styles.inputLabel}>Açıklama (isteğe bağlı)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder={entryType === 'gelir' ? 'ör: Araç yıkama, ön ödeme...' : 'ör: Deterjan, elektrik, su...'}
              placeholderTextColor="#475569"
              value={desc}
              onChangeText={setDesc}
              returnKeyType="done"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setModalVisible(false); setAmount(''); setDesc(''); }}>
                <Text style={styles.cancelBtnText}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: entryType === 'gelir' ? '#16a34a' : '#dc2626' }]}
                onPress={saveEntry}
              >
                <Text style={styles.saveBtnText}>Kaydet ✓</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Monthly Detail Modal */}
      <Modal visible={detailVisible} animationType="slide" transparent onRequestClose={() => setDetailVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>📊 Aylık Detay</Text>
            <Text style={styles.modalDate}>{MONTHS[currentMonth]} {currentYear}</Text>
            <ScrollView>
              {Object.keys(monthSummary).length === 0 ? (
                <Text style={styles.emptyText}>Bu ay henüz kayıt yok.</Text>
              ) : (
                Object.entries(monthSummary)
                  .sort(([a], [b]) => parseInt(a) - parseInt(b))
                  .map(([day, s]) => (
                    <View key={day} style={styles.detailRow}>
                      <Text style={styles.detailDay}>{day} {MONTHS[currentMonth]}</Text>
                      <Text style={{ color: '#4ade80', fontSize: 13 }}>+{s.gelir.toLocaleString('tr-TR')} ₺</Text>
                      <Text style={{ color: '#f87171', fontSize: 13 }}>-{s.gider.toLocaleString('tr-TR')} ₺</Text>
                      <Text style={{ color: s.gelir - s.gider >= 0 ? '#4ade80' : '#f87171', fontSize: 13, fontWeight: '700' }}>
                        {(s.gelir - s.gider).toLocaleString('tr-TR')} ₺
                      </Text>
                    </View>
                  ))
              )}
              <View style={styles.detailTotals}>
                <Text style={styles.detailTotalLabel}>TOPLAM GELİR</Text>
                <Text style={{ color: '#4ade80', fontWeight: '800', fontSize: 16 }}>{monthGelir.toLocaleString('tr-TR')} ₺</Text>
                <Text style={styles.detailTotalLabel}>TOPLAM GİDER</Text>
                <Text style={{ color: '#f87171', fontWeight: '800', fontSize: 16 }}>{monthGider.toLocaleString('tr-TR')} ₺</Text>
                <Text style={styles.detailTotalLabel}>NET KAR/ZARAR</Text>
                <Text style={{ color: monthGelir - monthGider >= 0 ? '#4ade80' : '#f87171', fontWeight: '800', fontSize: 20 }}>
                  {(monthGelir - monthGider).toLocaleString('tr-TR')} ₺
                </Text>
              </View>
            </ScrollView>
            <TouchableOpacity style={styles.saveBtn} onPress={() => setDetailVisible(false)}>
              <Text style={styles.saveBtnText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 8 },
  headerTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: '800' },
  summaryBtn: { backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#334155' },
  summaryBtnText: { color: '#94a3b8', fontSize: 13 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  navBtn: { backgroundColor: '#1e293b', borderRadius: 10, width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  navBtnText: { color: '#38bdf8', fontSize: 22, lineHeight: 26 },
  monthTitle: { color: '#f1f5f9', fontSize: 17, fontWeight: '700' },
  monthTotals: { flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginBottom: 8 },
  totalChip: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 8, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  totalLabel: { color: '#64748b', fontSize: 10, marginBottom: 2 },
  totalValue: { fontSize: 13, fontWeight: '700' },
  calendar: { marginHorizontal: 8, backgroundColor: '#1e293b', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#334155' },
  calRow: { flexDirection: 'row' },
  calHeaderCell: { flex: 1, alignItems: 'center', paddingVertical: 6, backgroundColor: '#0f172a' },
  calHeaderText: { color: '#475569', fontSize: 11, fontWeight: '600' },
  calCell: { flex: 1, alignItems: 'center', paddingVertical: 6, minHeight: 44, borderRadius: 6, margin: 1 },
  calCellSelected: { backgroundColor: '#0284c7' },
  calCellToday: { backgroundColor: '#1e3a5f', borderWidth: 1, borderColor: '#38bdf8' },
  calDayNum: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  calDayNumSelected: { color: '#fff', fontWeight: '800' },
  dotRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dayPanel: { flex: 1, margin: 8, marginTop: 10, backgroundColor: '#1e293b', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#334155' },
  dayPanelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  dayPanelTitle: { color: '#f1f5f9', fontWeight: '700', fontSize: 14 },
  addBtn: { backgroundColor: '#0284c7', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  dayStats: { flexDirection: 'row', backgroundColor: '#0f172a', borderRadius: 10, padding: 10, marginBottom: 10, alignItems: 'center' },
  dayStat: { flex: 1, alignItems: 'center' },
  dayStatLabel: { color: '#475569', fontSize: 10, marginBottom: 3 },
  dayStatValue: { fontSize: 14, fontWeight: '800' },
  dayStatDivider: { width: 1, height: 32, backgroundColor: '#334155' },
  entriesList: { flex: 1 },
  emptyText: { color: '#334155', textAlign: 'center', marginTop: 24, fontSize: 13 },
  deleteHint: { color: '#1e3a5f', fontSize: 10, textAlign: 'center', marginTop: 8, marginBottom: 4 },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#0f172a' },
  entryBadge: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6 },
  entryDesc: { color: '#cbd5e1', fontSize: 13 },
  entryTime: { color: '#475569', fontSize: 10, marginTop: 1 },
  entryAmount: { fontSize: 14, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#1e293b', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderWidth: 1, borderColor: '#334155' },
  modalTitle: { color: '#f1f5f9', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  modalDate: { color: '#64748b', fontSize: 13, marginBottom: 16 },
  typeSelector: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  typeBtn: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: '#0f172a', alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  typeBtnGelir: { borderColor: '#4ade80', backgroundColor: '#052e16' },
  typeBtnGider: { borderColor: '#f87171', backgroundColor: '#2d0a0a' },
  typeBtnText: { color: '#64748b', fontWeight: '700', fontSize: 15 },
  inputLabel: { color: '#64748b', fontSize: 12, marginBottom: 6, marginTop: 4 },
  modalInput: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155', borderRadius: 12, padding: 14, color: '#f1f5f9', fontSize: 16, marginBottom: 12 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#0f172a', alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  cancelBtnText: { color: '#64748b', fontWeight: '700' },
  saveBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#0284c7', alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#0f172a' },
  detailDay: { color: '#94a3b8', fontSize: 13, width: 80 },
  detailTotals: { marginTop: 20, alignItems: 'center', gap: 6, paddingBottom: 20 },
  detailTotalLabel: { color: '#475569', fontSize: 11, letterSpacing: 0.5, marginTop: 8 },
});
