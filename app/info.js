// スポットの案内。2026-12-22 に各公式サイト・観光サイトで確認。comfort / near は制作側の見立て（0〜100）
const NOH = ['開放時間の公式な案内は確認できていません', 'We could not confirm official opening hours'];
const FREE = ['無料', 'Free'];
const ANY = ['終日開放', 'Open day and night'];
export const CHECKED = '2026-12-22';
export const INFO = {
  /* ───── 横浜 ───── */
  osanbashi: {
    n: ['大さん橋', 'Osanbashi Pier'], s: ['大さん橋', 'Osanbashi'], a: ['山下・日本大通り', 'Yamashita / Nihon-odori'],
    date: ['木の甲板をゆっくり歩き、みなとみらいとベイブリッジを一度に見渡せる。', 'Stroll the wooden deck with Minato Mirai on one side and the Bay Bridge on the other.'],
    photo: ['ビル群、観覧車、赤レンガが横一列。広角でも望遠でも形になる。', 'Skyline, Ferris wheel and Red Brick Warehouse line up. Works wide or telephoto.'],
    tour: ['横浜の名所が一番多く見える場所。最初の夜に来ると位置関係がつかめる。', 'More landmarks in view than anywhere else. Come on your first night to get your bearings.'],
    h: ['屋上は終日開放', 'Rooftop open day and night'], fee: FREE, way: ['日本大通り駅から屋上の先まで約13分', 'About 13 min on foot from Nihon-odori Station to the far end'], min: 13, all: 1,
    warn: ['風をさえぎるものがない。冬は一枚多めに。客船が入る日は眺めが変わる。', 'Fully exposed to wind, so bring a layer. Cruise ships can change the view.'], comfort: 74, near: 78, url: 'https://osanbashi.jp/'
  },
  rinko: {
    n: ['臨港パーク', 'Rinko Park'], a: ['みなとみらい', 'Minato Mirai'],
    date: ['海へ下りる階段に並んで座れる。人が少なめで話しやすい。', 'Sit side by side on steps leading down to the sea. Usually quieter than the centre.'],
    photo: ['水ぎわから見上げるビルと、遠くのベイブリッジを一枚に。', 'Towers rising from the waterline, with the Bay Bridge in the distance.'],
    tour: ['パシフィコ横浜の裏手。散歩の終点にちょうどいい。', 'Just behind Pacifico Yokohama. A good end point for a walk.'],
    h: NOH, fee: FREE, way: ['みなとみらい駅から徒歩約11分', 'About 11 min on foot from Minatomirai Station'], min: 11,
    warn: ['海ぎわに柵のない所がある。足もとに気をつけて。', 'Some of the water’s edge has no railing. Watch your step.'], comfort: 78, near: 60, url: 'https://www.welcome.city.yokohama.jp/'
  },
  akarenga: {
    n: ['赤レンガ倉庫の広場', 'Red Brick Warehouse Plaza'], s: ['赤レンガ倉庫', 'Red Brick'], a: ['新港', 'Shinko'],
    date: ['店の明かりと赤レンガが暖かい。食事の前後に寄れる。', 'Warm brick and shop lights. Easy to pair with dinner.'],
    photo: ['赤レンガの向こうにランドマークタワー。雨上がりは石畳にも映る。', 'Landmark Tower behind the brick façade. After rain the paving reflects it all.'],
    tour: ['買い物、食事、夜景が一か所で済む。', 'Shopping, food and the view in one place.'],
    h: ['広場から眺める。1号館 10:00–19:00、2号館 10:00–20:00', 'Seen from the plaza. Building 1 10:00–19:00, Building 2 10:00–20:00'], fee: FREE, way: ['日本大通り駅から徒歩約8分', 'About 8 min on foot from Nihon-odori Station'], min: 8,
    warn: ['催しの日は広場に会場が立ち、見え方が変わる。', 'Events often fill the plaza and change the view.'], comfort: 82, near: 96, url: 'https://www.yokohama-akarenga.jp/'
  },
  zounohana: {
    n: ['象の鼻パーク', 'Zou-no-hana Park'], a: ['日本大通り', 'Nihon-odori'],
    date: ['芝生と小さな入り江。駅から近く、歩き疲れない。', 'A lawn beside a small harbour, close to the station.'],
    photo: ['弧を描く堤防を手前に置くと、奥のビル群まで視線が流れる。', 'Put the curved breakwater in front and it leads the eye to the skyline.'],
    tour: ['赤レンガと大さん橋の間。どちらへも歩いて行ける。', 'Between the Red Brick Warehouse and Osanbashi, an easy walk to both.'],
    h: ANY, fee: FREE, way: ['日本大通り駅から徒歩約6分', 'About 6 min on foot from Nihon-odori Station'], min: 6, all: 1,
    warn: ['堤防の上は暗い所がある。', 'Parts of the breakwater are dark.'], comfort: 80, near: 88, url: 'https://www.welcome.city.yokohama.jp/'
  },
  yamashita: {
    n: ['山下公園', 'Yamashita Park'], a: ['山下', 'Yamashita'],
    date: ['海沿いにベンチが続く。氷川丸の電飾を見ながら話せる。', 'Benches all along the water, with the lights of the Hikawa Maru beside you.'],
    photo: ['氷川丸の明かりが水面に落ちる。風のない夜をねらいたい。', 'The Hikawa Maru’s lights fall across the water. Pick a windless night.'],
    tour: ['中華街で食べてから歩いて来られる。', 'Walk over after dinner in Chinatown.'],
    h: ANY, fee: FREE, way: ['元町・中華街駅から徒歩約7分', 'About 7 min on foot from Motomachi-Chukagai Station'], min: 7, all: 1,
    warn: ['', ''], comfort: 88, near: 92, url: 'https://www.welcome.city.yokohama.jp/'
  },
  minatomieru: {
    look: 49, n: ['港の見える丘公園', 'Harbor View Park'], s: ['港の見える丘', 'Harbor View'], a: ['山手', 'Yamate'],
    date: ['ベイブリッジを見下ろす定番の丘。洋館の並ぶ道も静か。', 'The classic hill above the Bay Bridge, reached by quiet streets of old Western houses.'],
    photo: ['ベイブリッジを正面に。中望遠で橋だけを大きく。', 'Bay Bridge head-on. A short telephoto fills the frame with it.'],
    tour: ['山手の洋館めぐりの締めに。', 'End a walk around the Yamate houses here.'],
    h: ANY, fee: FREE, way: ['元町・中華街駅から徒歩約8分（坂あり）', 'About 8 min on foot from Motomachi-Chukagai Station, uphill'], min: 8, all: 1,
    warn: ['帰りの坂道は暗い所がある。', 'The slope back down is dark in places.'], comfort: 80, near: 64, url: 'https://www.welcome.city.yokohama.jp/'
  },
  cupnoodle: {
    look: [228, 240], pit: 13, n: ['カップヌードル\u200bミュージアムパーク', 'Cupnoodles Museum Park'], s: ['カップヌードル', 'Cupnoodles Park'], a: ['新港', 'Shinko'],
    date: ['観覧車を間近に見上げる芝生。乗る前の待ち合わせにも。', 'A lawn right by the Ferris wheel. A good place to meet before a ride.'],
    photo: ['観覧車を大きく。長秒露光で光の輪になる。', 'Fill the frame with the wheel. A long exposure turns it into a ring of light.'],
    tour: ['ミュージアムと遊園地のとなり。家族でも寄りやすい。', 'Next to the museum and the amusement park, so easy with kids.'],
    h: ANY, fee: FREE, way: ['みなとみらい駅から徒歩約9分', 'About 9 min on foot from Minatomirai Station'], min: 9, all: 1,
    warn: ['', ''], comfort: 72, near: 86, url: 'https://www.welcome.city.yokohama.jp/'
  },
  hammerhead: {
    n: ['ハンマーヘッド', 'Hammerhead'], s: ['ハンマーヘッド', 'Hammerhead'], a: ['新港', 'Shinko'],
    date: ['岸壁の先まで来ると急に静かになる。店で温かいものを買ってから。', 'It goes quiet at the end of the quay. Grab something warm from the shops first.'],
    photo: ['ホテルの曲線と観覧車が水に映る。古いクレーンを手前に。', 'The curved hotel and the wheel reflected in the water, with an old crane in front.'],
    tour: ['食事と港の眺めを一度に。', 'Food and harbour views together.'],
    h: NOH, fee: FREE, way: ['みなとみらい駅から徒歩約14分', 'About 14 min on foot from Minatomirai Station'], min: 14,
    warn: ['客船が着く日は岸壁に入れない所が出る。', 'Parts of the quay may close when a cruise ship is in.'], comfort: 74, near: 80, url: 'https://www.hammerhead.co.jp/'
  },
  bankoku: {
    n: ['万国橋', 'Bankoku Bridge'], a: ['馬車道', 'Bashamichi'],
    date: ['駅から5分。食事の帰りに少し立ち止まるのにいい。', 'Five minutes from the station, for a short stop on the way back from dinner.'],
    photo: ['運河の先に観覧車とビル群。横浜の夜景写真の定番の構図。', 'The canal leads to the wheel and towers. The best-known night composition in Yokohama.'],
    tour: ['馬車道から赤レンガへ歩く途中にある。', 'On the way from Bashamichi to the Red Brick Warehouse.'],
    h: ['車道の橋。歩道から眺める', 'A road bridge, viewed from the pavement'], fee: FREE, way: ['馬車道駅から徒歩約5分', 'About 5 min on foot from Bashamichi Station'], min: 5,
    warn: ['歩道はせまい。三脚で通る人をふさがないように。', 'The pavement is narrow. Do not block it with a tripod.'], comfort: 52, near: 82, url: 'https://www.welcome.city.yokohama.jp/'
  },
  kishamichi: {
    pit: 9, n: ['汽車道', 'Kishamichi Promenade'], a: ['桜木町', 'Sakuragicho'],
    date: ['水の上の遊歩道。両側に明かりが広がり、歩くだけで気分が出る。', 'A path across the water with lights on both sides.'],
    photo: ['近いビルがそのまま水に落ちる。横浜でいちばん映り込みが大きい。', 'Nearby towers drop straight into the water. The strongest reflections in Yokohama.'],
    tour: ['桜木町駅から赤レンガへの近道。歩けば名所がつながる。', 'The scenic short cut from Sakuragicho to the Red Brick Warehouse.'],
    h: ANY, fee: FREE, way: ['桜木町駅から徒歩約6分', 'About 6 min on foot from Sakuragicho Station'], min: 6, all: 1,
    warn: ['週末の夜は人通りが多い。', 'Busy on weekend evenings.'], comfort: 82, near: 94, url: 'https://www.welcome.city.yokohama.jp/'
  },
  megami: {
    look: [213, 226], pit: 11, n: ['女神橋', 'Megami Bridge'], a: ['みなとみらい', 'Minato Mirai'],
    date: ['海の上を渡る歩道橋。観覧車がすぐそばで光る。', 'A footbridge over the sea, with the wheel glowing close by.'],
    photo: ['観覧車と、水に落ちるその光を正面から。', 'The wheel and its reflection, straight on from the bridge.'],
    tour: ['臨港パークから新港へ抜ける道。海沿いを回れる。', 'Links Rinko Park and Shinko, so you can stay by the sea all the way.'],
    h: NOH, fee: FREE, way: ['みなとみらい駅から徒歩約8分', 'About 8 min on foot from Minatomirai Station'], min: 8,
    warn: ['風が通る。', 'It gets windy.'], comfort: 70, near: 76, url: 'https://www.welcome.city.yokohama.jp/'
  },
  nogeyama: {
    n: ['野毛山公園', 'Nogeyama Park'], a: ['野毛', 'Noge'],
    date: ['丘の上から街を見下ろす。観光客が少なく落ち着く。', 'Look down over the city from a hill with few tourists.'],
    photo: ['街の屋根ごしにランドマークタワー。海側とは逆の横浜が撮れる。', 'Landmark Tower beyond the rooftops, the reverse of the usual harbour shot.'],
    tour: ['野毛の飲み屋街とあわせて。', 'Combine it with the bars of Noge.'],
    h: ['散策・展望の区域は、となりの動物園の休園中（2027年1月7日〜）も利用できる。夜の開放時間は要確認', 'The walking and viewing area stays open while the zoo next door is closed (from 7 Jan 2027). Check evening access'], fee: FREE, way: ['日ノ出町駅から徒歩約10分（上り坂）', 'About 10 min on foot from Hinodecho Station, uphill'], min: 10,
    warn: ['坂がきつい。園内は暗い。', 'Steep approach, and dark inside the park.'], comfort: 58, near: 52, url: 'https://www.welcome.city.yokohama.jp/'
  },
  marine: {
    look: [312, 318], pit: -2, n: ['横浜マリンタワー', 'Yokohama Marine Tower'], s: ['マリンタワー', 'Marine Tower'], a: ['山下', 'Yamashita'],
    date: ['高さ約90mから港をぐるりと。寒い日や雨の日も困らない。', 'The whole harbour from about 90 m up, indoors on cold or wet nights.'],
    photo: ['山下公園と氷川丸を真上から。ガラスに寄せて反射を消す。', 'Yamashita Park and the Hikawa Maru from above. Get close to the glass to kill reflections.'],
    tour: ['一か所で全体を見たいならここ。', 'If you want the whole harbour from one place, come here.'],
    h: ['夜の部 18:00–22:00（最終入場 21:30）', 'Evening session 18:00–22:00 (last entry 21:30)'], fee: ['夜の部 大人 平日1,200円、土日祝1,400円', 'Evening, adult: ¥1,200 weekdays, ¥1,400 weekends and holidays'], off: ['点検休み 2027年1月18日、2月8日、3月8日', 'Maintenance closures 18 Jan, 8 Feb and 8 Mar 2027'], way: ['元町・中華街駅から徒歩約3分', 'About 3 min on foot from Motomachi-Chukagai Station'], min: 3, in: 1, pay: 1,
    warn: ['', ''], comfort: 86, near: 90, url: 'https://marinetower.yokohama/'
  },
  kitanaka: {
    look: 340, pit: -7, n: ['横浜北仲ノット 46階', 'Yokohama Kitanaka Knot 46F'], s: ['北仲ノット', 'Kitanaka Knot'], a: ['馬車道', 'Bashamichi'],
    date: ['地上154mから港を見下ろす。無料で入れて、ソファもある。', 'The harbour from 154 m up, free to enter, with sofas to sit on.'],
    photo: ['観覧車と新港地区を斜め上から。ガラスに寄せて反射を消す。', 'The Ferris wheel and Shinko from above. Get close to the glass to kill reflections.'],
    tour: ['馬車道駅の真上。最初に街の全体をつかめる。', 'Right above Bashamichi Station. A good first look at the whole city.'],
    h: ['無料開放は21:00まで。貸切などで入れない日がある', 'Free access until 21:00; closed to visitors on some dates'], fee: FREE, off: ['12月21〜25日と31日の17:00〜22:00は宿泊者と予約者のみ', 'Hotel and restaurant guests only 17:00–22:00 on 21–25 and 31 Dec'], way: ['馬車道駅直結', 'Directly connected to Bashamichi Station'], min: 3, in: 1, no: ['12-21', '12-22', '12-23', '12-24', '12-25', '12-31'],
    warn: ['ホテルの共用スペース。行く前に公式サイトで入れる時間を確かめる。', 'This is a hotel lounge. Check the official site for visitor hours first.'], comfort: 90, near: 88, url: 'https://hoshinoresorts.com/ja/hotels/omo5yokohamabashamichi/'
  },
  cosmoclock: {
    look: 112, pit: -8, n: ['コスモクロック21', 'Cosmo Clock 21'], a: ['みなとみらい', 'Minato Mirai'],
    date: ['約15分、二人だけの部屋で港の上へ。', 'Fifteen minutes above the harbour in a cabin of your own.'],
    photo: ['赤レンガと大さん橋を真上から。揺れるので速めのシャッターで。', 'Red Brick Warehouse and Osanbashi from above. Use a fast shutter, as the cabin moves.'],
    tour: ['横浜の夜景の主役に、乗る側で。', 'See Yokohama from inside its best-known light.'],
    h: ['日によって変わる（受付は閉園15分前まで）', 'Varies by day (last ride 15 min before closing)'], fee: ['1人 1,000円', '¥1,000 per person'], off: ['木曜を中心に休園日あり', 'Closed on some days, mostly Thursdays'], way: ['みなとみらい駅から徒歩約2分', 'About 2 min on foot from Minatomirai Station'], min: 2, in: 1, pay: 1,
    warn: ['17〜20時ごろは混みやすい。', 'Queues are longest around 17:00–20:00.'], comfort: 88, near: 90, url: 'https://cosmoworld.jp/cosmoclock21/'
  },
  nipponmaru: {
    look: 50, n: ['日本丸メモリアルパーク', 'Nippon Maru Memorial Park'], s: ['日本丸', 'Nippon Maru'], a: ['桜木町', 'Sakuragicho'],
    date: ['芝生の斜面に座って観覧車を正面に。', 'Sit on the grass slope with the Ferris wheel straight ahead.'],
    photo: ['帆船とランドマークタワーを一枚に。', 'The tall ship and Landmark Tower in one frame.'],
    tour: ['桜木町駅を出てすぐ。汽車道の手前で寄れる。', 'Close to Sakuragicho Station, just before Kishamichi.'],
    h: ['公園は出入り自由（帆船と博物館は17:00まで）', 'Park always accessible (ship and museum close at 17:00)'], fee: FREE, way: ['桜木町駅から徒歩約5分', 'About 5 min on foot from Sakuragicho Station'], min: 5, all: 1,
    warn: ['芝生は雨のあとに濡れる。', 'The grass stays wet after rain.'], comfort: 78, near: 86, url: 'https://www.nippon-maru.or.jp/'
  },
  americayama: {
    look: 5, n: ['アメリカ山公園', 'America-yama Park'], s: ['アメリカ山', 'America-yama'], a: ['山手・元町', 'Yamate / Motomachi'],
    date: ['駅の屋上にある庭。冬は3月初めごろまで灯りが入る。', 'A garden on top of the station, lit through the winter.'],
    photo: ['花壇ごしにマリンタワー。', 'Marine Tower over the flower beds.'],
    tour: ['駅から上がるだけで山手の丘へ。港の見える丘公園の前に。', 'An easy way up to the Yamate hill, on the way to Harbor View Park.'],
    h: ['6:00–23:00', '6:00–23:00'], fee: FREE, way: ['元町・中華街駅直結', 'Directly connected to Motomachi-Chukagai Station'], min: 1,
    warn: ['周りは住宅。声は控えめに。', 'Homes are close by, so keep your voice down.'], comfort: 82, near: 74, url: 'https://www.city.yokohama.lg.jp/'
  },
  takashima: {
    look: 128, n: ['高島水際線公園', 'Takashima Waterfront Park'], s: ['高島水際線', 'Takashima'], a: ['新高島', 'Shin-Takashima'],
    date: ['人が少ない川ぞいの芝生。静かに話せる。', 'Quiet grass by the river, with few people around.'],
    photo: ['北側から見るみなとみらい。貨物列車が通ることもある。', 'Minato Mirai from the north, sometimes with a freight train passing.'],
    tour: ['横浜駅からみなとみらいへ歩く途中で。', 'A stop on the walk from Yokohama Station to Minato Mirai.'],
    h: NOH, fee: FREE, way: ['新高島駅から徒歩約10分', 'About 10 min on foot from Shin-Takashima Station'], min: 10,
    warn: ['夜は暗く人通りが少ない。', 'Dark and quiet at night.'], comfort: 62, near: 44, url: 'https://www.city.yokohama.lg.jp/nishi/kurashi/machizukuri_kankyo/jimusho/koen/koenshisetsu/ta/takasimasuisaisen.html'
  },
  portside: {
    look: 165, n: ['ポートサイド公園', 'Portside Park'], s: ['ポートサイド', 'Portside'], a: ['横浜駅東口', 'Yokohama Station East'],
    date: ['川ぞいの石畳を歩いて、ベンチでひと休み。', 'Stroll the stone riverside path and rest on a bench.'],
    photo: ['対岸のビル群を川に映して。', 'The towers across the river, with their reflections.'],
    tour: ['横浜駅から歩いて行ける水ぎわ。', 'Waterside within walking distance of Yokohama Station.'],
    h: NOH, fee: FREE, way: ['横浜駅から徒歩約15分', 'About 15 min on foot from Yokohama Station'], min: 15,
    warn: ['住宅が近い。夜は静かに。', 'Homes are close by, so keep it quiet at night.'], comfort: 72, near: 66, url: 'https://www.kanagawa-kankou.or.jp/courses/yokohamaportside'
  },
  rinkosen: {
    look: 325, n: ['山下臨港線プロムナード', 'Yamashita Rinko Line Promenade'], s: ['臨港線プロムナード', 'Rinko Promenade'], a: ['日本大通り', 'Nihon-odori'],
    date: ['赤レンガから山下公園まで、一段高い道を並んで。', 'A raised path to walk side by side from Red Brick Warehouse to Yamashita Park.'],
    photo: ['象の鼻と観覧車を少し高い位置から。', 'Zo-no-hana and the Ferris wheel from slightly above.'],
    tour: ['昔の貨物線の高架。新港地区と山下公園をつなぐ。', 'A former freight viaduct linking Shinko and Yamashita Park.'],
    h: ['通行できる時間の公式な案内は確認できていません', 'We could not confirm official access hours'], fee: FREE, way: ['日本大通り駅から徒歩約5分', 'About 5 min on foot from Nihon-odori Station'], min: 5,
    warn: ['風が通る。冬は上着を。', 'Breezy, so bring a layer in winter.'], comfort: 66, near: 80, url: 'https://www.welcome.city.yokohama.jp/yakei/'
  },
  kamonyama: {
    look: 82, pit: 12, n: ['掃部山公園', 'Kamonyama Park'], a: ['桜木町', 'Sakuragicho'],
    date: ['丘の上の静かな公園。木の間にビルの灯り。', 'A quiet hilltop park with towers glowing between the trees.'],
    photo: ['井伊直弼像とランドマークタワー。春は桜と。', 'The Ii Naosuke statue with Landmark Tower, and cherry blossom in spring.'],
    tour: ['開港の歴史にふれる寄り道。', 'A detour into the story of the port’s opening.'],
    h: NOH, fee: FREE, way: ['桜木町駅から徒歩約12分（坂あり）', 'About 12 min on foot from Sakuragicho Station, uphill'], min: 12,
    warn: ['坂と階段がある。足もとが暗い。', 'Slopes and steps, with dim lighting.'], comfort: 60, near: 50, url: 'https://www.city.yokohama.lg.jp/nishi/kurashi/machizukuri_kankyo/jimusho/koen/kamonyama.html'
  },
  /* ───── 東京 ───── */
  odaiba: {
    n: ['お台場海浜公園', 'Odaiba Seaside Park'], s: ['お台場', 'Odaiba'], a: ['お台場', 'Odaiba'],
    date: ['砂浜とレインボーブリッジ。波の音が聞こえる。', 'Sand, the Rainbow Bridge and the sound of small waves.'],
    photo: ['橋の全体と東京タワーが一枚に入る。屋形船の明かりも加わる。', 'The whole bridge and Tokyo Tower in one frame, often with houseboat lights.'],
    tour: ['食事も買い物も歩いてすぐ。', 'Food and shopping a short walk away.'],
    h: NOH, fee: FREE, way: ['お台場海浜公園駅から徒歩約5分', 'About 5 min on foot from Odaiba-kaihinkoen Station'], min: 5,
    warn: ['', ''], comfort: 86, near: 92, url: 'https://www.gotokyo.org/jp/spot/39/index.html'
  },
  toyosu: {
    n: ['豊洲ぐるり公園', 'Toyosu Gururi Park'], s: ['豊洲ぐるり公園', 'Toyosu'], a: ['豊洲', 'Toyosu'],
    date: ['海に突き出た芝生の先。空が広く、人が少ない。', 'The grassy tip of an island, with a big sky and few people.'],
    photo: ['レインボーブリッジから都心まで横に長い。パノラマ向き。', 'Rainbow Bridge to central Tokyo in one long line. Made for panoramas.'],
    tour: ['豊洲市場や湾岸の散歩とあわせて。', 'Pair it with Toyosu Market or a bayside walk.'],
    h: ['24時間', 'Open 24 hours'], fee: FREE, way: ['市場前駅から先端まで徒歩約15分', 'About 15 min on foot from Shijo-mae Station to the tip'], min: 15, all: 1,
    warn: ['風が強い日は寒い。店は近くにない。', 'Cold on windy days, and no shops nearby.'], comfort: 70, near: 42, url: 'https://toyosugururi.jp/'
  },
  harumi: {
    n: ['晴海ふ頭公園', 'Harumi Pier Park'], s: ['晴海ふ頭', 'Harumi'], a: ['晴海', 'Harumi'],
    date: ['レインボーブリッジの正面。静かに長くいられる。', 'Directly facing the Rainbow Bridge. A quiet place to stay a while.'],
    photo: ['正面にレインボーブリッジ、右を向くと東京タワー。', 'Rainbow Bridge ahead, Tokyo Tower when you turn right.'],
    tour: ['都心からバスで来られる海ぎわ。', 'A stretch of waterfront you can reach by city bus.'],
    h: NOH, fee: FREE, way: ['都営バス「晴海埠頭」から徒歩約2分', 'About 2 min on foot from the Harumi-futo stop (Toei Bus)'], min: 2, bus: 1,
    warn: ['夜はバスの本数が減る。帰りの時刻を先に見ておく。', 'Buses thin out at night. Check your return first.'], comfort: 78, near: 40, url: 'https://www.gotokyo.org/jp/'
  },
  sakurabashi: {
    look: 155, pit: 14, wide: 1.25, n: ['桜橋', 'Sakurabashi Bridge'], a: ['浅草・向島', 'Asakusa / Mukojima'],
    date: ['歩く人だけの橋。車を気にせず川を眺められる。', 'A pedestrian-only bridge, so you can linger over the river.'],
    photo: ['スカイツリーが川に長く映る。縦の構図で。', 'Skytree throws a long reflection on the river. Shoot it vertically.'],
    tour: ['浅草から川沿いを歩いて。春は両岸が桜になる。', 'Walk up the river from Asakusa. Both banks turn pink in spring.'],
    h: ['歩行者の橋。となりの隅田公園（台東区側）は24時間', 'Footbridge. Sumida Park beside it (Taito side) is open 24 hours'], fee: FREE, way: ['とうきょうスカイツリー駅から徒歩約13分', 'About 13 min on foot from Tokyo Skytree Station'], min: 13, all: 1,
    warn: ['', ''], comfort: 68, near: 66, url: 'https://www.gotokyo.org/jp/'
  },
  tocho: {
    look: [80, 70],
    n: ['東京都庁 展望室', 'Tokyo Metropolitan Government Building'], s: ['都庁展望室', 'Tocho'], a: ['新宿', 'Shinjuku'],
    date: ['無料で高さ約200m。食事の前に気軽に寄れる。', 'About 200 m up for free. Easy to drop in before dinner.'],
    photo: ['新宿の高層ビルが目の高さに。奥にスカイツリー。', 'Shinjuku’s towers at eye level, Skytree beyond.'],
    tour: ['東京が初めてなら最初に。街の広さがわかる。', 'Start here on a first visit to see how far the city goes.'],
    h: ['南展望室 9:30–22:00（最終入室 21:30）', 'South observatory 9:30–22:00 (last entry 21:30)'], fee: FREE, off: ['第1・第3火曜、年末年始ほか', '1st and 3rd Tuesdays, New Year holidays and others'], way: ['都庁前駅から徒歩約3分', 'About 3 min on foot from Tochomae Station'], min: 3, in: 1,
    warn: ['北展望室は17:30まで。夜は南へ。', 'The north observatory closes at 17:30. Use the south one at night.'], comfort: 74, near: 84, url: 'https://www.yokoso.metro.tokyo.lg.jp/tenbou/'
  },
  shibuya: {
    n: ['渋谷スカイ', 'Shibuya Sky'], a: ['渋谷', 'Shibuya'],
    date: ['屋上に出て空の下で見る。ガラスごしではない開放感。', 'You stand out on the roof under open sky, not behind glass.'],
    photo: ['ガラスの反射がない。東京タワーと新宿が両側に。', 'No glass at the rooftop edge. Tokyo Tower one way, Shinjuku the other.'],
    tour: ['スクランブル交差点を真下に見られる。', 'Look straight down on the Scramble Crossing.'],
    h: ['10:00–22:30（最終入場 21:20）', '10:00–22:30 (last entry 21:20)'], fee: ['大人 15時以降 3,400円（WEB）、3,700円（窓口）', 'Adult after 15:00: ¥3,400 online, ¥3,700 at the counter'], off: ['1月1日ほか', '1 January and others'], way: ['渋谷駅直結', 'Directly connected to Shibuya Station'], min: 3, pay: 1,
    warn: ['日没前後は早く売り切れる。荒天の日は屋上が閉まる。', 'Sunset slots sell out early. The roof closes in bad weather.'], comfort: 78, near: 96, url: 'https://www.shibuya-scramble-square.com/sky/'
  },
  roppongi: {
    n: ['東京シティビュー', 'Tokyo City View'], a: ['六本木', 'Roppongi'],
    date: ['東京タワーが正面に大きい。美術館とあわせて一晩になる。', 'Tokyo Tower large and straight ahead. Add the museum for a full evening.'],
    photo: ['東京タワーを主役に、麻布台ヒルズを並べて。', 'Tokyo Tower as the subject, with Azabudai Hills alongside.'],
    tour: ['東京タワーを「見る」ならここ。', 'The place to look at Tokyo Tower rather than from it.'],
    h: ['10:00–22:00（最終入館 21:30）', '10:00–22:00 (last entry 21:30)'], fee: ['大人 約2,400円（日によって変わる）', 'Adult about ¥2,400 (varies by date)'], way: ['六本木駅から徒歩約5分', 'About 5 min on foot from Roppongi Station'], min: 5, in: 1, pay: 1,
    warn: ['年末は夕方に入場を制限することがある。', 'Entry may be restricted in the early evening around year end.'], comfort: 90, near: 94, url: 'https://tcv.roppongihills.com/'
  },
  tokyotower: {
    look: 146, n: ['東京タワー メインデッキ', 'Tokyo Tower Main Deck'], s: ['東京タワー', 'Tokyo Tower'], a: ['芝公園', 'Shiba Park'],
    date: ['高さ150m。街が近く、明かりの一つ一つが見える。', 'At 150 m the city feels close enough to pick out single windows.'],
    photo: ['レインボーブリッジと湾岸。六本木側はビルが大きく写る。', 'Rainbow Bridge and the bay on one side, big Roppongi towers on the other.'],
    tour: ['東京の象徴に上る。下から見上げる時間も入れたい。', 'Go up the icon itself, and leave time to look at it from below.'],
    h: ['9:00–23:00（最終入場 22:30）', '9:00–23:00 (last entry 22:30)'], fee: ['大人 1,500円', 'Adult ¥1,500'], way: ['赤羽橋駅から徒歩約5分', 'About 5 min on foot from Akabanebashi Station'], min: 5, in: 1, pay: 1,
    warn: ['', ''], comfort: 80, near: 80, url: 'https://www.tokyotower.co.jp/'
  },
  skytree: {
    n: ['東京スカイツリー 天望デッキ', 'Tokyo Skytree Tembo Deck'], s: ['スカイツリー', 'Skytree'], a: ['押上', 'Oshiage'],
    date: ['高さ350m。街が地図のように光る。', 'From 350 m the city glows like a map.'],
    photo: ['隅田川の曲線と、遠くまで続く道路の光。', 'The curve of the Sumida River and roads of light to the horizon.'],
    tour: ['いちばん高い所から。下の商業施設で食事もできる。', 'The highest view in the city, with restaurants at the base.'],
    h: ['10:00–22:00（最終入場 21:00）', '10:00–22:00 (last entry 21:00)'], fee: ['大人 平日当日 2,400円から', 'Adult from ¥2,400 (weekday, same day)'], way: ['とうきょうスカイツリー駅から徒歩約2分', 'About 2 min on foot from Tokyo Skytree Station'], min: 2, in: 1, pay: 1,
    warn: ['かすむ日は遠くが見えない。強風で止まることがある。', 'Haze hides the distance, and strong wind can stop the lifts.'], comfort: 80, near: 92, url: 'https://www.tokyo-skytree.jp/'
  },
  bunkyo: {
    look: 246, n: ['文京シビックセンター 展望ラウンジ', 'Bunkyo Civic Center View Lounge'], s: ['文京シビック', 'Bunkyo Civic'], a: ['後楽園', 'Korakuen'],
    date: ['無料で静か。仕事帰りの待ち合わせにも。', 'Free and quiet. Good after work.'],
    photo: ['新宿のビル群が正面。晴れた夕方は富士山の影も。', 'The Shinjuku skyline straight ahead, sometimes with Mt Fuji in silhouette at dusk.'],
    tour: ['東京ドームのついでに寄れる。', 'Easy to add to a Tokyo Dome visit.'],
    h: ['9:00–20:30', '9:00–20:30'], fee: FREE, off: ['12月29日〜1月3日ほか', '29 Dec – 3 Jan and others'], way: ['後楽園駅から徒歩約1分', 'About 1 min on foot from Korakuen Station'], min: 1, in: 1,
    warn: ['南側は見えない。', 'There is no view to the south.'], comfort: 74, near: 76, url: 'https://www.city.bunkyo.lg.jp/'
  },
  ebisu: {
    n: ['恵比寿\u200bガーデンプレイス', 'Yebisu Garden Place Tower'], s: ['恵比寿ガーデン', 'Yebisu Garden'], a: ['恵比寿', 'Ebisu'],
    date: ['無料の高層ラウンジ。レストランの前に寄れる。', 'A free high-rise lounge, handy before dinner upstairs.'],
    photo: ['東京タワーと六本木が重なる。窓に寄って撮る。', 'Tokyo Tower and Roppongi overlap. Shoot right up against the window.'],
    tour: ['人が少なめの穴場。', 'Fewer people than the famous decks.'],
    h: ['SKY LOUNGE 11:00–23:30', 'SKY LOUNGE 11:00–23:30'], fee: FREE, way: ['恵比寿駅から動く歩道で約5分', 'About 5 min from Ebisu Station by moving walkway'], min: 5, in: 1,
    warn: ['', ''], comfort: 86, near: 88, url: 'https://gardenplace.jp/'
  },
  kitte: {
    look: 19, pit: -5, n: ['KITTE 屋上庭園', 'KITTE Garden'], s: ['KITTE', 'KITTE'], a: ['丸の内', 'Marunouchi'],
    date: ['東京駅の赤レンガを見下ろす。芝生とベンチがある。', 'Look down on Tokyo Station’s brick façade from a garden with benches.'],
    photo: ['駅舎と線路。新幹線の光の筋も撮れる。', 'The station and the tracks, with light trails from the bullet trains.'],
    tour: ['新幹線の前の30分で見られる。', 'Thirty minutes before your train is enough.'],
    h: ['11:00–22:00', '11:00–22:00'], fee: FREE, way: ['東京駅 丸の内南口から徒歩約1分', 'About 1 min on foot from Tokyo Station, Marunouchi South Exit'], min: 1,
    warn: ['雨や強い風の日は閉まることがある。', 'May close in rain or strong wind.'], comfort: 82, near: 92, url: 'https://marunouchi.jp-kitte.jp/'
  },
  shiba: {
    look: 325, pit: 24, wide: 1.4, n: ['芝公園', 'Shiba Park'], a: ['芝公園', 'Shiba Park'],
    date: ['芝生の上に東京タワーが立つ。駅から近い。', 'Tokyo Tower stands over the lawn, close to the station.'],
    photo: ['見上げる東京タワーを縦いっぱいに。', 'Fill a vertical frame with the tower from below.'],
    tour: ['タワーに上る前後に。増上寺もすぐそば。', 'Before or after going up. Zojo-ji temple is next door.'],
    h: ['常時開園', 'Always open'], fee: FREE, way: ['芝公園駅から徒歩約5分', 'About 5 min on foot from Shibakoen Station'], min: 5, all: 1,
    warn: ['木が多く、見える場所を少し選ぶ。', 'Trees block some angles, so move around.'], comfort: 78, near: 74, url: 'https://www.gltjp.com/ja/directory/item/10114/'
  },
  sunshine: {
    look: 184, pit: -7, n: ['サンシャイン60展望台', 'Sunshine 60 Observatory'], s: ['サンシャイン60', 'Sunshine 60'], a: ['池袋', 'Ikebukuro'],
    date: ['海抜251mの「空の公園」。芝生に座って夜景を見られる。', 'A park in the sky 251 m above sea level, with turf to sit on.'],
    photo: ['新宿の高層ビル群から東京タワーまで南側にそろう。', 'Shinjuku’s towers and Tokyo Tower line up to the south.'],
    tour: ['周りに高い建物が少なく、遠くまで見える。', 'Few tall neighbours, so the view runs a long way.'],
    h: ['11:00–21:00（最終入場は1時間前。時期により変わる）', '11:00–21:00 (last entry 1 hour before; varies by season)'], fee: ['大人 平日700円、土日祝900円、最繁忙期1,200円', 'Adult: ¥700 weekdays, ¥900 weekends and holidays, ¥1,200 peak'], way: ['東池袋駅から徒歩約3分', 'About 3 min on foot from Higashi-Ikebukuro Station'], min: 3, in: 1, pay: 1,
    warn: ['土日祝は混みやすい。', 'Busy on weekends and holidays.'], comfort: 90, near: 90, url: 'https://www.gotokyo.org/jp/spot/447/index.html'
  },
  asakusa: {
    look: 80, pit: 10, n: ['浅草文化観光センター 展望テラス', 'Asakusa Tourist Center Terrace'], s: ['浅草 展望テラス', 'Asakusa Terrace'], a: ['浅草', 'Asakusa'],
    date: ['8階のテラスからスカイツリー。無料で22時まで。', 'Skytree from an eighth-floor terrace, free until 22:00.'],
    photo: ['仲見世の灯りを見下ろし、横を向けばスカイツリー。', 'Look down on Nakamise’s lights, then turn to Skytree.'],
    tour: ['雷門の真向かい。浅草寺とあわせて。', 'Right opposite Kaminarimon. Pair it with Senso-ji.'],
    h: ['展望テラス 9:00–22:00', 'Terrace 9:00–22:00'], fee: FREE, way: ['浅草駅から徒歩約1分', 'About 1 min on foot from Asakusa Station'], min: 1, in: 1,
    warn: ['混む時間はエレベーターに並ぶ。', 'Expect a queue for the lift at busy times.'], comfort: 82, near: 92, url: 'https://tokyotouristinfo.com/detail/K0002'
  },
  kachidoki: {
    look: 30, n: ['勝鬨橋', 'Kachidoki Bridge'], a: ['築地・勝どき', 'Tsukiji / Kachidoki'],
    date: ['川風の中をゆっくり渡る。', 'A slow walk across in the river breeze.'],
    photo: ['水面に映るタワーマンションの灯り。', 'Tower lights reflected on the water.'],
    tour: ['築地から歩いて渡れる重要文化財の橋。', 'An Important Cultural Property you can cross on foot from Tsukiji.'],
    h: ['いつでも渡れる。橋の点灯は23時ごろまで', 'Open at all hours; bridge lights until about 23:00'], fee: FREE, way: ['勝どき駅から徒歩約6分', 'About 6 min on foot from Kachidoki Station'], min: 6, all: 1,
    warn: ['車の多い橋。歩道で立ち止まるときは後ろに気をつけて。', 'Busy with traffic, and the pavement is shared.'], comfort: 58, near: 72, url: 'https://www.kensetsu.metro.tokyo.lg.jp/'
  },
  eitai: {
    look: 196, n: ['永代橋', 'Eitaibashi Bridge'], a: ['日本橋・門前仲町', 'Nihonbashi / Monzen-nakacho'],
    date: ['夜に照らされるアーチ橋。隅田川テラスも歩ける。', 'A floodlit arch bridge, with the river terrace alongside.'],
    photo: ['佃のタワー群が川の先に並ぶ。', 'The Tsukuda towers line up beyond the river.'],
    tour: ['隅田川の橋めぐりの中ほどに。', 'A midpoint on a walk along the Sumida’s bridges.'],
    h: ['いつでも渡れる。橋の点灯は23時ごろまで', 'Open at all hours; bridge lights until about 23:00'], fee: FREE, way: ['水天宮前駅から徒歩約10分', 'About 10 min on foot from Suitengumae Station'], min: 10, all: 1,
    warn: ['風が強い日は寒い。', 'Cold on windy days.'], comfort: 60, near: 70, url: 'https://www.kensetsu.metro.tokyo.lg.jp/'
  },
  takeshiba: {
    look: 168, n: ['竹芝ふ頭', 'Takeshiba Pier'], a: ['竹芝・浜松町', 'Takeshiba / Hamamatsucho'],
    date: ['木のデッキにベンチが並ぶ。船の出る夜は旅の気分。', 'Benches on a wooden deck, and a hint of travel when the ships leave.'],
    photo: ['レインボーブリッジと停泊中の客船。', 'The Rainbow Bridge with a ship at berth.'],
    tour: ['伊豆・小笠原への玄関口。夜の出航が見られることも。', 'The gateway to the Izu and Ogasawara islands. You may catch a night departure.'],
    h: NOH, fee: FREE, way: ['竹芝駅から徒歩約1分', 'About 1 min on foot from Takeshiba Station'], min: 1,
    warn: ['海風が強い日は冷える。', 'Cold when the sea wind is up.'], comfort: 80, near: 80, url: 'https://www.gotokyo.org/jp/story/walks-and-tours/waterfront/exploring-seaside-charms/index.html'
  },
  marunouchi: {
    look: 107, n: ['東京駅 丸の内駅前広場', 'Tokyo Station Marunouchi Plaza'], s: ['丸の内駅前広場', 'Marunouchi Plaza'], a: ['丸の内', 'Marunouchi'],
    date: ['照らされた赤レンガ駅舎の前で待ち合わせ。', 'Meet in front of the floodlit red-brick station.'],
    photo: ['駅舎の中心線に立って左右対称に。空に青みが残るころがいい。', 'Stand on the centre line for symmetry, while the sky still has some blue.'],
    tour: ['改札を出てすぐ。帰りの電車の前に。', 'Right outside the gates, handy before your train home.'],
    h: ['広場は出入り自由', 'Plaza always accessible'], fee: FREE, way: ['東京駅 丸の内口を出てすぐ', 'Just outside the Marunouchi side of Tokyo Station'], min: 2, all: 1,
    warn: ['三脚は人の流れのじゃまにならない所で。', 'Keep tripods out of the flow of people.'], comfort: 70, near: 90, url: 'https://www.tokyostationcity.com/'
  },
  hibiya: {
    look: 318, pit: -4, n: ['日比谷 パークビューガーデン', 'Hibiya Park View Garden'], s: ['パークビューガーデン', 'Park View Garden'], a: ['日比谷', 'Hibiya'],
    date: ['6階の庭から、暗い森と街の灯りの境目を。', 'From a sixth-floor garden, see where the dark park meets the city lights.'],
    photo: ['日比谷通りの車の光と皇居外苑。', 'Traffic on Hibiya-dori with the Imperial Palace grounds behind.'],
    tour: ['映画や食事の前後に寄れる。', 'Easy to add before or after a film or dinner.'],
    h: ['施設の営業に準じる（レストランは23:00まで）', 'Follows the building’s hours (restaurants until 23:00)'], fee: FREE, way: ['日比谷駅直結', 'Directly connected to Hibiya Station'], min: 2,
    warn: ['催しで入れない所が出ることがある。', 'Parts may close for events.'], comfort: 80, near: 94, url: 'https://www.hibiya.tokyo-midtown.com/jp/'
  },
  azabudai: {
    look: 146, pit: 14, n: ['麻布台ヒルズ 中央広場', 'Azabudai Hills Central Green'], s: ['麻布台ヒルズ', 'Azabudai Hills'], a: ['麻布台・神谷町', 'Azabudai / Kamiyacho'],
    date: ['緑と水の広場から東京タワーを見上げる。', 'Look up at Tokyo Tower from a plaza of greenery and water.'],
    photo: ['超高層ビルを真下から、広角で。', 'Shoot the supertall tower from its foot with a wide lens.'],
    tour: ['東京タワーまで歩く前後に。', 'Before or after the walk to Tokyo Tower.'],
    h: NOH, fee: FREE, way: ['神谷町駅直結', 'Directly connected to Kamiyacho Station'], min: 3,
    warn: ['店の閉まる時刻は店ごとに違う。', 'Closing times differ by shop.'], comfort: 82, near: 90, url: 'https://www.azabudai-hills.com/'
  }
};
export const NAME = {
  landmark: ['ランドマークタワー', 'Landmark Tower'], wheel: ['コスモクロック21', 'Cosmo Clock 21'], queens: ['クイーンズスクエア', 'Queen’s Square'], intercon: ['インターコンチネンタル', 'InterContinental'], baybridge: ['ベイブリッジ', 'Bay Bridge'],
  akarenga: ['赤レンガ倉庫', 'Red Brick Warehouse'], marinetower: ['マリンタワー', 'Marine Tower'], hikawa: ['氷川丸', 'Hikawa Maru'], threetowers: ['横浜三塔', 'Three Towers'], osan: ['大さん橋', 'Osanbashi'],
  tokyotower: ['東京タワー', 'Tokyo Tower'], skytree: ['スカイツリー', 'Skytree'], rainbow: ['レインボーブリッジ', 'Rainbow Bridge'], shinjuku: ['新宿の高層ビル', 'Shinjuku skyline'], tochou: ['東京都庁', 'Metropolitan Gov. Bldg'], roppongi: ['六本木ヒルズ', 'Roppongi Hills'],
  azabudai: ['麻布台ヒルズ', 'Azabudai Hills'], shibuya: ['渋谷スクランブルスクエア', 'Shibuya Scramble Square'], fuji: ['フジテレビ', 'Fuji TV'], tokyost: ['東京駅', 'Tokyo Station'], gate: ['ゲートブリッジ', 'Gate Bridge'], marunouchi: ['丸の内', 'Marunouchi']
};
// 夜に一般の人が入れない日は、案内を差し替えて順位を後ろにする
{ const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit' }).formatToParts(new Date()), g = k => p.find(q => q.type === k).value, d = g('month') + '-' + g('day'); for (const i of Object.values(INFO)) if (i.no?.includes(d)) { i.shut = 1; i.date = i.photo = i.tour = ['今夜は一般の入場ができない予定。公式サイトで確認を。', 'Not open to visitors tonight, as far as we know. Check the official site.']; } }
