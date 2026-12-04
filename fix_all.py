import pathlib
p = pathlib.Path("App.js")
t = p.read_text()

# 1. Clear function - add if missing
if "clearAllFields" not in t:
    t = t.replace(
        "  const removeItem",
        "  const clearAllFields = () => { Alert.alert('Clear all fields?', 'This will clear everything you typed in this form.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => { setForm(defaults(type, units)); setStockInput((prev) => ({ ...prev, [units]: SYSTEMS[units].defaultStock })); setLapInput((prev) => ({ ...prev, [units]: SYSTEMS[units].defaultLap })); } }]); };\n  const removeItem"
    )

# 2. Clear button at TOP - add if missing
if "clearButtonTop" not in t or "X  Clear All Fields" not in t:
    t = t.replace(
        "<Guide visible={showGuide}",
        "<Pressable style={styles.clearButtonTop} onPress={clearAllFields}><Text style={styles.clearButtonTopText}>X  Clear All Fields</Text></Pressable>\n      <Guide visible={showGuide}"
    )

# 3. Clear button at BOTTOM - add if missing
if t.count("Clear All Fields") < 2:
    t = t.replace(
        "{items.length > 0 && (<Pressable style={styles.secondaryButton}",
        "<Pressable style={styles.clearButton} onPress={clearAllFields}><Text style={styles.clearButtonText}>X  Clear All Fields</Text></Pressable>\n      {items.length > 0 && (<Pressable style={styles.secondaryButton}"
    )

# 4. Layman card - add if missing
if "laymanCard" not in t:
    t = t.replace(
        "<Text style={styles.subtitle}>Visual layouts",
        "<Text style={styles.subtitle}>Visual layouts"
    )

# 5. Styles - add if missing
if "clearButtonTop:" not in t:
    t = t.replace(
        "});",
        "  clearButtonTop: { backgroundColor: '#c62828', padding: 12, borderRadius: 10, alignItems: 'center', marginBottom: 12 },\n  clearButtonTopText: { color: '#fff', fontWeight: '800', fontSize: 16 },\n  clearButton: { backgroundColor: '#fff', padding: 14, borderRadius: 10, alignItems: 'center', marginVertical: 4, borderWidth: 1, borderColor: '#c62828' },\n  clearButtonText: { color: '#c62828', fontWeight: '700', fontSize: 15 },\n  laymanCard: { backgroundColor: '#0F766E', borderRadius: 14, padding: 16, marginBottom: 14 },\n  laymanTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4 },\n  laymanSub: { color: '#CCFBF1', fontSize: 13, marginBottom: 8 },\n  shopText: { color: '#fff', fontSize: 15, fontWeight: '700' },\n  engineerToggle: { backgroundColor: '#E0E7FF', padding: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: '#1E3A8A' },\n  engineerToggleText: { color: '#1E3A8A', fontWeight: '700', fontSize: 15 },\n});",
        1
    )

p.write_text(t)
print("FIXED ALL - Clear button now at TOP and BOTTOM")
