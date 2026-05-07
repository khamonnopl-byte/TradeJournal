# TradeJournal Enhancement Plan

แผนการปรับปรุง TradeJournal Dashboard ตามที่ได้รับมอบหมายครับ โดยมีการปรับปรุงใน 4 ส่วนหลัก ได้แก่ หน้า Dashboard, หน้าเพิ่มข้อมูล, หน้าประวัติ, และหน้ารวมกราฟวิเคราะห์/จิตวิทยา

## ⚠️ User Review Required

มีบางจุดที่ต้องการให้ผู้ใช้งานยืนยันเพื่อความถูกต้องของการทำงานครับ:
1. **การคำนวณ P&L อัตโนมัติ:** แจ้งว่าให้คำนวณจาก Lotsize = 0.01 เสมอ ดังนั้น PNL = จำนวน Point * 0.01 ใช่หรือไม่ครับ (ตัวอย่างเช่น TP 500 จุด จะได้ P&L = +$5.00 หรือถ้า SL 200 จุด จะได้ P&L = -$2.00)
2. **ช่อง TP Price:** แจ้งว่า "เปลี่ยนช่อง Lotsize เป็น TP Price" หมายความว่าลบช่อง Lot Size ทิ้ง และเพิ่ม/เปลี่ยนช่อง Exit Price ให้ชื่อว่า "TP Price" อย่างเดียวเลยใช่ไหมครับ

---

## Proposed Changes

### 1. Dashboard Page (`index.html`, `style.css`, `app.js`, `charts.js`)
- ปรับขนาดของ Equity Curve ให้เล็กลง และจัด Grid Layout ของหน้า Dashboard ให้หน้าต่างต่าง ๆ มีขนาดสมดุลกัน ดู Smooth และไม่ต้อง Zoom in/out 
- ลบหรือซ่อน Lot size ออกจากตารางเทรดล่าสุด
- เพิ่มกราฟแท่ง (Bar Chart) แสดง **Winrate ของแต่ละ Strategy** เข้ามาในหน้า Dashboard

### 2. Add Trade Page (`index.html`, `app.js`)
- **วันเวลา (Date/Time):** บังคับใช้รูปแบบ 24 ชั่วโมง (HH:mm)
- **วันเวลา Default:** หากกดเพิ่มเทรดใหม่ ระบบจะเช็คข้อมูลเทรดล่าสุดที่มีในระบบ แล้วใช้วันที่นั้นเป็นค่าเริ่มต้นแทนเวลาปัจจุบัน
- **ช่องข้อมูลราคา:** เปลี่ยนช่อง "Lotsize" ให้กลายเป็น "TP Price" (ใช้คู่กับ Entry และ SL Price) และทำการซ่อนช่อง Lot size เดิมไป
- **คำนวณ P&L อัตโนมัติ:** เมื่อกดเลือกผลเทรด (WIN / LOSS) ระบบจะคำนวณ P&L อัตโนมัติทันที
  - ถ้า `WIN` -> นำ TP Point * 0.01 ไปใส่ในช่อง P&L (บวก)
  - ถ้า `LOSS` -> นำ SL Point * 0.01 ไปใส่ในช่อง P&L (ติดลบ)
- **ช่อง Strategy:** เปลี่ยนจากช่องพิมพ์ เป็น Checkbox หรือปุ่มเลือกแบบ Tag ซึ่งมีตัวเลือกตั้งต้นคือ `RSI, SMC, DZ&SZ, PA, FIBO, BOS, FVG` สามารถติ๊กเลือกได้มากกว่า 1 อัน และจะเพิ่มช่องให้พิมพ์เพิ่มได้ด้วย
- **ช่อง Timeframe (TF):** เปลี่ยนจากช่องพิมพ์เอง เป็น Dropdown เลือก (เช่น M1, M5, M15, H1, H4, D1) 

### 3. History Page (`index.html`, `app.js`)
- เพิ่ม Checkbox แต่ละแถว พร้อมกับ Master Checkbox (Select All)
- เพิ่มปุ่ม Action ด้านบน: `Delete Selected`, `Copy Selected`
- ปรับปรุงตารางประวัติให้แสดงผล `Win/Loss` ให้ชัดเจนมากขึ้น

### 4. Charts & Psychology Page (`index.html`, `charts.js`, `app.js`)
- **ยุบรวมหน้า:** ย้ายกราฟและข้อมูลจิตวิทยามาไว้ในหน้า "กราฟวิเคราะห์" ทั้งหมด และลบเมนู "จิตวิทยาเทรด" ด้านข้างออก
- **ตัดข้อมูล Symbol:** ลบกราฟ Profit by Symbol ออก
- **ข้อมูลที่แสดง:** คงกราฟ Equity Curve (ปรับให้เล็กลง), กราฟการกระจายตัว RRR, กราฟจิตวิทยา (เพิ่มแสดงจำนวนครั้งที่ ชนะ/แพ้ ในแต่ละอารมณ์ให้ชัดเจน)

---

## Verification Plan

### Automated/Manual Verification
- เปิดใช้งาน Dashboard ใน Browser
- ทดสอบ "เพิ่มเทรด" โดยสังเกตว่าเวลา Default ตรงกับรายการล่าสุดหรือไม่
- ลองกรอก Entry = 2000, TP Price = 2010, SL Price = 1995 -> สังเกต Point ว่าขึ้นเท่าไหร่
- กดปุ่ม WIN / LOSS -> ตรวจสอบว่า P&L ถูก Auto-fill ด้วย Lot 0.01 หรือไม่
- เลือก Strategy หลายๆ แบบ
- เข้าหน้า History ทดลอง Select All -> Delete / Copy
- ดูหน้า Chart ว่ายุบรวมกับ Psychology แล้ว และกราฟ Winrate ของ Strategy ปรากฏขึ้นในหน้า Dashboard อย่างถูกต้อง
