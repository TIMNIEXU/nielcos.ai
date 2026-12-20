/* Chinese trade terms -> English keywords, so rule engines that match
   English product language still work on Chinese free-text input. */
const ZH_TERMS: [string, string][] = [
  ["咖啡机", "coffee maker coffee or tea makers"], ["办公椅", "office chair seats"],
  ["空气炸锅", "electro-thermic appliances ovens cookers"], ["吸尘器", "vacuum cleaner"],
  ["蓝牙耳机", "wireless earbuds headphones earphones"], ["手机壳", "cases covers for telephones"],
  ["瑜伽垫", "exercise mats cellular rubber"], ["电饭煲", "electro-thermic appliances cookers"],
  ["微波炉", "microwave oven"], ["冰箱", "refrigerator freezer"],
  ["洗衣机", "washing machine laundry"], ["空调", "air conditioning machine"],
  ["热水器", "water heater"], ["电动滑板车", "electric scooters cycles"],
  ["婴儿推车", "baby carriages strollers"], ["行李箱", "suitcases trunks"],
  ["太阳镜", "sunglasses"], ["手表", "wrist watch watches"],
  ["宠物食品", "pet food dog cat food"],
  ["铝制家具", "metal furniture aluminum furniture"], ["铝家具", "aluminum furniture"],
  ["木制家具", "wooden furniture"], ["木家具", "wooden furniture"],
  ["家具", "furniture"], ["椅子", "chair"], ["桌子", "table"], ["沙发", "sofa"],
  ["床垫", "mattress"], ["橱柜", "cabinet"], ["浴室柜", "vanity cabinet"],
  ["瓷砖", "ceramic tile"], ["铝型材", "aluminum extrusions"],
  ["胶合板", "hardwood plywood"], ["石英石", "quartz surface"],
  ["台面", "countertop"], ["木地板", "wood flooring"], ["地板", "flooring"],
  ["钢钉", "steel nails"], ["太阳能板", "solar panel photovoltaic module"],
  ["太阳能", "solar photovoltaic"], ["光伏", "photovoltaic solar"],
  ["轮胎", "tires"], ["自行车", "bicycle"], ["电动自行车", "electric bicycle"],
  ["服装", "apparel clothing"], ["衣服", "clothing"], ["鞋", "shoes footwear"],
  ["玩具", "toys"], ["灯具", "lamps lighting"], ["灯", "lamp light"],
  ["玻璃", "glass"], ["钢材", "steel"], ["钢管", "steel pipe tube"],
  ["铝", "aluminum"], ["铜", "copper"], ["塑料", "plastic"],
  ["陶瓷", "ceramic"], ["杯子", "mugs cups"], ["餐具", "tableware"],
  ["电子产品", "electronics"], ["电池", "battery"], ["电机", "electric motor"],
  ["泵", "pump"], ["阀门", "valve"], ["轴承", "bearings"],
  ["纺织品", "textiles"], ["面料", "fabric"], ["地毯", "carpet rug"],
  ["窗帘", "curtain"], ["门", "door"], ["窗", "window"],
  ["建材", "building materials"], ["建筑材料", "building materials"],
  ["保温", "insulation"], ["水泥", "cement"], ["石膏板", "gypsum board"],
  ["虾", "shrimp"], ["大蒜", "garlic"], ["蜂蜜", "honey"],
  ["食品", "food"], ["化妆品", "cosmetics"], ["药品", "pharmaceutical"],
  ["医疗器械", "medical device"], ["口罩", "face mask"], ["手套", "gloves"],
  ["注射器", "syringe"], ["电动车", "electric vehicle"],
  ["汽车零部件", "auto parts"], ["零部件", "parts components"],
  ["机械", "machinery machine"], ["设备", "equipment"],
  ["工具", "tools"], ["五金", "hardware"], ["螺丝", "screws bolts"],
  ["纸", "paper"], ["纸箱", "carton box"], ["包装", "packaging"],
  ["木材", "lumber wood"], ["木制品", "wood products"],
  ["石材", "stone"], ["大理石", "marble"], ["花岗岩", "granite"],
  ["塑料袋", "polyethylene retail carrier bags"], ["购物袋", "polyethylene carrier bags shopping bags"],
  ["聚乙烯袋", "polyethylene carrier bags"], ["钢筋", "steel concrete reinforcing bars rebar"],
  ["轮毂", "wheels"], ["浮法玻璃", "float glass"], ["铝箔", "aluminum foil"],
  ["柠檬酸", "citric acid"], ["不锈钢水槽", "drawn stainless steel sinks"],
  ["水槽", "stainless steel sinks"], ["土工格栅", "biaxial integral geogrid"],
  ["钢格栅", "steel grating"], ["钢制货架", "steel racks shelving"],
  ["货架", "steel racks shelving"], ["冷轧钢板", "cold-rolled steel flat products"],
  ["热轧钢板", "hot-rolled carbon steel flat products"],
  ["镀锌钢板", "corrosion-resistant steel products"],
  ["铸铁管", "cast iron soil pipe"], ["钢丝绳", "prestressed concrete steel wire strand"],
  ["钢丝", "steel wire rod"], ["衣架", "steel wire garment hangers"],
  ["丝杆", "steel threaded rod"], ["螺纹钢杆", "steel threaded rod"],
  ["亚硝酸钠", "sodium nitrite"], ["回形针", "paper clips"],
  ["塑料装饰带", "plastic decorative ribbon"], ["装饰带", "decorative ribbon"],
  ["蜡烛", "petroleum wax candles"], ["铝电缆", "aluminum wire cable"],
  ["电缆", "wire cable"], ["拖车", "van-type trailers"], ["挂车", "trailers"],
  ["集装箱底盘", "chassis subassemblies"], ["底盘", "chassis"],
  ["车架", "chassis"], ["啤酒桶", "refillable stainless steel kegs"],
  ["不锈钢桶", "stainless steel kegs"], ["陶瓷餐具", "ceramic tableware dinnerware"],
  ["卧室家具", "wooden bedroom furniture"],
  ["纸浆餐盒", "thermoformed molded fiber products"], ["甘蔗渣餐盒", "thermoformed molded fiber products"],
  ["一次性餐盒", "disposable containers thermoformed molded fiber"],
  ["纸浆模塑", "thermoformed molded fiber"], ["阀门", "valve"],
  ["窗帘", "curtain"], ["发电机", "generator"],
];

