#!/usr/bin/env python3
"""
Extract compact global commercial airport, airline & aircraft datasets for Global Travel Pro.

Sources:
  - OurAirports (Public Domain / CC0):
      https://davidmegginson.github.io/ourairports-data/airports.csv
      https://davidmegginson.github.io/ourairports-data/runways.csv
  - OpenFlights (ODbL):
      https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat
      https://raw.githubusercontent.com/jpatokal/openflights/master/data/planes.dat

Outputs:
  - src/data/global/global-airports.json
  - src/data/global/global-aircraft-airlines.json
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import os
import re
import urllib.request

OURAIRPORTS_AIRPORTS_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv"
OURAIRPORTS_RUNWAYS_URL = "https://davidmegginson.github.io/ourairports-data/runways.csv"
OPENFLIGHTS_AIRLINES_URL = "https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat"
OPENFLIGHTS_PLANES_URL = "https://raw.githubusercontent.com/jpatokal/openflights/master/data/planes.dat"

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, "src", "data", "global")

# Curated multi-language aliases (Traditional/Simplified Chinese, Japanese, Korean, common names)
HUB_ALIASES: dict[str, str] = {
    # Greater China & East Asia
    "HKG": "香港 赤鱲角 Hong Kong Chek Lap Kok",
    "MFM": "澳門 澳门 Macau",
    "TPE": "台北 桃園 桃园 Taoyuan Taipei",
    "TSA": "台北 松山 Songshan Taipei",
    "KHH": "高雄 小港 Kaohsiung",
    "RMQ": "台中 清泉崗 Taichung",
    "NRT": "東京 成田 东京 Narita Tokyo 成田国際",
    "HND": "東京 羽田 东京 Haneda Tokyo 羽田空港",
    "KIX": "大阪 關西 关西 Kansai Osaka 関西国際",
    "ITM": "大阪 伊丹 Itami Osaka",
    "UKB": "神戶 神户 Kobe",
    "NGO": "名古屋 中部 Chubu Centrair Nagoya",
    "CTS": "札幌 新千歲 新千岁 北海道 New Chitose Sapporo",
    "HKD": "函館 函馆 Hakodate 北海道",
    "AKJ": "旭川 Asahikawa 北海道",
    "FUK": "福岡 福冈 九州 Fukuoka",
    "OKA": "沖繩 冲绳 那霸 那覇 Okinawa Naha",
    "SDJ": "仙台 Sendai 東北",
    "HIJ": "廣島 广岛 Hiroshima",
    "KOJ": "鹿兒島 鹿儿岛 Kagoshima",
    "KMJ": "熊本 Kumamoto",
    "TAK": "高松 Takamatsu 四國",
    "KMQ": "小松 金澤 Kanazawa Komatsu",
    "ICN": "首爾 仁川 首尔 Incheon Seoul 인천",
    "GMP": "首爾 金浦 首尔 Gimpo Seoul 김포",
    "PUS": "釜山 金海 Busan Gimhae 부산",
    "CJU": "濟州 济州 Jeju 제주",
    "PEK": "北京 首都 Capital Beijing",
    "PKX": "北京 大興 大兴 Daxing Beijing",
    "PVG": "上海 浦東 浦东 Pudong Shanghai",
    "SHA": "上海 虹橋 虹桥 Hongqiao Shanghai",
    "CAN": "廣州 白雲 广州 白云 Baiyun Guangzhou",
    "SZX": "深圳 寶安 宝安 Baoan Shenzhen",
    "CKG": "重慶 江北 重庆 Jiangbei Chongqing",
    "TFU": "成都 天府 Tianfu Chengdu",
    "CTU": "成都 雙流 双流 Shuangliu Chengdu",
    "HGH": "杭州 蕭山 萧山 Xiaoshan Hangzhou",
    "XIY": "西安 咸陽 咸阳 Xianyang Xian",
    "KMG": "昆明 長水 长水 Changshui Kunming",
    "CSX": "長沙 黃花 长沙 黄花 Changsha",
    "XMN": "廈門 高崎 厦门 Xiamen",
    # Southeast Asia
    "SIN": "新加坡 樟宜 Changi Singapore",
    "BKK": "曼谷 素萬那普 素万那普 Suvarnabhumi Bangkok",
    "DMK": "曼谷 廊曼 Don Mueang Bangkok",
    "HKT": "布吉 普吉 Phuket",
    "CNX": "清邁 清迈 Chiang Mai",
    "KUL": "吉隆坡 Kuala Lumpur KLIA",
    "PEN": "檳城 槟城 Penang",
    "BKI": "亞庇 沙巴 亚庇 Kota Kinabalu",
    "SGN": "胡志明市 新山一 Ho Chi Minh Saigon",
    "HAN": "河內 內排 河内 Noi Bai Hanoi",
    "DAD": "峴港 岘港 Da Nang",
    "PQC": "富國島 富国岛 Phu Quoc",
    "CGK": "雅加達 雅加达 Soekarno-Hatta Jakarta",
    "DPS": "峇里島 巴厘岛 登巴薩 Denpasar Bali",
    "MNL": "馬尼拉 马尼拉 Ninoy Aquino Manila",
    "CEB": "宿霧 宿务 Cebu",
    # Europe
    "LHR": "倫敦 希斯洛 希思罗 伦敦 Heathrow London",
    "LGW": "倫敦 蓋特威克 伦敦 Gatwick London",
    "STN": "倫敦 斯坦斯特德 伦敦 Stansted London",
    "MAN": "曼徹斯特 曼彻斯特 Manchester",
    "EDI": "愛丁堡 爱丁堡 Edinburgh",
    "CDG": "巴黎 戴高樂 戴高乐 Charles de Gaulle Paris",
    "ORY": "巴黎 奧利 奥利 Orly Paris",
    "NCE": "尼斯 Nice",
    "FRA": "法蘭克福 法兰克福 Frankfurt",
    "MUC": "慕尼黑 Munich",
    "BER": "柏林 Berlin",
    "AMS": "阿姆斯特丹 史基浦 Schiphol Amsterdam",
    "ZRH": "蘇黎世 苏黎世 Zurich",
    "GVA": "日內瓦 日内瓦 Geneva",
    "FCO": "羅馬 達文西 菲烏米奇諾 罗马 Fiumicino Rome",
    "MXP": "米蘭 馬爾彭薩 米兰 Malpensa Milan",
    "VCE": "威尼斯 馬可波羅 Venice",
    "BCN": "巴塞隆拿 巴塞罗那 El Prat Barcelona",
    "MAD": "馬德里 巴拉哈斯 马德里 Barajas Madrid",
    "VIE": "維也納 维也纳 Vienna",
    "ATH": "雅典 Athens",
    "JTR": "聖托里尼 圣托里尼 Santorini",
    "KEF": "雷克雅維克 凱夫拉維克 冰島 冰岛 Keflavik Reykjavik Iceland",
    "LIS": "里斯本 Lisbon",
    "PRG": "布拉格 Prague",
    "HEL": "赫爾辛基 赫尔辛基 Helsinki",
    "CPH": "哥本哈根 Copenhagen",
    "ARN": "斯德哥爾摩 斯德哥尔摩 Stockholm",
    "OSL": "奧斯陸 奥斯陆 Oslo",
    "DUB": "都柏林 Dublin",
    # Americas, Oceania & Middle East
    "JFK": "紐約 甘迺迪 纽约 肯尼迪 Kennedy New York",
    "EWR": "紐約 紐瓦克 纽瓦克 Newark New York",
    "LGA": "紐約 拉瓜迪亞 LaGuardia New York",
    "LAX": "洛杉磯 洛杉矶 Los Angeles",
    "SFO": "三藩市 舊金山 旧金山 San Francisco",
    "SEA": "西雅圖 西雅图 Seattle",
    "ORD": "芝加哥 奧黑爾 O'Hare Chicago",
    "ATL": "亞特蘭大 亚特兰大 Atlanta",
    "DFW": "達拉斯 达拉斯 Dallas",
    "LAS": "拉斯維加斯 拉斯维加斯 Las Vegas",
    "BOS": "波士頓 波士顿 Boston",
    "HNL": "檀香山 夏威夷 Honolulu Hawaii",
    "YVR": "溫哥華 温哥华 Vancouver",
    "YYZ": "多倫多 皮爾遜 多伦多 Pearson Toronto",
    "YUL": "蒙特利爾 蒙特利尔 Montreal",
    "YYC": "卡加利 卡尔加里 班夫 Calgary Banff",
    "SYD": "悉尼 雪梨 Sydney",
    "MEL": "墨爾本 墨尔本 Melbourne",
    "BNE": "布里斯本 布里斯班 Brisbane",
    "PER": "珀斯 伯斯 Perth",
    "CNS": "凱恩斯 凯恩斯 Cairns",
    "AKL": "奧克蘭 奥克兰 Auckland",
    "ZQN": "皇后鎮 皇后镇 Queenstown",
    "CHC": "基督城 Christchurch",
    "DXB": "杜拜 迪拜 Dubai",
    "AUH": "阿布扎比 阿布達比 Abu Dhabi",
    "DOH": "多哈 哈馬德 Doha Hamad",
    "IST": "伊斯坦堡 伊斯坦布尔 Istanbul",
    "SAW": "伊斯坦堡 薩比哈 Sabiha Gokcen Istanbul",
}

# Curated top global airlines with Traditional Chinese labels & verified official flight status pages
TOP_AIRLINES: dict[str, dict[str, str]] = {
    "CX": {"icao": "CPA", "name": "Cathay Pacific", "zh": "國泰航空", "statusUrl": "https://www.cathaypacific.com/cx/en_HK/prepare-trip/flight-status.html"},
    "HX": {"icao": "CRK", "name": "Hong Kong Airlines", "zh": "香港航空", "statusUrl": "https://www.hongkongairlines.com/en_HK/flight/status"},
    "UO": {"icao": "HKE", "name": "HK Express", "zh": "香港快運", "statusUrl": "https://www.hkexpress.com/en-hk/plan/flight-status/"},
    "HB": {"icao": "HGB", "name": "Greater Bay Airlines", "zh": "大灣區航空", "statusUrl": "https://www.greaterbay-airlines.com/hk/en_hk/manage/flight-status.html"},
    "NH": {"icao": "ANA", "name": "All Nippon Airways", "zh": "全日空 ANA", "statusUrl": "https://www.ana.co.jp/en/jp/fsi/"},
    "JL": {"icao": "JAL", "name": "Japan Airlines", "zh": "日本航空 JAL", "statusUrl": "https://www.jal.co.jp/jp/en/flight_status/"},
    "MM": {"icao": "APJ", "name": "Peach Aviation", "zh": "樂桃航空", "statusUrl": "https://www.flypeach.com/en/lm/ai/flightstatus"},
    "ZG": {"icao": "TZP", "name": "ZIPAIR Tokyo", "zh": "ZIPAIR", "statusUrl": "https://www.zipair.net/en/flight-status"},
    "CI": {"icao": "CAL", "name": "China Airlines", "zh": "中華航空", "statusUrl": "https://www.china-airlines.com/tw/en/fly/flight-status/index"},
    "BR": {"icao": "EVA", "name": "EVA Air", "zh": "長榮航空", "statusUrl": "https://www.evaair.com/en-global/managing-your-trip/flight-status/"},
    "JX": {"icao": "SJX", "name": "STARLUX Airlines", "zh": "星宇航空", "statusUrl": "https://www.starlux-airlines.com/en-US/flight-status"},
    "SQ": {"icao": "SIA", "name": "Singapore Airlines", "zh": "新加坡航空", "statusUrl": "https://www.singaporeair.com/en_UK/plan-and-book/flightstatus-home/"},
    "TR": {"icao": "TGW", "name": "Scoot", "zh": "酷航", "statusUrl": "https://www.flyscoot.com/en/plan/flight-status"},
    "TG": {"icao": "THA", "name": "Thai Airways", "zh": "泰國國際航空", "statusUrl": "https://www.thaiairways.com/en/plan/flight_status/index.page"},
    "KE": {"icao": "KAL", "name": "Korean Air", "zh": "大韓航空", "statusUrl": "https://www.koreanair.com/flight-status"},
    "OZ": {"icao": "AAR", "name": "Asiana Airlines", "zh": "韓亞航空", "statusUrl": "https://flyasiana.com/"},
    "BA": {"icao": "BAW", "name": "British Airways", "zh": "英國航空", "statusUrl": "https://www.britishairways.com/travel/flightstatus/public/en_gb"},
    "VS": {"icao": "VIR", "name": "Virgin Atlantic", "zh": "維珍航空", "statusUrl": "https://www.virginatlantic.com/flight-status"},
    "AF": {"icao": "AFR", "name": "Air France", "zh": "法國航空", "statusUrl": "https://wwws.airfrance.hk/flight-status"},
    "KL": {"icao": "KLM", "name": "KLM Royal Dutch Airlines", "zh": "荷蘭皇家航空", "statusUrl": "https://www.klm.com/flight-status"},
    "LH": {"icao": "DLH", "name": "Lufthansa", "zh": "漢莎航空", "statusUrl": "https://www.lufthansa.com/xx/en/flight-status"},
    "LX": {"icao": "SWR", "name": "SWISS", "zh": "瑞士國際航空", "statusUrl": "https://www.swiss.com/xx/en/fly/flight-information/flight-status"},
    "OS": {"icao": "AUA", "name": "Austrian Airlines", "zh": "奧地利航空", "statusUrl": "https://www.austrian.com/xx/en/flight-status"},
    "AY": {"icao": "FIN", "name": "Finnair", "zh": "芬蘭航空", "statusUrl": "https://www.finnair.com/int/gb/flight-information/flight-status"},
    "EK": {"icao": "UAE", "name": "Emirates", "zh": "阿聯酋航空", "statusUrl": "https://www.emirates.com/english/manage-booking/flight-status/"},
    "QR": {"icao": "QTR", "name": "Qatar Airways", "zh": "卡塔爾航空", "statusUrl": "https://fs.qatarairways.com/fltstatus/"},
    "EY": {"icao": "ETD", "name": "Etihad Airways", "zh": "阿提哈德航空", "statusUrl": "https://www.etihad.com/en/manage/flight-status"},
    "TK": {"icao": "THY", "name": "Turkish Airlines", "zh": "土耳其航空", "statusUrl": "https://www.turkishairlines.com/en-int/flights/flight-status/"},
    "QF": {"icao": "QFA", "name": "Qantas", "zh": "澳洲航空", "statusUrl": "https://www.qantas.com/au/en/travel-info/flight-status.html"},
    "NZ": {"icao": "ANZ", "name": "Air New Zealand", "zh": "紐西蘭航空", "statusUrl": "https://www.airnewzealand.co.nz/arrivals-and-departures"},
    "UA": {"icao": "UAL", "name": "United Airlines", "zh": "聯合航空", "statusUrl": "https://www.united.com/en/us/flightstatus"},
    "AA": {"icao": "AAL", "name": "American Airlines", "zh": "美國航空", "statusUrl": "https://www.aa.com/travelInformation/flights/status"},
    "DL": {"icao": "DAL", "name": "Delta Air Lines", "zh": "達美航空", "statusUrl": "https://www.delta.com/flightstatus/search"},
    "AC": {"icao": "ACA", "name": "Air Canada", "zh": "加拿大航空", "statusUrl": "https://www.aircanada.com/ca/en/aco/home/fly/flight-information/flight-status-results.html"},
    "CA": {"icao": "CCA", "name": "Air China", "zh": "中國國際航空", "statusUrl": "https://www.airchina.com.cn/"},
    "MU": {"icao": "CES", "name": "China Eastern Airlines", "zh": "中國東方航空", "statusUrl": "https://www.ceair.com/"},
    "CZ": {"icao": "CSN", "name": "China Southern Airlines", "zh": "中國南方航空", "statusUrl": "https://www.csair.com/"},
    "ZH": {"icao": "CSZ", "name": "Shenzhen Airlines", "zh": "深圳航空", "statusUrl": "https://www.shenzhenair.com/"},
    "HU": {"icao": "CHH", "name": "Hainan Airlines", "zh": "海南航空", "statusUrl": "https://www.hainanairlines.com/"},
    "MH": {"icao": "MAS", "name": "Malaysia Airlines", "zh": "馬來西亞航空", "statusUrl": "https://www.malaysiaairlines.com/my/en/plan/flight-status.html"},
    "AK": {"icao": "AXM", "name": "AirAsia", "zh": "亞洲航空 AirAsia", "statusUrl": "https://www.airasia.com/flightstatus/en/gb"},
    "VN": {"icao": "HVN", "name": "Vietnam Airlines", "zh": "越南航空", "statusUrl": "https://www.vietnamairlines.com/vn/en/travel-information/flight-status"},
    "PR": {"icao": "PAL", "name": "Philippine Airlines", "zh": "菲律賓航空", "statusUrl": "https://www.philippineairlines.com/en/flight-status"},
    "GA": {"icao": "GIA", "name": "Garuda Indonesia", "zh": "印尼鷹航", "statusUrl": "https://www.garuda-indonesia.com/"},
    "FI": {"icao": "ICE", "name": "Icelandair", "zh": "冰島航空", "statusUrl": "https://www.icelandair.com/flights/flight-status/"},
    "IB": {"icao": "IBE", "name": "Iberia", "zh": "伊比利亞航空", "statusUrl": "https://www.iberia.com/us/arrivals-and-departures/"},
    "AZ": {"icao": "ITY", "name": "ITA Airways", "zh": "義大利航空 ITA", "statusUrl": "https://www.ita-airways.com/en_en/fly-ita/flight-info.html"},
    "SK": {"icao": "SAS", "name": "SAS Scandinavian Airlines", "zh": "北歐航空 SAS", "statusUrl": "https://www.flysas.com/en/flight-status/"},
    "FR": {"icao": "RYR", "name": "Ryanair", "zh": "瑞安航空", "statusUrl": "https://www.ryanair.com/gb/en/check-in"},
    "U2": {"icao": "EZY", "name": "easyJet", "zh": "易捷航空", "statusUrl": "https://www.easyjet.com/en/flight-tracker"},
}

# Verified commercial aircraft specifications (ICAO Doc 8643 codes)
AIRCRAFT_SPECS: dict[str, dict[str, object]] = {
    "A359": {"name": "Airbus A350-900", "body": "wide", "seats": "300–350", "rangeKm": 15000, "cruiseKmh": 903, "layout": "3-3-3"},
    "A35K": {"name": "Airbus A350-1000", "body": "wide", "seats": "350–410", "rangeKm": 16100, "cruiseKmh": 903, "layout": "3-3-3"},
    "A388": {"name": "Airbus A380-800", "body": "wide", "seats": "480–615", "rangeKm": 14800, "cruiseKmh": 903, "layout": "3-4-3 / 2-4-2"},
    "A333": {"name": "Airbus A330-300", "body": "wide", "seats": "270–335", "rangeKm": 11750, "cruiseKmh": 871, "layout": "2-4-2"},
    "A332": {"name": "Airbus A330-200", "body": "wide", "seats": "240–290", "rangeKm": 13450, "cruiseKmh": 871, "layout": "2-4-2"},
    "A339": {"name": "Airbus A330-900neo", "body": "wide", "seats": "260–300", "rangeKm": 13334, "cruiseKmh": 871, "layout": "2-4-2"},
    "A320": {"name": "Airbus A320ceo", "body": "narrow", "seats": "150–180", "rangeKm": 6100, "cruiseKmh": 828, "layout": "3-3"},
    "A20N": {"name": "Airbus A320neo", "body": "narrow", "seats": "165–186", "rangeKm": 6300, "cruiseKmh": 833, "layout": "3-3"},
    "A321": {"name": "Airbus A321ceo", "body": "narrow", "seats": "185–220", "rangeKm": 5950, "cruiseKmh": 828, "layout": "3-3"},
    "A21N": {"name": "Airbus A321neo / LR / XLR", "body": "narrow", "seats": "180–244", "rangeKm": 7400, "cruiseKmh": 833, "layout": "3-3"},
    "A319": {"name": "Airbus A319", "body": "narrow", "seats": "124–156", "rangeKm": 6950, "cruiseKmh": 828, "layout": "3-3"},
    "BCS3": {"name": "Airbus A220-300", "body": "narrow", "seats": "130–160", "rangeKm": 6300, "cruiseKmh": 829, "layout": "2-3"},
    "BCS1": {"name": "Airbus A220-100", "body": "narrow", "seats": "100–135", "rangeKm": 6390, "cruiseKmh": 829, "layout": "2-3"},
    "B77W": {"name": "Boeing 777-300ER", "body": "wide", "seats": "310–396", "rangeKm": 13650, "cruiseKmh": 905, "layout": "3-4-3 / 3-3-3"},
    "B772": {"name": "Boeing 777-200 / ER", "body": "wide", "seats": "275–315", "rangeKm": 13080, "cruiseKmh": 905, "layout": "3-3-3 / 3-4-3"},
    "B77L": {"name": "Boeing 777-200LR / F", "body": "wide", "seats": "300–317", "rangeKm": 15843, "cruiseKmh": 905, "layout": "3-3-3"},
    "B788": {"name": "Boeing 787-8 Dreamliner", "body": "wide", "seats": "220–248", "rangeKm": 13530, "cruiseKmh": 903, "layout": "3-3-3"},
    "B789": {"name": "Boeing 787-9 Dreamliner", "body": "wide", "seats": "250–296", "rangeKm": 14010, "cruiseKmh": 903, "layout": "3-3-3"},
    "B78X": {"name": "Boeing 787-10 Dreamliner", "body": "wide", "seats": "318–336", "rangeKm": 11730, "cruiseKmh": 903, "layout": "3-3-3"},
    "B748": {"name": "Boeing 747-8I", "body": "wide", "seats": "364–467", "rangeKm": 14320, "cruiseKmh": 917, "layout": "3-4-3"},
    "B744": {"name": "Boeing 747-400", "body": "wide", "seats": "370–416", "rangeKm": 13490, "cruiseKmh": 913, "layout": "3-4-3"},
    "B763": {"name": "Boeing 767-300ER", "body": "wide", "seats": "210–269", "rangeKm": 11070, "cruiseKmh": 851, "layout": "2-3-2"},
    "B738": {"name": "Boeing 737-800", "body": "narrow", "seats": "162–189", "rangeKm": 5436, "cruiseKmh": 842, "layout": "3-3"},
    "B739": {"name": "Boeing 737-900ER", "body": "narrow", "seats": "178–215", "rangeKm": 5460, "cruiseKmh": 842, "layout": "3-3"},
    "B38M": {"name": "Boeing 737 MAX 8", "body": "narrow", "seats": "162–189", "rangeKm": 6570, "cruiseKmh": 839, "layout": "3-3"},
    "B39M": {"name": "Boeing 737 MAX 9", "body": "narrow", "seats": "178–204", "rangeKm": 6570, "cruiseKmh": 839, "layout": "3-3"},
    "B752": {"name": "Boeing 757-200", "body": "narrow", "seats": "176–200", "rangeKm": 7250, "cruiseKmh": 850, "layout": "3-3"},
    "E190": {"name": "Embraer E190", "body": "regional", "seats": "96–114", "rangeKm": 4537, "cruiseKmh": 829, "layout": "2-2"},
    "E195": {"name": "Embraer E195 / E2", "body": "regional", "seats": "116–132", "rangeKm": 4815, "cruiseKmh": 829, "layout": "2-2"},
    "E75L": {"name": "Embraer E175", "body": "regional", "seats": "76–88", "rangeKm": 4074, "cruiseKmh": 829, "layout": "2-2"},
    "CRJ9": {"name": "Bombardier CRJ900", "body": "regional", "seats": "76–90", "rangeKm": 2876, "cruiseKmh": 829, "layout": "2-2"},
    "AT76": {"name": "ATR 72-600", "body": "regional", "seats": "68–72", "rangeKm": 1528, "cruiseKmh": 510, "layout": "2-2"},
    "DH8D": {"name": "De Havilland Dash 8 Q400", "body": "regional", "seats": "74–82", "rangeKm": 2040, "cruiseKmh": 667, "layout": "2-2"},
    "C919": {"name": "COMAC C919", "body": "narrow", "seats": "158–168", "rangeKm": 5555, "cruiseKmh": 834, "layout": "3-3"},
}


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "GlobalTravelPro/2.5 (data-extractor)"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="replace")


def build_airports() -> dict:
    print("Fetching OurAirports runways.csv...")
    rwy_text = fetch_text(OURAIRPORTS_RUNWAYS_URL)
    rwy_stats: dict[str, list[int]] = {}  # airport_ident -> [count, max_length_m]
    for row in csv.DictReader(io.StringIO(rwy_text)):
        if row.get("closed") == "1":
            continue
        ident = (row.get("airport_ident") or "").strip().upper()
        if not ident:
            continue
        try:
            length_ft = float(row.get("length_ft") or 0)
        except ValueError:
            length_ft = 0.0
        length_m = int(round(length_ft * 0.3048)) if length_ft > 0 else 0
        cur = rwy_stats.get(ident)
        if cur is None:
            rwy_stats[ident] = [1, length_m]
        else:
            cur[0] += 1
            if length_m > cur[1]:
                cur[1] = length_m

    print("Fetching OurAirports airports.csv...")
    ap_text = fetch_text(OURAIRPORTS_AIRPORTS_URL)
    size_rank = {"large_airport": 3, "medium_airport": 2, "small_airport": 1}
    size_code_map = {"large_airport": "L", "medium_airport": "M", "small_airport": "S"}

    by_iata: dict[str, tuple[tuple[int, int, int], list]] = {}
    for row in csv.DictReader(io.StringIO(ap_text)):
        ap_type = (row.get("type") or "").strip()
        if ap_type not in size_rank:
            continue
        iata = (row.get("iata_code") or "").strip().upper()
        if not re.match(r"^[A-Z]{3}$", iata):
            continue
        ident = (row.get("ident") or "").strip().upper()
        icao = (row.get("icao_code") or "").strip().upper()
        if not re.match(r"^[A-Z0-9]{4}$", icao):
            icao = ident if re.match(r"^[A-Z]{4}$", ident) else ""
        try:
            lat = round(float(row.get("latitude_deg") or ""), 4)
            lng = round(float(row.get("longitude_deg") or ""), 4)
        except ValueError:
            continue
        if abs(lat) > 90 or abs(lng) > 180:
            continue
        try:
            elev_ft = int(round(float(row.get("elevation_ft") or 0)))
        except ValueError:
            elev_ft = 0

        name = (row.get("name") or "").strip()
        city = (row.get("municipality") or "").strip()
        country = (row.get("iso_country") or "").strip().upper()
        scheduled = 1 if (row.get("scheduled_service") or "").strip().lower() == "yes" else 0
        home_url = (row.get("home_link") or "").strip()
        wiki_url = (row.get("wikipedia_link") or "").strip()
        if home_url and not home_url.startswith(("http://", "https://")):
            home_url = ""
        if wiki_url and not wiki_url.startswith(("http://", "https://")):
            wiki_url = ""

        rwy_cnt, max_rwy_m = rwy_stats.get(ident, [0, 0])
        if rwy_cnt == 0 and icao and icao != ident:
            rwy_cnt, max_rwy_m = rwy_stats.get(icao, [0, 0])

        # Filter out unscheduled small airfields unless in HUB_ALIASES
        if ap_type == "small_airport" and not scheduled and iata not in HUB_ALIASES:
            continue

        rank = (size_rank[ap_type], scheduled, max_rwy_m)
        record = [
            iata,
            icao,
            name,
            city,
            country,
            lat,
            lng,
            elev_ft,
            size_code_map[ap_type],
            rwy_cnt,
            max_rwy_m,
            home_url,
            wiki_url,
        ]
        prev = by_iata.get(iata)
        if prev is None or rank > prev[0]:
            by_iata[iata] = (rank, record)

    # Sort ascending by latitude for O(log N) viewport bbox lookup
    rows = [item[1] for item in by_iata.values()]
    rows.sort(key=lambda r: (r[5], r[6], r[0]))

    # Sanity checks
    iata_map = {r[0]: r for r in rows}
    for req_code, exp_icao in [("HKG", "VHHH"), ("NRT", "RJAA"), ("HND", "RJTT"), ("LHR", "EGLL"), ("JFK", "KJFK"), ("SYD", "YSSY")]:
        assert req_code in iata_map, f"Missing key hub {req_code}"
        assert iata_map[req_code][1] == exp_icao, f"Unexpected ICAO for {req_code}: {iata_map[req_code][1]}"
        assert iata_map[req_code][9] >= 1 and iata_map[req_code][10] >= 2500, f"Missing runway data for {req_code}"
    assert len(rows) >= 4000, f"Expected >= 4000 commercial airports, got {len(rows)}"

    counts = {"L": 0, "M": 0, "S": 0}
    for r in rows:
        counts[r[8]] += 1

    print(f"Extracted {len(rows)} commercial airports (L={counts['L']}, M={counts['M']}, S={counts['S']})")
    return {
        "schemaVersion": 1,
        "generatedAt": dt.date.today().isoformat(),
        "attribution": "OurAirports (Public Domain / CC0)",
        "fields": ["iata", "icao", "name", "city", "country", "lat", "lng", "elevFt", "size", "rwyCount", "maxRwyM", "homeUrl", "wikiUrl"],
        "aliases": HUB_ALIASES,
        "airports": rows,
    }


def build_airlines_and_aircraft() -> dict:
    print("Fetching OpenFlights airlines.dat...")
    airlines_text = fetch_text(OPENFLIGHTS_AIRLINES_URL)
    airlines: dict[str, dict[str, str]] = {}

    for row in csv.reader(io.StringIO(airlines_text)):
        if len(row) < 8:
            continue
        name = row[1].strip()
        iata = row[3].strip().upper()
        icao = row[4].strip().upper()
        active = row[7].strip().upper()
        if active != "Y":
            continue
        if not re.match(r"^[A-Z0-9]{2}$", iata) or not re.match(r"^[A-Z]{3}$", icao):
            continue
        if iata not in airlines:
            airlines[iata] = {"icao": icao, "name": name}

    # Merge curated top airlines (guarantees zh name & official flight status URL)
    for iata, meta in TOP_AIRLINES.items():
        base = airlines.get(iata, {})
        airlines[iata] = {
            "icao": meta["icao"],
            "name": meta["name"] or base.get("name", iata),
            "zh": meta["zh"],
            "statusUrl": meta["statusUrl"],
        }

    print("Fetching OpenFlights planes.dat...")
    planes_text = fetch_text(OPENFLIGHTS_PLANES_URL)
    aircraft: dict[str, dict[str, object]] = dict(AIRCRAFT_SPECS)
    for row in csv.reader(io.StringIO(planes_text)):
        if len(row) < 3:
            continue
        name = row[0].strip()
        icao = row[2].strip().upper()
        if not re.match(r"^[A-Z0-9]{3,4}$", icao) or icao in aircraft:
            continue
        aircraft[icao] = {"name": name}

    assert airlines["CX"]["icao"] == "CPA"
    assert airlines["NH"]["icao"] == "ANA"
    assert airlines["JL"]["icao"] == "JAL"
    assert airlines["BA"]["icao"] == "BAW"
    assert "A359" in aircraft and "B789" in aircraft and "B77W" in aircraft

    print(f"Extracted {len(airlines)} active airlines & {len(aircraft)} aircraft types")
    return {
        "schemaVersion": 1,
        "generatedAt": dt.date.today().isoformat(),
        "attribution": "OpenFlights (ODbL) & ICAO Doc 8643 reference",
        "airlines": airlines,
        "aircraft": aircraft,
    }


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    airports_payload = build_airports()
    airports_path = os.path.join(OUT_DIR, "global-airports.json")
    with open(airports_path, "w", encoding="utf-8") as f:
        json.dump(airports_payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {airports_path} ({os.path.getsize(airports_path) / 1024:.1f} KB)")

    air_payload = build_airlines_and_aircraft()
    air_path = os.path.join(OUT_DIR, "global-aircraft-airlines.json")
    with open(air_path, "w", encoding="utf-8") as f:
        json.dump(air_payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {air_path} ({os.path.getsize(air_path) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
