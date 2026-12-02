import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, FlatList, Keyboard, Modal, Platform, SafeAreaView,
  ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORE_KEY = '@xsmb_statistics_v1';
const pad2 = (v) => String(v).padStart(2, '0');
const today = () => new Date().toLocaleString('vi-VN');

export default function App() {
  const [groups, setGroups] = useState([]);
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState('');
  const [name, setName] = useState('');
  const [numbersText, setNumbersText] = useState('');
  const [initialValue, setInitialValue] = useState('0');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          setGroups(Array.isArray(data.groups) ? data.groups : []);
          setHistory(Array.isArray(data.history) ? data.history : []);
        }
      } catch (e) {
        Alert.alert('Lỗi dữ liệu', 'Không thể đọc dữ liệu đã lưu trên máy.');
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORE_KEY, JSON.stringify({ groups, history }))
      .catch(() => Alert.alert('Không lưu được', 'Kiểm tra dung lượng lưu trữ của thiết bị.'));
  }, [groups, history, loaded]);

  const sortedGroups = useMemo(() => [...groups].sort((a,b) => a.name.localeCompare(b.name, 'vi')), [groups]);

  function parseNumbers(raw) {
    const tokens = raw.split(/[\s,;，、]+/).filter(Boolean);
    const nums = [];
    for (const token of tokens) {
      if (!/^\d{1,2}$/.test(token)) throw new Error(`Số không hợp lệ: ${token}`);
      const n = pad2(Number(token));
      if (Number(n) > 99) throw new Error(`Số ngoài phạm vi 00–99: ${token}`);
      if (!nums.includes(n)) nums.push(n);
    }
    if (!nums.length) throw new Error('Hãy nhập ít nhất một số từ 00 đến 99.');
    return nums.sort((a,b) => Number(a)-Number(b));
  }

  function openCreate() {
    setEditingId(null); setName(''); setNumbersText(''); setInitialValue('0'); setModalVisible(true);
  }

  function openEdit(group) {
    setEditingId(group.id); setName(group.name);
    setNumbersText(group.numbers.join(', ')); setInitialValue(String(group.count));
    setModalVisible(true);
  }

  function saveGroup() {
    try {
      const cleanName = name.trim();
      if (!cleanName) throw new Error('Hãy đặt tên cho điều kiện.');
      const nums = parseNumbers(numbersText);
      if (!/^\d+$/.test(initialValue.trim()) || Number(initialValue) < 0) throw new Error('Giá trị ban đầu phải là số nguyên không âm.');
      const count = Number(initialValue);
      if (editingId) {
        setGroups(prev => prev.map(g => g.id === editingId ? { ...g, name: cleanName, numbers: nums, count } : g));
      } else {
        setGroups(prev => [...prev, { id: `${Date.now()}-${Math.random()}`, name: cleanName, numbers: nums, count }]);
      }
      setModalVisible(false); Keyboard.dismiss();
    } catch (e) { Alert.alert('Chưa thể lưu', e.message); }
  }

  function deleteGroup(group) {
    Alert.alert('Xóa điều kiện?', `Bạn có chắc muốn xóa "${group.name}"?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => setGroups(prev => prev.filter(g => g.id !== group.id)) }
    ]);
  }

  function applyResult() {
    Keyboard.dismiss();
    if (!/^\d{1,2}$/.test(result.trim()) || Number(result) > 99) {
      Alert.alert('Số chưa hợp lệ', 'Nhập 2 số cuối giải đặc biệt từ 00 đến 99. Ví dụ: 07, 31, 98.');
      return;
    }
    if (!groups.length) {
      Alert.alert('Chưa có điều kiện', 'Hãy tạo ít nhất một điều kiện trước khi cập nhật.');
      return;
    }
    const value = pad2(Number(result));
    const before = groups.map(g => ({ ...g }));
    const after = groups.map(g => ({
      ...g,
      count: g.numbers.includes(value) ? 0 : g.count + 1
    }));
    const matched = after.filter(g => g.numbers.includes(value)).map(g => g.name);
    const entry = {
      id: `${Date.now()}`,
      result: value,
      date: today(),
      matched,
      before,
      after
    };
    setGroups(after);
    setHistory(prev => [entry, ...prev]);
    setResult('');
    Alert.alert('Đã cập nhật', matched.length
      ? `Số ${value} khớp: ${matched.join(', ')}. Các điều kiện khớp đã về 0; các điều kiện còn lại +1.`
      : `Số ${value} không khớp điều kiện nào. Tất cả điều kiện đã +1.`);
  }

  function undoLatest() {
    if (!history.length) return;
    Alert.alert('Hoàn tác lần nhập gần nhất?', `Khôi phục dữ liệu trước kết quả ${history[0].result}.`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Hoàn tác', onPress: () => {
        setGroups(history[0].before);
        setHistory(prev => prev.slice(1));
      }}
    ]);
  }

  function clearHistory() {
    Alert.alert('Xóa toàn bộ lịch sử?', 'Thao tác này không thay đổi số đếm hiện tại.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa lịch sử', style: 'destructive', onPress: () => setHistory([]) }
    ]);
  }

  const renderGroup = ({ item }) => (
    <View style={styles.groupCard}>
      <View style={styles.groupTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName}>{item.name}</Text>
          <Text style={styles.muted}>{item.numbers.length} số trong nhóm</Text>
        </View>
        <View style={styles.countWrap}>
          <Text style={styles.count}>{item.count}</Text>
          <Text style={styles.countLabel}>lần chưa trùng</Text>
        </View>
      </View>
      <View style={styles.numberWrap}>
        {item.numbers.map(n => <View key={n} style={styles.numberChip}><Text style={styles.numberText}>{n}</Text></View>)}
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={() => openEdit(item)} style={styles.smallButton}><Text style={styles.smallButtonText}>Sửa</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => deleteGroup(item)} style={[styles.smallButton, styles.deleteButton]}><Text style={[styles.smallButtonText, {color:'#FF7777'}]}>Xóa</Text></TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>XSMB <Text style={styles.brandAccent}>STATISTICS</Text></Text>
          <Text style={styles.subtitle}>THEO DÕI 2 SỐ CUỐI GIẢI ĐẶC BIỆT</Text>
        </View>
        <View style={styles.localTag}><Text style={styles.localTagText}>LƯU TRÊN MÁY</Text></View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.entryCard}>
          <Text style={styles.sectionTitle}>NHẬP KẾT QUẢ MỚI</Text>
          <Text style={styles.hint}>Nhập 2 số cuối giải đặc biệt (00–99)</Text>
          <View style={styles.entryRow}>
            <TextInput
              value={result}
              onChangeText={v => setResult(v.replace(/[^0-9]/g, '').slice(0,2))}
              placeholder="00"
              placeholderTextColor="#596579"
              keyboardType="number-pad"
              maxLength={2}
              style={styles.resultInput}
            />
            <TouchableOpacity style={styles.updateButton} onPress={applyResult}>
              <Text style={styles.updateButtonText}>CẬP NHẬT</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.rule}>Trùng số trong nhóm → về 0  •  Không trùng → +1</Text>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>CÁC ĐIỀU KIỆN</Text>
            <Text style={styles.muted}>{groups.length} nhóm điều kiện</Text>
          </View>
          <TouchableOpacity style={styles.addButton} onPress={openCreate}><Text style={styles.addButtonText}>＋ THÊM NHÓM</Text></TouchableOpacity>
        </View>

        {groups.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>＋</Text>
            <Text style={styles.emptyTitle}>Chưa có điều kiện nào</Text>
            <Text style={styles.muted}>Tạo nhóm đầu tiên, đặt tên, thêm các số từ 00 đến 99 và nhập giá trị ban đầu.</Text>
            <TouchableOpacity style={styles.updateButton} onPress={openCreate}><Text style={styles.updateButtonText}>TẠO ĐIỀU KIỆN ĐẦU TIÊN</Text></TouchableOpacity>
          </View>
        ) : (
          <FlatList data={sortedGroups} renderItem={renderGroup} keyExtractor={item => item.id} scrollEnabled={false} />
        )}

        <View style={styles.historyHeader}>
          <View>
            <Text style={styles.sectionTitle}>LỊCH SỬ NHẬP</Text>
            <Text style={styles.muted}>{history.length} lần cập nhật</Text>
          </View>
          <View style={{flexDirection:'row', gap:8}}>
            <TouchableOpacity disabled={!history.length} onPress={undoLatest} style={[styles.smallButton, !history.length && {opacity:.35}]}><Text style={styles.smallButtonText}>↶ Hoàn tác</Text></TouchableOpacity>
            <TouchableOpacity disabled={!history.length} onPress={clearHistory} style={[styles.smallButton, !history.length && {opacity:.35}]}><Text style={[styles.smallButtonText,{color:'#FF7777'}]}>Xóa</Text></TouchableOpacity>
          </View>
        </View>
        {history.length === 0 ? <Text style={styles.noHistory}>Chưa có lịch sử. Các lần nhập sau sẽ xuất hiện ở đây.</Text> :
          history.slice(0,50).map(h => (
            <View key={h.id} style={styles.historyItem}>
              <View style={styles.historyNumber}><Text style={styles.historyNumberText}>{h.result}</Text></View>
              <View style={{flex:1}}>
                <Text style={styles.historyDate}>{h.date}</Text>
                <Text style={styles.historyMatched}>{h.matched.length ? `Khớp: ${h.matched.join(', ')}` : 'Không có nhóm nào khớp'}</Text>
              </View>
              <Text style={styles.historyCount}>{h.matched.length} nhóm</Text>
            </View>
          ))
        }
        <Text style={styles.footer}>Dữ liệu được lưu cục bộ trên thiết bị của bạn.</Text>
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modal}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>{editingId ? 'SỬA ĐIỀU KIỆN' : 'TẠO ĐIỀU KIỆN MỚI'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}><Text style={styles.close}>✕</Text></TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>TÊN ĐIỀU KIỆN</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Ví dụ: BỘ 05, HỆ 13..." placeholderTextColor="#657187" style={styles.fieldInput} />
            <Text style={styles.fieldLabel}>CÁC SỐ TRONG ĐIỀU KIỆN</Text>
            <TextInput
              value={numbersText} onChangeText={setNumbersText}
              placeholder="Ví dụ: 00, 05, 50, 55"
              placeholderTextColor="#657187" style={[styles.fieldInput, styles.multiInput]}
              multiline
            />
            <Text style={styles.fieldHelp}>Ngăn cách bằng dấu phẩy hoặc dấu cách. Có thể nhập số 0–99; số 7 sẽ tự hiển thị thành 07.</Text>
            <Text style={styles.fieldLabel}>GIÁ TRỊ BAN ĐẦU</Text>
            <TextInput value={initialValue} onChangeText={v => setInitialValue(v.replace(/[^0-9]/g,''))} keyboardType="number-pad" placeholder="0" placeholderTextColor="#657187" style={styles.fieldInput} />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setModalVisible(false)}><Text style={styles.cancelText}>HỦY</Text></TouchableOpacity>
              <TouchableOpacity style={styles.updateButton} onPress={saveGroup}><Text style={styles.updateButtonText}>LƯU ĐIỀU KIỆN</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#0B1020'},
  header:{paddingHorizontal:20,paddingTop:Platform.OS==='android'?18:10,paddingBottom:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#202A3C'},
  brand:{color:'#F4F7FC',fontSize:21,fontWeight:'900',letterSpacing:1},
  brandAccent:{color:'#42D6A4'},
  subtitle:{color:'#7E8BA2',fontSize:9,fontWeight:'700',letterSpacing:1.1,marginTop:5},
  localTag:{backgroundColor:'#15382F',paddingHorizontal:9,paddingVertical:6,borderRadius:7},
  localTagText:{color:'#54DDB0',fontSize:9,fontWeight:'800'},
  content:{padding:16,paddingBottom:36},
  entryCard:{backgroundColor:'#151E30',borderColor:'#26354D',borderWidth:1,borderRadius:16,padding:16,marginBottom:24},
  sectionTitle:{color:'#EAF0F8',fontSize:14,fontWeight:'900',letterSpacing:.7},
  hint:{color:'#91A0B7',fontSize:12,marginTop:7},
  entryRow:{flexDirection:'row',gap:10,marginTop:13},
  resultInput:{backgroundColor:'#0C1424',borderWidth:1,borderColor:'#35435B',borderRadius:11,color:'#FFFFFF',fontSize:26,fontWeight:'800',textAlign:'center',width:100,height:55},
  updateButton:{backgroundColor:'#21B987',borderRadius:11,alignItems:'center',justifyContent:'center',paddingHorizontal:20,minHeight:48,flex:1},
  updateButtonText:{color:'#061B16',fontWeight:'900',fontSize:12,letterSpacing:.5},
  rule:{color:'#6F819B',fontSize:10,marginTop:12},
  sectionHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:12},
  muted:{color:'#8190A7',fontSize:11,marginTop:4},
  addButton:{borderWidth:1,borderColor:'#2E9E7B',paddingHorizontal:12,paddingVertical:10,borderRadius:9},
  addButtonText:{color:'#58DDB2',fontSize:10,fontWeight:'900'},
  groupCard:{backgroundColor:'#141D2E',borderWidth:1,borderColor:'#26354B',borderRadius:14,padding:14,marginBottom:10},
  groupTop:{flexDirection:'row',alignItems:'center'},
  groupName:{color:'#F2F5FA',fontSize:15,fontWeight:'800'},
  countWrap:{alignItems:'flex-end'},
  count:{color:'#5AE0B2',fontSize:25,fontWeight:'900'},
  countLabel:{color:'#8290A7',fontSize:9},
  numberWrap:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:13},
  numberChip:{backgroundColor:'#202E44',borderRadius:7,paddingHorizontal:10,paddingVertical:6,borderWidth:1,borderColor:'#31435D'},
  numberText:{color:'#C8D8EC',fontWeight:'700',fontSize:12},
  actions:{flexDirection:'row',justifyContent:'flex-end',gap:8,marginTop:13},
  smallButton:{borderWidth:1,borderColor:'#394860',paddingHorizontal:12,paddingVertical:7,borderRadius:8},
  smallButtonText:{color:'#B9C6D8',fontSize:11,fontWeight:'700'},
  deleteButton:{borderColor:'#633C49'},
  empty:{alignItems:'center',backgroundColor:'#131C2C',borderRadius:14,padding:22,borderWidth:1,borderColor:'#27364D',gap:10,marginBottom:20},
  emptyIcon:{color:'#50D7AA',fontSize:32,fontWeight:'300'},
  emptyTitle:{color:'#EAF0F8',fontWeight:'800',fontSize:15},
  historyHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:18,marginBottom:12},
  noHistory:{color:'#77869D',fontSize:12,padding:14,backgroundColor:'#131C2C',borderRadius:10},
  historyItem:{flexDirection:'row',alignItems:'center',gap:11,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#202B3E'},
  historyNumber:{width:42,height:42,borderRadius:10,backgroundColor:'#203B37',alignItems:'center',justifyContent:'center'},
  historyNumberText:{color:'#65E4B9',fontWeight:'900',fontSize:17},
  historyDate:{color:'#D9E1ED',fontSize:12,fontWeight:'700'},
  historyMatched:{color:'#8190A7',fontSize:10,marginTop:4},
  historyCount:{color:'#9BAAC0',fontSize:10},
  footer:{color:'#59677D',fontSize:10,textAlign:'center',marginTop:24},
  modalBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,.72)',justifyContent:'flex-end'},
  modal:{backgroundColor:'#141E30',borderTopLeftRadius:22,borderTopRightRadius:22,padding:20,paddingBottom:32,borderWidth:1,borderColor:'#2A3951'},
  modalTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:20},
  modalTitle:{color:'#F1F5FA',fontSize:15,fontWeight:'900'},
  close:{color:'#9AA8BC',fontSize:22,paddingHorizontal:5},
  fieldLabel:{color:'#9AAAC0',fontSize:10,fontWeight:'900',letterSpacing:.8,marginBottom:8,marginTop:12},
  fieldInput:{backgroundColor:'#0C1424',borderWidth:1,borderColor:'#34435A',borderRadius:10,padding:13,color:'#F4F7FC',fontSize:14},
  multiInput:{height:90,textAlignVertical:'top'},
  fieldHelp:{color:'#71819A',fontSize:10,marginTop:7,lineHeight:15},
  modalButtons:{flexDirection:'row',gap:10,marginTop:22},
  cancelButton:{borderWidth:1,borderColor:'#3A4960',borderRadius:10,paddingHorizontal:22,alignItems:'center',justifyContent:'center'},
  cancelText:{color:'#B6C2D3',fontWeight:'800',fontSize:12}
});