export function expandZhTerms(text: string): string {
  const matched = ZH_TERMS.filter(([zh]) => text.includes(zh));
  // Longest-match wins: 阀门 suppresses 门, 窗帘 suppresses 窗, 陶瓷餐具
  // suppresses 陶瓷/餐具 — substring terms must not leak extra keywords.
  const kept = matched.filter(
    ([zh]) => !matched.some(([other]) => other !== zh && other.includes(zh))
  );
  const extra = kept.map(([, en]) => en).join(" ");
  return extra ? `${text} ${extra}` : text;
}

export const ZH_COUNTRIES: [string, string][] = [
  ["中国", "China"], ["越南", "Vietnam"], ["墨西哥", "Mexico"],
  ["印度", "India"], ["台湾", "Taiwan"], ["泰国", "Thailand"],
  ["马来西亚", "Malaysia"], ["印度尼西亚", "Indonesia"], ["印尼", "Indonesia"],
  ["菲律宾", "Philippines"], ["孟加拉", "Bangladesh"], ["巴基斯坦", "Pakistan"],
  ["韩国", "South Korea"], ["日本", "Japan"], ["德国", "Germany"],
  ["意大利", "Italy"], ["法国", "France"], ["西班牙", "Spain"],
  ["加拿大", "Canada"], ["土耳其", "Turkey"], ["巴西", "Brazil"],
  ["柬埔寨", "Cambodia"], ["斯里兰卡", "Sri Lanka"], ["缅甸", "Myanmar"],
  ["英国", "United Kingdom"], ["荷兰", "Netherlands"],
];
